import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import {
  Platform,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";

interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: keyof typeof Feather.glyphMap | keyof typeof MaterialCommunityIcons.glyphMap;
  iconType: "feather" | "mci";
  tier: "Bronze" | "Silver" | "Gold" | "Platinum";
  tierColor: string;
  requirement: number;
  currentValue: number;
  unlocked: boolean;
  unlockedDate?: string;
}

export default function AchievementsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
    if (Platform.OS === "android") {
      (RNStatusBar as any).setBackgroundColor?.("transparent", true);
      (RNStatusBar as any).setTranslucent?.(true);
    }
  }, [isDark]);
  const { leaderboard, daily } = useGame();

  const totalGames = leaderboard.length;
  const totalScore = leaderboard.reduce((s, e) => s + e.score, 0);
  const totalQ = leaderboard.reduce((s, e) => s + e.totalQuestions, 0);
  const accuracy = totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0;
  const bestStreak = leaderboard.reduce((s, e) => Math.max(s, e.streak), 0);
  const historyPlayed = leaderboard.filter((e) => e.category === "history").length;
  const geoPlayed = leaderboard.filter((e) => e.category === "geography").length;
  const currentPlayed = leaderboard.filter((e) => e.category === "current-affairs").length;
  const hasPerfectScore = leaderboard.some((e) => e.totalQuestions > 0 && e.score === e.totalQuestions);

  const achievements: AchievementDef[] = [
    {
      id: "first_quiz",
      title: "First Steps in Nigeria",
      description: "Complete your first educational quiz challenge",
      icon: "award",
      iconType: "feather",
      tier: "Bronze",
      tierColor: "#CD7F32",
      requirement: 1,
      currentValue: totalGames,
      unlocked: totalGames >= 1,
      unlockedDate: totalGames >= 1 ? "Completed" : undefined,
    },
    {
      id: "history_explorer",
      title: "History Explorer",
      description: "Complete a Nigerian History quiz round",
      icon: "book",
      iconType: "feather",
      tier: "Bronze",
      tierColor: "#CD7F32",
      requirement: 1,
      currentValue: historyPlayed,
      unlocked: historyPlayed >= 1,
      unlockedDate: historyPlayed >= 1 ? "Unlocked" : undefined,
    },
    {
      id: "geography_master",
      title: "36 States Scholar",
      description: "Complete a Nigerian Geography quiz round",
      icon: "map-pin",
      iconType: "feather",
      tier: "Silver",
      tierColor: "#94A3B8",
      requirement: 1,
      currentValue: geoPlayed,
      unlocked: geoPlayed >= 1,
      unlockedDate: geoPlayed >= 1 ? "Unlocked" : undefined,
    },
    {
      id: "current_affairs_watcher",
      title: "Civic Watcher",
      description: "Complete a Nigerian Current Affairs quiz round",
      icon: "trending-up",
      iconType: "feather",
      tier: "Silver",
      tierColor: "#94A3B8",
      requirement: 1,
      currentValue: currentPlayed,
      unlocked: currentPlayed >= 1,
      unlockedDate: currentPlayed >= 1 ? "Unlocked" : undefined,
    },
    {
      id: "knowledge_seeker",
      title: "Knowledge Seeker",
      description: "Complete 10 trivia quizzes across any Nigerian subjects",
      icon: "layers",
      iconType: "feather",
      tier: "Gold",
      tierColor: "#F59E0B",
      requirement: 10,
      currentValue: totalGames,
      unlocked: totalGames >= 10,
    },
    {
      id: "eagle_eye_streak",
      title: "Eagle Eye Streak",
      description: "Maintain a streak of 5 correct answers in a single quiz",
      icon: "fire",
      iconType: "mci",
      tier: "Gold",
      tierColor: "#F59E0B",
      requirement: 5,
      currentValue: bestStreak,
      unlocked: bestStreak >= 5,
    },
    {
      id: "perfect_score",
      title: "Centurion Scholar",
      description: "Achieve 100% accuracy on a complete 10-question quiz round",
      icon: "check-decagram",
      iconType: "mci",
      tier: "Platinum",
      tierColor: "#10B981",
      requirement: 1,
      currentValue: hasPerfectScore ? 1 : 0,
      unlocked: hasPerfectScore,
    },
    {
      id: "daily_devotee",
      title: "Daily Quest Champion",
      description: "Maintain a 3-day consecutive daily quest streak",
      icon: "lightning-bolt",
      iconType: "mci",
      tier: "Platinum",
      tierColor: "#10B981",
      requirement: 3,
      currentValue: daily.streak,
      unlocked: daily.streak >= 3,
    },
  ];

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const progressPercent = Math.round((unlockedCount / achievements.length) * 100);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: isWeb ? 12 : Math.max(insets.top, 6) + 4, borderBottomColor: colors.border }]}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={[styles.superTitle, { color: colors.primary }]}>SCHOLAR GAMIFICATION</Text>
            <Text style={[styles.title, { color: colors.foreground }]}>Achievements</Text>
          </View>
          <View style={[styles.progressBadge, { backgroundColor: colors.primaryLight }]}>
            <Text style={[styles.progressBadgeText, { color: colors.primary }]}>
              {unlockedCount} / {achievements.length} Unlocked
            </Text>
          </View>
        </View>

        {/* Global Progress Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryTopRow}>
            <Text style={[styles.summaryTitle, { color: colors.foreground }]}>Overall Mastery</Text>
            <Text style={[styles.summaryPercent, { color: colors.primary }]}>{progressPercent}%</Text>
          </View>
          <View style={[styles.progressBarBg, { backgroundColor: colors.muted }]}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${progressPercent}%`, backgroundColor: colors.primary },
              ]}
            />
          </View>
          <Text style={[styles.summaryCaption, { color: colors.mutedForeground }]}>
            Earn XP, scholar titles and badges as you master Nigerian curriculum topics.
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
      >
        <View style={styles.cardsCol}>
          {achievements.map((item) => {
            const current = Math.min(item.currentValue, item.requirement);
            const itemPercent = Math.round((current / item.requirement) * 100);

            return (
              <View
                key={item.id}
                style={[
                  styles.achievementCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: item.unlocked ? colors.primary + "60" : colors.border,
                    opacity: item.unlocked ? 1 : 0.8,
                  },
                ]}
              >
                <View style={styles.cardHeader}>
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: item.unlocked
                          ? item.tierColor + "20"
                          : colors.muted,
                      },
                    ]}
                  >
                    {item.iconType === "feather" ? (
                      <Feather
                        name={item.icon as any}
                        size={22}
                        color={item.unlocked ? item.tierColor : colors.mutedForeground}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name={item.icon as any}
                        size={24}
                        color={item.unlocked ? item.tierColor : colors.mutedForeground}
                      />
                    )}
                  </View>

                  <View style={styles.cardInfo}>
                    <View style={styles.cardTitleRow}>
                      <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.title}</Text>
                      <View
                        style={[
                          styles.tierBadge,
                          {
                            backgroundColor: item.tierColor + "18",
                            borderColor: item.tierColor + "40",
                          },
                        ]}
                      >
                        <Text style={[styles.tierText, { color: item.tierColor }]}>
                          {item.tier.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
                      {item.description}
                    </Text>
                  </View>
                </View>

                {/* Progress bar */}
                <View style={styles.cardProgressWrap}>
                  <View style={styles.cardProgressHeader}>
                    <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
                      {item.unlocked ? "Completed" : `${current} / ${item.requirement}`}
                    </Text>
                    {item.unlocked && (
                      <View style={styles.unlockedTag}>
                        <Feather name="check" size={12} color="#10B981" />
                        <Text style={styles.unlockedText}>Earned</Text>
                      </View>
                    )}
                  </View>
                  <View style={[styles.cardProgressBg, { backgroundColor: colors.muted }]}>
                    <View
                      style={[
                        styles.cardProgressFill,
                        {
                          width: `${itemPercent}%`,
                          backgroundColor: item.unlocked ? "#10B981" : colors.primary,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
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
    marginBottom: 12,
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
  progressBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  progressBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  summaryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryTitle: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  summaryPercent: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  summaryCaption: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  cardsCol: {
    gap: 12,
  },
  achievementCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  tierBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  tierText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  cardDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  cardProgressWrap: {
    gap: 6,
  },
  cardProgressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  unlockedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  unlockedText: {
    color: "#10B981",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  cardProgressBg: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  cardProgressFill: {
    height: "100%",
    borderRadius: 3,
  },
});
