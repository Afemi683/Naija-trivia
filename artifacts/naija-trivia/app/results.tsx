import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useGame } from "@/context/GameContext";
import { CATEGORIES, Category } from "@/data/questions";
import { useColors } from "@/hooks/useColors";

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
  const { addEntry } = useGame();
  const saved = useRef(false);
  const isWeb = Platform.OS === "web";

  const category = (params.category ?? "history") as Category;
  const score = parseInt(params.score ?? params.finalScore ?? "0", 10);
  const totalQuestions = parseInt(params.totalQuestions ?? "10", 10);
  const streak = parseInt(params.streak ?? "0", 10);
  const timeMs = parseInt(params.timeMs ?? "0", 10);
  const percentage = Math.round((score / totalQuestions) * 100);

  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!saved.current) {
      saved.current = true;
      addEntry({ category, score, totalQuestions, streak, date: new Date().toISOString(), timeMs });
    }
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 70, friction: 8 }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: true }),
    ]).start();

    if (percentage >= 70) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  const info = CATEGORIES[category] ?? CATEGORIES.history;
  const timeSec = Math.round(timeMs / 1000);
  const topPad = isWeb ? 40 : insets.top;
  const botPad = isWeb ? 34 : insets.bottom;

  const grade =
    percentage === 100
      ? { title: "Oga At The Top! 🏆", subtitle: "Flawless score! Pure Naija genius.", color: "#F59E0B" }
      : percentage >= 80
      ? { title: "Naija Whiz! ⭐", subtitle: "Superb mastery of Nigerian trivia!", color: colors.primary }
      : percentage >= 60
      ? { title: "Sharp Guy! 👍", subtitle: "Solid performance, well done!", color: colors.accent }
      : percentage >= 40
      ? { title: "Keep Learning! 📚", subtitle: "Good effort! Practice makes master.", color: "#8B5CF6" }
      : { title: "No Shaking! 🔄", subtitle: "Every master started as a novice.", color: colors.wrong };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 16, paddingBottom: botPad + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Category Pill */}
        <Animated.View
          style={[
            styles.catBadge,
            {
              backgroundColor: info.color + "18",
              borderColor: info.color + "40",
              opacity: fadeAnim,
            },
          ]}
        >
          <Feather name={info.icon as any} size={14} color={info.color} />
          <Text style={[styles.catBadgeText, { color: info.color }]}>{info.label} Quiz</Text>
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
          <Text style={[styles.scoreMain, { color: colors.foreground }]}>{score}</Text>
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
            <View style={[styles.statIconWrap, { backgroundColor: colors.accent + "18" }]}>
              <Feather name="clock" size={18} color={colors.accent} />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.foreground }]}>{timeSec}s</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Time Taken</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIconWrap, { backgroundColor: colors.correct + "18" }]}>
              <Feather name="check" size={18} color={colors.correct} />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.correct }]}>{score}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Correct</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIconWrap, { backgroundColor: colors.wrong + "18" }]}>
              <Feather name="x" size={18} color={colors.wrong} />
            </View>
            <Text style={[styles.statBoxValue, { color: colors.wrong }]}>{totalQuestions - score}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.mutedForeground }]}>Incorrect</Text>
          </View>
        </Animated.View>

        {/* Primary Action: Play Again */}
        <Animated.View style={[styles.actions, { opacity: fadeAnim }]}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.replace({ pathname: "/quiz", params: { category } });
            }}
          >
            <LinearGradient
              colors={["#008751", "#059669"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtn}
            >
              <Feather name="refresh-cw" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Play Again</Text>
            </LinearGradient>
          </Pressable>

          <View style={styles.secondaryActionRow}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
  catBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 6,
    marginBottom: 24,
  },
  catBadgeText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  scoreCircle: {
    width: 154,
    height: 154,
    borderRadius: 77,
    borderWidth: 6,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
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
    marginTop: -2,
  },
  percentPill: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    marginTop: 6,
  },
  percentText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  gradeHeader: {
    alignItems: "center",
    marginBottom: 26,
  },
  gradeTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  gradeSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },

  /* Stats Grid */
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 28,
    width: "100%",
  },
  statBox: {
    flex: 1,
    minWidth: "46%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 6,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statBoxValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  statBoxLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  /* Action Buttons */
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
    elevation: 4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 0.3,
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
});
