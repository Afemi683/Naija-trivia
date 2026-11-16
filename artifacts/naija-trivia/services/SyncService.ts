import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";
import { Category, Difficulty, Question } from "@/data/questions";

export interface SyncStatus {
  localVersion: number;
  remoteVersion: number;
  lastSyncTime: string;
  maintenanceMode: boolean;
  dailyQuestActive: boolean;
  isOnline: boolean;
  pendingSyncQueue: number;
}

export interface DifficultyConfig {
  timeLimitSeconds: number;
  pointMultiplier: number;
}

export type DifficultyMatrix = Record<Difficulty, DifficultyConfig>;

export interface BulkImportResult {
  totalProcessed: number;
  validQuestions: Question[];
  invalidCount: number;
  errors: string[];
}

const STORAGE_KEYS = {
  DATASET_VERSION: "naija_trivia_sqlite_dataset_ver",
  LAST_SYNC: "naija_trivia_sqlite_last_sync",
  DIFF_MATRIX: "naija_trivia_diff_matrix",
  FEATURE_FLAGS: "naija_trivia_feature_flags",
};

export const DEFAULT_DIFFICULTY_MATRIX: DifficultyMatrix = {
  easy: { timeLimitSeconds: 20, pointMultiplier: 1.0 },
  medium: { timeLimitSeconds: 15, pointMultiplier: 1.5 },
  hard: { timeLimitSeconds: 10, pointMultiplier: 2.0 },
};

class SyncService {
  private localVersion = 1;
  private remoteVersion = 1;
  private lastSyncTime = new Date().toISOString();
  private maintenanceMode = false;
  private dailyQuestActive = true;
  private matrix: DifficultyMatrix = { ...DEFAULT_DIFFICULTY_MATRIX };

  constructor() {
    this.init();
  }

  private async init() {
    try {
      const [ver, lastSync, matStr, flagsStr] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.DATASET_VERSION),
        AsyncStorage.getItem(STORAGE_KEYS.LAST_SYNC),
        AsyncStorage.getItem(STORAGE_KEYS.DIFF_MATRIX),
        AsyncStorage.getItem(STORAGE_KEYS.FEATURE_FLAGS),
      ]);

      if (ver) this.localVersion = parseInt(ver, 10) || 1;
      if (lastSync) this.lastSyncTime = lastSync;
      if (matStr) {
        try {
          this.matrix = JSON.parse(matStr);
        } catch {}
      }
      if (flagsStr) {
        try {
          const flags = JSON.parse(flagsStr);
          this.maintenanceMode = !!flags.maintenanceMode;
          this.dailyQuestActive = flags.dailyQuestActive !== false;
        } catch {}
      }
    } catch {}
  }

  public async getSyncStatus(): Promise<SyncStatus> {
    let remoteVer = this.localVersion;
    let maint = this.maintenanceMode;
    let dailyActive = this.dailyQuestActive;

    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["dataset_version", "maintenance_mode", "daily_quest_active"]);

      if (!error && data) {
        data.forEach((row: { key: string; value: any }) => {
          if (row.key === "dataset_version") remoteVer = Number(row.value) || remoteVer;
          if (row.key === "maintenance_mode") maint = row.value === true || row.value === "true";
          if (row.key === "daily_quest_active") dailyActive = row.value !== false && row.value !== "false";
        });
        this.remoteVersion = remoteVer;
      }
    } catch {
      // Offline fallback
    }

    return {
      localVersion: this.localVersion,
      remoteVersion: this.remoteVersion,
      lastSyncTime: this.lastSyncTime,
      maintenanceMode: maint,
      dailyQuestActive: dailyActive,
      isOnline: true,
      pendingSyncQueue: Math.max(0, this.remoteVersion - this.localVersion),
    };
  }

  public async forceDatasetVersionBump(): Promise<number> {
    const nextVersion = Math.max(this.localVersion, this.remoteVersion) + 1;
    this.localVersion = nextVersion;
    this.remoteVersion = nextVersion;
    this.lastSyncTime = new Date().toISOString();

    await AsyncStorage.setItem(STORAGE_KEYS.DATASET_VERSION, String(nextVersion));
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_SYNC, this.lastSyncTime);

    try {
      await supabase.from("app_settings").upsert({
        key: "dataset_version",
        value: String(nextVersion),
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      console.warn("Failed to update remote dataset_version:", err);
    }

    return nextVersion;
  }

  public async updateFeatureFlags(flags: { maintenanceMode?: boolean; dailyQuestActive?: boolean }) {
    if (flags.maintenanceMode !== undefined) this.maintenanceMode = flags.maintenanceMode;
    if (flags.dailyQuestActive !== undefined) this.dailyQuestActive = flags.dailyQuestActive;

    const payload = {
      maintenanceMode: this.maintenanceMode,
      dailyQuestActive: this.dailyQuestActive,
    };

    await AsyncStorage.setItem(STORAGE_KEYS.FEATURE_FLAGS, JSON.stringify(payload));

    try {
      if (flags.maintenanceMode !== undefined) {
        await supabase.from("app_settings").upsert({
          key: "maintenance_mode",
          value: String(this.maintenanceMode),
          updated_at: new Date().toISOString(),
        });
      }
      if (flags.dailyQuestActive !== undefined) {
        await supabase.from("app_settings").upsert({
          key: "daily_quest_active",
          value: String(this.dailyQuestActive),
          updated_at: new Date().toISOString(),
        });
      }
    } catch {}
  }

  public getDifficultyMatrix(): DifficultyMatrix {
    return { ...this.matrix };
  }

  public async updateDifficultyMatrix(updates: Partial<DifficultyMatrix>): Promise<DifficultyMatrix> {
    this.matrix = { ...this.matrix, ...updates };
    await AsyncStorage.setItem(STORAGE_KEYS.DIFF_MATRIX, JSON.stringify(this.matrix));

    try {
      await supabase.from("app_settings").upsert({
        key: "difficulty_matrix",
        value: JSON.stringify(this.matrix),
        updated_at: new Date().toISOString(),
      });
    } catch {}

    return this.matrix;
  }

  /**
   * Bulk Import Validator:
   * Accepts JSON or CSV text, validates schema, ensures question text, valid category,
   * difficulty, exactly 4 options, and correctIndex in [0..3].
   */
  public parseAndValidateBulk(rawText: string): BulkImportResult {
    const trimmed = rawText.trim();
    if (!trimmed) {
      return { totalProcessed: 0, validQuestions: [], invalidCount: 0, errors: ["Input data is empty."] };
    }

    const validQuestions: Question[] = [];
    const errors: string[] = [];

    // Check if JSON
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        const items = Array.isArray(parsed) ? parsed : [parsed];

        items.forEach((item: any, idx: number) => {
          const rowNum = idx + 1;
          const validation = this.validateQuestionObject(item, `JSON Item #${rowNum}`);
          if (validation.valid && validation.question) {
            validQuestions.push(validation.question);
          } else {
            errors.push(validation.error || `Row #${rowNum} failed validation.`);
          }
        });

        return {
          totalProcessed: items.length,
          validQuestions,
          invalidCount: items.length - validQuestions.length,
          errors,
        };
      } catch (err: any) {
        errors.push(`JSON Syntax Error: ${err?.message || "Invalid JSON formatting"}`);
      }
    }

    // Attempt CSV parse
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        totalProcessed: lines.length,
        validQuestions: [],
        invalidCount: lines.length,
        errors: ["CSV must contain a header row and at least 1 record row."],
      };
    }

    // Expected CSV header:
    // question,category,difficulty,optionA,optionB,optionC,optionD,correctIndex,explanation
    const header = lines[0].toLowerCase();
    const isStandardHeader = header.includes("question") && header.includes("correct");

    const dataLines = isStandardHeader ? lines.slice(1) : lines;

    dataLines.forEach((line, idx) => {
      const rowNum = idx + (isStandardHeader ? 2 : 1);
      const cols = this.parseCsvRow(line);

      if (cols.length < 7) {
        errors.push(`Row #${rowNum}: Insufficient columns (expected at least 7, got ${cols.length})`);
        return;
      }

      const [questionText, catRaw, diffRaw, optA, optB, optC, optD, correctRaw, explanation] = cols;
      const cat = catRaw?.toLowerCase().trim() as Category;
      const diff = diffRaw?.toLowerCase().trim() as Difficulty;
      const correctIdx = parseInt(correctRaw?.trim() ?? "0", 10);

      const obj = {
        question: questionText?.trim(),
        category: cat,
        difficulty: diff,
        options: [optA?.trim(), optB?.trim(), optC?.trim(), optD?.trim()],
        correctIndex: isNaN(correctIdx) ? 0 : correctIdx,
        explanation: explanation?.trim() || undefined,
      };

      const val = this.validateQuestionObject(obj, `CSV Row #${rowNum}`);
      if (val.valid && val.question) {
        validQuestions.push(val.question);
      } else {
        errors.push(val.error || `Row #${rowNum} is invalid.`);
      }
    });

    return {
      totalProcessed: dataLines.length,
      validQuestions,
      invalidCount: dataLines.length - validQuestions.length,
      errors,
    };
  }

  private validateQuestionObject(
    obj: any,
    prefix: string
  ): { valid: boolean; question?: Question; error?: string } {
    if (!obj || typeof obj !== "object") {
      return { valid: false, error: `${prefix}: Must be an object.` };
    }

    if (!obj.question || typeof obj.question !== "string" || obj.question.trim().length < 5) {
      return { valid: false, error: `${prefix}: Question text must be at least 5 characters.` };
    }

    const validCategories: Category[] = ["history", "geography", "current-affairs"];
    const category = (obj.category ?? "").toString().toLowerCase().trim() as Category;
    if (!validCategories.includes(category)) {
      return {
        valid: false,
        error: `${prefix}: Invalid category "${obj.category}". Must be history, geography, or current-affairs.`,
      };
    }

    const validDiffs: Difficulty[] = ["easy", "medium", "hard"];
    const difficulty = (obj.difficulty ?? "medium").toString().toLowerCase().trim() as Difficulty;
    if (!validDiffs.includes(difficulty)) {
      return {
        valid: false,
        error: `${prefix}: Invalid difficulty "${obj.difficulty}". Must be easy, medium, or hard.`,
      };
    }

    if (!Array.isArray(obj.options) || obj.options.length !== 4) {
      return {
        valid: false,
        error: `${prefix}: Must contain exactly 4 options.`,
      };
    }

    if (obj.options.some((o: any) => typeof o !== "string" || o.trim().length === 0)) {
      return {
        valid: false,
        error: `${prefix}: All 4 options must be non-empty strings.`,
      };
    }

    const correctIndex = Number(obj.correctIndex !== undefined ? obj.correctIndex : obj.correctAnswer);
    if (isNaN(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      return {
        valid: false,
        error: `${prefix}: correctIndex must be 0, 1, 2, or 3.`,
      };
    }

    const q: Question = {
      id: obj.id || `bulk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      question: obj.question.trim(),
      category,
      difficulty,
      options: [obj.options[0].trim(), obj.options[1].trim(), obj.options[2].trim(), obj.options[3].trim()],
      correctIndex,
      explanation: obj.explanation ? String(obj.explanation).trim() : undefined,
    };

    return { valid: true, question: q };
  }

  private parseCsvRow(row: string): string[] {
    const result: string[] = [];
    let insideQuote = false;
    let entry = "";

    for (let i = 0; i < row.length; i++) {
      const char = row[i];
      if (char === '"') {
        if (insideQuote && row[i + 1] === '"') {
          entry += '"';
          i++;
        } else {
          insideQuote = !insideQuote;
        }
      } else if (char === "," && !insideQuote) {
        result.push(entry);
        entry = "";
      } else {
        entry += char;
      }
    }
    result.push(entry);
    return result;
  }
}

export const syncService = new SyncService();
