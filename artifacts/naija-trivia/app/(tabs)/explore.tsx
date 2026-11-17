import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAdmin } from "@/context/AdminContext";
import { useTheme } from "@/context/ThemeContext";
import { CATEGORIES, Category, Difficulty } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";

const TOPICS_DATA: Record<Category, { title: string; desc: string; count: number }[]> = {
  history: [
    { title: "Pre-Colonial Kingdoms", desc: "Benin, Oyo, Kanem-Bornu & Sokoto Caliphate", count: 24 },
    { title: "Colonial Era & Amalgamation", desc: "1914 Lord Lugard treaty & British administration", count: 18 },
    { title: "Independence & Republics", desc: "1960 Independence, First & Second Republics", count: 32 },
    { title: "Military & Civilian Eras", desc: "1966 coups, Civil War, Return to Democracy 1999", count: 26 },
  ],
  geography: [
    { title: "States & Capitals", desc: "36 States, capitals, state slogans and creation dates", count: 36 },
    { title: "Rivers, Lakes & Mountains", desc: "River Niger, Benue, Chappal Waddi & Zuma Rock", count: 22 },
    { title: "Geopolitical Zones", desc: "North-West, North-East, North-Central, SW, SE, SS", count: 20 },
    { title: "Natural Resources & Vegetation", desc: "Oil in Niger Delta, coal in Enugu, Sahel & Rainforest", count: 25 },
  ],
  "current-affairs": [
    { title: "Government & Constitution", desc: "Presidency, National Assembly, Supreme Court & 1999 Constitution", count: 28 },
    { title: "National Symbols & Heritage", desc: "National Anthem, Pledge, Coat of Arms & Currency", count: 20 },
    { title: "Nigerian Economy & Sectors", desc: "CBN, banking, agriculture, technology & Nollywood", count: 24 },
    { title: "Sports & Global Achievements", desc: "Super Eagles, Olympic champions & Grammy laureates", count: 28 },
  ],
};

export default function ExploreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const isWeb = Platform.OS === "web";
  const { categories, questions } = useAdmin();

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
    if (Platform.OS === "android") {
      (RNStatusBar as any).setBackgroundColor?.("transparent", true);
      (RNStatusBar as any).setTranslucent?.(true);
    }
  }, [isDark]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState<Category | "all">("all");
  const [selectedDiff, setSelectedDiff] = useState<Difficulty | "all">("all");

  // Quiz Setup Modal State
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [setupCat, setSetupCat] = useState<Category>("history");
  const [setupTopic, setSetupTopic] = useState<string | null>(null);
  const [setupDiff, setSetupDiff] = useState<Difficulty | "mixed">("mixed");
  const [setupCount, setSetupCount] = useState<number>(10);
  const [setupMode, setSetupMode] = useState<"timed" | "practice">("timed");

  const openSetupForCategory = (catId: Category) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSetupCat(catId);
    setSetupTopic(null);
    setIsSetupOpen(true);
  };

  const openSetupForTopic = (catId: Category, topicTitle: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSetupCat(catId);
    setSetupTopic(topicTitle);
    setIsSetupOpen(true);
  };

  const handleStartConfiguredQuiz = () => {
    soundEffects.playTalkingDrum(1.1);
    setIsSetupOpen(false);
    router.push({
      pathname: "/quiz",
      params: {
        category: setupCat,
        difficulty: setupDiff,
        count: String(setupCount),
        mode: setupMode,
      },
    });
  };

  const activeCategories = useMemo(() => {
    return categories.filter((c) => c.active);
  }, [categories]);

  const filteredTopics = useMemo(() => {
    const list: { category: Category; title: string; desc: string; count: number }[] = [];
    (Object.keys(TOPICS_DATA) as Category[]).forEach((cat) => {
      if (selectedCat !== "all" && selectedCat !== cat) return;
      TOPICS_DATA[cat].forEach((topic) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matches =
            topic.title.toLowerCase().includes(q) ||
            topic.desc.toLowerCase().includes(q) ||
            cat.toLowerCase().includes(q);
          if (!matches) return;
        }
        list.push({ ...topic, category: cat });
      });
    });
    return list;
  }, [selectedCat, searchQuery]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      {/* Search Header */}
      <View style={[styles.header, { paddingTop: isWeb ? 12 : Math.max(insets.top, 6) + 4, borderBottomColor: colors.border }]}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={[styles.superTitle, { color: colors.primary }]}>EDUCATIONAL CATALOG</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>Explore Nigeria</Text>
          </View>
          <View style={[styles.badgePill, { backgroundColor: colors.primaryLight }]}>
            <Text style={[styles.badgePillText, { color: colors.primary }]}>
              {questions.length}+ Questions
            </Text>
          </View>
        </View>

        {/* Search Input */}
        <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="search" size={18} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="Search topics, kingdoms, landmarks, capitals..."
            placeholderTextColor={colors.mutedForeground}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")}>
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
      >
        {/* Category Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedCat("all");
            }}
            style={[
              styles.catPill,
              {
                backgroundColor: selectedCat === "all" ? colors.primary : colors.card,
                borderColor: selectedCat === "all" ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={[styles.catPillText, { color: selectedCat === "all" ? "#FFF" : colors.mutedForeground }]}>
              All Topics
            </Text>
          </Pressable>
          {activeCategories.map((c) => {
            const active = selectedCat === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSelectedCat(c.id);
                }}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.catPillText, { color: active ? "#FFF" : colors.mutedForeground }]}>
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Major Subject Modules */}
        {selectedCat === "all" && !searchQuery.trim() && (
          <View style={styles.modulesSection}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>Major Subject Modules</Text>
            <View style={styles.moduleCardsCol}>
              {activeCategories.map((catMeta) => {
                const info = CATEGORIES[catMeta.id] ?? CATEGORIES.history;
                const count = questions.filter((q) => q.category === catMeta.id).length;
                return (
                  <Pressable
                    key={catMeta.id}
                    onPress={() => openSetupForCategory(catMeta.id)}
                    style={({ pressed }) => [
                      styles.moduleCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        transform: [{ scale: pressed ? 0.985 : 1 }],
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={[catMeta.color + "25", "transparent"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.moduleGradient}
                    >
                      <View style={styles.moduleLeft}>
                        <View style={[styles.moduleIconBox, { backgroundColor: catMeta.color }]}>
                          <Feather name={info.icon as any} size={22} color="#FFFFFF" />
                        </View>
                        <View style={styles.moduleInfo}>
                          <Text style={[styles.moduleTitle, { color: colors.foreground }]}>{catMeta.label}</Text>
                          <Text style={[styles.moduleDesc, { color: colors.mutedForeground }]}>{catMeta.description}</Text>
                          <View style={styles.moduleMetaRow}>
                            <Text style={[styles.moduleCount, { color: catMeta.color }]}>
                              {count} questions
                            </Text>
                            <Text style={[styles.dotSep, { color: colors.border }]}>•</Text>
                            <Text style={[styles.modulePill, { color: colors.mutedForeground }]}>
                              Interactive Quiz
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View style={[styles.arrowCircle, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Feather name="arrow-right" size={16} color={colors.foreground} />
                      </View>
                    </LinearGradient>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* Interactive Topic Breakdown */}
        <View style={styles.topicsSection}>
          <View style={styles.topicsHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
              {selectedCat === "all" ? "Curriculum Topic Breakdown" : `${CATEGORIES[selectedCat]?.label} Topics`}
            </Text>
            <Text style={[styles.resultsCount, { color: colors.mutedForeground }]}>
              {filteredTopics.length} topics
            </Text>
          </View>

          <View style={styles.topicsList}>
            {filteredTopics.map((topic, i) => {
              const catColor = CATEGORIES[topic.category]?.color ?? colors.primary;
              return (
                <Pressable
                  key={i}
                  onPress={() => openSetupForTopic(topic.category, topic.title)}
                  style={({ pressed }) => [
                    styles.topicCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      transform: [{ scale: pressed ? 0.99 : 1 }],
                    },
                  ]}
                >
                  <View style={[styles.topicLeftBar, { backgroundColor: catColor }]} />
                  <View style={styles.topicBody}>
                    <Text style={[styles.topicTitle, { color: colors.foreground }]}>{topic.title}</Text>
                    <Text style={[styles.topicDesc, { color: colors.mutedForeground }]}>{topic.desc}</Text>
                    <View style={styles.topicBottomRow}>
                      <View style={[styles.catBadge, { backgroundColor: catColor + "18" }]}>
                        <Text style={[styles.catBadgeText, { color: catColor }]}>
                          {CATEGORIES[topic.category]?.label ?? topic.category}
                        </Text>
                      </View>
                      <Text style={[styles.topicQCount, { color: colors.mutedForeground }]}>
                        {topic.count} practice questions
                      </Text>
                    </View>
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Quiz Setup Modal */}
      <Modal visible={isSetupOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.setupOverlay}>
          <View style={[styles.setupCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Header */}
            <View style={styles.setupHeader}>
              <View>
                <Text style={[styles.setupTitle, { color: colors.foreground }]}>Configure Quiz</Text>
                <Text style={[styles.setupSub, { color: colors.mutedForeground }]}>
                  {setupTopic ? `${setupTopic} (${CATEGORIES[setupCat]?.label})` : CATEGORIES[setupCat]?.label}
                </Text>
              </View>
              <Pressable
                onPress={() => setIsSetupOpen(false)}
                hitSlop={12}
                style={[styles.closeSetupBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <Feather name="x" size={18} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              {/* Quiz Mode Selector */}
              <Text style={[styles.setupSectionLabel, { color: colors.mutedForeground }]}>QUIZ MODE</Text>
              <View style={styles.modeRow}>
                <Pressable
                  onPress={() => {
                    soundEffects.playTick();
                    setSetupMode("timed");
                  }}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor: setupMode === "timed" ? colors.primary + "18" : colors.background,
                      borderColor: setupMode === "timed" ? colors.primary : colors.border,
                      borderWidth: setupMode === "timed" ? 2 : 1,
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Feather name="clock" size={16} color={setupMode === "timed" ? colors.primary : colors.mutedForeground} />
                    <Text style={[styles.modeCardTitle, { color: setupMode === "timed" ? colors.primary : colors.foreground }]}>
                      Timed Challenge
                    </Text>
                  </View>
                  <Text style={[styles.modeCardDesc, { color: colors.mutedForeground }]}>
                    15s timer per question, streak multipliers & verified leaderboard ranking.
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    soundEffects.playTick();
                    setSetupMode("practice");
                  }}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor: setupMode === "practice" ? "#3B82F618" : colors.background,
                      borderColor: setupMode === "practice" ? "#3B82F6" : colors.border,
                      borderWidth: setupMode === "practice" ? 2 : 1,
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Feather name="book-open" size={16} color={setupMode === "practice" ? "#3B82F6" : colors.mutedForeground} />
                    <Text style={[styles.modeCardTitle, { color: setupMode === "practice" ? "#3B82F6" : colors.foreground }]}>
                      Practice Mode
                    </Text>
                  </View>
                  <Text style={[styles.modeCardDesc, { color: colors.mutedForeground }]}>
                    Untimed exploration with immediate cultural explanations on every answer.
                  </Text>
                </Pressable>
              </View>

              {/* Difficulty Selector */}
              <Text style={[styles.setupSectionLabel, { color: colors.mutedForeground, marginTop: 14 }]}>DIFFICULTY TIER</Text>
              <View style={styles.pillsRow}>
                {(["mixed", "easy", "medium", "hard"] as const).map((d) => {
                  const active = setupDiff === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => {
                        soundEffects.playTick();
                        setSetupDiff(d);
                      }}
                      style={[
                        styles.setupPill,
                        {
                          backgroundColor: active ? colors.primary : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.setupPillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                        {d.charAt(0).toUpperCase() + d.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Question Count Selector */}
              <Text style={[styles.setupSectionLabel, { color: colors.mutedForeground, marginTop: 14 }]}>QUESTION COUNT</Text>
              <View style={styles.pillsRow}>
                {[5, 10, 15, 20].map((num) => {
                  const active = setupCount === num;
                  return (
                    <Pressable
                      key={num}
                      onPress={() => {
                        soundEffects.playTick();
                        setSetupCount(num);
                      }}
                      style={[
                        styles.setupPill,
                        {
                          backgroundColor: active ? colors.primary : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.setupPillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                        {num} Qs
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {/* Start Button */}
            <Pressable onPress={handleStartConfiguredQuiz} style={{ marginTop: 16 }}>
              <LinearGradient
                colors={["#145C3A", "#238451"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.setupStartBtn}
              >
                <Feather name="play" size={18} color="#FFFFFF" />
                <Text style={styles.setupStartBtnText}>Start Quiz Challenge</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  superTitle: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginTop: 2,
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  badgePillText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 20,
  },
  catScroll: {
    flexDirection: "row",
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginRight: 8,
  },
  catPillText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  modulesSection: {
    gap: 12,
  },
  sectionHeading: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  moduleCardsCol: {
    gap: 12,
  },
  moduleCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  moduleGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  moduleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  moduleIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  moduleInfo: {
    flex: 1,
  },
  moduleTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  moduleDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  moduleMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  moduleCount: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  dotSep: {
    fontSize: 12,
  },
  modulePill: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  arrowCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  topicsSection: {
    gap: 12,
  },
  topicsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resultsCount: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  topicsList: {
    gap: 10,
  },
  topicCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    overflow: "hidden",
  },
  topicLeftBar: {
    width: 4,
    height: 40,
    borderRadius: 2,
  },
  topicBody: {
    flex: 1,
  },
  topicTitle: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  topicDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  topicBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  catBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  topicQCount: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },

  /* Quiz Setup Modal */
  setupOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  setupCard: {
    width: "100%",
    maxHeight: "84%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 22,
    paddingBottom: 32,
  },
  setupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150, 150, 150, 0.2)",
  },
  setupTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  setupSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  closeSetupBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  setupSectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 6,
  },
  modeCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  modeCardTitle: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  modeCardDesc: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    lineHeight: 15,
  },
  pillsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    marginBottom: 6,
  },
  setupPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  setupPillText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  setupStartBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: 16,
    gap: 10,
  },
  setupStartBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
});
