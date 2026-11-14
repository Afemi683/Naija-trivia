import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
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
import soundEffects from "@/services/SoundEffects";

const CATEGORY_ORDER: Category[] = ["history", "geography", "current-affairs"];
const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;
const OFFLINE_QUESTION_COUNT = 10;

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "E kaaro · Good Morning";
  if (hour < 17) return "Kedu · Good Afternoon";
  return "Bawo ni · Good Evening";
}

/**
 * Animated Music Equalizer Pill
 * Gives visual confirmation of background music playback and 1-tap toggle.
 */
function MusicPlayerPill() {
  const colors = useColors();
  const [isPlaying, setIsPlaying] = useState(soundEffects.getMusicPlaying());

  // Animated equalizer bar heights
  const bar1 = useRef(new Animated.Value(6)).current;
  const bar2 = useRef(new Animated.Value(14)).current;
  const bar3 = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    const unsubscribe = soundEffects.subscribe(() => {
      setIsPlaying(soundEffects.getMusicPlaying());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let animLoop: Animated.CompositeAnimation | null = null;
    if (isPlaying) {
      animLoop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(bar1, { toValue: 14, duration: 240, useNativeDriver: false }),
            Animated.timing(bar1, { toValue: 4, duration: 240, useNativeDriver: false }),
          ]),
          Animated.sequence([
            Animated.timing(bar2, { toValue: 5, duration: 200, useNativeDriver: false }),
            Animated.timing(bar2, { toValue: 16, duration: 200, useNativeDriver: false }),
          ]),
          Animated.sequence([
            Animated.timing(bar3, { toValue: 16, duration: 280, useNativeDriver: false }),
            Animated.timing(bar3, { toValue: 6, duration: 280, useNativeDriver: false }),
          ]),
        ])
      );
      animLoop.start();
    } else {
      bar1.setValue(4);
      bar2.setValue(4);
      bar3.setValue(4);
    }
    return () => {
      if (animLoop) animLoop.stop();
    };
  }, [isPlaying, bar1, bar2, bar3]);

  const handleToggle = () => {
    const nextState = soundEffects.toggleMusic();
    setIsPlaying(nextState);
    if (nextState) {
      soundEffects.playTalkingDrum(1.2);
    }
  };

  return (
    <Pressable
      onPress={handleToggle}
      hitSlop={10}
      style={[
        styles.musicPill,
        {
          backgroundColor: isPlaying ? colors.primaryLight : colors.card,
          borderColor: isPlaying ? colors.primary : colors.border,
        },
      ]}
    >
      <View style={styles.equalizerBars}>
        <Animated.View style={[styles.eqBar, { height: bar1, backgroundColor: isPlaying ? colors.primary : colors.mutedForeground }]} />
        <Animated.View style={[styles.eqBar, { height: bar2, backgroundColor: isPlaying ? colors.primary : colors.mutedForeground }]} />
        <Animated.View style={[styles.eqBar, { height: bar3, backgroundColor: isPlaying ? colors.primary : colors.mutedForeground }]} />
      </View>
      <Text style={[styles.musicPillText, { color: isPlaying ? colors.primary : colors.mutedForeground }]}>
        {isPlaying ? "Afrobeat BGM" : "Music Off"}
      </Text>
    </Pressable>
  );
}

function SfxToggleButton() {
  const colors = useColors();
  const [sfxMuted, setSfxMuted] = useState(soundEffects.getSfxMuted());

  const handleToggle = () => {
    const next = soundEffects.toggleSfx();
    setSfxMuted(next);
    if (!next) {
      soundEffects.playCorrect();
    }
  };

  return (
    <Pressable
      onPress={handleToggle}
      hitSlop={8}
      style={[
        styles.soundBtn,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Feather
        name={sfxMuted ? "volume-x" : "volume-2"}
        size={16}
        color={sfxMuted ? colors.mutedForeground : colors.primary}
      />
    </Pressable>
  );
}

function ScholarRankCard() {
  const colors = useColors();
  const { leaderboard } = useGame();
  const totalScore = leaderboard.reduce((s, e) => s + e.score, 0);

  const { rankTitle, nextThreshold, currentThreshold } = useMemo(() => {
    if (totalScore >= 500) {
      return { rankTitle: "Grand Naija Whiz 👑", nextThreshold: 1000, currentThreshold: 500 };
    }
    if (totalScore >= 200) {
      return { rankTitle: "Enugu Elite Scholar 🎖️", nextThreshold: 500, currentThreshold: 200 };
    }
    if (totalScore >= 75) {
      return { rankTitle: "Zaria Scholar ⭐", nextThreshold: 200, currentThreshold: 75 };
    }
    return { rankTitle: "Lagos Rookie 🔰", nextThreshold: 75, currentThreshold: 0 };
  }, [totalScore]);

  const progress = Math.min(
    1,
    Math.max(0, (totalScore - currentThreshold) / (nextThreshold - currentThreshold))
  );

  return (
    <View style={[styles.scholarCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.scholarTopRow}>
        <View style={styles.scholarLeft}>
          <Text style={[styles.scholarLabel, { color: colors.mutedForeground }]}>SCHOLAR RANK</Text>
          <Text style={[styles.scholarTitle, { color: colors.foreground }]}>{rankTitle}</Text>
        </View>
        <View style={[styles.xpCounterBadge, { backgroundColor: colors.accentLight }]}>
          <MaterialCommunityIcons name="lightning-bolt" size={14} color={colors.accent} />
          <Text style={[styles.xpCounterText, { color: colors.accent }]}>{totalScore} XP</Text>
        </View>
      </View>

      <View style={[styles.scholarProgressTrack, { backgroundColor: colors.muted }]}>
        <View
          style={[
            styles.scholarProgressFill,
            { width: `${Math.round(progress * 100)}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>
      <View style={styles.scholarProgressFooter}>
        <Text style={[styles.scholarProgressText, { color: colors.mutedForeground }]}>
          {totalScore} / {nextThreshold} XP to rank up
        </Text>
        <Text style={[styles.scholarProgressText, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>
          {Math.round(progress * 100)}%
        </Text>
      </View>
    </View>
  );
}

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
        <View style={[styles.statIconWrap, { backgroundColor: color + "16" }]}>
          {icon}
        </View>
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
        <View style={[styles.emptyStatsIconWrap, { backgroundColor: colors.primaryLight }]}>
          <Feather name="zap" size={22} color={colors.primary} />
        </View>
        <View style={styles.emptyStatsContent}>
          <Text style={[styles.emptyStatsTitle, { color: colors.foreground }]}>Your Trivia Quest Begins</Text>
          <Text style={[styles.emptyStatsText, { color: colors.mutedForeground }]}>
            Play any quiz to track accuracy, win streaks, and earn scholar badges!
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
        icon={<Feather name="play" size={13} color={colors.primary} />}
      />
      <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
      <StatItem
        label="Accuracy"
        value={`${accuracy}%`}
        color={colors.accent}
        icon={<Feather name="target" size={13} color={colors.accent} />}
      />
      <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
      <StatItem
        label="Best Streak"
        value={`${bestStreak}x`}
        color="#8B5CF6"
        icon={<MaterialCommunityIcons name="fire" size={15} color="#8B5CF6" />}
      />
    </View>
  );
}

function QuickPlayHero() {
  const scale = useRef(new Animated.Value(1)).current;

  const handleQuickPlay = () => {
    soundEffects.playTalkingDrum(1.1);
    const randomCat = CATEGORY_ORDER[Math.floor(Math.random() * CATEGORY_ORDER.length)];
    router.push({ pathname: "/quiz", params: { category: randomCat } });
  };

  return (
    <Animated.View style={{ transform: [{ scale }], marginBottom: 16 }}>
      <Pressable
        onPress={handleQuickPlay}
        onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
      >
        <LinearGradient
          colors={["#008751", "#059669", "#047857"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.quickPlayCard}
        >
          <View style={styles.quickPlayLeft}>
            <View style={styles.quickPlayBadge}>
              <MaterialCommunityIcons name="lightning-bolt" size={14} color="#FDE68A" />
              <Text style={styles.quickPlayBadgeText}>INSTANT ARCADE PLAY</Text>
            </View>
            <Text style={styles.quickPlayTitle}>Quick Trivia Challenge</Text>
            <Text style={styles.quickPlaySubtitle}>Jump into a rapid 10-question sprint</Text>
          </View>
          <View style={styles.quickPlayBtnPill}>
            <Text style={styles.quickPlayBtnText}>START</Text>
            <Feather name="arrow-right" size={14} color="#008751" />
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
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
          soundEffects.playTalkingDrum(0.9);
          router.push("/daily");
        }}
        onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
      >
        {played ? (
          <View style={[styles.dailyBannerPlayed, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.dailyIconWrapPlayed, { backgroundColor: colors.primaryLight }]}>
              <MaterialCommunityIcons name="check-decagram" size={26} color={colors.primary} />
            </View>
            <View style={styles.dailyBody}>
              <Text style={[styles.dailyLabelPlayed, { color: colors.mutedForeground }]}>TODAY'S QUEST COMPLETED</Text>
              <Text style={[styles.dailyTitlePlayed, { color: colors.foreground }]}>
                {todayRecord?.score ?? 0} of {todayRecord?.total ?? 20} Correct Answers
              </Text>
              {daily.streak > 0 && (
                <View style={styles.streakRow}>
                  <MaterialCommunityIcons name="fire" size={14} color="#F59E0B" />
                  <Text style={[styles.streakText, { color: "#F59E0B" }]}>{daily.streak} day streak active</Text>
                </View>
              )}
            </View>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </View>
        ) : (
          <View style={[styles.dailyCardModern, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.dailyTopRow}>
              <View style={[styles.dailyIconModern, { backgroundColor: colors.accentLight }]}>
                <MaterialCommunityIcons name="fire" size={24} color={colors.accent} />
              </View>
              <View style={styles.dailyHeaderTexts}>
                <View style={styles.dailyBadgeRow}>
                  <Text style={[styles.dailyBadgeText, { color: colors.accent }]}>DAILY QUEST</Text>
                  <View style={[styles.xpPill, { backgroundColor: colors.primaryLight }]}>
                    <Text style={[styles.xpText, { color: colors.primary }]}>+100 XP</Text>
                  </View>
                </View>
                <Text style={[styles.dailyMainTitle, { color: colors.foreground }]}>
                  20 Curated Daily Questions
                </Text>
              </View>
            </View>

            <View style={styles.dailyFooterRow}>
              <View style={styles.streakRow}>
                <MaterialCommunityIcons name="fire" size={15} color="#F59E0B" />
                <Text style={[styles.streakTextDark, { color: colors.mutedForeground }]}>
                  {daily.streak > 0 ? `${daily.streak} day streak` : "Start day 1 today"}
                </Text>
                {!isOnline && (
                  <Text style={[styles.offlineDotText, { color: colors.accent }]}>· Offline Ready</Text>
                )}
              </View>
              <View style={[styles.playPillSmall, { backgroundColor: colors.primary }]}>
                <Text style={styles.playPillSmallText}>Play Quest</Text>
                <Feather name="arrow-right" size={12} color="#FFFFFF" />
              </View>
            </View>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

function CategoryGameCard({ category }: { category: Category }) {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const { getBestForCategory } = useGame();
  const scale = useRef(new Animated.Value(1)).current;
  const info = CATEGORIES[category];
  const best = getBestForCategory(category);

  return (
    <Animated.View style={{ transform: [{ scale }], marginBottom: 16 }}>
      <Pressable
        onPress={() => {
          soundEffects.playTalkingDrum(1.0);
          router.push({ pathname: "/quiz", params: { category } });
        }}
        onPressIn={() => Animated.spring(scale, { toValue: 0.97, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
        style={[
          styles.gameCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        {/* Thematic Category Game Banner Illustration */}
        <View style={styles.gameBannerContainer}>
          <Image
            source={info.banner}
            style={styles.gameBannerImage}
            contentFit="cover"
            transition={300}
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.65)", "rgba(0,0,0,0.92)"]}
            style={styles.gameBannerGradient}
          />
          <View style={[styles.bannerCategoryTag, { backgroundColor: info.color }]}>
            <Feather name={info.icon as any} size={12} color="#FFFFFF" />
            <Text style={styles.bannerCategoryTagText}>{info.label.toUpperCase()}</Text>
          </View>
          {best && (
            <View style={styles.bannerHighScorePill}>
              <MaterialCommunityIcons name="trophy" size={12} color="#F59E0B" />
              <Text style={styles.bannerHighScoreText}>
                {best.score}/{best.totalQuestions}
              </Text>
            </View>
          )}
        </View>

        {/* Card Body & Details */}
        <View style={styles.gameCardBody}>
          <View style={styles.gameCardHeader}>
            <Text style={[styles.gameCardTitle, { color: colors.foreground }]}>{info.label}</Text>
            <View style={[styles.playPillAction, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.playPillActionText, { color: colors.primary }]}>PLAY</Text>
              <Feather name="chevron-right" size={14} color={colors.primary} />
            </View>
          </View>

          <Text style={[styles.gameCardDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
            {info.description}
          </Text>

          <View style={styles.gameCardFooter}>
            <View style={[styles.metaChip, { backgroundColor: colors.muted }]}>
              <Feather name="help-circle" size={11} color={colors.mutedForeground} />
              <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>
                {isOnline ? "10 Questions" : `${OFFLINE_QUESTION_COUNT} Offline Qs`}
              </Text>
            </View>
            <View style={[styles.metaChip, { backgroundColor: colors.muted }]}>
              <Feather name="clock" size={11} color={colors.mutedForeground} />
              <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>15s Timer</Text>
            </View>
            <View style={[styles.metaChip, { backgroundColor: colors.muted }]}>
              <Feather name="zap" size={11} color={colors.accent} />
              <Text style={[styles.metaChipText, { color: colors.accent }]}>+50 XP</Text>
            </View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function PowerupsShowcase() {
  const colors = useColors();

  return (
    <View style={[styles.powerupsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.powerupsHeader, { color: colors.mutedForeground }]}>IN-GAME LIFELINES READY</Text>
      <View style={styles.powerupsRow}>
        <View style={[styles.powerupItem, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name="circle-half-full" size={18} color={colors.primary} />
          <View>
            <Text style={[styles.powerupName, { color: colors.foreground }]}>50:50</Text>
            <Text style={[styles.powerupSub, { color: colors.mutedForeground }]}>Removes 2 wrong</Text>
          </View>
        </View>
        <View style={[styles.powerupItem, { backgroundColor: colors.accentLight }]}>
          <MaterialCommunityIcons name="timer-sand" size={18} color={colors.accent} />
          <View>
            <Text style={[styles.powerupName, { color: colors.foreground }]}>Freeze</Text>
            <Text style={[styles.powerupSub, { color: colors.mutedForeground }]}>+10s extra time</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isOnline } = useNetwork();
  const { user, isGuest } = useAuth();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 36 : insets.top;
  const botPad = (isWeb ? 34 : insets.bottom) + TAB_BAR_H;

  const greeting = useMemo(() => getGreeting(), []);
  const displayName = user?.name || (isGuest ? "Chief" : "Champion");

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 14, paddingBottom: botPad + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Bar with Live Music Player */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.flagBadge}>
              <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
              <View style={[styles.flagDot, { backgroundColor: "#FFFFFF" }]} />
              <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
              <Text style={[styles.flagText, { color: colors.primary }]}>NAIJA QUIZ WHIZ</Text>
            </View>
            <Text style={[styles.greetingText, { color: colors.foreground }]}>
              {greeting}, {displayName}! 👋
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.mutedForeground }]}>
              {isOnline ? "Master Nigerian heritage, places & culture" : "Offline mode active · All categories ready"}
            </Text>
          </View>

          <View style={styles.headerControlsCol}>
            <MusicPlayerPill />
            <View style={styles.headerSmallControls}>
              <SfxToggleButton />
              <View style={[styles.statusChip, { backgroundColor: isOnline ? "#10B98118" : "#F59E0B18", borderColor: isOnline ? "#10B98140" : "#F59E0B40" }]}>
                <View style={[styles.statusDot, { backgroundColor: isOnline ? "#10B981" : "#F59E0B" }]} />
                <Text style={[styles.statusText, { color: isOnline ? "#10B981" : "#F59E0B" }]}>
                  {isOnline ? "Online" : "Offline"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Scholar Rank / Level Progress */}
        <ScholarRankCard />

        {/* Quick Stats Overview */}
        <StatsBar />

        {/* Instant Arcade Play Hero */}
        <QuickPlayHero />

        {/* Daily Challenge Card */}
        <DailyChallengeBanner />

        {/* Categories Section */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleRow}>
            <MaterialCommunityIcons name="gamepad-variant" size={20} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Trivia Categories</Text>
          </View>
          <Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>
            {CATEGORY_ORDER.length} Modes Available
          </Text>
        </View>

        {CATEGORY_ORDER.map((cat) => (
          <CategoryGameCard key={cat} category={cat} />
        ))}

        {/* Power-ups & Lifelines Showcase */}
        <PowerupsShowcase />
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
    marginBottom: 16,
  },
  headerLeft: {
    flex: 1,
    marginRight: 10,
  },
  headerControlsCol: {
    alignItems: "flex-end",
    gap: 6,
  },
  headerSmallControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  musicPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  equalizerBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
    height: 16,
    width: 14,
    justifyContent: "center",
  },
  eqBar: {
    width: 3,
    borderRadius: 1.5,
  },
  musicPillText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  soundBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  flagBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  flagDot: {
    width: 6,
    height: 12,
    borderRadius: 2,
  },
  flagText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    marginLeft: 4,
  },
  greetingText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  appSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  scholarCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  scholarTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  scholarLeft: {
    flex: 1,
  },
  scholarLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 2,
  },
  scholarTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  xpCounterBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  xpCounterText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  scholarProgressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 6,
  },
  scholarProgressFill: {
    height: "100%",
    borderRadius: 3,
  },
  scholarProgressFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scholarProgressText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  quickPlayCard: {
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 3,
  },
  quickPlayLeft: {
    flex: 1,
    marginRight: 12,
  },
  quickPlayBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  quickPlayBadgeText: {
    color: "#FDE68A",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  quickPlayTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    marginBottom: 2,
  },
  quickPlaySubtitle: {
    color: "rgba(255, 255, 255, 0.85)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  quickPlayBtnPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  quickPlayBtnText: {
    color: "#008751",
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  statIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  emptyStatsBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    gap: 14,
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
  dailyWrap: {
    marginBottom: 20,
  },
  dailyCardModern: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  dailyTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  dailyIconModern: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  dailyHeaderTexts: {
    flex: 1,
  },
  dailyBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  dailyBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  xpPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  xpText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  dailyMainTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  dailyFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(150, 150, 150, 0.2)",
    paddingTop: 12,
  },
  streakRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  streakTextDark: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  offlineDotText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  playPillSmall: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  playPillSmallText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  dailyBannerPlayed: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  dailyIconWrapPlayed: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  dailyBody: {
    flex: 1,
  },
  dailyLabelPlayed: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 3,
  },
  dailyTitlePlayed: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
  },
  streakText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  gameCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  gameBannerContainer: {
    height: 140,
    width: "100%",
    position: "relative",
    backgroundColor: "#1E293B",
  },
  gameBannerImage: {
    width: "100%",
    height: "100%",
  },
  gameBannerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
  },
  bannerCategoryTag: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  bannerCategoryTagText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  bannerHighScorePill: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  bannerHighScoreText: {
    color: "#F59E0B",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  gameCardBody: {
    padding: 16,
  },
  gameCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  gameCardTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  playPillAction: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 2,
  },
  playPillActionText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  gameCardDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
    marginBottom: 12,
  },
  gameCardFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metaChipText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  powerupsCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  powerupsHeader: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 10,
  },
  powerupsRow: {
    flexDirection: "row",
    gap: 12,
  },
  powerupItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    gap: 10,
  },
  powerupName: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  powerupSub: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
});
