import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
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

import { useAdmin } from "@/context/AdminContext";
import { useAuth } from "@/context/AuthContext";
import { useNetwork } from "@/context/NetworkContext";
import { useTheme } from "@/context/ThemeContext";
import { getOfflineQuestions } from "@/data/offline-questions";
import { CATEGORIES, Category, Difficulty, Question, getRandomQuestions } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import soundEffects from "@/services/SoundEffects";

const QUESTION_COUNT = 10;
const TIMER_SECONDS = 15;

type AnswerState = "unanswered" | "correct" | "wrong";

function AnswerOption({
  label,
  text,
  bg,
  border,
  textColor,
  badgeBg,
  badgeText,
  disabled,
  hidden,
  onPress,
  isCorrect,
  isWrong,
}: {
  label: string;
  text: string;
  bg: string;
  border: string;
  textColor: string;
  badgeBg: string;
  badgeText: string;
  disabled: boolean;
  hidden: boolean;
  onPress: () => void;
  isCorrect: boolean;
  isWrong: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  if (hidden) {
    return <View style={styles.hiddenOption} />;
  }

  return (
    <Animated.View style={{ transform: [{ scale }], marginBottom: 10 }}>
      <Pressable
        onPress={() => {
          if (!disabled) {
            Animated.sequence([
              Animated.timing(scale, { toValue: 0.96, duration: 80, useNativeDriver: true }),
              Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 6 }),
            ]).start();
            onPress();
          }
        }}
        disabled={disabled}
        style={[
          styles.optionCard,
          {
            backgroundColor: bg,
            borderColor: border,
            borderWidth: isCorrect || isWrong ? 2 : 1,
          },
        ]}
      >
        <View style={[styles.optionBadge, { backgroundColor: badgeBg }]}>
          <Text style={[styles.optionBadgeText, { color: badgeText }]}>
            {isCorrect ? "✓" : isWrong ? "✕" : label}
          </Text>
        </View>

        <Text style={[styles.optionText, { color: textColor }]}>{text}</Text>

        {isCorrect && (
          <View style={styles.correctIndicator}>
            <Feather name="check" size={16} color="#FFFFFF" />
          </View>
        )}
        {isWrong && (
          <View style={styles.wrongIndicator}>
            <Feather name="x" size={16} color="#FFFFFF" />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

export default function QuizScreen() {
  const { category, count, mode, difficulty } = useLocalSearchParams<{
    category?: Category;
    count?: string;
    mode?: "timed" | "practice";
    difficulty?: Difficulty | "mixed";
  }>();
  const { isOnline } = useNetwork();
  const { user, isGuest } = useAuth();
  const { getRandomQuestions: getAdminQuestions, settings } = useAdmin();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const isWeb = Platform.OS === "web";

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
    if (Platform.OS === "android") {
      (RNStatusBar as any).setBackgroundColor?.("transparent", true);
      (RNStatusBar as any).setTranslucent?.(true);
    }
  }, [isDark]);

  const isPracticeMode = mode === "practice";
  const cat = category ?? "history";
  const catInfo = CATEGORIES[cat] ?? CATEGORIES.history;
  const roundQuestionsCount = count ? parseInt(count, 10) : (settings?.questionsPerRound ?? QUESTION_COUNT);
  const timerDuration = isPracticeMode ? 0 : (settings?.timerSeconds ?? TIMER_SECONDS);

  // Supabase RPC Quiz Session tracking
  const sessionIdRef = useRef<string | null>(null);

  // Question Review tracker for post-quiz review screen
  const reviewItemsRef = useRef<
    Array<{
      question: string;
      options: [string, string, string, string];
      selectedIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      explanation?: string;
    }>
  >([]);

  // Online: dynamic pool from admin / custom question bank. Offline: fixed 10-question bank.
  const [questions] = useState<Question[]>(() =>
    isOnline
      ? getAdminQuestions(cat, roundQuestionsCount)
      : getOfflineQuestions(cat)
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [answerState, setAnswerState] = useState<AnswerState>("unanswered");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timerDuration);
  const [startTime] = useState(Date.now());
  const [sfxMuted, setSfxMuted] = useState(soundEffects.getSfxMuted());
  const [musicPlaying, setMusicPlaying] = useState(soundEffects.getMusicPlaying());

  // Initialize verified session on Supabase when online & authenticated
  useEffect(() => {
    let isMounted = true;
    async function initSession() {
      if (!isOnline || !user || isGuest) return;
      try {
        const { data, error } = await supabase.rpc("create_quiz_session", {
          p_category_id: cat,
          p_total_questions: roundQuestionsCount,
          p_quiz_mode: isPracticeMode ? "practice" : "timed",
        });
        if (!error && data && isMounted) {
          sessionIdRef.current = (data as any)?.sessionId ?? null;
        }
      } catch {
        // Seamless fallback to client quiz mode
      }
    }
    initSession();
    return () => {
      isMounted = false;
    };
  }, [isOnline, user, isGuest, cat, roundQuestionsCount, isPracticeMode]);

  useEffect(() => {
    const unsub = soundEffects.subscribe(() => {
      setSfxMuted(soundEffects.getSfxMuted());
      setMusicPlaying(soundEffects.getMusicPlaying());
    });
    return unsub;
  }, []);

  // Gaming Power-ups
  const [fiftyFiftyUsed, setFiftyFiftyUsed] = useState(false);
  const [freezeUsed, setFreezeUsed] = useState(false);
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);

  const timerAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cardAnim = useRef(new Animated.Value(0)).current;

  const currentQuestion = questions[currentIndex];

  const animateCardIn = useCallback(() => {
    cardAnim.setValue(24);
    Animated.spring(cardAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 12,
    }).start();
  }, [cardAnim]);

  useEffect(() => {
    animateCardIn();
  }, [currentIndex, animateCardIn]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    timerAnim.stopAnimation();
  }, [timerAnim]);

  const handleAnswer = useCallback(
    (idx: number, timedOut = false) => {
      if (answerState !== "unanswered") return;
      stopTimer();

      const isCorrect = !timedOut && idx === currentQuestion.correctIndex;
      setSelectedIndex(timedOut ? -1 : idx);
      setAnswerState(isCorrect ? "correct" : "wrong");

      // Save to question review list for post-quiz review screen
      reviewItemsRef.current.push({
        question: currentQuestion.question,
        options: currentQuestion.options as [string, string, string, string],
        selectedIndex: timedOut ? -1 : idx,
        correctIndex: currentQuestion.correctIndex,
        isCorrect,
        explanation: currentQuestion.explanation,
      });

      // Record answer to server-side session if active
      if (sessionIdRef.current && user && !isGuest) {
        Promise.resolve(
          supabase.rpc("submit_quiz_answer", {
            p_session_id: sessionIdRef.current,
            p_question_id: currentQuestion.id,
            p_selected_option_id: timedOut ? "timeout" : (currentQuestion.options[idx] || "unanswered"),
            p_time_taken: Math.max(0, timerDuration - timeLeft),
          })
        ).catch(() => {
          // Non-blocking sync error handling
        });
      }

      if (isCorrect) {
        setScore((s) => s + 1);
        const newStreak = streak + 1;
        setStreak(newStreak);
        setMaxStreak((ms) => Math.max(ms, newStreak));

        if (newStreak >= 3) {
          soundEffects.playStreakFanfare();
        } else {
          soundEffects.playCorrect();
        }
      } else {
        setStreak(0);
        soundEffects.playWrong();
      }
    },
    [answerState, currentQuestion, stopTimer, streak, user, isGuest, timerDuration, timeLeft]
  );

  const advanceQuestion = useCallback(() => {
    const nextIndex = currentIndex + 1;
    if (nextIndex >= questions.length) {
      const elapsed = Date.now() - startTime;

      // Persist review items for Results Screen
      AsyncStorage.setItem(
        "naija_trivia_last_quiz_review",
        JSON.stringify(reviewItemsRef.current)
      ).catch(() => {});

      // Complete session on Supabase server
      if (sessionIdRef.current && user && !isGuest) {
        Promise.resolve(
          supabase.rpc("complete_quiz_session", {
            p_session_id: sessionIdRef.current,
            p_score: score,
            p_total_questions: questions.length,
            p_correct: score,
            p_incorrect: Math.max(0, questions.length - score),
            p_duration_seconds: Math.round(elapsed / 1000),
          })
        ).catch(() => {});
      }

      router.replace({
        pathname: "/results",
        params: {
          category: cat,
          score: String(score),
          finalScore: String(score),
          totalQuestions: String(questions.length),
          streak: String(maxStreak),
          timeMs: String(elapsed),
          offlineMode: isOnline ? "0" : "1",
          mode: isPracticeMode ? "practice" : "timed",
        },
      });
    } else {
      setCurrentIndex(nextIndex);
      setSelectedIndex(null);
      setAnswerState("unanswered");
      setTimeLeft(timerDuration);
      setHiddenOptions([]);
      timerAnim.setValue(1);
    }
  }, [currentIndex, questions.length, score, maxStreak, cat, startTime, timerAnim, isOnline, timerDuration, user, isGuest, isPracticeMode]);

  // Timer countdown
  useEffect(() => {
    if (answerState !== "unanswered" || isPracticeMode) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleAnswer(-1, true);
          return 0;
        }
        if (prev <= 4) {
          soundEffects.playTick(true);
        }
        return prev - 1;
      });
    }, 1000);

    Animated.timing(timerAnim, {
      toValue: 0,
      duration: timeLeft * 1000,
      useNativeDriver: false,
    }).start();

    return () => stopTimer();
  }, [currentIndex, answerState, handleAnswer, stopTimer, timerAnim, timeLeft]);

  // Lifeline 1: 50/50
  const useFiftyFifty = () => {
    if (fiftyFiftyUsed || answerState !== "unanswered") return;
    soundEffects.playPowerup();
    setFiftyFiftyUsed(true);

    const wrongIndices = currentQuestion.options
      .map((_, i) => i)
      .filter((i) => i !== currentQuestion.correctIndex);

    // Pick 2 random wrong options to hide
    const shuffled = wrongIndices.sort(() => 0.5 - Math.random());
    setHiddenOptions(shuffled.slice(0, 2));
  };

  // Lifeline 2: Time Freeze (+10s)
  const useTimeFreeze = () => {
    if (freezeUsed || answerState !== "unanswered") return;
    soundEffects.playPowerup();
    setFreezeUsed(true);
    setTimeLeft((t) => t + 10);
  };

  const handleExitPress = () => {
    Alert.alert(
      "Quit Quiz?",
      "Are you sure you want to exit? Your progress in this round will not be saved.",
      [
        { text: "Keep Playing", style: "cancel" },
        {
          text: "Exit",
          style: "destructive",
          onPress: () => {
            stopTimer();
            router.back();
          },
        },
      ]
    );
  };

  const timerWidth = timerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  const timerColor =
    timeLeft > 7 ? colors.primary : timeLeft > 3 ? colors.accent : colors.wrong;
  const topPad = isWeb ? 12 : Math.max(insets.top, 6);
  const botPad = isWeb ? 24 : insets.bottom;

  if (!currentQuestion) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 4, paddingBottom: botPad + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={handleExitPress}
            hitSlop={12}
            style={[styles.closeBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="x" size={18} color={colors.foreground} />
          </Pressable>

          {/* Category Badge & Progress */}
          <View style={styles.topCenter}>
            <View style={[styles.categoryPill, { backgroundColor: catInfo.color + "18" }]}>
              <Feather name={catInfo.icon as any} size={12} color={catInfo.color} />
              <Text style={[styles.categoryPillText, { color: catInfo.color }]}>{catInfo.label}</Text>
            </View>
            <Text style={[styles.progressCountText, { color: colors.mutedForeground }]}>
              Q{currentIndex + 1} of {questions.length}
            </Text>
          </View>

          {/* Sound Toggles & Score Badge */}
          <View style={styles.topRightActions}>
            <Pressable
              onPress={() => {
                const next = soundEffects.toggleMusic();
                setMusicPlaying(next);
              }}
              hitSlop={8}
              style={[
                styles.soundBtn,
                {
                  backgroundColor: musicPlaying ? colors.primaryLight : colors.card,
                  borderColor: musicPlaying ? colors.primary : colors.border,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={musicPlaying ? "music" : "music-off"}
                size={16}
                color={musicPlaying ? colors.primary : colors.mutedForeground}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                const next = soundEffects.toggleSfx();
                setSfxMuted(next);
              }}
              hitSlop={8}
              style={[
                styles.soundBtn,
                {
                  backgroundColor: !sfxMuted ? colors.primaryLight : colors.card,
                  borderColor: !sfxMuted ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name={sfxMuted ? "volume-x" : "volume-2"}
                size={15}
                color={sfxMuted ? colors.mutedForeground : colors.primary}
              />
            </Pressable>

            <View style={[styles.scoreBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
              <Text style={[styles.scoreText, { color: colors.foreground }]}>{score}</Text>
            </View>
          </View>
        </View>

        {/* Progress Bar Dots */}
        <View style={styles.progressTrack}>
          {questions.map((_, i) => (
            <View
              key={i}
              style={[
                styles.progressBarSegment,
                {
                  backgroundColor:
                    i < currentIndex
                      ? colors.primary
                      : i === currentIndex
                      ? colors.accent
                      : colors.muted,
                  flex: 1,
                },
              ]}
            />
          ))}
        </View>

        {/* Timer Bar & Streak Indicator */}
        <View style={styles.timerRow}>
          <View style={[styles.timerTrack, { backgroundColor: colors.muted }]}>
            <Animated.View
              style={[
                styles.timerFill,
                { width: timerWidth, backgroundColor: timerColor },
              ]}
            />
          </View>

          <View style={[styles.timerPill, { backgroundColor: timerColor + "18" }]}>
            <Feather name="clock" size={13} color={timerColor} />
            <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft}s</Text>
          </View>

          {streak >= 2 && (
            <View style={[styles.streakBadge, { backgroundColor: colors.accentLight }]}>
              <MaterialCommunityIcons name="fire" size={15} color="#F59E0B" />
              <Text style={[styles.streakText, { color: "#F59E0B" }]}>{streak}x Streak!</Text>
            </View>
          )}
        </View>

        {/* Lifelines Bar (Game Feature) */}
        {settings?.lifelinesEnabled !== false && (
          <View style={styles.lifelinesBar}>
            <Pressable
              onPress={useFiftyFifty}
              disabled={fiftyFiftyUsed || answerState !== "unanswered"}
              style={[
                styles.lifelineBtn,
                {
                  backgroundColor: colors.card,
                  borderColor: fiftyFiftyUsed ? colors.border : colors.primary,
                  opacity: fiftyFiftyUsed ? 0.45 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="circle-half-full"
                size={15}
                color={fiftyFiftyUsed ? colors.mutedForeground : colors.primary}
              />
              <Text
                style={[
                  styles.lifelineText,
                  { color: fiftyFiftyUsed ? colors.mutedForeground : colors.primary },
                ]}
              >
                50:50 Lifeline
              </Text>
            </Pressable>

            <Pressable
              onPress={useTimeFreeze}
              disabled={freezeUsed || answerState !== "unanswered"}
              style={[
                styles.lifelineBtn,
                {
                  backgroundColor: colors.card,
                  borderColor: freezeUsed ? colors.border : colors.accent,
                  opacity: freezeUsed ? 0.45 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="timer-sand"
                size={15}
                color={freezeUsed ? colors.mutedForeground : colors.accent}
              />
              <Text
                style={[
                  styles.lifelineText,
                  { color: freezeUsed ? colors.mutedForeground : colors.accent },
                ]}
              >
                +10s Freeze
              </Text>
            </Pressable>
          </View>
        )}

        {/* Question Card */}
        <Animated.View
          style={[
            styles.questionCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              transform: [{ translateY: cardAnim }],
            },
          ]}
        >
          {/* Subtle Category Art Accent */}
          <View style={styles.cardHeaderAccent}>
            <View style={styles.questionHeader}>
              <View style={[styles.qPill, { backgroundColor: catInfo.color + "18" }]}>
                <Text style={[styles.questionTag, { color: catInfo.color }]}>
                  QUESTION {currentIndex + 1}
                </Text>
              </View>
              <View style={[styles.diffPill, { backgroundColor: colors.muted }]}>
                <Text style={[styles.difficultyTag, { color: colors.mutedForeground }]}>
                  {currentQuestion.difficulty?.toUpperCase() ?? "STANDARD"}
                </Text>
              </View>
            </View>
          </View>

          <Text style={[styles.questionText, { color: colors.foreground }]}>
            {currentQuestion.question}
          </Text>
        </Animated.View>

        {/* Answer Options */}
        <View style={styles.options}>
          {currentQuestion.options.map((opt, idx) => {
            const isSelected = selectedIndex === idx;
            const isCorrect = idx === currentQuestion.correctIndex;
            const isHidden = hiddenOptions.includes(idx);
            let bg = colors.card;
            let border = colors.border;
            let textColor = colors.foreground;
            let badgeBg = colors.muted;
            let badgeText = colors.mutedForeground;

            if (answerState !== "unanswered") {
              if (isCorrect) {
                bg = colors.correctLight;
                border = colors.correct;
                textColor = colors.correct;
                badgeBg = colors.correct;
                badgeText = "#FFFFFF";
              } else if (isSelected && !isCorrect) {
                bg = colors.wrongLight;
                border = colors.wrong;
                textColor = colors.wrong;
                badgeBg = colors.wrong;
                badgeText = "#FFFFFF";
              } else {
                textColor = colors.mutedForeground;
              }
            }

            return (
              <AnswerOption
                key={idx}
                label={String.fromCharCode(65 + idx)}
                text={opt}
                bg={bg}
                border={border}
                textColor={textColor}
                badgeBg={badgeBg}
                badgeText={badgeText}
                disabled={answerState !== "unanswered"}
                hidden={isHidden}
                onPress={() => handleAnswer(idx)}
                isCorrect={answerState !== "unanswered" && isCorrect}
                isWrong={answerState !== "unanswered" && isSelected && !isCorrect}
              />
            );
          })}
        </View>

        {/* Trivia Fact / Explanation & Next Question Action */}
        {answerState !== "unanswered" && (
          <View style={styles.feedbackContainer}>
            {/* Status Feedback Banner */}
            <View
              style={[
                styles.resultStatusPill,
                {
                  backgroundColor:
                    answerState === "correct" ? colors.correctLight : colors.wrongLight,
                  borderColor:
                    answerState === "correct" ? colors.correct : colors.wrong,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={answerState === "correct" ? "check-decagram" : "close-circle"}
                size={18}
                color={answerState === "correct" ? colors.correct : colors.wrong}
              />
              <Text
                style={[
                  styles.resultStatusText,
                  { color: answerState === "correct" ? colors.correct : colors.wrong },
                ]}
              >
                {answerState === "correct"
                  ? "CORRECT ANSWER! +10 XP"
                  : selectedIndex === -1
                  ? "TIME EXPIRED! NO POINTS"
                  : "WRONG ANSWER!"}
              </Text>
            </View>

            {currentQuestion.explanation && (
              <View
                style={[
                  styles.explanationBox,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.explanationHeaderRow}>
                  <Feather
                    name="info"
                    size={15}
                    color={colors.accent}
                  />
                  <Text
                    style={[
                      styles.explanationTitle,
                      { color: colors.foreground },
                    ]}
                  >
                    Naija Cultural Fact
                  </Text>
                </View>
                <Text style={[styles.explanationText, { color: colors.mutedForeground }]}>
                  {currentQuestion.explanation}
                </Text>
              </View>
            )}

            {/* Fitts' Law Primary Action Button: Next Question */}
            <Pressable
              onPress={() => {
                soundEffects.playTick();
                advanceQuestion();
              }}
              style={styles.nextBtnWrap}
            >
              <LinearGradient
                colors={["#145C3A", "#238451"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.nextBtn}
              >
                <Text style={styles.nextBtnText}>
                  {currentIndex + 1 < questions.length ? "Next Question" : "See Final Score"}
                </Text>
                <Feather name="arrow-right" size={18} color="#FFFFFF" />
              </LinearGradient>
            </Pressable>
          </View>
        )}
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
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topCenter: {
    alignItems: "center",
    gap: 3,
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  categoryPillText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  progressCountText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  soundBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  scoreText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  progressTrack: {
    flexDirection: "row",
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    gap: 3,
    marginBottom: 14,
  },
  progressBarSegment: {
    borderRadius: 2,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  timerTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  timerFill: {
    height: "100%",
    borderRadius: 3,
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  timerText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  streakBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  streakText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  lifelinesBar: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  lifelineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  lifelineText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  questionCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderAccent: {
    marginBottom: 10,
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  qPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  questionTag: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  diffPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  difficultyTag: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  questionText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 25,
  },
  options: {
    marginBottom: 8,
  },
  hiddenOption: {
    height: 56,
    marginBottom: 10,
    opacity: 0,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 56,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  optionBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  optionBadgeText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  optionText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    flex: 1,
    lineHeight: 21,
  },
  correctIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  wrongIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  feedbackContainer: {
    marginTop: 4,
  },
  resultStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  resultStatusText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  explanationBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  explanationHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  explanationTitle: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  explanationText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
  },
  nextBtnWrap: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    gap: 8,
  },
  nextBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
});
