import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LeaderboardEntry, useGame } from "@/context/GameContext";
import { CATEGORIES, Category } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";

const ALL = "all" as const;
type Filter = Category | typeof ALL;

const FILTERS: { key: Filter; label: string }[] = [
  { key: ALL, label: "All Modes" },
  { key: "history", label: "History" },
  { key: "geography", label: "Geography" },
  { key: "current-affairs", label: "Affairs" },
];

const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;

function PodiumView({ entries }: { entries: LeaderboardEntry[] }) {
  const colors = useColors();
  if (entries.length < 3) return null;

  const first = entries[0];
  const second = entries[1];
  const third = entries[2];

  return (
    <View style={[styles.podiumContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.podiumTitle, { color: colors.mutedForeground }]}>TOP SCHOLARS</Text>
      <View style={styles.podiumRow}>
        {/* 2nd Place */}
        <View style={styles.podiumCol}>
          <View style={[styles.podiumAvatar, { borderColor: "#94A3B8" }]}>
            <Text style={[styles.podiumRankText, { color: "#94A3B8" }]}>2</Text>
          </View>
          <Text style={[styles.podiumScore, { color: colors.foreground }]}>{second.score} pts</Text>
          <Text style={[styles.podiumCat, { color: colors.mutedForeground }]}>
            {CATEGORIES[second.category]?.label ?? "Quiz"}
          </Text>
          <View style={[styles.podiumPillar, { height: 60, backgroundColor: "#94A3B830" }]} />
        </View>

        {/* 1st Place (Center & Elevated) */}
        <View style={styles.podiumCol}>
          <MaterialCommunityIcons name="crown" size={24} color="#F59E0B" style={{ marginBottom: -4 }} />
          <View style={[styles.podiumAvatar, { borderColor: "#F59E0B", width: 52, height: 52, borderRadius: 26 }]}>
            <Text style={[styles.podiumRankText, { color: "#F59E0B", fontSize: 18 }]}>1</Text>
          </View>
          <Text style={[styles.podiumScore, { color: colors.foreground, fontSize: 15 }]}>{first.score} pts</Text>
          <Text style={[styles.podiumCat, { color: colors.mutedForeground }]}>
            {CATEGORIES[first.category]?.label ?? "Quiz"}
          </Text>
          <View style={[styles.podiumPillar, { height: 80, backgroundColor: "#F59E0B30" }]} />
        </View>

        {/* 3rd Place */}
        <View style={styles.podiumCol}>
          <View style={[styles.podiumAvatar, { borderColor: "#D97706" }]}>
            <Text style={[styles.podiumRankText, { color: "#D97706" }]}>3</Text>
          </View>
          <Text style={[styles.podiumScore, { color: colors.foreground }]}>{third.score} pts</Text>
          <Text style={[styles.podiumCat, { color: colors.mutedForeground }]}>
            {CATEGORIES[third.category]?.label ?? "Quiz"}
          </Text>
          <View style={[styles.podiumPillar, { height: 44, backgroundColor: "#D9770630" }]} />
        </View>
      </View>
    </View>
  );
}

function EntryRow({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
  const colors = useColors();
  const info = CATEGORIES[entry.category] ?? CATEGORIES.history;
  const percentage = Math.round((entry.score / entry.totalQuestions) * 100);
  const date = new Date(entry.date);
  const dateStr = date.toLocaleDateString("en-NG", { day: "numeric", month: "short" });

  const isPodium = rank <= 3;
  const rankColor =
    rank === 1 ? "#F59E0B" : rank === 2 ? "#94A3B8" : rank === 3 ? "#D97706" : colors.mutedForeground;
  const rankBg =
    rank === 1 ? "#F59E0B20" : rank === 2 ? "#94A3B820" : rank === 3 ? "#D9770620" : colors.muted;

  return (
    <View
      style={[
        styles.entryRow,
        {
          backgroundColor: colors.card,
          borderColor: isPodium ? rankColor + "40" : colors.border,
          borderLeftColor: info.color,
        },
      ]}
    >
      <View style={[styles.rankBadge, { backgroundColor: rankBg }]}>
        {rank === 1 ? (
          <MaterialCommunityIcons name="crown" size={16} color="#F59E0B" />
        ) : (
          <Text style={[styles.rankText, { color: rankColor }]}>#{rank}</Text>
        )}
      </View>

      <View style={styles.entryBody}>
        <View style={styles.entryTop}>
          <View style={[styles.catDot, { backgroundColor: info.color + "18" }]}>
            <Feather name={info.icon as any} size={12} color={info.color} />
          </View>
          <Text style={[styles.catName, { color: colors.foreground }]}>{info.label}</Text>
          <Text style={[styles.entryDate, { color: colors.mutedForeground }]}>{dateStr}</Text>
        </View>

        <View style={styles.entryBottom}>
          <View style={styles.scoreRow}>
            <Text style={[styles.entryScore, { color: colors.foreground }]}>
              {entry.score}/{entry.totalQuestions}
            </Text>
            <View style={[styles.pctBadge, { backgroundColor: percentage >= 70 ? colors.primaryLight : colors.muted }]}>
              <Text
                style={[
                  styles.entryPercent,
                  { color: percentage >= 70 ? colors.primary : colors.mutedForeground },
                ]}
              >
                {percentage}%
              </Text>
            </View>
          </View>

          {entry.streak >= 3 && (
            <View style={[styles.entryStreak, { backgroundColor: colors.accentLight }]}>
              <MaterialCommunityIcons name="fire" size={12} color="#F59E0B" />
              <Text style={[styles.entryStreakText, { color: "#F59E0B" }]}>{entry.streak}x</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

export default function LeaderboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { leaderboard, clearLeaderboard } = useGame();
  const [filter, setFilter] = useState<Filter>(ALL);
  const isWeb = Platform.OS === "web";

  const topPad = isWeb ? 40 : insets.top;
  const botPad = (isWeb ? 34 : insets.bottom) + TAB_BAR_H;

  const filtered = filter === ALL ? leaderboard : leaderboard.filter((e) => e.category === filter);

  const handleClear = () => {
    Alert.alert("Reset Leaderboard", "Are you sure you want to clear your game history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear All",
        style: "destructive",
        onPress: () => {
          soundEffects.playWrong();
          clearLeaderboard();
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: topPad + 16, borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Leaderboard</Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
            High scores & scholar rankings
          </Text>
        </View>
        {leaderboard.length > 0 && (
          <Pressable
            onPress={handleClear}
            hitSlop={12}
            style={[styles.trashBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="trash-2" size={17} color={colors.wrong} />
          </Pressable>
        )}
      </View>

      {/* Filter Chips */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => {
                soundEffects.playTick();
                setFilter(f.key);
              }}
              style={[
                styles.filterTab,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: active ? "#FFFFFF" : colors.mutedForeground },
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Rankings List */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: botPad + 16 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={filtered.length >= 3 ? <PodiumView entries={filtered} /> : undefined}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={[styles.emptyIconWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="trophy-outline" size={48} color={colors.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No Scores Recorded</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
              Complete a quiz in any category to record your score here!
            </Text>
            <Pressable onPress={() => router.navigate("/")}>
              <LinearGradient
                colors={["#008751", "#059669"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.playBtn}
              >
                <Feather name="play" size={16} color="#FFFFFF" />
                <Text style={styles.playBtnText}>Play a Quiz</Text>
              </LinearGradient>
            </Pressable>
          </View>
        }
        renderItem={({ item, index }) => <EntryRow entry={item} rank={index + 1} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  trashBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  listContent: {
    paddingHorizontal: 20,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  podiumContainer: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    alignItems: "center",
  },
  podiumTitle: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 12,
  },
  podiumRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 24,
    width: "100%",
  },
  podiumCol: {
    alignItems: "center",
    flex: 1,
  },
  podiumAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  podiumRankText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  podiumScore: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  podiumCat: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    marginBottom: 6,
  },
  podiumPillar: {
    width: "100%",
    borderRadius: 8,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  rankText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  entryBody: {
    flex: 1,
  },
  entryTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  catDot: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  catName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  entryDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  entryBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  entryScore: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  pctBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  entryPercent: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  entryStreak: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  entryStreakText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    maxWidth: 280,
  },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 8,
  },
  playBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
});
