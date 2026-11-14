import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useRef } from "react";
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

import { useAuth } from "@/context/AuthContext";
import { useGame } from "@/context/GameContext";
import { useNetwork } from "@/context/NetworkContext";
import { getTodayDateString } from "@/data/daily";
import { CATEGORIES, Category } from "@/data/questions";
import { useColors } from "@/hooks/useColors";

const CATEGORY_ORDER: Category[] = ["history", "geography", "current-affairs"];
const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;
const OFFLINE_QUESTION_COUNT = 10;

function StatItem({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: string;
  color: string;
  icon: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.statItem}>
      <View style={styles.statIconRow}>
        {icon}
        <Text style={[styles.statValue, { color }]}>{value}</Text>
      </View>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function StatsBar() {
  const colors = useColors();
  const { leaderboard } = useGame();
  const totalGames = leaderboard.length;
  const totalScore = leaderboard.reduce((s, e) => s + e.score, 0);
  const totalQ = leaderboard.reduce((s, e) => s + e.totalQuestions, 0);
  const accuracy = totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0;
  const bestStreak = leaderboard.reduce((s, e) => Math.max(s, e.streak), 0);

  if (totalGames === 0) {
    return (
      <View style={[styles.emptyStatsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.emptyStatsIconWrap, { backgroundColor: colors.primary + "18" }]}>
          <Feather name="zap" size={20} color={colors.primary} />
        </View>
        <View style={styles.emptyStatsContent}>
          <Text style={[styles.emptyStatsTitle, { color: colors.foreground }]}>Start Your Journey</Text>
          <Text style={[styles.emptyStatsText, { color: colors.mutedForeground }]}>
            Play a quiz below to track your accuracy and streaks!
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.statsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <StatItem
        label="Quizzes"
        value={String(totalGames)}
        color={colors.primary}
        icon={<Feather name="play" size={14} color={colors.primary} />}
      />
      <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
      <StatItem
        label="Accuracy"
        value={`${accuracy}%`}
        color={colors.accent}
        icon={<Feather name="target" size={14} color={colors.accent} />}
      />
      <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
      <StatItem
        label="Best Streak"
        value={String(bestStreak)}
        color="#8B5CF6"
        icon={<MaterialCommunityIcons name="fire" size={16} color="#8B5CF6" />}
      />
    </View>
  );
}

function OfflineModeCard() {
  const colors = useColors();
  return (
    <View style={[styles.offlineCard, { backgroundColor: colors.accent + "14", borderColor: colors.accent + "40" }]}>
      <View style={[styles.offlineIconWrap, { backgroundColor: colors.accent + "20" }]}>
        <Feather name="wifi-off" size={16} color={colors.accent} />
      </View>
      <View style={styles.offlineCardBody}>
        <Text style={[styles.offlineCardTitle, { color: colors.accent }]}>Offline Mode Active</Text>
        <Text style={[styles.offlineCardDesc, { color: colors.mutedForeground }]}>
          {OFFLINE_QUESTION_COUNT} questions ready per category. Scores sync when connected.
        </Text>
      </View>
    </View>
  );
}

function DailyChallengeBanner() {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const { daily, hasDailyBeenPlayed } = useGame();
  const today = getTodayDateString();
  const played = hasDailyBeenPlayed(today);
  const todayRecord = daily.history.find((r) => r.date === today);
  const scale = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={[styles.dailyWrap, { transform: [{ scale }] }]}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push("/daily");
        }}
        onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
      >
        {played ? (
          <View style={[styles.dailyBannerPlayed, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.dailyIconWrapPlayed, { backgroundColor: colors.primary + "18" }]}>
              <MaterialCommunityIcons name="check-decagram" size={26} color={colors.primary} />
            </View>
            <View style={styles.dailyBody}>
              <Text style={[styles.dailyLabelPlayed, { color: colors.mutedForeground }]}>TODAY'S CHALLENGE</Text>
              <Text style={[styles.dailyTitlePlayed, { color: colors.foreground }]}>
                Completed · {todayRecord?.score ?? 0}/{todayRecord?.total ?? 20} Correct
              </Text>
              {daily.streak > 0 && (
                <View style={styles.streakRow}>
                  <MaterialCommunityIcons name="fire" size={14} color="#F59E0B" />
                  <Text style={[styles.streakText, { color: "#F59E0B" }]}>{daily.streak} day streak</Text>
                </View>
              )}
            </View>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </View>
        ) : (
          <LinearGradient
            colors={["#008751", "#059669"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.dailyBanner}
          >
            <View style={styles.dailyIconWrap}>
              <MaterialCommunityIcons name="lightning-bolt" size={26} color="#FFFFFF" />
            </View>
            <View style={styles.dailyBody}>
              <View style={styles.dailyBadgeRow}>
                <Text style={styles.dailyLabel}>DAILY QUEST</Text>
                <View style={styles.xpPill}>
                  <Text style={styles.xpText}>+100 XP</Text>
                </View>
              </View>
              <Text style={styles.dailyTitle}>20 Daily Questions · Mixed</Text>
              <View style={styles.streakRow}>
                <MaterialCommunityIcons name="fire" size={14} color="#FDE68A" />
                <Text style={styles.streakTextLight}>
                  {daily.streak > 0 ? `${daily.streak} day streak active` : "Start your streak today!"}
                </Text>
                {!isOnline && (
                  <Text style={styles.offlineTag}>· Offline</Text>
                )}
              </View>
            </View>
            <View style={styles.playButtonPill}>
              <Text style={styles.playButtonPillText}>PLAY</Text>
              <Feather name="arrow-right" size={14} color="#008751" />
            </View>
          </LinearGradient>
        )}
      </Pressable>
    </Animated.View>
  );
}

function CategoryCard({ category }: { category: Category }) {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const { getBestForCategory } = useGame();
  const scale = useRef(new Animated.Value(1)).current;
  const info = CATEGORIES[category];
  const best = getBestForCategory(category);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push({ pathname: "/quiz", params: { category } });
        }}
        onPressIn={() => Animated.spring(scale, { toValue: 0.97, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderLeftColor: info.color,
          },
        ]}
      >
        <View style={[styles.cardIconWrap, { backgroundColor: info.color + "18" }]}>
          <Feather name={info.icon as any} size={24} color={info.color} />
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>{info.label}</Text>
            {best ? (
              <View style={[styles.scoreBadge, { backgroundColor: colors.accent + "18" }]}>
                <Feather name="award" size={11} color={colors.accent} />
                <Text style={[styles.scoreBadgeText, { color: colors.accent }]}>
                  {best.score}/{best.totalQuestions}
                </Text>
              </View>
            ) : (
              <View style={[styles.newBadge, { backgroundColor: colors.muted }]}>
                <Text style={[styles.newBadgeText, { color: colors.mutedForeground }]}>NEW</Text>
              </View>
            )}
          </View>

          <Text style={[styles.cardDesc, { color: colors.mutedForeground }]} numberOfLines={1}>
            {info.description}
          </Text>

          <View style={styles.cardMetaRow}>
            <View style={styles.metaChip}>
              <Feather name="help-circle" size={11} color={colors.mutedForeground} />
              <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>
                {isOnline ? "10 Questions" : `${OFFLINE_QUESTION_COUNT} Offline Qs`}
              </Text>
            </View>
            <View style={styles.metaChip}>
              <Feather name="clock" size={11} color={colors.mutedForeground} />
              <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>15s Timer</Text>
            </View>
          </View>
        </View>

        <View style={[styles.chevronWrap, { backgroundColor: colors.muted }]}>
          <Feather name="chevron-right" size={18} color={colors.foreground} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isOnline } = useNetwork();
  const { user, isGuest } = useAuth();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 40 : insets.top;
  const botPad = (isWeb ? 34 : insets.bottom) + TAB_BAR_H;

  const displayName = user?.name || (isGuest ? "Explorer" : "Champion");

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 16, paddingBottom: botPad + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.flagBadge}>
              <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
              <View style={[styles.flagDot, { backgroundColor: "#FFFFFF" }]} />
              <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
              <Text style={[styles.flagText, { color: colors.primary }]}>NAIJA QUIZ</Text>
            </View>
            <Text style={[styles.greetingText, { color: colors.foreground }]}>
              Kedu, {displayName}! 👋
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.mutedForeground }]}>
              {isOnline ? "Master Nigerian history, culture & places" : "Offline mode · Ready to play"}
            </Text>
          </View>

          <View style={[styles.statusChip, { backgroundColor: isOnline ? "#10B98118" : "#F59E0B18", borderColor: isOnline ? "#10B98140" : "#F59E0B40" }]}>
            <View style={[styles.statusDot, { backgroundColor: isOnline ? "#10B981" : "#F59E0B" }]} />
            <Text style={[styles.statusText, { color: isOnline ? "#10B981" : "#F59E0B" }]}>
              {isOnline ? "Online" : "Offline"}
            </Text>
          </View>
        </View>

        {!isOnline && <OfflineModeCard />}

        {/* Quick Stats Banner */}
        <StatsBar />

        {/* Daily Challenge Card */}
        <DailyChallengeBanner />

        {/* Categories Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Trivia Categories</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>
            {CATEGORY_ORDER.length} Quizzes Available
          </Text>
        </View>

        {CATEGORY_ORDER.map((cat) => (
          <CategoryCard key={cat} category={cat} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerLeft: {
    flex: 1,
  },
  flagBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  flagDot: {
    width: 6,
    height: 10,
    borderRadius: 2,
  },
  flagText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    marginLeft: 4,
  },
  greetingText: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  appSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },

  /* Stats Bar */
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    marginTop: 3,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },

  emptyStatsBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  emptyStatsIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStatsContent: {
    flex: 1,
  },
  emptyStatsTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  emptyStatsText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },

  /* Offline Banner */
  offlineCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  offlineIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  offlineCardBody: {
    flex: 1,
  },
  offlineCardTitle: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  offlineCardDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 1,
    lineHeight: 16,
  },

  /* Daily Challenge Banner */
  dailyWrap: {
    marginBottom: 24,
  },
  dailyBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    padding: 18,
    gap: 14,
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 5,
  },
  dailyBannerPlayed: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  dailyIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  dailyIconWrapPlayed: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  dailyBody: {
    flex: 1,
  },
  dailyBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  dailyLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    color: "rgba(255, 255, 255, 0.8)",
  },
  dailyLabelPlayed: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  xpPill: {
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 8,
  },
  xpText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  dailyTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: -0.2,
  },
  dailyTitlePlayed: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  streakRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  streakText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  streakTextLight: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: "rgba(255, 255, 255, 0.9)",
  },
  offlineTag: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "rgba(255, 255, 255, 0.7)",
  },
  playButtonPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  playButtonPillText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: "#008751",
    letterSpacing: 0.5,
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  /* Category Cards */
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderLeftWidth: 5,
    padding: 16,
    marginBottom: 14,
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flex: 1,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.2,
  },
  cardDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginBottom: 8,
  },
  cardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaChipText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  scoreBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  scoreBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  newBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  newBadgeText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  chevronWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
