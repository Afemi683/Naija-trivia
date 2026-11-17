import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import { CATEGORIES, Category } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";

export default function ResultsScreen() {
  const params = useLocalSearchParams<{
    category: Category;
    score: string;
    totalQuestions: string;
    streak: string;
    timeMs: string;
    finalScore: string;
  }>();

  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const { addEntry } = useGame();
  const saved = useRef(false);
  const isWeb = Platform.OS === "web";

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
    if (Platform.OS === "android") {
      (RNStatusBar as any).setBackgroundColor?.("transparent", true);
      (RNStatusBar as any).setTranslucent?.(true);
    }
  }, [isDark]);

  const category = (params.category ?? "history") as Category;
  const score = parseInt(params.score ?? params.finalScore ?? "0", 10);
  const totalQuestions = parseInt(params.totalQuestions ?? "10", 10);
  const streak = parseInt(params.streak ?? "0", 10);
  const timeMs = parseInt(params.timeMs ?? "0", 10);
  const percentage = Math.round((score / totalQuestions) * 100);

  // Animated Counting Score
  const [displayScore, setDisplayScore] = useState(0);

  // Question Answer Review State
  const [reviewItems, setReviewItems] = useState<
    Array<{
      question: string;
      options: [string, string, string, string];
      selectedIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      explanation?: string;
    }>
  >([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);

  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Load last quiz review records
    AsyncStorage.getItem("naija_trivia_last_quiz_review").then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setReviewItems(parsed);
          }
        } catch {}
      }
    });

    if (!saved.current) {
      saved.current = true;
      addEntry({ category, score, totalQuestions, streak, date: new Date().toISOString(), timeMs });
    }

    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 70, friction: 8 }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: true }),
    ]).start();

    // Sound effect & haptics based on performance
    if (percentage >= 70) {
      soundEffects.playStreakFanfare();
    } else {
      soundEffects.playTalkingDrum(1);
    }

    // Number roll-up effect
    let count = 0;
    const interval = setInterval(() => {
      count += 1;
      if (count <= score) {
        setDisplayScore(count);
        soundEffects.playTick();
      } else {
        clearInterval(interval);
      }
    }, 70);

    return () => clearInterval(interval);
  }, []);

  const info = CATEGORIES[category] ?? CATEGORIES.history;
  const timeSec = Math.round(timeMs / 1000);
  const topPad = isWeb ? 12 : Math.max(insets.top, 6);
  const botPad = isWeb ? 24 : insets.bottom;

  const grade =
    percentage === 100
      ? { title: "Oga At The Top! 👑", subtitle: "Flawless score! Pure Naija genius.", color: "#F59E0B" }
      : percentage >= 80
      ? { title: "Naija Whiz! ⭐", subtitle: "Superb mastery of Nigerian trivia!", color: colors.primary }
      : percentage >= 60
      ? { title: "Sharp Guy! 👍", subtitle: "Solid performance, well done!", color: colors.accent }
      : percentage >= 40
      ? { title: "Keep Learning! 📚", subtitle: "Good effort! Practice makes master.", color: "#8B5CF6" }
      : { title: "No Shaking! 🔄", subtitle: "Every champion started as a beginner.", color: colors.wrong };

  const handleShare = async () => {
    try {
      soundEffects.playPowerup();
      await Share.share({
        message: `🇳🇬 Naija Quiz Whiz: I just scored ${score}/${totalQuestions} (${percentage}%) in the ${info.label} trivia challenge with a ${streak}x streak! Can you beat my score?`,
      });
    } catch (e) {}
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 4, paddingBottom: botPad + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Thematic Banner Header */}
        <Animated.View style={[styles.heroBannerWrap, { opacity: fadeAnim }]}>
          <Image
            source={info.banner}
            style={styles.heroBannerImage}
            contentFit="cover"
            transition={300}
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.6)", "rgba(0,0,0,0.9)"]}
            style={styles.heroBannerGradient}
          />
          <View style={[styles.catBadge, { backgroundColor: info.color }]}>
            <Feather name={info.icon as any} size={13} color="#FFFFFF" />
            <Text style={styles.catBadgeText}>{info.label.toUpperCase()} QUIZ COMPLETED</Text>
          </View>
        </Animated.View>

        {/* Circular Score Hero */}
        <Animated.View
          style={[
            styles.scoreCircle,
            {
              borderColor: grade.color,
              backgroundColor: colors.card,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <Text style={[styles.scoreMain, { color: colors.foreground }]}>{displayScore}</Text>
          <Text style={[styles.scoreDenom, { color: colors.mutedForeground }]}>out of {totalQuestions}</Text>
          <View style={[styles.percentPill, { backgroundColor: grade.color + "20" }]}>
            <Text style={[styles.percentText, { color: grade.color }]}>{percentage}%</Text>
          </View>
        </Animated.View>

        {/* Grade Title & Subtitle */}
        <Animated.View style={[styles.gradeHeader, { opacity: fadeAnim }]}>
          <Text style={[styles.gradeTitle, { color: colors.foreground }]}>{grade.title}</Text>
          <Text style={[styles.gradeSubtitle, { color: colors.mutedForeground }]}>{grade.subtitle}</Text>
        </Animated.View>

        {/* Gaming Achievements Unlocked */}
        <Animated.View style={[styles.medalsRow, { opacity: fadeAnim }]}>
          {streak >= 3 && (
            <View style={[styles.medalPill, { backgroundColor: colors.accentLight }]}>
              <MaterialCommunityIcons name="fire" size={15} color="#F59E0B" />
              <Text style={[styles.medalText, { color: "#F59E0B" }]}>Streak Master</Text>
            </View>
          )}
          {percentage >= 80 && (
            <View style={[styles.medalPill, { backgroundColor: colors.primaryLight }]}>
              <Feather name="target" size={14} color={colors.primary} />
              <Text style={[styles.medalText, { color: colors.primary }]}>Sharpshooter</Text>
            </View>
          )}
          {timeSec < 60 && (
            <View style={[styles.medalPill, { backgroundColor: "#8B5CF620" }]}>
              <Feather name="zap" size={14} color="#8B5CF6" />
              <Text style={[styles.medalText, { color: "#8B5CF6" }]}>Speed Demon</Text>
            </View>
          )}
        </Animated.View>

        {/* 2x2 Performance Matrix */}
        <Animated.View style={[styles.statsGrid, { opacity: fadeAnim }]}>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIconWrap, { backgroundColor: "#8B5CF618" }]}>
              <MaterialCommunityIcons name="fire" size={20} color="#8B5CF6" />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.foreground }]}>{streak}x</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Best Streak</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIconWrap, { backgroundColor: colors.accentLight }]}>
              <Feather name="clock" size={18} color={colors.accent} />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.foreground }]}>{timeSec}s</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Time Taken</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIconWrap, { backgroundColor: colors.correctLight }]}>
              <Feather name="check" size={18} color={colors.correct} />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.correct }]}>{score}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Correct</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIconWrap, { backgroundColor: colors.wrongLight }]}>
              <Feather name="x" size={18} color={colors.wrong} />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.wrong }]}>{totalQuestions - score}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Incorrect</Text>
          </View>
        </Animated.View>

        {/* Primary Action Buttons */}
        <Animated.View style={[styles.actions, { opacity: fadeAnim }]}>
          <Pressable
            onPress={() => {
              soundEffects.playTalkingDrum(1.1);
              router.replace({ pathname: "/quiz", params: { category } });
            }}
          >
            <LinearGradient
              colors={["#145C3A", "#238451"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtn}
            >
              <Feather name="refresh-cw" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Play Again</Text>
            </LinearGradient>
          </Pressable>

          {/* Review Answers Button */}
          {reviewItems.length > 0 && (
            <Pressable
              onPress={() => {
                soundEffects.playTick();
                setReviewIndex(0);
                setIsReviewModalOpen(true);
              }}
              style={[
                styles.reviewBtn,
                { backgroundColor: colors.card, borderColor: colors.primary },
              ]}
            >
              <Feather name="book-open" size={18} color={colors.primary} />
              <Text style={[styles.reviewBtnText, { color: colors.primary }]}>
                Review Answers ({reviewItems.length})
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={handleShare}
            style={[styles.shareBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="share-2" size={18} color={colors.primary} />
            <Text style={[styles.shareBtnText, { color: colors.primary }]}>Share Score</Text>
          </Pressable>

          <View style={styles.secondaryActionRow}>
            <Pressable
              onPress={() => {
                soundEffects.playTick();
                router.push("/leaderboard");
              }}
              style={[
                styles.secondaryBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons name="trophy-outline" size={18} color={colors.accent} />
              <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Leaderboard</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                soundEffects.playTick();
                router.replace("/");
              }}
              style={[
                styles.secondaryBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Feather name="home" size={18} color={colors.foreground} />
              <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Home</Text>
            </Pressable>
          </View>
        </Animated.View>
      </ScrollView>

      {/* Answer Review Modal */}
      <Modal visible={isReviewModalOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.reviewModalOverlay}>
          <View style={[styles.reviewModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Header */}
            <View style={styles.reviewModalHeader}>
              <View>
                <Text style={[styles.reviewModalTitle, { color: colors.foreground }]}>
                  Answer Review
                </Text>
                <Text style={[styles.reviewModalSub, { color: colors.mutedForeground }]}>
                  Question {reviewIndex + 1} of {reviewItems.length}
                </Text>
              </View>
              <Pressable
                onPress={() => setIsReviewModalOpen(false)}
                hitSlop={12}
                style={[styles.closeReviewBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <Feather name="x" size={18} color={colors.foreground} />
              </Pressable>
            </View>

            {/* Question Details */}
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              {reviewItems[reviewIndex] && (
                <View style={{ gap: 14 }}>
                  {/* Status Badge */}
                  <View
                    style={[
                      styles.reviewStatusBadge,
                      {
                        backgroundColor: reviewItems[reviewIndex].isCorrect ? "#10B98118" : "#EF444418",
                        borderColor: reviewItems[reviewIndex].isCorrect ? "#10B98140" : "#EF444440",
                      },
                    ]}
                  >
                    <Feather
                      name={reviewItems[reviewIndex].isCorrect ? "check-circle" : "x-circle"}
                      size={15}
                      color={reviewItems[reviewIndex].isCorrect ? "#10B981" : "#EF4444"}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: "Inter_700Bold",
                        color: reviewItems[reviewIndex].isCorrect ? "#10B981" : "#EF4444",
                      }}
                    >
                      {reviewItems[reviewIndex].isCorrect ? "You Answered Correctly (+10 XP)" : "Incorrect Response"}
                    </Text>
                  </View>

                  {/* Question Text */}
                  <Text style={[styles.reviewQText, { color: colors.foreground }]}>
                    {reviewItems[reviewIndex].question}
                  </Text>

                  {/* Options List */}
                  <View style={{ gap: 8 }}>
                    {reviewItems[reviewIndex].options.map((opt, optIdx) => {
                      const isChosen = reviewItems[reviewIndex].selectedIndex === optIdx;
                      const isAnswer = reviewItems[reviewIndex].correctIndex === optIdx;
                      let bg = colors.background;
                      let border = colors.border;
                      let txtColor = colors.foreground;

                      if (isAnswer) {
                        bg = "#10B98118";
                        border = "#10B981";
                        txtColor = "#10B981";
                      } else if (isChosen && !isAnswer) {
                        bg = "#EF444418";
                        border = "#EF4444";
                        txtColor = "#EF4444";
                      }

                      return (
                        <View
                          key={optIdx}
                          style={[
                            styles.reviewOptionRow,
                            { backgroundColor: bg, borderColor: border, borderWidth: isAnswer || isChosen ? 1.5 : 1 },
                          ]}
                        >
                          <Text style={{ fontWeight: "700", marginRight: 8, color: txtColor }}>
                            {["A", "B", "C", "D"][optIdx]}.
                          </Text>
                          <Text style={{ flex: 1, fontSize: 14, color: txtColor, fontFamily: "Inter_500Medium" }}>
                            {opt}
                          </Text>
                          {isAnswer && <Feather name="check" size={16} color="#10B981" />}
                          {isChosen && !isAnswer && <Feather name="x" size={16} color="#EF4444" />}
                        </View>
                      );
                    })}
                  </View>

                  {/* Educational Explanation Box */}
                  {reviewItems[reviewIndex].explanation && (
                    <View style={[styles.reviewExpBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <MaterialCommunityIcons name="lightbulb-on-outline" size={16} color="#F59E0B" />
                        <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#F59E0B", letterSpacing: 0.5 }}>
                          EXPLANATION & BACKGROUND
                        </Text>
                      </View>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 19 }}>
                        {reviewItems[reviewIndex].explanation}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            {/* Stepper Footer */}
            <View style={[styles.reviewModalFooter, { borderTopColor: colors.border }]}>
              <Pressable
                onPress={() => setReviewIndex((i) => Math.max(0, i - 1))}
                disabled={reviewIndex === 0}
                style={[
                  styles.reviewStepBtn,
                  { backgroundColor: colors.background, opacity: reviewIndex === 0 ? 0.35 : 1 },
                ]}
              >
                <Feather name="chevron-left" size={18} color={colors.foreground} />
                <Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>Prev</Text>
              </Pressable>

              {/* Dot Indicators */}
              <View style={{ flexDirection: "row", gap: 4, alignItems: "center", maxWidth: 160, flexWrap: "wrap", justifyContent: "center" }}>
                {reviewItems.map((item, dotIdx) => (
                  <Pressable
                    key={dotIdx}
                    onPress={() => setReviewIndex(dotIdx)}
                    style={{
                      width: dotIdx === reviewIndex ? 14 : 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: item.isCorrect ? "#10B981" : "#EF4444",
                    }}
                  />
                ))}
              </View>

              <Pressable
                onPress={() => setReviewIndex((i) => Math.min(reviewItems.length - 1, i + 1))}
                disabled={reviewIndex === reviewItems.length - 1}
                style={[
                  styles.reviewStepBtn,
                  { backgroundColor: colors.background, opacity: reviewIndex === reviewItems.length - 1 ? 0.35 : 1 },
                ]}
              >
                <Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>Next</Text>
                <Feather name="chevron-right" size={18} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 24,
    maxWidth: 540,
    width: "100%",
    alignSelf: "center",
    alignItems: "center",
  },
  heroBannerWrap: {
    width: "100%",
    height: 120,
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 20,
    position: "relative",
    backgroundColor: "#1E293B",
  },
  heroBannerImage: {
    width: "100%",
    height: "100%",
  },
  heroBannerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  catBadge: {
    position: "absolute",
    bottom: 12,
    left: 14,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 6,
  },
  catBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.6,
  },
  scoreCircle: {
    width: 154,
    height: 154,
    borderRadius: 77,
    borderWidth: 6,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  scoreMain: {
    fontSize: 48,
    fontFamily: "Inter_700Bold",
    lineHeight: 52,
  },
  scoreDenom: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 4,
  },
  percentPill: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
  },
  percentText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  gradeHeader: {
    alignItems: "center",
    marginBottom: 14,
  },
  gradeTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginBottom: 4,
    textAlign: "center",
  },
  gradeSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    maxWidth: 320,
  },
  medalsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
  },
  medalPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  medalText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    width: "100%",
    marginBottom: 24,
  },
  statBox: {
    flex: 1,
    minWidth: "45%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 4,
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  statBoxValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  statBoxLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  actions: {
    width: "100%",
    gap: 12,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    paddingVertical: 16,
    gap: 10,
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 3,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    gap: 8,
  },
  shareBtnText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  secondaryActionRow: {
    flexDirection: "row",
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },

  /* Review Answers Button & Modal */
  reviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 14,
    gap: 8,
  },
  reviewBtnText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  reviewModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  reviewModalCard: {
    width: "100%",
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 28,
  },
  reviewModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150, 150, 150, 0.2)",
  },
  reviewModalTitle: {
    fontSize: 19,
    fontFamily: "Inter_700Bold",
  },
  reviewModalSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  closeReviewBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  reviewQText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    lineHeight: 23,
  },
  reviewOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  reviewExpBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  reviewModalFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 16,
    marginTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  reviewStepBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
});
