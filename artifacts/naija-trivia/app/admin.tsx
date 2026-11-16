import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AdminUserRecord,
  CategoryMetadata,
  GameSettings,
  useAdmin,
} from "@/context/AdminContext";
import { CATEGORIES, Category, Difficulty, Question } from "@/data/questions";
import { useColors } from "@/hooks/useColors";

type AdminTab = "overview" | "questions" | "categories" | "users" | "settings";

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    isAdminUnlocked,
    unlockAdmin,
    lockAdmin,
    questions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    resetQuestionsToDefault,
    categories,
    toggleCategoryActive,
    updateCategoryMetadata,
    users,
    addUserRecord,
    updateUserRole,
    toggleUserStatus,
    deleteUserRecord,
    settings,
    updateSettings,
    resetSettings,
  } = useAdmin();

  // Active Admin Tab
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  // Security Gate PIN State
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  // Question Filters & Modals
  const [questionSearch, setQuestionSearch] = useState("");
  const [selectedCatFilter, setSelectedCatFilter] = useState<Category | "all">("all");
  const [selectedDiffFilter, setSelectedDiffFilter] = useState<Difficulty | "all">("all");
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  // Question Form State
  const [qFormQuestion, setQFormQuestion] = useState("");
  const [qFormCategory, setQFormCategory] = useState<Category>("history");
  const [qFormDifficulty, setQFormDifficulty] = useState<Difficulty>("medium");
  const [qFormOptions, setQFormOptions] = useState<[string, string, string, string]>([
    "",
    "",
    "",
    "",
  ]);
  const [qFormCorrectIndex, setQFormCorrectIndex] = useState(0);
  const [qFormExplanation, setQFormExplanation] = useState("");

  // Category Edit Modal State
  const [editingCategory, setEditingCategory] = useState<CategoryMetadata | null>(null);
  const [catEditLabel, setCatEditLabel] = useState("");
  const [catEditDescription, setCatEditDescription] = useState("");
  const [catEditColor, setCatEditColor] = useState("");

  // User Add Modal State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "moderator" | "player">("player");

  // Admin PIN Change State
  const [newPinCode, setNewPinCode] = useState("");

  // PIN Keypad Press Handler
  const handlePinPress = (char: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPinError(false);
    if (char === "C") {
      setPinInput("");
      return;
    }
    if (char === "DEL") {
      setPinInput((prev) => prev.slice(0, -1));
      return;
    }
    if (pinInput.length < 4) {
      const nextPin = pinInput + char;
      setPinInput(nextPin);
      if (nextPin.length === 4) {
        const success = unlockAdmin(nextPin);
        if (success) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setPinInput("");
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setPinError(true);
        }
      }
    }
  };

  const handleQuickUnlock = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    unlockAdmin(settings.adminPin);
  };

  // Open Question Modal for Create
  const handleOpenAddQuestion = () => {
    setEditingQuestion(null);
    setQFormQuestion("");
    setQFormCategory("history");
    setQFormDifficulty("medium");
    setQFormOptions(["", "", "", ""]);
    setQFormCorrectIndex(0);
    setQFormExplanation("");
    setIsQuestionModalOpen(true);
  };

  // Open Question Modal for Edit
  const handleOpenEditQuestion = (q: Question) => {
    setEditingQuestion(q);
    setQFormQuestion(q.question);
    setQFormCategory(q.category);
    setQFormDifficulty(q.difficulty);
    setQFormOptions([q.options[0], q.options[1], q.options[2], q.options[3]]);
    setQFormCorrectIndex(q.correctIndex);
    setQFormExplanation(q.explanation ?? "");
    setIsQuestionModalOpen(true);
  };

  // Save Question (Create or Edit)
  const handleSaveQuestion = async () => {
    if (!qFormQuestion.trim()) {
      Alert.alert("Missing Question", "Please enter the question text.");
      return;
    }
    if (qFormOptions.some((opt) => !opt.trim())) {
      Alert.alert("Missing Options", "All 4 multiple choice options must be filled.");
      return;
    }

    try {
      if (editingQuestion) {
        await updateQuestion(editingQuestion.id, {
          question: qFormQuestion.trim(),
          category: qFormCategory,
          difficulty: qFormDifficulty,
          options: qFormOptions.map((o) => o.trim()) as [string, string, string, string],
          correctIndex: qFormCorrectIndex,
          explanation: qFormExplanation.trim() || undefined,
        });
        Alert.alert("Success", "Question updated successfully.");
      } else {
        await addQuestion({
          question: qFormQuestion.trim(),
          category: qFormCategory,
          difficulty: qFormDifficulty,
          options: qFormOptions.map((o) => o.trim()) as [string, string, string, string],
          correctIndex: qFormCorrectIndex,
          explanation: qFormExplanation.trim() || undefined,
        });
        Alert.alert("Success", "New question added successfully.");
      }
      setIsQuestionModalOpen(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to save question.");
    }
  };

  // Delete Question with Confirmation
  const handleDeleteQuestionConfirm = (q: Question) => {
    Alert.alert(
      "Delete Question",
      `Are you sure you want to delete this question?\n\n"${q.question.slice(0, 60)}..."`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteQuestion(q.id);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          },
        },
      ]
    );
  };

  // Save Category Metadata
  const handleSaveCategory = async () => {
    if (!editingCategory) return;
    await updateCategoryMetadata(editingCategory.id, {
      label: catEditLabel.trim(),
      description: catEditDescription.trim(),
      color: catEditColor.trim(),
    });
    setEditingCategory(null);
    Alert.alert("Success", "Category updated.");
  };

  // Add User Record
  const handleSaveUser = async () => {
    if (!newUserName.trim() || !newUserEmail.trim()) {
      Alert.alert("Required Fields", "Please provide a name and email.");
      return;
    }
    await addUserRecord({
      name: newUserName.trim(),
      email: newUserEmail.trim(),
      role: newUserRole,
      status: "active",
      quizzesPlayed: 0,
      accuracy: 0,
      highScore: 0,
      streak: 0,
    });
    setNewUserName("");
    setNewUserEmail("");
    setIsUserModalOpen(false);
    Alert.alert("User Created", "New account added to system registry.");
  };

  // Filtered Questions
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedCatFilter !== "all" && q.category !== selectedCatFilter) {
        return false;
      }
      if (selectedDiffFilter !== "all" && q.difficulty !== selectedDiffFilter) {
        return false;
      }
      if (questionSearch.trim()) {
        const query = questionSearch.toLowerCase();
        const matchesQ = q.question.toLowerCase().includes(query);
        const matchesExp = q.explanation?.toLowerCase().includes(query);
        const matchesOpt = q.options.some((opt) => opt.toLowerCase().includes(query));
        if (!matchesQ && !matchesExp && !matchesOpt) return false;
      }
      return true;
    });
  }, [questions, selectedCatFilter, selectedDiffFilter, questionSearch]);

  // If Not Unlocked, Render PIN Security Gate
  if (!isAdminUnlocked) {
    return (
      <View style={[styles.gateContainer, { backgroundColor: colors.background, paddingTop: insets.top + 20 }]}>
        <View style={styles.gateCard}>
          <LinearGradient
            colors={["#008751", "#059669"]}
            style={styles.gateIconBadge}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <MaterialCommunityIcons name="shield-lock" size={36} color="#FFFFFF" />
          </LinearGradient>

          <Text style={[styles.gateTitle, { color: colors.foreground }]}>Admin Security Gate</Text>
          <Text style={[styles.gateSubtitle, { color: colors.mutedForeground }]}>
            Enter 4-digit master PIN to access system controls, question banks, category settings, and user accounts.
          </Text>

          {/* PIN Indicators */}
          <View style={styles.pinDotsRow}>
            {[0, 1, 2, 3].map((idx) => {
              const filled = pinInput.length > idx;
              return (
                <View
                  key={idx}
                  style={[
                    styles.pinDot,
                    {
                      backgroundColor: filled
                        ? pinError
                          ? "#EF4444"
                          : "#008751"
                        : "transparent",
                      borderColor: pinError ? "#EF4444" : filled ? "#008751" : colors.border,
                    },
                  ]}
                />
              );
            })}
          </View>

          {pinError && (
            <Text style={styles.pinErrorText}>Invalid PIN code. Please try again.</Text>
          )}

          {/* Keypad */}
          <View style={styles.keypadGrid}>
            {[
              ["1", "2", "3"],
              ["4", "5", "6"],
              ["7", "8", "9"],
              ["C", "0", "DEL"],
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keypadRow}>
                {row.map((k) => (
                  <Pressable
                    key={k}
                    style={({ pressed }) => [
                      styles.keypadKey,
                      {
                        backgroundColor: pressed ? colors.primaryLight : colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => handlePinPress(k)}
                  >
                    {k === "DEL" ? (
                      <Feather name="delete" size={20} color={colors.foreground} />
                    ) : (
                      <Text style={[styles.keypadKeyText, { color: colors.foreground }]}>{k}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            ))}
          </View>

          {/* Quick Demo Unlock */}
          <Pressable
            onPress={handleQuickUnlock}
            style={[styles.quickUnlockBtn, { backgroundColor: colors.primaryLight }]}
          >
            <MaterialCommunityIcons name="lightning-bolt" size={18} color="#008751" />
            <Text style={styles.quickUnlockText}>Quick Unlock (Demo PIN: {settings.adminPin})</Text>
          </Pressable>

          {/* Exit / Back */}
          <Pressable
            onPress={() => router.back()}
            style={styles.gateBackBtn}
          >
            <Feather name="arrow-left" size={16} color={colors.mutedForeground} />
            <Text style={[styles.gateBackText, { color: colors.mutedForeground }]}>
              Return to Profile
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Admin Dashboard Main View
  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.iconButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </Pressable>
          <View>
            <View style={styles.badgeRow}>
              <View style={styles.adminStatusDot} />
              <Text style={styles.adminStatusLabel}>SUPERADMIN PORTAL</Text>
            </View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Admin Dashboard</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            lockAdmin();
            Alert.alert("Locked", "Admin dashboard locked.");
          }}
          style={[styles.lockBtn, { backgroundColor: "#EF444415", borderColor: "#EF444440" }]}
        >
          <Feather name="lock" size={16} color="#EF4444" />
          <Text style={styles.lockBtnText}>Lock</Text>
        </Pressable>
      </View>

      {/* Segmented Navigation Tab Bar */}
      <View style={[styles.tabsScrollWrap, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {[
            { id: "overview", label: "Overview", icon: "activity" },
            { id: "questions", label: `Questions (${questions.length})`, icon: "help-circle" },
            { id: "categories", label: `Categories (${categories.length})`, icon: "grid" },
            { id: "users", label: `Users (${users.length})`, icon: "users" },
            { id: "settings", label: "Settings", icon: "settings" },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync();
                  setActiveTab(tab.id as AdminTab);
                }}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Feather
                  name={tab.icon as any}
                  size={15}
                  color={active ? "#FFFFFF" : colors.mutedForeground}
                />
                <Text
                  style={[
                    styles.tabPillText,
                    { color: active ? "#FFFFFF" : colors.mutedForeground },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Tab Content */}
      <ScrollView
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ===================== TAB: OVERVIEW ===================== */}
        {activeTab === "overview" && (
          <View style={styles.sectionWrap}>
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.kpiIconWrap, { backgroundColor: "#00875118" }]}>
                  <Feather name="help-circle" size={20} color="#008751" />
                </View>
                <Text style={[styles.kpiValue, { color: colors.foreground }]}>{questions.length}</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Total Questions</Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.kpiIconWrap, { backgroundColor: "#F59E0B18" }]}>
                  <Feather name="grid" size={20} color="#F59E0B" />
                </View>
                <Text style={[styles.kpiValue, { color: colors.foreground }]}>
                  {categories.filter((c) => c.active).length} / {categories.length}
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Active Categories</Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.kpiIconWrap, { backgroundColor: "#3B82F618" }]}>
                  <Feather name="users" size={20} color="#3B82F6" />
                </View>
                <Text style={[styles.kpiValue, { color: colors.foreground }]}>{users.length}</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Accounts Managed</Text>
              </View>

              <View style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.kpiIconWrap, { backgroundColor: "#8B5CF618" }]}>
                  <Feather name="clock" size={20} color="#8B5CF6" />
                </View>
                <Text style={[styles.kpiValue, { color: colors.foreground }]}>{settings.timerSeconds}s</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Timer Round</Text>
              </View>
            </View>

            {/* Quick Actions Card */}
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>Quick Management Actions</Text>
            <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Pressable
                onPress={() => {
                  setActiveTab("questions");
                  handleOpenAddQuestion();
                }}
                style={styles.actionItem}
              >
                <View style={[styles.actionIconWrap, { backgroundColor: "#00875118" }]}>
                  <Feather name="plus-circle" size={20} color="#008751" />
                </View>
                <View style={styles.actionBody}>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>Add New Trivia Question</Text>
                  <Text style={[styles.actionDesc, { color: colors.mutedForeground }]}>
                    Create customized trivia for history, geography, entertainment, etc.
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <Pressable
                onPress={() => setActiveTab("categories")}
                style={styles.actionItem}
              >
                <View style={[styles.actionIconWrap, { backgroundColor: "#F59E0B18" }]}>
                  <Feather name="sliders" size={20} color="#F59E0B" />
                </View>
                <View style={styles.actionBody}>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>Manage Trivia Categories</Text>
                  <Text style={[styles.actionDesc, { color: colors.mutedForeground }]}>
                    Toggle active topics, edit descriptions, adjust theme palettes.
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <Pressable
                onPress={() => setActiveTab("users")}
                style={styles.actionItem}
              >
                <View style={[styles.actionIconWrap, { backgroundColor: "#3B82F618" }]}>
                  <Feather name="user-check" size={20} color="#3B82F6" />
                </View>
                <View style={styles.actionBody}>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>User Role & Account Controls</Text>
                  <Text style={[styles.actionDesc, { color: colors.mutedForeground }]}>
                    Promote admins/moderators, suspend accounts, review scholar streaks.
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <Pressable
                onPress={() => setActiveTab("settings")}
                style={styles.actionItem}
              >
                <View style={[styles.actionIconWrap, { backgroundColor: "#8B5CF618" }]}>
                  <Feather name="cpu" size={20} color="#8B5CF6" />
                </View>
                <View style={styles.actionBody}>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>Game Engine Configuration</Text>
                  <Text style={[styles.actionDesc, { color: colors.mutedForeground }]}>
                    Customize timer duration, XP rewards, lifelines, and PIN.
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>

            {/* System Status Banner */}
            <View style={[styles.statusBanner, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.statusBannerRow}>
                <MaterialCommunityIcons name="check-decagram" size={22} color="#008751" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.statusBannerTitle, { color: colors.foreground }]}>
                    Local & Offline Storage Healthy
                  </Text>
                  <Text style={[styles.statusBannerDesc, { color: colors.mutedForeground }]}>
                    Changes made here persist immediately in AsyncStorage and take live effect in quiz rounds.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ===================== TAB: QUESTIONS ===================== */}
        {activeTab === "questions" && (
          <View style={styles.sectionWrap}>
            {/* Search and Add Header */}
            <View style={styles.questionActionBar}>
              <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.searchInput, { color: colors.foreground }]}
                  placeholder="Search questions or answers..."
                  placeholderTextColor={colors.mutedForeground}
                  value={questionSearch}
                  onChangeText={setQuestionSearch}
                />
                {questionSearch.length > 0 && (
                  <Pressable onPress={() => setQuestionSearch("")}>
                    <Feather name="x" size={16} color={colors.mutedForeground} />
                  </Pressable>
                )}
              </View>

              <Pressable
                onPress={handleOpenAddQuestion}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="plus" size={18} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add</Text>
              </Pressable>
            </View>

            {/* Category Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
              <Pressable
                onPress={() => setSelectedCatFilter("all")}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selectedCatFilter === "all" ? colors.primary : colors.card,
                    borderColor: selectedCatFilter === "all" ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.filterPillText, { color: selectedCatFilter === "all" ? "#FFF" : colors.mutedForeground }]}>
                  All ({questions.length})
                </Text>
              </Pressable>
              {categories.map((c) => {
                const active = selectedCatFilter === c.id;
                const count = questions.filter((q) => q.category === c.id).length;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedCatFilter(c.id)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.filterPillText, { color: active ? "#FFF" : colors.mutedForeground }]}>
                      {c.label} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Difficulty Filter Pills */}
            <View style={styles.diffFilterRow}>
              {(["all", "easy", "medium", "hard"] as const).map((diff) => {
                const active = selectedDiffFilter === diff;
                return (
                  <Pressable
                    key={diff}
                    onPress={() => setSelectedDiffFilter(diff)}
                    style={[
                      styles.diffFilterBtn,
                      {
                        backgroundColor: active ? colors.primaryLight : "transparent",
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.diffFilterText,
                        { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize" },
                      ]}
                    >
                      {diff}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Questions List */}
            <View style={styles.questionList}>
              {filteredQuestions.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Feather name="help-circle" size={36} color={colors.mutedForeground} />
                  <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No Questions Found</Text>
                  <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
                    No questions match the current search or category filter.
                  </Text>
                </View>
              ) : (
                filteredQuestions.map((q, idx) => {
                  const catMeta = categories.find((c) => c.id === q.category);
                  return (
                    <View
                      key={q.id}
                      style={[styles.questionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <View style={styles.qCardHeader}>
                        <View style={styles.qTags}>
                          <View
                            style={[
                              styles.catTag,
                              { backgroundColor: (catMeta?.color ?? "#008751") + "20" },
                            ]}
                          >
                            <Text
                              style={[
                                styles.catTagText,
                                { color: catMeta?.color ?? colors.primary },
                              ]}
                            >
                              {catMeta?.label ?? q.category}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.diffTag,
                              {
                                backgroundColor:
                                  q.difficulty === "easy"
                                    ? "#10B98120"
                                    : q.difficulty === "hard"
                                    ? "#EF444420"
                                    : "#F59E0B20",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.diffTagText,
                                {
                                  color:
                                    q.difficulty === "easy"
                                      ? "#10B981"
                                      : q.difficulty === "hard"
                                      ? "#EF4444"
                                      : "#F59E0B",
                                },
                              ]}
                            >
                              {q.difficulty.toUpperCase()}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.qActions}>
                          <Pressable
                            onPress={() => handleOpenEditQuestion(q)}
                            style={[styles.actionMiniBtn, { backgroundColor: colors.primaryLight }]}
                          >
                            <Feather name="edit-2" size={14} color={colors.primary} />
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeleteQuestionConfirm(q)}
                            style={[styles.actionMiniBtn, { backgroundColor: "#EF444418" }]}
                          >
                            <Feather name="trash-2" size={14} color="#EF4444" />
                          </Pressable>
                        </View>
                      </View>

                      <Text style={[styles.qText, { color: colors.foreground }]}>
                        {idx + 1}. {q.question}
                      </Text>

                      {/* Options Grid */}
                      <View style={styles.qOptionsGrid}>
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctIndex;
                          return (
                            <View
                              key={optIdx}
                              style={[
                                styles.qOptionPill,
                                {
                                  backgroundColor: isCorrect ? "#00875118" : colors.background,
                                  borderColor: isCorrect ? "#008751" : colors.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.qOptionLabel,
                                  { color: isCorrect ? "#008751" : colors.mutedForeground },
                                ]}
                              >
                                {["A", "B", "C", "D"][optIdx]}.
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.qOptionText,
                                  { color: isCorrect ? "#008751" : colors.foreground, fontWeight: isCorrect ? "700" : "400" },
                                ]}
                              >
                                {opt}
                              </Text>
                              {isCorrect && (
                                <Feather name="check" size={13} color="#008751" style={{ marginLeft: "auto" }} />
                              )}
                            </View>
                          );
                        })}
                      </View>

                      {q.explanation && (
                        <View style={[styles.qExpBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                          <Feather name="info" size={13} color={colors.mutedForeground} />
                          <Text style={[styles.qExpText, { color: colors.mutedForeground }]}>
                            {q.explanation}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}

        {/* ===================== TAB: CATEGORIES ===================== */}
        {activeTab === "categories" && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
              Trivia Categories Management
            </Text>
            <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
              Enable or disable trivia topics from appearing in the main quiz selector.
            </Text>

            <View style={styles.catGrid}>
              {categories.map((c) => {
                const count = questions.filter((q) => q.category === c.id).length;
                return (
                  <View
                    key={c.id}
                    style={[
                      styles.categoryCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: c.active ? colors.border : "#EF444440",
                        opacity: c.active ? 1 : 0.6,
                      },
                    ]}
                  >
                    <View style={styles.catCardTop}>
                      <View style={[styles.catColorBar, { backgroundColor: c.color }]} />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={styles.catTitleRow}>
                          <Text style={[styles.catTitle, { color: colors.foreground }]}>{c.label}</Text>
                          <View
                            style={[
                              styles.catStatusBadge,
                              { backgroundColor: c.active ? "#10B98120" : "#EF444420" },
                            ]}
                          >
                            <Text
                              style={[
                                styles.catStatusText,
                                { color: c.active ? "#10B981" : "#EF4444" },
                              ]}
                            >
                              {c.active ? "ACTIVE" : "DISABLED"}
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.catDesc, { color: colors.mutedForeground }]}>
                          {c.description}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />

                    <View style={styles.catCardBottom}>
                      <View style={styles.catCountBadge}>
                        <Feather name="layers" size={14} color={colors.primary} />
                        <Text style={[styles.catCountText, { color: colors.foreground }]}>
                          {count} Questions
                        </Text>
                      </View>

                      <View style={styles.catBtnGroup}>
                        <Pressable
                          onPress={() => {
                            setEditingCategory(c);
                            setCatEditLabel(c.label);
                            setCatEditDescription(c.description);
                            setCatEditColor(c.color);
                          }}
                          style={[styles.catActionBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                        >
                          <Feather name="edit" size={14} color={colors.foreground} />
                          <Text style={[styles.catActionText, { color: colors.foreground }]}>Edit</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            toggleCategoryActive(c.id);
                          }}
                          style={[
                            styles.catToggleBtn,
                            {
                              backgroundColor: c.active ? "#EF444415" : "#10B98115",
                              borderColor: c.active ? "#EF444440" : "#10B98140",
                            },
                          ]}
                        >
                          <Feather
                            name={c.active ? "eye-off" : "eye"}
                            size={14}
                            color={c.active ? "#EF4444" : "#10B981"}
                          />
                          <Text
                            style={[
                              styles.catToggleText,
                              { color: c.active ? "#EF4444" : "#10B981" },
                            ]}
                          >
                            {c.active ? "Disable" : "Enable"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ===================== TAB: USERS ===================== */}
        {activeTab === "users" && (
          <View style={styles.sectionWrap}>
            <View style={styles.userTopBar}>
              <View>
                <Text style={[styles.sectionHeading, { color: colors.foreground }]}>User Management</Text>
                <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
                  {users.length} registered player & administrative accounts
                </Text>
              </View>

              <Pressable
                onPress={() => setIsUserModalOpen(true)}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="user-plus" size={16} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add User</Text>
              </Pressable>
            </View>

            {/* Users List */}
            <View style={styles.userList}>
              {users.map((u) => {
                const isAdminRole = u.role === "admin";
                const isModRole = u.role === "moderator";
                const isSuspended = u.status === "suspended";

                return (
                  <View
                    key={u.id}
                    style={[
                      styles.userCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: isSuspended ? "#EF444460" : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.userCardTop}>
                      <View
                        style={[
                          styles.userAvatar,
                          {
                            backgroundColor: isAdminRole
                              ? "#008751"
                              : isModRole
                              ? "#3B82F6"
                              : colors.primaryLight,
                          },
                        ]}
                      >
                        <Text style={styles.userAvatarText}>
                          {u.name.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>

                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={styles.userNameRow}>
                          <Text style={[styles.userName, { color: colors.foreground }]}>{u.name}</Text>
                          <View
                            style={[
                              styles.roleBadge,
                              {
                                backgroundColor: isAdminRole
                                  ? "#00875120"
                                  : isModRole
                                  ? "#3B82F620"
                                  : colors.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.roleBadgeText,
                                {
                                  color: isAdminRole
                                    ? "#008751"
                                    : isModRole
                                    ? "#3B82F6"
                                    : colors.mutedForeground,
                                },
                              ]}
                            >
                              {u.role.toUpperCase()}
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{u.email}</Text>
                      </View>
                    </View>

                    {/* Scholar Stats */}
                    <View style={[styles.userStatsRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                      <View style={styles.userStatItem}>
                        <Text style={[styles.userStatValue, { color: colors.foreground }]}>{u.quizzesPlayed}</Text>
                        <Text style={[styles.userStatLabel, { color: colors.mutedForeground }]}>Quizzes</Text>
                      </View>
                      <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />
                      <View style={styles.userStatItem}>
                        <Text style={[styles.userStatValue, { color: colors.primary }]}>{u.accuracy}%</Text>
                        <Text style={[styles.userStatLabel, { color: colors.mutedForeground }]}>Accuracy</Text>
                      </View>
                      <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />
                      <View style={styles.userStatItem}>
                        <Text style={[styles.userStatValue, { color: "#F59E0B" }]}>{u.streak} 🔥</Text>
                        <Text style={[styles.userStatLabel, { color: colors.mutedForeground }]}>Streak</Text>
                      </View>
                    </View>

                    {/* User Actions */}
                    <View style={styles.userActionsRow}>
                      <Pressable
                        onPress={() => {
                          const nextRole =
                            u.role === "player"
                              ? "moderator"
                              : u.role === "moderator"
                              ? "admin"
                              : "player";
                          updateUserRole(u.id, nextRole);
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        }}
                        style={[styles.userActionBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
                      >
                        <Feather name="shield" size={13} color={colors.foreground} />
                        <Text style={[styles.userActionBtnText, { color: colors.foreground }]}>
                          Change Role ({u.role})
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          toggleUserStatus(u.id);
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        }}
                        style={[
                          styles.userActionBtn,
                          {
                            backgroundColor: isSuspended ? "#10B98115" : "#EF444415",
                            borderColor: isSuspended ? "#10B98140" : "#EF444440",
                          },
                        ]}
                      >
                        <Feather
                          name={isSuspended ? "check-circle" : "slash"}
                          size={13}
                          color={isSuspended ? "#10B981" : "#EF4444"}
                        />
                        <Text
                          style={[
                            styles.userActionBtnText,
                            { color: isSuspended ? "#10B981" : "#EF4444" },
                          ]}
                        >
                          {isSuspended ? "Activate" : "Suspend"}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          Alert.alert("Delete User", `Permanently delete account for ${u.name}?`, [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => deleteUserRecord(u.id),
                            },
                          ]);
                        }}
                        style={[styles.userActionMiniBtn, { backgroundColor: "#EF444415" }]}
                      >
                        <Feather name="trash-2" size={14} color="#EF4444" />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ===================== TAB: SETTINGS ===================== */}
        {activeTab === "settings" && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>Game & System Rules</Text>
            <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
              Control live round parameters, timer pace, lifelines, and security.
            </Text>

            {/* Timer Selection */}
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.settingItemHeader}>
                <Feather name="clock" size={18} color={colors.primary} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.settingTitle, { color: colors.foreground }]}>Quiz Timer Duration</Text>
                  <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                    Seconds allowed per question before timeout strikes.
                  </Text>
                </View>
              </View>
              <View style={styles.optionPillRow}>
                {[10, 15, 20, 30].map((sec) => {
                  const active = settings.timerSeconds === sec;
                  return (
                    <Pressable
                      key={sec}
                      onPress={() => updateSettings({ timerSeconds: sec })}
                      style={[
                        styles.optionChoicePill,
                        {
                          backgroundColor: active ? colors.primary : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionChoiceText,
                          { color: active ? "#FFFFFF" : colors.mutedForeground },
                        ]}
                      >
                        {sec}s
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Questions Per Round */}
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.settingItemHeader}>
                <Feather name="list" size={18} color="#3B82F6" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.settingTitle, { color: colors.foreground }]}>Questions Per Quiz Round</Text>
                  <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                    Number of trivia questions delivered per challenge.
                  </Text>
                </View>
              </View>
              <View style={styles.optionPillRow}>
                {[5, 10, 15, 20].map((cnt) => {
                  const active = settings.questionsPerRound === cnt;
                  return (
                    <Pressable
                      key={cnt}
                      onPress={() => updateSettings({ questionsPerRound: cnt })}
                      style={[
                        styles.optionChoicePill,
                        {
                          backgroundColor: active ? "#3B82F6" : colors.background,
                          borderColor: active ? "#3B82F6" : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionChoiceText,
                          { color: active ? "#FFFFFF" : colors.mutedForeground },
                        ]}
                      >
                        {cnt} Questions
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Daily Quest Questions Count */}
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.settingItemHeader}>
                <MaterialCommunityIcons name="calendar-check" size={20} color="#F59E0B" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.settingTitle, { color: colors.foreground }]}>Daily Quest Questions</Text>
                  <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                    Total questions needed to complete daily streak challenge.
                  </Text>
                </View>
              </View>
              <View style={styles.optionPillRow}>
                {[10, 15, 20, 25].map((cnt) => {
                  const active = settings.dailyQuestionsCount === cnt;
                  return (
                    <Pressable
                      key={cnt}
                      onPress={() => updateSettings({ dailyQuestionsCount: cnt })}
                      style={[
                        styles.optionChoicePill,
                        {
                          backgroundColor: active ? "#F59E0B" : colors.background,
                          borderColor: active ? "#F59E0B" : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionChoiceText,
                          { color: active ? "#FFFFFF" : colors.mutedForeground },
                        ]}
                      >
                        {cnt} Qs
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Lifelines Enabled Toggle */}
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.settingToggleRow}>
                <View style={[styles.settingIconWrap, { backgroundColor: "#8B5CF618" }]}>
                  <MaterialCommunityIcons name="magic-staff" size={20} color="#8B5CF6" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.settingTitle, { color: colors.foreground }]}>Game Lifelines (50:50 & Freeze)</Text>
                  <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                    Allow players to eliminate 2 incorrect answers or freeze the countdown timer.
                  </Text>
                </View>
                <Pressable
                  onPress={() => updateSettings({ lifelinesEnabled: !settings.lifelinesEnabled })}
                  style={[
                    styles.toggleSwitch,
                    { backgroundColor: settings.lifelinesEnabled ? colors.primary : colors.muted },
                  ]}
                >
                  <View
                    style={[
                      styles.toggleKnob,
                      { transform: [{ translateX: settings.lifelinesEnabled ? 18 : 2 }] },
                    ]}
                  />
                </Pressable>
              </View>
            </View>

            {/* Offline Mode Allowed */}
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.settingToggleRow}>
                <View style={[styles.settingIconWrap, { backgroundColor: "#10B98118" }]}>
                  <Feather name="wifi" size={18} color="#10B981" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.settingTitle, { color: colors.foreground }]}>Offline Play Permission</Text>
                  <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                    Permit questions cache and offline quiz attempts when internet is disconnected.
                  </Text>
                </View>
                <Pressable
                  onPress={() => updateSettings({ offlineModeAllowed: !settings.offlineModeAllowed })}
                  style={[
                    styles.toggleSwitch,
                    { backgroundColor: settings.offlineModeAllowed ? colors.primary : colors.muted },
                  ]}
                >
                  <View
                    style={[
                      styles.toggleKnob,
                      { transform: [{ translateX: settings.offlineModeAllowed ? 18 : 2 }] },
                    ]}
                  />
                </Pressable>
              </View>
            </View>

            {/* Master Admin PIN Change */}
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.settingItemHeader}>
                <Feather name="key" size={18} color="#008751" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.settingTitle, { color: colors.foreground }]}>Admin Master PIN</Text>
                  <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                    Current PIN: {settings.adminPin}. Update to any 4-digit numeric code.
                  </Text>
                </View>
              </View>

              <View style={styles.pinChangeRow}>
                <TextInput
                  style={[styles.pinChangeInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                  placeholder="New 4-digit PIN"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  maxLength={4}
                  value={newPinCode}
                  onChangeText={setNewPinCode}
                />
                <Pressable
                  onPress={async () => {
                    if (newPinCode.length !== 4) {
                      Alert.alert("Invalid PIN", "PIN must be exactly 4 digits.");
                      return;
                    }
                    await updateSettings({ adminPin: newPinCode });
                    setNewPinCode("");
                    Alert.alert("PIN Updated", "Admin security PIN changed successfully.");
                  }}
                  style={[styles.pinChangeBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.pinChangeBtnText}>Update PIN</Text>
                </Pressable>
              </View>
            </View>

            {/* Danger Zone */}
            <Text style={[styles.sectionHeading, { color: "#EF4444", marginTop: 24 }]}>Danger Zone</Text>
            <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: "#EF444440" }]}>
              <Pressable
                onPress={() => {
                  Alert.alert(
                    "Reset Questions",
                    "Reset all trivia questions back to initial factory Nigerian curriculum set?",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Reset Everything",
                        style: "destructive",
                        onPress: async () => {
                          await resetQuestionsToDefault();
                          Alert.alert("Reset Completed", "Questions restored to default.");
                        },
                      },
                    ]
                  );
                }}
                style={styles.dangerActionBtn}
              >
                <Feather name="refresh-cw" size={16} color="#EF4444" />
                <Text style={styles.dangerActionText}>Reset Questions to Factory Default</Text>
              </Pressable>

              <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 10 }]} />

              <Pressable
                onPress={() => {
                  Alert.alert("Reset Settings", "Reset all game configuration back to default values?", [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Reset Settings",
                      style: "destructive",
                      onPress: async () => {
                        await resetSettings();
                        Alert.alert("Reset Completed", "Settings restored to defaults.");
                      },
                    },
                  ]);
                }}
                style={styles.dangerActionBtn}
              >
                <Feather name="rotate-ccw" size={16} color="#EF4444" />
                <Text style={styles.dangerActionText}>Reset Game Settings to Defaults</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ===================== QUESTION ADD / EDIT MODAL ===================== */}
      <Modal visible={isQuestionModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {editingQuestion ? "Edit Trivia Question" : "Create New Question"}
              </Text>
              <Pressable onPress={() => setIsQuestionModalOpen(false)}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
              {/* Question Text */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>QUESTION</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="e.g. Which Nigerian city is famously known as the Coal City?"
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                value={qFormQuestion}
                onChangeText={setQFormQuestion}
              />

              {/* Category Picker */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>CATEGORY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalPillScroll}>
                {categories.map((c) => {
                  const active = qFormCategory === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setQFormCategory(c.id)}
                      style={[
                        styles.catChoicePill,
                        {
                          backgroundColor: active ? colors.primary : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.catChoiceText, { color: active ? "#FFF" : colors.mutedForeground }]}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Difficulty Picker */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>DIFFICULTY</Text>
              <View style={styles.diffModalRow}>
                {(["easy", "medium", "hard"] as const).map((d) => {
                  const active = qFormDifficulty === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setQFormDifficulty(d)}
                      style={[
                        styles.diffChoiceBtn,
                        {
                          backgroundColor: active ? colors.primaryLight : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.diffChoiceText,
                          { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize" },
                        ]}
                      >
                        {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* 4 Multiple Choice Options */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>
                MULTIPLE CHOICE OPTIONS (Tap radio to mark correct answer)
              </Text>
              {[0, 1, 2, 3].map((optIdx) => {
                const isCorrect = qFormCorrectIndex === optIdx;
                const letter = ["A", "B", "C", "D"][optIdx];
                return (
                  <View key={optIdx} style={styles.optionInputRow}>
                    <Pressable
                      onPress={() => setQFormCorrectIndex(optIdx)}
                      style={[
                        styles.correctRadioBtn,
                        {
                          backgroundColor: isCorrect ? "#008751" : colors.background,
                          borderColor: isCorrect ? "#008751" : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.correctRadioLetter, { color: isCorrect ? "#FFFFFF" : colors.mutedForeground }]}>
                        {letter}
                      </Text>
                    </Pressable>
                    <TextInput
                      style={[
                        styles.optionInput,
                        {
                          backgroundColor: colors.background,
                          borderColor: isCorrect ? "#008751" : colors.border,
                          color: colors.foreground,
                        },
                      ]}
                      placeholder={`Option ${letter}`}
                      placeholderTextColor={colors.mutedForeground}
                      value={qFormOptions[optIdx]}
                      onChangeText={(val) => {
                        const next = [...qFormOptions] as [string, string, string, string];
                        next[optIdx] = val;
                        setQFormOptions(next);
                      }}
                    />
                  </View>
                );
              })}

              {/* Trivia Explanation */}
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>TRIVIA EXPLANATION / FUN FACT</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="e.g. Enugu earned the nickname 'Coal City' after coal was discovered at Udi ridge in 1909..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                value={qFormExplanation}
                onChangeText={setQFormExplanation}
              />

              <Pressable
                onPress={handleSaveQuestion}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.modalSubmitText}>
                  {editingQuestion ? "Update Question" : "Save Question"}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ===================== CATEGORY EDIT MODAL ===================== */}
      <Modal visible={!!editingCategory} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Category Details</Text>
              <Pressable onPress={() => setEditingCategory(null)}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={styles.modalBodyPadding}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>CATEGORY LABEL</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                value={catEditLabel}
                onChangeText={setCatEditLabel}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>DESCRIPTION</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                value={catEditDescription}
                onChangeText={setCatEditDescription}
                multiline
                numberOfLines={3}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>THEME ACCENT HEX COLOR</Text>
              <View style={styles.colorRow}>
                <View style={[styles.colorPreview, { backgroundColor: catEditColor || "#008751" }]} />
                <TextInput
                  style={[styles.textInput, { flex: 1, backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                  value={catEditColor}
                  onChangeText={setCatEditColor}
                  placeholder="#008751"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>

              <Pressable
                onPress={handleSaveCategory}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary, marginTop: 20 }]}
              >
                <Text style={styles.modalSubmitText}>Save Category</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== USER ADD MODAL ===================== */}
      <Modal visible={isUserModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Account</Text>
              <Pressable onPress={() => setIsUserModalOpen(false)}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={styles.modalBodyPadding}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>FULL NAME</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="e.g. Amina Bello"
                placeholderTextColor={colors.mutedForeground}
                value={newUserName}
                onChangeText={setNewUserName}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>EMAIL ADDRESS</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="amina@example.com"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                value={newUserEmail}
                onChangeText={setNewUserEmail}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>ASSIGN ROLE</Text>
              <View style={styles.roleChoiceRow}>
                {(["player", "moderator", "admin"] as const).map((r) => {
                  const active = newUserRole === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setNewUserRole(r)}
                      style={[
                        styles.roleChoiceBtn,
                        {
                          backgroundColor: active ? colors.primaryLight : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleChoiceText,
                          { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize" },
                        ]}
                      >
                        {r}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={handleSaveUser}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary, marginTop: 24 }]}
              >
                <Text style={styles.modalSubmitText}>Register Account</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // PIN Gate Screen
  gateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  gateCard: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
  },
  gateIconBadge: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  gateTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
    textAlign: "center",
  },
  gateSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  pinDotsRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  pinDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  pinErrorText: {
    color: "#EF4444",
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 12,
  },
  keypadGrid: {
    width: "100%",
    maxWidth: 280,
    gap: 10,
    marginVertical: 14,
  },
  keypadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  keypadKey: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  keypadKeyText: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
  },
  quickUnlockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    marginTop: 16,
  },
  quickUnlockText: {
    color: "#008751",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  gateBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 20,
    padding: 8,
  },
  gateBackText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },

  // Main Dashboard
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  adminStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#10B981",
  },
  adminStatusLabel: {
    color: "#10B981",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  lockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  lockBtnText: {
    color: "#EF4444",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  // Tab Bar
  tabsScrollWrap: {
    borderBottomWidth: 1,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabPillText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  contentContainer: {
    padding: 16,
  },
  sectionWrap: {
    gap: 16,
  },

  // KPI Overview
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    minWidth: "46%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  kpiIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  kpiLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sectionHeading: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginTop: 8,
  },
  sectionSubheading: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -8,
  },

  actionCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  actionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBody: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  actionDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  divider: {
    height: 1,
  },
  statusBanner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  statusBannerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  statusBannerTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  statusBannerDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
    lineHeight: 18,
  },

  // Questions Section
  questionActionBar: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  addBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  filterScroll: {
    marginVertical: 4,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  filterPillText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  diffFilterRow: {
    flexDirection: "row",
    gap: 8,
  },
  diffFilterBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  diffFilterText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  questionList: {
    gap: 12,
    marginTop: 6,
  },
  questionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  qCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  qTags: {
    flexDirection: "row",
    gap: 6,
  },
  catTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  diffTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  diffTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  qActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionMiniBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  qText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
  },
  qOptionsGrid: {
    gap: 6,
  },
  qOptionPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  qOptionLabel: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  qOptionText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  qExpBox: {
    flexDirection: "row",
    gap: 6,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  qExpText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 32,
    alignItems: "center",
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },

  // Categories Section
  catGrid: {
    gap: 12,
  },
  categoryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  catCardTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  catColorBar: {
    width: 6,
    height: 44,
    borderRadius: 3,
  },
  catTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  catTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  catStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catStatusText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  catDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  catCardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  catCountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  catCountText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  catBtnGroup: {
    flexDirection: "row",
    gap: 8,
  },
  catActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  catActionText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  catToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  catToggleText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  // Users Section
  userTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userList: {
    gap: 12,
  },
  userCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  userCardTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userName: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  userEmail: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  userStatsRow: {
    flexDirection: "row",
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: "center",
  },
  userStatItem: {
    flex: 1,
    alignItems: "center",
  },
  userStatValue: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  userStatLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  verticalDivider: {
    width: 1,
    height: 20,
  },
  userActionsRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  userActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  userActionBtnText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  userActionMiniBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  // Settings Section
  settingsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  settingItemHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  settingTitle: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  settingDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  optionPillRow: {
    flexDirection: "row",
    gap: 8,
  },
  optionChoicePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  optionChoiceText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  settingToggleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  settingIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleSwitch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
  },
  toggleKnob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
  },
  pinChangeRow: {
    flexDirection: "row",
    gap: 10,
  },
  pinChangeInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  pinChangeBtn: {
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  pinChangeBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  dangerActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  dangerActionText: {
    color: "#EF4444",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: "88%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  modalScroll: {
    padding: 20,
  },
  modalBodyPadding: {
    padding: 20,
  },
  inputLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 14,
  },
  textInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  textArea: {
    minHeight: 70,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlignVertical: "top",
  },
  modalPillScroll: {
    flexDirection: "row",
  },
  catChoicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  catChoiceText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  diffModalRow: {
    flexDirection: "row",
    gap: 8,
  },
  diffChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  diffChoiceText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  optionInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginBottom: 8,
  },
  correctRadioBtn: {
    width: 36,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  correctRadioLetter: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  optionInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  modalSubmitBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 24,
  },
  modalSubmitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  colorRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  colorPreview: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  roleChoiceRow: {
    flexDirection: "row",
    gap: 8,
  },
  roleChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  roleChoiceText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
