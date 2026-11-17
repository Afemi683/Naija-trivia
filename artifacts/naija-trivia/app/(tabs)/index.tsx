import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useGame } from "@/context/GameContext";
import { useNetwork } from "@/context/NetworkContext";
import { useTheme } from "@/context/ThemeContext";
import { getTodayDateString } from "@/data/daily";
import { CATEGORIES, Category } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";

const CATEGORY_ORDER: Category[] = ["history", "geography", "current-affairs"];
const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;
const OFFLINE_QUESTION_COUNT = 10;

/**
 * Cultural Nigerian Trivia Insights for the Spotlight Card
 */
const NAIJA_SPOTLIGHT_FACTS = [
  {
    fact: "The Walls of Benin were once four times longer than the Great Wall of China, spanning an estimated 16,000 kilometres of defensive earthworks.",
    tag: "History · Benin Kingdom",
    icon: "shield-sword",
  },
  {
    fact: "The confluence of the River Niger and River Benue in Lokoja forms an iconic natural Y-junction where two distinct colored waters flow together.",
    tag: "Geography · Confluence State",
    icon: "water-outline",
  },
  {
    fact: "The ancient Nok culture (circa 1500 BC) produced Africa's earliest known life-sized terracotta sculptures and advanced iron-smelting furnaces.",
    tag: "History · Nok Civilization",
    icon: "hammer",
  },
  {
    fact: "With over 500 distinct indigenous languages and 250 ethnic groups, Nigeria is one of the most culturally diverse nations in human history.",
    tag: "Culture · 250+ Ethnic Groups",
    icon: "earth",
  },
  {
    fact: "Zuma Rock in Niger State is a massive 725-metre monolithic inselberg known as the 'Gateway to Abuja', featuring a natural human face contour.",
    tag: "Geography · Zuma Landmark",
    icon: "mountain",
  },
  {
    fact: "Nigeria's national flag was designed in 1959 by Taiwo Akinkunmi, where green symbolizes rich agricultural heritage and white signifies peace.",
    tag: "Civics · National Identity",
    icon: "flag-variant",
  },
  {
    fact: "Yankari National Park in Bauchi boasts the Wikki Warm Springs, producing crystal-clear, mineral-rich spring water at a soothing 31.1°C year-round.",
    tag: "Geography · Yankari Reserve",
    icon: "tree-outline",
  },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "E kaaro · Good Morning";
  if (hour < 17) return "Kedu · Good Afternoon";
  return "Barka · Good Evening";
}

/**
 * Animated Music Equalizer Pill
 * Gives visual confirmation of background music playback and 1-tap toggle.
 */
function MusicPlayerPill() {
  const colors = useColors();
  const [isPlaying, setIsPlaying] = useState(soundEffects.getMusicPlaying());

  const bar1 = useRef(new Animated.Value(5)).current;
  const bar2 = useRef(new Animated.Value(12)).current;
  const bar3 = useRef(new Animated.Value(8)).current;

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
            Animated.timing(bar1, { toValue: 14, duration: 220, useNativeDriver: false }),
            Animated.timing(bar1, { toValue: 4, duration: 220, useNativeDriver: false }),
          ]),
          Animated.sequence([
            Animated.timing(bar2, { toValue: 5, duration: 180, useNativeDriver: false }),
            Animated.timing(bar2, { toValue: 15, duration: 180, useNativeDriver: false }),
          ]),
          Animated.sequence([
            Animated.timing(bar3, { toValue: 15, duration: 260, useNativeDriver: false }),
            Animated.timing(bar3, { toValue: 6, duration: 260, useNativeDriver: false }),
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
      hitSlop={8}
      style={[
        styles.musicPill,
        {
          backgroundColor: isPlaying ? colors.primaryLight : colors.card,
          borderColor: isPlaying ? colors.primary : colors.border,
        },
      ]}
    >
      <View style={styles.equalizerBars}>
        <Animated.View
          style={[styles.eqBar, { height: bar1, backgroundColor: isPlaying ? colors.primary : colors.mutedForeground }]}
        />
        <Animated.View
          style={[styles.eqBar, { height: bar2, backgroundColor: isPlaying ? colors.primary : colors.mutedForeground }]}
        />
        <Animated.View
          style={[styles.eqBar, { height: bar3, backgroundColor: isPlaying ? colors.primary : colors.mutedForeground }]}
        />
      </View>
      <Text style={[styles.musicPillText, { color: isPlaying ? colors.primary : colors.mutedForeground }]}>
        {isPlaying ? "Afrobeat" : "Music"}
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
        styles.sfxBtn,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Feather
        name={sfxMuted ? "volume-x" : "volume-2"}
        size={15}
        color={sfxMuted ? colors.mutedForeground : colors.primary}
      />
    </Pressable>
  );
}

/**
 * Top Header with Profile Avatar, Nigerian Flag Identity & Sound Controls
 */
function TopHeader({ displayName }: { displayName: string }) {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const greeting = useMemo(() => getGreeting(), []);
  const initial = displayName.trim().charAt(0).toUpperCase() || "N";

  const handleAvatarPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push("/(tabs)/profile");
  };

  return (
    <View style={styles.header}>
      <Pressable onPress={handleAvatarPress} style={styles.headerUserRow} hitSlop={6}>
        <View style={[styles.avatarWrap, { backgroundColor: colors.primary, borderColor: colors.card }]}>
          <Text style={styles.avatarText}>{initial}</Text>
          <View style={[styles.avatarOnlineDot, { backgroundColor: isOnline ? "#268B57" : "#E5A33B" }]} />
        </View>

        <View style={styles.headerNameCol}>
          <View style={styles.brandRow}>
            <View style={styles.flagStripeGroup}>
              <View style={[styles.flagStripe, { backgroundColor: "#145C3A" }]} />
              <View style={[styles.flagStripe, { backgroundColor: "#FFFFFF" }]} />
              <View style={[styles.flagStripe, { backgroundColor: "#145C3A" }]} />
            </View>
            <Text style={[styles.brandLabel, { color: colors.primary }]}>NAIJA TRIVIA</Text>
          </View>

          <Text style={[styles.greetingTitle, { color: colors.foreground }]} numberOfLines={1}>
            {greeting}, {displayName}!
          </Text>
          <Text style={[styles.greetingSubtitle, { color: colors.mutedForeground }]}>
            Learn Nigeria · Play · Compete
          </Text>
        </View>
      </Pressable>

      {/* Header Action Controls */}
      <View style={styles.headerControlsCluster}>
        <MusicPlayerPill />
        <SfxToggleButton />
        <View
          style={[
            styles.networkBadge,
            {
              backgroundColor: isOnline ? "rgba(38, 139, 87, 0.12)" : "rgba(229, 163, 59, 0.12)",
              borderColor: isOnline ? "rgba(38, 139, 87, 0.3)" : "rgba(229, 163, 59, 0.3)",
            },
          ]}
        >
          <View style={[styles.networkDot, { backgroundColor: isOnline ? "#268B57" : "#E5A33B" }]} />
          <Text style={[styles.networkText, { color: isOnline ? "#268B57" : "#E5A33B" }]}>
            {isOnline ? "Live" : "Offline"}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Featured Hero: Prominent Nigerian Daily Challenge & Quick Arcade Sprint
 */
function DailyQuestHero() {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const { daily, hasDailyBeenPlayed } = useGame();
  const today = getTodayDateString();
  const played = hasDailyBeenPlayed(today);
  const todayRecord = daily.history.find((r) => r.date === today);
  const scale = useRef(new Animated.Value(1)).current;

  const handleStartDaily = () => {
    soundEffects.playTalkingDrum(1.1);
    router.push("/daily");
  };

  const handleQuickSprint = () => {
    soundEffects.playTalkingDrum(1.2);
    const randomCat = CATEGORY_ORDER[Math.floor(Math.random() * CATEGORY_ORDER.length)];
    router.push({ pathname: "/quiz", params: { category: randomCat } });
  };

  return (
    <Animated.View style={[styles.heroCardWrap, { transform: [{ scale }] }]}>
      <LinearGradient
        colors={["#0B3828", "#145C3A", "#1D754C"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroGradient}
      >
        {/* Decorative subtle background ring */}
        <View style={styles.heroBackgroundCircle} />

        {/* Top Badges Row */}
        <View style={styles.heroBadgeRow}>
          <View style={styles.questPill}>
            <MaterialCommunityIcons name="fire" size={14} color="#FDE68A" />
            <Text style={styles.questPillText}>DAILY QUEST</Text>
          </View>

          <View style={styles.xpRewardPill}>
            <MaterialCommunityIcons name="lightning-bolt" size={13} color="#FDE68A" />
            <Text style={styles.xpRewardText}>+100 XP REWARD</Text>
          </View>

          {daily.streak > 0 && (
            <View style={styles.streakPill}>
              <MaterialCommunityIcons name="fire" size={13} color="#FFFFFF" />
              <Text style={styles.streakPillText}>{daily.streak}d Streak</Text>
            </View>
          )}
        </View>

        {/* Hero Title & Information */}
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>Today's Naija Challenge</Text>
          <Text style={styles.heroSubtitle}>
            20 handpicked trivia questions across History, Geography & Current Affairs.
          </Text>
        </View>

        {/* Primary Action Button */}
        <View style={styles.heroActionsRow}>
          {played ? (
            <Pressable
              onPress={handleStartDaily}
              onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
              onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
              style={styles.heroPrimaryBtnPlayed}
            >
              <MaterialCommunityIcons name="check-decagram" size={18} color="#145C3A" />
              <Text style={styles.heroPrimaryBtnPlayedText}>
                Completed · {todayRecord?.score ?? 0}/{todayRecord?.total ?? 20} Correct
              </Text>
              <Feather name="chevron-right" size={16} color="#145C3A" />
            </Pressable>
          ) : (
            <Pressable
              onPress={handleStartDaily}
              onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
              onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
              style={styles.heroPrimaryBtn}
            >
              <Text style={styles.heroPrimaryBtnText}>Start Today's Quest</Text>
              <View style={styles.heroBtnArrowCircle}>
                <Feather name="arrow-right" size={14} color="#FFFFFF" />
              </View>
            </Pressable>
          )}

          {/* Quick 10-Question Sprint Button */}
          <Pressable
            onPress={handleQuickSprint}
            hitSlop={6}
            style={styles.quickSprintBtn}
          >
            <MaterialCommunityIcons name="flash" size={14} color="#FDE68A" />
            <Text style={styles.quickSprintBtnText}>Quick 10-Q</Text>
          </Pressable>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

/**
 * Unified Scholar Progress & Stats Card
 * Replaces separate clunky cards with one harmonious, elegant dashboard element.
 */
function ScholarDashboardCard() {
  const colors = useColors();
  const { leaderboard } = useGame();
  const totalGames = leaderboard.length;
  const totalScore = leaderboard.reduce((s, e) => s + e.score, 0);
  const totalQ = leaderboard.reduce((s, e) => s + e.totalQuestions, 0);
  const accuracy = totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0;
  const bestStreak = leaderboard.reduce((s, e) => Math.max(s, e.streak), 0);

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
    <View style={[styles.dashboardCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Top: Scholar Level & Rank */}
      <View style={styles.rankHeaderRow}>
        <View style={styles.rankLeft}>
          <Text style={[styles.rankTagLabel, { color: colors.mutedForeground }]}>SCHOLAR RANK</Text>
          <Text style={[styles.rankTitleText, { color: colors.foreground }]}>{rankTitle}</Text>
        </View>
        <View style={[styles.xpPillWrap, { backgroundColor: colors.accentLight }]}>
          <MaterialCommunityIcons name="lightning-bolt" size={14} color={colors.accent} />
          <Text style={[styles.xpPillText, { color: colors.accent }]}>{totalScore} XP</Text>
        </View>
      </View>

      {/* Progress Track */}
      <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round(progress * 100)}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>
      <View style={styles.progressFooter}>
        <Text style={[styles.progressSubtext, { color: colors.mutedForeground }]}>
          {totalScore} / {nextThreshold} XP to rank up
        </Text>
        <Text style={[styles.progressPercent, { color: colors.primary }]}>
          {Math.round(progress * 100)}%
        </Text>
      </View>

      {/* Subtle Divider */}
      <View style={[styles.dashboardDivider, { backgroundColor: colors.border }]} />

      {/* Bottom: 3-Column Key Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statColumn}>
          <View style={[styles.statIconBadge, { backgroundColor: colors.primaryLight }]}>
            <Feather name="play" size={12} color={colors.primary} />
          </View>
          <Text style={[styles.statNumber, { color: colors.foreground }]}>{totalGames}</Text>
          <Text style={[styles.statCaption, { color: colors.mutedForeground }]}>Quizzes</Text>
        </View>

        <View style={[styles.statColDivider, { backgroundColor: colors.border }]} />

        <View style={styles.statColumn}>
          <View style={[styles.statIconBadge, { backgroundColor: colors.accentLight }]}>
            <Feather name="target" size={12} color={colors.accent} />
          </View>
          <Text style={[styles.statNumber, { color: colors.foreground }]}>{accuracy}%</Text>
          <Text style={[styles.statCaption, { color: colors.mutedForeground }]}>Accuracy</Text>
        </View>

        <View style={[styles.statColDivider, { backgroundColor: colors.border }]} />

        <View style={styles.statColumn}>
          <View style={[styles.statIconBadge, { backgroundColor: "rgba(139, 92, 246, 0.15)" }]}>
            <MaterialCommunityIcons name="fire" size={14} color="#8B5CF6" />
          </View>
          <Text style={[styles.statNumber, { color: colors.foreground }]}>{bestStreak}x</Text>
          <Text style={[styles.statCaption, { color: colors.mutedForeground }]}>Best Streak</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Interactive "Did You Know?" Nigerian Spotlight Card
 * Educates users with authentic Nigerian trivia & proverbs. Tap to shuffle!
 */
function NaijaSpotlightCard() {
  const colors = useColors();
  const [factIndex, setFactIndex] = useState(() => Math.floor(Math.random() * NAIJA_SPOTLIGHT_FACTS.length));
  const spinValue = useRef(new Animated.Value(0)).current;

  const currentFact = NAIJA_SPOTLIGHT_FACTS[factIndex];

  const handleNextFact = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.timing(spinValue, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start(() => {
      spinValue.setValue(0);
    });
    setFactIndex((prev) => (prev + 1) % NAIJA_SPOTLIGHT_FACTS.length);
  };

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={[styles.spotlightCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.spotlightTopRow}>
        <View style={styles.spotlightTagBadge}>
          <MaterialCommunityIcons name="lightbulb-on" size={14} color={colors.accent} />
          <Text style={[styles.spotlightTagText, { color: colors.accent }]}>NAIJA SPOTLIGHT</Text>
        </View>

        <Pressable onPress={handleNextFact} hitSlop={8} style={styles.shuffleBtn}>
          <Animated.View style={{ transform: [{ rotate: spin }] }}>
            <Feather name="refresh-cw" size={13} color={colors.primary} />
          </Animated.View>
          <Text style={[styles.shuffleBtnText, { color: colors.primary }]}>Tap for more</Text>
        </Pressable>
      </View>

      <Text style={[styles.spotlightFactText, { color: colors.foreground }]}>
        "{currentFact.fact}"
      </Text>

      <View style={styles.spotlightFooter}>
        <View style={[styles.categoryOriginTag, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name={currentFact.icon as any} size={12} color={colors.primary} />
          <Text style={[styles.categoryOriginText, { color: colors.primary }]}>{currentFact.tag}</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Beautiful, Modern Category Card with Rich Banner & Gameplay Call to Action
 */
function CategoryCard({ category }: { category: Category }) {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const { getBestForCategory } = useGame();
  const scale = useRef(new Animated.Value(1)).current;
  const info = CATEGORIES[category];
  const best = getBestForCategory(category);

  const handlePlay = () => {
    soundEffects.playTalkingDrum(1.0);
    router.push({ pathname: "/quiz", params: { category } });
  };

  return (
    <Animated.View style={{ transform: [{ scale }], marginBottom: 16 }}>
      <Pressable
        onPress={handlePlay}
        onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start()}
        style={[
          styles.categoryCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        {/* Banner with Scrim Overlay */}
        <View style={styles.categoryBannerWrap}>
          <Image
            source={info.banner}
            style={styles.categoryBannerImg}
            contentFit="cover"
            transition={300}
          />
          <LinearGradient
            colors={["rgba(0,0,0,0.15)", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"]}
            style={styles.categoryBannerGradient}
          />

          {/* Category Signature Badge */}
          <View style={[styles.categoryBadge, { backgroundColor: info.color }]}>
            <Feather name={info.icon as any} size={12} color="#FFFFFF" />
            <Text style={styles.categoryBadgeText}>{info.label.toUpperCase()}</Text>
          </View>

          {/* High Score Trophy */}
          {best && (
            <View style={styles.highScorePill}>
              <MaterialCommunityIcons name="trophy" size={12} color="#F59E0B" />
              <Text style={styles.highScoreText}>
                Best: {best.score}/{best.totalQuestions}
              </Text>
            </View>
          )}
        </View>

        {/* Card Details & Play Action */}
        <View style={styles.categoryBody}>
          <View style={styles.categoryTitleRow}>
            <Text style={[styles.categoryTitle, { color: colors.foreground }]}>{info.label}</Text>
            <View style={[styles.playPill, { backgroundColor: colors.primary }]}>
              <Text style={styles.playPillText}>Play</Text>
              <Feather name="arrow-right" size={13} color="#FFFFFF" />
            </View>
          </View>

          <Text style={[styles.categoryDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
            {info.description}
          </Text>

          {/* Metadata Chips */}
          <View style={styles.categoryMetaRow}>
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

/**
 * Compact Lifelines & Arsenal Strip
 */
function LifelinesPreview() {
  const colors = useColors();

  return (
    <View style={[styles.lifelinesCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.lifelinesHeader}>
        <MaterialCommunityIcons name="shield-check" size={15} color={colors.primary} />
        <Text style={[styles.lifelinesTitle, { color: colors.mutedForeground }]}>
          IN-GAME LIFELINES READY
        </Text>
      </View>

      <View style={styles.lifelinesGrid}>
        <View style={[styles.lifelineChip, { backgroundColor: colors.primaryLight }]}>
          <MaterialCommunityIcons name="circle-half-full" size={18} color={colors.primary} />
          <View style={styles.lifelineTextCol}>
            <Text style={[styles.lifelineName, { color: colors.foreground }]}>50:50 Lifeline</Text>
            <Text style={[styles.lifelineSub, { color: colors.mutedForeground }]}>Eliminates 2 wrong options</Text>
          </View>
        </View>

        <View style={[styles.lifelineChip, { backgroundColor: colors.accentLight }]}>
          <MaterialCommunityIcons name="timer-sand" size={18} color={colors.accent} />
          <View style={styles.lifelineTextCol}>
            <Text style={[styles.lifelineName, { color: colors.foreground }]}>Freeze Timer</Text>
            <Text style={[styles.lifelineSub, { color: colors.mutedForeground }]}>+10s extra thinking time</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, isGuest } = useAuth();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const isWeb = Platform.OS === "web";

  // Compact top spacing directly below status bar without excessive gap
  const topPad = isWeb ? 10 : Math.max(insets.top, 6);
  const botPad = (isWeb ? 24 : insets.bottom) + TAB_BAR_H;

  const displayName = user?.name || (isGuest ? "Chief" : "Champion");

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
    if (Platform.OS === "android") {
      (RNStatusBar as any).setBackgroundColor?.("transparent", true);
      (RNStatusBar as any).setTranslucent?.(true);
    }
  }, [isDark]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad, paddingBottom: botPad + 14 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Modern Top Header with Identity & Audio Controls */}
        <TopHeader displayName={displayName} />

        {/* Hero: Featured Daily Quest with Instant Play Option */}
        <DailyQuestHero />

        {/* Scholar Progress & Stats Dashboard */}
        <ScholarDashboardCard />

        {/* Nigerian Cultural Trivia Spotlight ("Did You Know?") */}
        <NaijaSpotlightCard />

        {/* Categories Arena Header */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleRow}>
            <MaterialCommunityIcons name="compass-outline" size={20} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Trivia Categories</Text>
          </View>
          <View style={[styles.categoryCountBadge, { backgroundColor: colors.primaryLight }]}>
            <Text style={[styles.categoryCountText, { color: colors.primary }]}>
              {CATEGORY_ORDER.length} Main Arenas
            </Text>
          </View>
        </View>

        {/* 3 Main Category Cards */}
        {CATEGORY_ORDER.map((cat) => (
          <CategoryCard key={cat} category={cat} />
        ))}

        {/* Compact Lifelines Guide */}
        <LifelinesPreview />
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
    maxWidth: 620,
    width: "100%",
    alignSelf: "center",
  },

  /* ─────────────────────────────────────────────────────────────
   * Top Header Styles
   * ───────────────────────────────────────────────────────────── */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerUserRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    position: "relative",
    borderWidth: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  avatarOnlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  headerNameCol: {
    flex: 1,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  flagStripeGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1.5,
  },
  flagStripe: {
    width: 3.5,
    height: 10,
    borderRadius: 1,
  },
  brandLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
  },
  greetingTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
  },
  greetingSubtitle: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  headerControlsCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  musicPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    gap: 5,
  },
  equalizerBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
    height: 14,
    width: 12,
    justifyContent: "center",
  },
  eqBar: {
    width: 2.5,
    borderRadius: 1.5,
  },
  musicPillText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  sfxBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  networkBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  networkDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  networkText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
  },

  /* ─────────────────────────────────────────────────────────────
   * Featured Daily Hero Card Styles
   * ───────────────────────────────────────────────────────────── */
  heroCardWrap: {
    marginBottom: 16,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#145C3A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 4,
  },
  heroGradient: {
    padding: 20,
    position: "relative",
  },
  heroBackgroundCircle: {
    position: "absolute",
    right: -30,
    top: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  questPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(253, 230, 138, 0.2)",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(253, 230, 138, 0.4)",
  },
  questPillText: {
    color: "#FDE68A",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  xpRewardPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  xpRewardText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(229, 163, 59, 0.3)",
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 12,
  },
  streakPillText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  heroContent: {
    marginBottom: 16,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  heroSubtitle: {
    color: "rgba(255, 255, 255, 0.88)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  heroActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  heroPrimaryBtnText: {
    color: "#145C3A",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.2,
  },
  heroBtnArrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#145C3A",
    alignItems: "center",
    justifyContent: "center",
  },
  heroPrimaryBtnPlayed: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    gap: 8,
  },
  heroPrimaryBtnPlayedText: {
    color: "#145C3A",
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    flex: 1,
  },
  quickSprintBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  quickSprintBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },

  /* ─────────────────────────────────────────────────────────────
   * Scholar Dashboard Card Styles
   * ───────────────────────────────────────────────────────────── */
  dashboardCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  rankHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  rankLeft: {
    flex: 1,
  },
  rankTagLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 2,
  },
  rankTitleText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  xpPillWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  xpPillText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  progressTrack: {
    height: 7,
    borderRadius: 3.5,
    overflow: "hidden",
    marginBottom: 6,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3.5,
  },
  progressFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressSubtext: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  progressPercent: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  dashboardDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  statColumn: {
    alignItems: "center",
    flex: 1,
  },
  statIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  statNumber: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 1,
  },
  statCaption: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
  },
  statColDivider: {
    width: 1,
    height: 26,
  },

  /* ─────────────────────────────────────────────────────────────
   * Nigerian Spotlight Card Styles
   * ───────────────────────────────────────────────────────────── */
  spotlightCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  spotlightTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  spotlightTagBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  spotlightTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  shuffleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  shuffleBtnText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  spotlightFactText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
    marginBottom: 10,
    fontStyle: "italic",
  },
  spotlightFooter: {
    flexDirection: "row",
    alignItems: "center",
  },
  categoryOriginTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryOriginText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },

  /* ─────────────────────────────────────────────────────────────
   * Category Arena Section Styles
   * ───────────────────────────────────────────────────────────── */
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  categoryCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  categoryCountText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  categoryCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  categoryBannerWrap: {
    height: 130,
    width: "100%",
    position: "relative",
    backgroundColor: "#1E293B",
  },
  categoryBannerImg: {
    width: "100%",
    height: "100%",
  },
  categoryBannerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  categoryBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  categoryBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.6,
  },
  highScorePill: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  highScoreText: {
    color: "#F59E0B",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  categoryBody: {
    padding: 16,
  },
  categoryTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  categoryTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  playPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  playPillText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  categoryDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
    marginBottom: 12,
  },
  categoryMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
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

  /* ─────────────────────────────────────────────────────────────
   * Lifelines Guide Styles
   * ───────────────────────────────────────────────────────────── */
  lifelinesCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  lifelinesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  lifelinesTitle: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  lifelinesGrid: {
    flexDirection: "row",
    gap: 10,
  },
  lifelineChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    gap: 8,
  },
  lifelineTextCol: {
    flex: 1,
  },
  lifelineName: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    marginBottom: 1,
  },
  lifelineSub: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
});
