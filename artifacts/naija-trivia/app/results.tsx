import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useGame } from "@/context/GameContext";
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
  const { addEntry } = useGame();
  const saved = useRef(false);
  const isWeb = Platform.OS === "web";

  const category = (params.category ?? "history") as Category;
  const score = parseInt(params.score ?? params.finalScore ?? "0", 10);
  const totalQuestions = parseInt(params.totalQuestions ?? "10", 10);
  const streak = parseInt(params.streak ?? "0", 10);
  const timeMs = parseInt(params.timeMs ?? "0", 10);
  const percentage = Math.round((score / totalQuestions) * 100);

  // Animated Counting Score
  const [displayScore, setDisplayScore] = useState(0);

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
  const topPad = isWeb ? 40 : insets.top;
  const botPad = isWeb ? 34 : insets.bottom;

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
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 12, paddingBottom: botPad + 24 },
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
              colors={["#008751", "#059669"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtn}
            >
              <Feather name="refresh-cw" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Play Again</Text>
            </LinearGradient>
          </Pressable>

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
});
