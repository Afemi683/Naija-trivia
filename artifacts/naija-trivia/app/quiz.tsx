import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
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

import { useNetwork } from "@/context/NetworkContext";
import { getOfflineQuestions } from "@/data/offline-questions";
import { CATEGORIES, Category, Question, getRandomQuestions } from "@/data/questions";
import { useColors } from "@/hooks/useColors";

const QUESTION_COUNT = 10;
const TIMER_SECONDS = 15;

type AnswerState = "unanswered" | "correct" | "wrong";

export default function QuizScreen() {
  const { category } = useLocalSearchParams<{ category: Category }>();
  const { isOnline } = useNetwork();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";

  const cat = category ?? "history";
  const catInfo = CATEGORIES[cat] ?? CATEGORIES.history;

  // Online: full random pool (200 questions). Offline: fixed 10-question bank.
  const [questions] = useState<Question[]>(() =>
    isOnline
      ? getRandomQuestions(cat, QUESTION_COUNT)
      : getOfflineQuestions(cat)
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [answerState, setAnswerState] = useState<AnswerState>("unanswered");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [startTime] = useState(Date.now());

  const timerAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cardAnim = useRef(new Animated.Value(0)).current;

  const currentQuestion = questions[currentIndex];

  const animateCardIn = useCallback(() => {
    cardAnim.setValue(30);
    Animated.spring(cardAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 90,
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

      if (isCorrect) {
        setScore((s) => s + 1);
        const newStreak = streak + 1;
        setStreak(newStreak);
        setMaxStreak((ms) => Math.max(ms, newStreak));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setStreak(0);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    },
    [answerState, currentQuestion, stopTimer, streak]
  );

  const advanceQuestion = useCallback(() => {
    const nextIndex = currentIndex + 1;
    if (nextIndex >= questions.length) {
      const elapsed = Date.now() - startTime;
      router.replace({
        pathname: "/results",
        params: {
          category: cat,
          score: String(score + (answerState === "correct" ? 0 : 0)),
          finalScore: String(answerState === "correct" ? score : score),
          totalQuestions: String(questions.length),
          streak: String(maxStreak),
          timeMs: String(elapsed),
          offlineMode: isOnline ? "0" : "1",
        },
      });
    } else {
      setCurrentIndex(nextIndex);
      setSelectedIndex(null);
      setAnswerState("unanswered");
      setTimeLeft(TIMER_SECONDS);
      timerAnim.setValue(1);
    }
  }, [currentIndex, questions.length, score, answerState, maxStreak, cat, startTime, timerAnim, isOnline]);

  useEffect(() => {
    if (answerState !== "unanswered") {
      const t = setTimeout(advanceQuestion, 1400);
      return () => clearTimeout(t);
    }
  }, [answerState, advanceQuestion]);

  useEffect(() => {
    if (answerState !== "unanswered") return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleAnswer(-1, true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    Animated.timing(timerAnim, {
      toValue: 0,
      duration: TIMER_SECONDS * 1000,
      useNativeDriver: false,
    }).start();

    return () => stopTimer();
  }, [currentIndex, answerState, handleAnswer, stopTimer, timerAnim]);

  const timerWidth = timerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  const timerColor =
    timeLeft > 7 ? colors.primary : timeLeft > 3 ? colors.accent : colors.wrong;
  const topPad = isWeb ? 40 : insets.top;
  const botPad = isWeb ? 34 : insets.bottom;

  if (!currentQuestion) return null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Offline Mode Chip */}
      {!isOnline && (
        <View style={[styles.offlineChip, { top: topPad + 56, backgroundColor: colors.accent + "18", borderColor: colors.accent + "40" }]}>
          <Feather name="wifi-off" size={11} color={colors.accent} />
          <Text style={[styles.offlineChipText, { color: colors.accent }]}>Offline Mode</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 12, paddingBottom: botPad + 24 },
        ]}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => {
              stopTimer();
              router.back();
            }}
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
              Question {currentIndex + 1} of {questions.length}
            </Text>
          </View>

          {/* Current Score Badge */}
          <View style={[styles.scoreBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
            <Text style={[styles.scoreText, { color: colors.foreground }]}>{score}</Text>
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

        {/* Timer Bar & Streak Row */}
        <View style={styles.timerRow}>
          <View style={[styles.timerTrack, { backgroundColor: colors.muted }]}>
            <Animated.View
              style={[
                styles.timerFill,
                { width: timerWidth, backgroundColor: timerColor },
              ]}
            />
          </View>

          <View style={styles.timerPill}>
            <Feather name="clock" size={13} color={timerColor} />
            <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft}s</Text>
          </View>

          {streak >= 2 && (
            <View style={[styles.streakBadge, { backgroundColor: colors.accent + "20" }]}>
              <MaterialCommunityIcons name="fire" size={14} color="#F59E0B" />
              <Text style={[styles.streakText, { color: "#F59E0B" }]}>{streak}x Streak!</Text>
            </View>
          )}
        </View>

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
          <View style={styles.questionHeader}>
            <Text style={[styles.questionTag, { color: colors.mutedForeground }]}>
              QUESTION {currentIndex + 1}
            </Text>
            <Text style={[styles.difficultyTag, { color: catInfo.color }]}>
              {currentQuestion.difficulty?.toUpperCase() ?? "STANDARD"}
            </Text>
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
            let bg = colors.card;
            let border = colors.border;
            let textColor = colors.foreground;
            let badgeBg = colors.muted;
            let badgeText = colors.mutedForeground;

            if (answerState !== "unanswered") {
              if (isCorrect) {
                bg = colors.correct + "18";
                border = colors.correct;
                textColor = colors.correct;
                badgeBg = colors.correct;
                badgeText = "#FFFFFF";
              } else if (isSelected && !isCorrect) {
                bg = colors.wrong + "18";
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
                onPress={() => handleAnswer(idx)}
                isCorrect={answerState !== "unanswered" && isCorrect}
                isWrong={answerState !== "unanswered" && isSelected && !isCorrect}
              />
            );
          })}
        </View>

        {/* Explanation Callout */}
        {answerState !== "unanswered" && currentQuestion.explanation && (
          <Animated.View
            style={[
              styles.explanationBox,
              {
                backgroundColor:
                  answerState === "correct"
                    ? colors.correct + "15"
                    : colors.wrong + "15",
                borderColor:
                  answerState === "correct" ? colors.correct : colors.wrong,
              },
            ]}
          >
            <Feather
              name={answerState === "correct" ? "check-circle" : "info"}
              size={16}
              color={answerState === "correct" ? colors.correct : colors.wrong}
            />
            <Text
              style={[
                styles.explanationText,
                {
                  color:
                    answerState === "correct" ? colors.correct : colors.wrong,
                },
              ]}
            >
              {currentQuestion.explanation}
            </Text>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function AnswerOption({
  label,
  text,
  bg,
  border,
  textColor,
  badgeBg,
  badgeText,
  disabled,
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
  onPress: () => void;
  isCorrect: boolean;
  isWrong: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    if (disabled) return;
    Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start();
  };
  const onPressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        style={[
          styles.option,
          { backgroundColor: bg, borderColor: border },
        ]}
      >
        <View style={[styles.optionBadge, { backgroundColor: badgeBg }]}>
          <Text style={[styles.optionBadgeText, { color: badgeText }]}>
            {isCorrect ? "✓" : isWrong ? "✕" : label}
          </Text>
        </View>
        <Text style={[styles.optionText, { color: textColor }]}>{text}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    paddingHorizontal: 20,
    maxWidth: 620,
    width: "100%",
    alignSelf: "center",
  },
  offlineChip: {
    position: "absolute",
    alignSelf: "center",
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  offlineChipText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topCenter: {
    alignItems: "center",
  },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 2,
  },
  categoryPillText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.3,
  },
  progressCountText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  scoreBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scoreText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },

  /* Progress Track */
  progressTrack: {
    flexDirection: "row",
    gap: 4,
    marginBottom: 12,
  },
  progressBarSegment: {
    height: 4,
    borderRadius: 2,
  },

  /* Timer Row */
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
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
  },
  timerText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  streakBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    gap: 3,
  },
  streakText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },

  /* Question Card */
  questionCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 22,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  questionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  questionTag: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  difficultyTag: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  questionText: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 27,
  },

  /* Options */
  options: {
    gap: 10,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  optionBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  optionBadgeText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    lineHeight: 21,
  },

  /* Explanation */
  explanationBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 14,
    gap: 10,
  },
  explanationText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    lineHeight: 19,
  },
});
