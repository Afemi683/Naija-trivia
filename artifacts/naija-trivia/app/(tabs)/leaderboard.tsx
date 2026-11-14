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

const ALL = "all" as const;
type Filter = Category | typeof ALL;

const FILTERS: { key: Filter; label: string }[] = [
  { key: ALL, label: "All" },
  { key: "history", label: "History" },
  { key: "geography", label: "Geography" },
  { key: "current-affairs", label: "Affairs" },
];

const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;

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
          borderColor: isPodium ? rankColor + "35" : colors.border,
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
            <View style={[styles.pctBadge, { backgroundColor: percentage >= 70 ? colors.primary + "18" : colors.muted }]}>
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
            <View style={[styles.entryStreak, { backgroundColor: "#F59E0B18" }]}>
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
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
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
            Your highest scores & accomplishments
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
                Haptics.selectionAsync();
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
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  trashBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 8,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  filterTab: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  filterText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  listContent: {
    paddingHorizontal: 20,
    gap: 12,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
    gap: 10,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    maxWidth: 280,
    lineHeight: 18,
  },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginTop: 12,
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  playBtnText: {
    color: "#FFFFFF",
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },

  /* Entry Row */
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderLeftWidth: 5,
    padding: 14,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  rankBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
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
    gap: 6,
    marginBottom: 6,
  },
  catDot: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  catName: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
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
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  pctBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  entryPercent: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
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
});
