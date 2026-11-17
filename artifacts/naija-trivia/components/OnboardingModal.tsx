import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";

const ONBOARDING_KEY = "naija_trivia_onboarding_completed_v2";

const SLIDES = [
  {
    id: "discover",
    title: "Discover Nigeria",
    subtitle: "Explore our rich history, geography, states, landmarks, and vibrant civic heritage.",
    icon: "book-open",
    iconType: "feather" as const,
    accent: "#145C3A",
    highlight: "36 States · Rich Heritage · Pre-colonial Kingdoms",
  },
  {
    id: "challenge",
    title: "Challenge Yourself",
    subtitle: "Engage in timed curriculum-aligned quizzes, unlock streak multipliers, and master knowledge.",
    icon: "lightning-bolt",
    iconType: "mci" as const,
    accent: "#F59E0B",
    highlight: "Interactive Quizzes · Lifelines · Sound Effects",
  },
  {
    id: "compete",
    title: "Compete and Grow",
    subtitle: "Earn academic XP, unlock rare scholar badges, and climb the National Scholar Leaderboard.",
    icon: "trophy-outline",
    iconType: "mci" as const,
    accent: "#238451",
    highlight: "National Rankings · 8 Scholar Badges · Verified XP",
  },
];

const { width } = Dimensions.get("window");

export function OnboardingModal({
  visible,
  onComplete,
}: {
  visible: boolean;
  onComplete: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slide = SLIDES[currentSlide];

  const handleNext = async () => {
    soundEffects.playTick();
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide((c) => c + 1);
    } else {
      await handleFinish();
    }
  };

  const handleFinish = async () => {
    soundEffects.playStreakFanfare();
    await AsyncStorage.setItem(ONBOARDING_KEY, "true");
    onComplete();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent={false} statusBarTranslucent>
      <StatusBar
        style={resolvedScheme === "dark" ? "light" : "dark"}
      />
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top > 0 ? insets.top : 8, paddingBottom: insets.bottom + 16 }]}>
        {/* Top Header with Skip */}
        <View style={styles.topBar}>
          <View style={styles.flagBadge}>
            <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
            <View style={[styles.flagDot, { backgroundColor: "#FFFFFF" }]} />
            <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
            <Text style={[styles.flagText, { color: colors.primary }]}>NAIJA TRIVIA</Text>
          </View>

          {currentSlide < SLIDES.length - 1 && (
            <Pressable onPress={handleFinish} hitSlop={12} style={styles.skipBtn}>
              <Text style={[styles.skipText, { color: colors.mutedForeground }]}>Skip</Text>
            </Pressable>
          )}
        </View>

        {/* Central Content */}
        <View style={styles.slideBody}>
          <View
            style={[
              styles.iconWrapper,
              {
                backgroundColor: slide.accent + "18",
                borderColor: slide.accent + "40",
              },
            ]}
          >
            {slide.iconType === "feather" ? (
              <Feather name={slide.icon as any} size={54} color={slide.accent} />
            ) : (
              <MaterialCommunityIcons name={slide.icon as any} size={60} color={slide.accent} />
            )}
          </View>

          <Text style={[styles.title, { color: colors.foreground }]}>{slide.title}</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{slide.subtitle}</Text>

          <View style={[styles.highlightPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="check" size={13} color={colors.primary} />
            <Text style={[styles.highlightText, { color: colors.foreground }]}>
              {slide.highlight}
            </Text>
          </View>
        </View>

        {/* Bottom Pagination & Action Controls */}
        <View style={styles.footer}>
          {/* Dots */}
          <View style={styles.dotsRow}>
            {SLIDES.map((s, idx) => (
              <View
                key={s.id}
                style={[
                  styles.dot,
                  {
                    backgroundColor: idx === currentSlide ? colors.primary : colors.border,
                    width: idx === currentSlide ? 24 : 8,
                  },
                ]}
              />
            ))}
          </View>

          <Pressable onPress={handleNext} style={styles.actionBtnWrap}>
            <LinearGradient
              colors={["#145C3A", "#238451"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.actionBtn}
            >
              <Text style={styles.actionBtnText}>
                {currentSlide === SLIDES.length - 1 ? "Get Started" : "Continue"}
              </Text>
              <Feather
                name={currentSlide === SLIDES.length - 1 ? "check" : "arrow-right"}
                size={18}
                color="#FFFFFF"
              />
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "space-between",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  flagBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(20, 92, 58, 0.08)",
  },
  flagDot: {
    width: 6,
    height: 12,
    borderRadius: 2,
  },
  flagText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  skipBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  skipText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  slideBody: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  iconWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  highlightPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  highlightText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  footer: {
    gap: 20,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  actionBtnWrap: {
    borderRadius: 16,
    overflow: "hidden",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 10,
  },
  actionBtnText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
});
