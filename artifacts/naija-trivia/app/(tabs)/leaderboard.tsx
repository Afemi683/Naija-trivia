import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { LeaderboardEntry, useGame } from "@/context/GameContext";
import { useNetwork } from "@/context/NetworkContext";
import { useTheme } from "@/context/ThemeContext";
import { CATEGORIES, Category } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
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

function NationalPodiumView({ scholars, currentUserId }: { scholars: any[]; currentUserId?: string }) {
  const colors = useColors();
  if (scholars.length < 3) return null;

  const first = scholars[0];
  const second = scholars[1];
  const third = scholars[2];

  const renderCol = (item: any, rank: number, color: string, avatarSize: number, pillarH: number) => {
    const isMe = currentUserId === item.id;
    const initial = (item.name ?? "S").trim().charAt(0).toUpperCase();

    return (
      <View style={[styles.nationalPodiumCol, { alignItems: "center" }]}>
        {rank === 1 ? (
          <MaterialCommunityIcons name="crown" size={24} color="#F59E0B" style={{ marginBottom: 2 }} />
        ) : (
          <View style={{ height: 18 }} />
        )}

        <View
          style={[
            styles.nationalPodiumAvatar,
            {
              width: avatarSize,
              height: avatarSize,
              borderRadius: avatarSize / 2,
              borderColor: color,
              backgroundColor: isMe ? colors.primary : colors.card,
            },
          ]}
        >
          <Text
            style={[
              styles.nationalPodiumAvatarText,
              { color: isMe ? "#FFFFFF" : colors.foreground, fontSize: rank === 1 ? 18 : 15 },
            ]}
          >
            {initial}
          </Text>
          <View style={[styles.nationalPodiumRankBadge, { backgroundColor: color }]}>
            <Text style={styles.nationalPodiumRankBadgeText}>{rank}</Text>
          </View>
        </View>

        <Text style={[styles.nationalPodiumName, { color: colors.foreground }]} numberOfLines={1}>
          {item.name}
        </Text>

        <View style={[styles.nationalPodiumXpPill, { backgroundColor: color + "18", borderColor: color + "30" }]}>
          <Text style={[styles.nationalPodiumXpText, { color }]}>{item.total_xp ?? 0} XP</Text>
        </View>

        <View
          style={[
            styles.nationalPodiumPillar,
            {
              height: pillarH,
              backgroundColor: color + "20",
              borderTopColor: color,
              borderTopWidth: 3,
            },
          ]}
        >
          <Text style={[styles.nationalPedestalNum, { color }]}>#{rank}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.nationalPodiumWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.nationalPodiumHeader}>
        <MaterialCommunityIcons name="trophy-award" size={16} color="#F59E0B" />
        <Text style={[styles.podiumTitle, { color: colors.mutedForeground, marginBottom: 0 }]}>
          TOP NATIONAL SCHOLARS
        </Text>
      </View>
      <View style={styles.nationalPodiumRow}>
        {renderCol(second, 2, "#94A3B8", 46, 68)}
        {renderCol(first, 1, "#F59E0B", 56, 92)}
        {renderCol(third, 3, "#D97706", 42, 50)}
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
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const { leaderboard, clearLeaderboard } = useGame();
  const { isOnline } = useNetwork();
  const { user } = useAuth();
  const [scope, setScope] = useState<"national" | "personal">("national");
  const [filter, setFilter] = useState<Filter>(ALL);
  const [nationalScholars, setNationalScholars] = useState<any[]>([]);
  const [loadingNational, setLoadingNational] = useState(false);
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 4 : Math.max(4, insets.top - 10);
  const botPad = (isWeb ? 24 : insets.bottom) + TAB_BAR_H;

  const filtered = filter === ALL ? leaderboard : leaderboard.filter((e) => e.category === filter);

  useEffect(() => {
    let mounted = true;

    async function fetchNational() {
      if (scope !== "national") return;
      setLoadingNational(true);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, name, high_score, total_xp, accuracy, quizzes_played")
          .order("total_xp", { ascending: false })
          .limit(20);

        if (!mounted) return;
        if (!error && data && data.length > 0) {
          setNationalScholars(data);
        } else {
          // Seeded national scholar figures as fallback
          setNationalScholars([
            { id: "s1", name: "Prof. Chinua Achebe", total_xp: 980, accuracy: 96, quizzes_played: 52 },
            { id: "s2", name: "Dr. Ngozi Okonjo", total_xp: 850, accuracy: 92, quizzes_played: 45 },
            { id: "s3", name: "Wole Soyinka", total_xp: 790, accuracy: 90, quizzes_played: 40 },
            { id: "s4", name: "Chimamanda Adichie", total_xp: 640, accuracy: 88, quizzes_played: 35 },
            { id: "s5", name: "Aminu Kano", total_xp: 520, accuracy: 85, quizzes_played: 28 },
            { id: "s6", name: "Flora Nwapa", total_xp: 440, accuracy: 82, quizzes_played: 24 },
          ]);
        }
      } catch {
        if (mounted) {
          setNationalScholars([
            { id: "s1", name: "Prof. Chinua Achebe", total_xp: 980, accuracy: 96, quizzes_played: 52 },
            { id: "s2", name: "Dr. Ngozi Okonjo", total_xp: 850, accuracy: 92, quizzes_played: 45 },
            { id: "s3", name: "Wole Soyinka", total_xp: 790, accuracy: 90, quizzes_played: 40 },
          ]);
        }
      } finally {
        if (mounted) setLoadingNational(false);
      }
    }

    fetchNational();
    return () => {
      mounted = false;
    };
  }, [scope]);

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
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Leaderboard</Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
            {scope === "national" ? "National scholar rankings & verified XP" : "Your personal game history & records"}
          </Text>
        </View>
        {scope === "personal" && leaderboard.length > 0 && (
          <Pressable
            onPress={handleClear}
            hitSlop={12}
            style={[styles.trashBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="trash-2" size={17} color={colors.wrong} />
          </Pressable>
        )}
      </View>

      {/* Scope Switcher: National vs Personal */}
      <View style={[styles.scopeSwitcherWrap, { backgroundColor: colors.muted }]}>
        <Pressable
          onPress={() => {
            soundEffects.playTick();
            setScope("national");
          }}
          style={[
            styles.scopeBtn,
            scope === "national" && {
              backgroundColor: colors.card,
              shadowColor: "#000",
              shadowOpacity: 0.08,
              shadowRadius: 3,
              elevation: 1,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="earth"
            size={16}
            color={scope === "national" ? colors.primary : colors.mutedForeground}
          />
          <Text
            style={[
              styles.scopeBtnText,
              { color: scope === "national" ? colors.foreground : colors.mutedForeground },
            ]}
          >
            National Rankings
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            soundEffects.playTick();
            setScope("personal");
          }}
          style={[
            styles.scopeBtn,
            scope === "personal" && {
              backgroundColor: colors.card,
              shadowColor: "#000",
              shadowOpacity: 0.08,
              shadowRadius: 3,
              elevation: 1,
            },
          ]}
        >
          <Feather
            name="user"
            size={15}
            color={scope === "personal" ? colors.primary : colors.mutedForeground}
          />
          <Text
            style={[
              styles.scopeBtnText,
              { color: scope === "personal" ? colors.foreground : colors.mutedForeground },
            ]}
          >
            My Career History
          </Text>
        </Pressable>
      </View>

      {/* Category Filter Chips for Personal Scope */}
      {scope === "personal" && (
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
      )}

      {/* Main List Rendering */}
      {scope === "national" ? (
        loadingNational ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ marginTop: 12, color: colors.mutedForeground, fontSize: 13 }}>
              Loading National Scholars...
            </Text>
          </View>
        ) : (
          <FlatList
            data={nationalScholars}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.listContent, { paddingBottom: botPad + 16 }]}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              nationalScholars.length >= 3 ? (
                <NationalPodiumView scholars={nationalScholars} currentUserId={user?.id} />
              ) : undefined
            }
            renderItem={({ item, index }) => {
              const rank = index + 1;
              const isPodium = rank <= 3;
              const rankColor =
                rank === 1 ? "#F59E0B" : rank === 2 ? "#94A3B8" : rank === 3 ? "#D97706" : colors.mutedForeground;
              const isMe = user?.id === item.id;

              return (
                <View
                  style={[
                    styles.entryRow,
                    {
                      backgroundColor: isMe ? colors.primaryLight : colors.card,
                      borderColor: isPodium ? rankColor + "40" : colors.border,
                      borderLeftColor: rankColor,
                      borderLeftWidth: 3,
                    },
                  ]}
                >
                  <View style={[styles.rankBadge, { backgroundColor: rankColor + "20" }]}>
                    {rank === 1 ? (
                      <MaterialCommunityIcons name="crown" size={16} color="#F59E0B" />
                    ) : (
                      <Text style={[styles.rankText, { color: rankColor }]}>#{rank}</Text>
                    )}
                  </View>

                  <View style={styles.entryBody}>
                    <View style={styles.entryTop}>
                      <Text style={[styles.catName, { color: colors.foreground, fontSize: 14 }]}>
                        {item.name} {isMe && "(You)"}
                      </Text>
                      <View style={[styles.pctBadge, { backgroundColor: colors.accentLight }]}>
                        <Text style={[styles.entryPercent, { color: colors.accent }]}>
                          {item.total_xp ?? 0} XP
                        </Text>
                      </View>
                    </View>

                    <View style={styles.entryBottom}>
                      <Text style={{ fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular" }}>
                        {item.quizzes_played ?? 0} quizzes · {item.accuracy ?? 0}% accuracy
                      </Text>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )
      ) : (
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
                  colors={["#145C3A", "#238451"]}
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
      )}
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
    paddingBottom: 8,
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
  nationalPodiumWrap: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    alignItems: "center",
  },
  nationalPodiumHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  nationalPodiumRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 8,
  },
  nationalPodiumCol: {
    alignItems: "center",
    flex: 1,
    marginHorizontal: 4,
  },
  nationalPodiumAvatar: {
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 6,
  },
  nationalPodiumAvatarText: {
    fontFamily: "Inter_700Bold",
  },
  nationalPodiumRankBadge: {
    position: "absolute",
    bottom: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  nationalPodiumRankBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  nationalPodiumName: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    marginBottom: 4,
  },
  nationalPodiumXpPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  nationalPodiumXpText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  nationalPodiumPillar: {
    width: "100%",
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  nationalPedestalNum: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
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

  /* Scope Switcher */
  scopeSwitcherWrap: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  scopeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 11,
    gap: 6,
  },
  scopeBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
