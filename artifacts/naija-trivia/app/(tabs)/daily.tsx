import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useGame } from "@/context/GameContext";
import { useTheme } from "@/context/ThemeContext";
import {
  DAILY_QUESTION_COUNT,
  getLastNDates,
  getTodayDateString,
  getDailyQuestions,
} from "@/data/daily";
import { CATEGORIES, Question } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";

const TIMER_SECONDS = 20;
const CALENDAR_DAYS = 14;
const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;

type Phase = "intro" | "quiz" | "done";

function StreakHero({ streak, longestStreak }: { streak: number; longestStreak: number }) {
  const colors = useColors();
  const scaleAnim = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 70, friction: 8 }).start();
  }, [scaleAnim]);

  return (
    <Animated.View
      style={[
        styles.streakHero,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View style={styles.streakMain}>
        <View style={[styles.flameCircle, { backgroundColor: "#F59E0B18" }]}>
          <MaterialCommunityIcons name="fire" size={36} color={streak > 0 ? "#F59E0B" : colors.mutedForeground} />
        </View>
        <View>
          <Text style={[styles.streakNumber, { color: streak > 0 ? "#F59E0B" : colors.foreground }]}>
            {streak}
          </Text>
          <Text style={[styles.streakLabel, { color: colors.mutedForeground }]}>Day Streak</Text>
        </View>
      </View>

      <View style={[styles.streakDivider, { backgroundColor: colors.border }]} />

      <View style={styles.streakBest}>
        <View style={styles.streakBestIconRow}>
          <MaterialCommunityIcons name="trophy" size={16} color={colors.accent} />
          <Text style={[styles.streakBestNum, { color: colors.foreground }]}>{longestStreak}</Text>
        </View>
        <Text style={[styles.streakBestLabel, { color: colors.mutedForeground }]}>Personal Best</Text>
      </View>
    </Animated.View>
  );
}

function CalendarStrip({
  dates,
  history,
  today,
}: {
  dates: string[];
  history: { date: string; completed: boolean; score: number; total: number }[];
  today: string;
}) {
  const colors = useColors();
  const historyMap = new Map(history.map((r) => [r.date, r]));
  const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  return (
    <View style={[styles.calendar, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.calendarHeaderRow}>
        <Text style={[styles.calendarTitle, { color: colors.foreground }]}>Activity Streak</Text>
        <Text style={[styles.calendarSubtitle, { color: colors.mutedForeground }]}>Last 14 days</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.calendarScroll}>
        {[...dates].reverse().map((d) => {
          const record = historyMap.get(d);
          const isToday = d === today;
          const dayOfWeek = new Date(d + "T12:00:00").getDay();
          const dayNum = parseInt(d.split("-")[2], 10);
          const filled = record?.completed ?? false;
          const pct = record ? Math.round((record.score / record.total) * 100) : 0;
          const dotColor = filled ? (pct >= 80 ? colors.primary : pct >= 50 ? colors.accent : colors.wrong) : "transparent";

          return (
            <View key={d} style={styles.calDay}>
              <Text style={[styles.calDayLabel, { color: colors.mutedForeground }]}>{DAY_LABELS[dayOfWeek]}</Text>
              <View
                style={[
                  styles.calDayCircle,
                  {
                    backgroundColor: filled ? dotColor : "transparent",
                    borderColor: isToday ? colors.accent : filled ? dotColor : colors.border,
                    borderWidth: isToday ? 2 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.calDayNum,
                    { color: filled ? "#FFFFFF" : isToday ? colors.accent : colors.foreground },
                  ]}
                >
                  {dayNum}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.calendarLegend}>
        {[
          { color: colors.primary, label: "≥80% Score" },
          { color: colors.accent, label: "50–79%" },
          { color: colors.wrong, label: "<50%" },
        ].map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.color }]} />
            <Text style={[styles.legendText, { color: colors.mutedForeground }]}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function DailyScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const isWeb = Platform.OS === "web";
  const { daily, completeDailyChallenge, hasDailyBeenPlayed } = useGame();

  const today = getTodayDateString();
  const alreadyPlayed = hasDailyBeenPlayed(today);

  const [phase, setPhase] = useState<Phase>(alreadyPlayed ? "done" : "intro");
  const [questions] = useState<Question[]>(() => getDailyQuestions(today));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [answerState, setAnswerState] = useState<"unanswered" | "correct" | "wrong">("unanswered");
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const timerAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cardAnim = useRef(new Animated.Value(0)).current;

  const topPad = isWeb ? 4 : Math.max(4, insets.top - 10);
  const botPad = (isWeb ? 24 : insets.bottom) + TAB_BAR_H;

  const dates = getLastNDates(CALENDAR_DAYS);
  const currentQ = questions[currentIndex];

  const categoryCounts = useMemo(() => {
    return {
      history: questions.filter((q) => q.category === "history").length,
      geography: questions.filter((q) => q.category === "geography").length,
      "current-affairs": questions.filter((q) => q.category === "current-affairs").length,
    };
  }, [questions]);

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
      const isCorrect = !timedOut && idx === currentQ.correctIndex;
      setSelectedIndex(timedOut ? -1 : idx);
      setAnswerState(isCorrect ? "correct" : "wrong");
      if (isCorrect) {
        setScore((s) => s + 1);
        soundEffects.playCorrect();
      } else {
        soundEffects.playWrong();
      }
    },
    [answerState, currentQ, stopTimer]
  );

  const advanceQuestion = useCallback(async () => {
    const next = currentIndex + 1;
    if (next >= questions.length) {
      await completeDailyChallenge(today, score, questions.length);
      soundEffects.playStreakFanfare();
      setPhase("done");
    } else {
      setCurrentIndex(next);
      setSelectedIndex(null);
      setAnswerState("unanswered");
      setTimeLeft(TIMER_SECONDS);
      timerAnim.setValue(1);
      cardAnim.setValue(30);
      Animated.spring(cardAnim, { toValue: 0, useNativeDriver: true, tension: 90, friction: 12 }).start();
    }
  }, [currentIndex, questions.length, score, completeDailyChallenge, today, timerAnim, cardAnim]);

  useEffect(() => {
    if (phase !== "quiz" || answerState !== "unanswered") return;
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
    Animated.timing(timerAnim, { toValue: 0, duration: timeLeft * 1000, useNativeDriver: false }).start();
    return () => stopTimer();
  }, [currentIndex, phase, answerState, handleAnswer, stopTimer, timerAnim, timeLeft]);

  useEffect(() => {
    cardAnim.setValue(30);
    Animated.spring(cardAnim, { toValue: 0, useNativeDriver: true, tension: 90, friction: 12 }).start();
  }, [currentIndex, cardAnim]);

  const timerWidth = timerAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  const timerColor = timeLeft > 10 ? colors.primary : timeLeft > 5 ? colors.accent : colors.wrong;
  const todayRecord = daily.history.find((r) => r.date === today);

  if (phase === "intro" || phase === "done") {
    const isDone = phase === "done";
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: topPad, paddingBottom: botPad + 16 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.topHeader}>
            <View>
              <Text style={[styles.headerTitle, { color: colors.foreground }]}>Daily Challenge</Text>
              <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
                Complete 20 curated daily questions to build your streak
              </Text>
            </View>
          </View>

          {/* Streak Hero Card */}
          <StreakHero streak={daily.streak} longestStreak={daily.longestStreak} />

          {/* Today's Completion Card */}
          {isDone && todayRecord && (
            <View style={[styles.todayResult, { backgroundColor: colors.card, borderColor: colors.primary }]}>
              <View style={[styles.todayResultIconWrap, { backgroundColor: colors.primary + "18" }]}>
                <MaterialCommunityIcons name="check-decagram" size={28} color={colors.primary} />
              </View>
              <View style={styles.todayResultBody}>
                <Text style={[styles.todayResultTitle, { color: colors.foreground }]}>Today's Quest Finished!</Text>
                <Text style={[styles.todayResultScore, { color: colors.primary }]}>
                  {todayRecord.score} of {todayRecord.total} questions correct
                </Text>
              </View>
            </View>
          )}

          {/* 14-Day Activity Tracker */}
          <CalendarStrip dates={dates} history={daily.history} today={today} />

          {/* Action Button */}
          {!isDone ? (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setPhase("quiz");
              }}
              style={styles.startBtnWrap}
            >
              <LinearGradient
                colors={["#145C3A", "#238451"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.startBtn}
              >
                <MaterialCommunityIcons name="lightning-bolt" size={22} color="#FFFFFF" />
                <Text style={styles.startBtnText}>Start Today's Challenge</Text>
              </LinearGradient>
            </Pressable>
          ) : (
            <View style={[styles.doneNote, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="clock" size={16} color={colors.accent} />
              <Text style={[styles.doneNoteText, { color: colors.foreground }]}>
                Next daily quest unlocks tomorrow at midnight!
              </Text>
            </View>
          )}

          {/* Today's Curriculum Mix Deck (Before completing) */}
          {!isDone ? (
            <View style={[styles.curriculumMixCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.curriculumHeaderRow}>
                <View>
                  <Text style={[styles.curriculumTitle, { color: colors.foreground }]}>Today's Curriculum Mix</Text>
                  <Text style={[styles.curriculumSubtitle, { color: colors.mutedForeground }]}>
                    20 curriculum-aligned questions refreshed daily
                  </Text>
                </View>
                <View style={[styles.curriculumTag, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.curriculumTagText, { color: colors.primary }]}>DAILY SET</Text>
                </View>
              </View>

              {/* Topic Breakdown Bars */}
              <View style={styles.topicRow}>
                <View style={styles.topicMetaRow}>
                  <View style={[styles.topicDot, { backgroundColor: "#145C3A" }]} />
                  <Text style={[styles.topicName, { color: colors.foreground }]}>Nigerian History</Text>
                  <Text style={[styles.topicCount, { color: colors.mutedForeground }]}>
                    {categoryCounts.history} Questions
                  </Text>
                </View>
                <View style={[styles.topicTrack, { backgroundColor: colors.muted }]}>
                  <View
                    style={[
                      styles.topicFill,
                      {
                        width: `${Math.round((categoryCounts.history / questions.length) * 100)}%`,
                        backgroundColor: "#145C3A",
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.topicRow}>
                <View style={styles.topicMetaRow}>
                  <View style={[styles.topicDot, { backgroundColor: "#3B82F6" }]} />
                  <Text style={[styles.topicName, { color: colors.foreground }]}>36 States & Geography</Text>
                  <Text style={[styles.topicCount, { color: colors.mutedForeground }]}>
                    {categoryCounts.geography} Questions
                  </Text>
                </View>
                <View style={[styles.topicTrack, { backgroundColor: colors.muted }]}>
                  <View
                    style={[
                      styles.topicFill,
                      {
                        width: `${Math.round((categoryCounts.geography / questions.length) * 100)}%`,
                        backgroundColor: "#3B82F6",
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.topicRow}>
                <View style={styles.topicMetaRow}>
                  <View style={[styles.topicDot, { backgroundColor: "#F59E0B" }]} />
                  <Text style={[styles.topicName, { color: colors.foreground }]}>Civic & Current Affairs</Text>
                  <Text style={[styles.topicCount, { color: colors.mutedForeground }]}>
                    {categoryCounts["current-affairs"]} Questions
                  </Text>
                </View>
                <View style={[styles.topicTrack, { backgroundColor: colors.muted }]}>
                  <View
                    style={[
                      styles.topicFill,
                      {
                        width: `${Math.round((categoryCounts["current-affairs"] / questions.length) * 100)}%`,
                        backgroundColor: "#F59E0B",
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Perks Row */}
              <View style={[styles.perksRow, { borderTopColor: colors.border }]}>
                <View style={styles.perkItem}>
                  <MaterialCommunityIcons name="lightning-bolt" size={15} color={colors.accent} />
                  <Text style={[styles.perkText, { color: colors.foreground }]}>+100 XP Bonus</Text>
                </View>
                <View style={[styles.perkDivider, { backgroundColor: colors.border }]} />
                <View style={styles.perkItem}>
                  <Feather name="clock" size={13} color={colors.primary} />
                  <Text style={[styles.perkText, { color: colors.foreground }]}>~5 Mins Time</Text>
                </View>
                <View style={[styles.perkDivider, { backgroundColor: colors.border }]} />
                <View style={styles.perkItem}>
                  <MaterialCommunityIcons name="fire" size={15} color="#F59E0B" />
                  <Text style={[styles.perkText, { color: colors.foreground }]}>Streak Multiplier</Text>
                </View>
              </View>
            </View>
          ) : (
            <View>
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
                TODAY'S QUESTIONS REVIEW ({questions.length})
              </Text>
              {questions.map((q, i) => {
                const catInfo = CATEGORIES[q.category] ?? CATEGORIES.history;
                return (
                  <View
                    key={q.id}
                    style={[styles.questionPreview, { backgroundColor: colors.card, borderColor: colors.border }]}
                  >
                    <View style={[styles.qNumBadge, { backgroundColor: catInfo.color + "18" }]}>
                      <Text style={[styles.qNumText, { color: catInfo.color }]}>{i + 1}</Text>
                    </View>
                    <View style={styles.qPreviewBody}>
                      <Text style={[styles.qCatLabel, { color: catInfo.color }]}>{catInfo.label}</Text>
                      <Text style={[styles.qPreviewText, { color: colors.foreground }]}>
                        {q.question}
                      </Text>
                      {q.explanation && (
                        <Text style={[styles.qExplanationSmall, { color: colors.mutedForeground }]}>
                          💡 {q.explanation}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  if (!currentQ) return null;

  const currentCatInfo = CATEGORIES[currentQ.category] ?? CATEGORIES.history;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad, paddingBottom: botPad + 16 },
        ]}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar */}
        <View style={styles.quizTopBar}>
          <Pressable
            onPress={() => {
              Alert.alert("Quit Daily Quest?", "Are you sure you want to exit today's challenge?", [
                { text: "Keep Playing", style: "cancel" },
                {
                  text: "Exit",
                  style: "destructive",
                  onPress: () => {
                    stopTimer();
                    setPhase("intro");
                    setCurrentIndex(0);
                    setScore(0);
                    setAnswerState("unanswered");
                    setTimeLeft(TIMER_SECONDS);
                  },
                },
              ]);
            }}
            hitSlop={12}
            style={[styles.quizCloseBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="x" size={18} color={colors.foreground} />
          </Pressable>

          <View style={styles.quizCenterHeader}>
            <View style={[styles.categoryPill, { backgroundColor: currentCatInfo.color + "18" }]}>
              <Feather name={currentCatInfo.icon as any} size={12} color={currentCatInfo.color} />
              <Text style={[styles.categoryPillText, { color: currentCatInfo.color }]}>
                {currentCatInfo.label}
              </Text>
            </View>
            <Text style={[styles.quizCountText, { color: colors.mutedForeground }]}>
              Daily Question {currentIndex + 1} of {questions.length}
            </Text>
          </View>

          <View style={[styles.quizScoreBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
            <Text style={[styles.quizScoreText, { color: colors.foreground }]}>{score}</Text>
          </View>
        </View>

        {/* Timer Bar */}
        <View style={styles.timerRow}>
          <View style={[styles.timerTrack, { backgroundColor: colors.muted }]}>
            <Animated.View style={[styles.timerFill, { width: timerWidth, backgroundColor: timerColor }]} />
          </View>
          <View style={styles.timerPill}>
            <Feather name="clock" size={13} color={timerColor} />
            <Text style={[styles.timerPillText, { color: timerColor }]}>{timeLeft}s</Text>
          </View>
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
          <Text style={[styles.questionCardTag, { color: colors.mutedForeground }]}>
            QUESTION {currentIndex + 1}
          </Text>
          <Text style={[styles.questionCardText, { color: colors.foreground }]}>
            {currentQ.question}
          </Text>
        </Animated.View>

        {/* Options */}
        <View style={styles.options}>
          {currentQ.options.map((opt, idx) => {
            const isSelected = selectedIndex === idx;
            const isCorrect = idx === currentQ.correctIndex;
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
              <Pressable
                key={idx}
                onPress={() => handleAnswer(idx)}
                disabled={answerState !== "unanswered"}
                style={[styles.option, { backgroundColor: bg, borderColor: border }]}
              >
                <View style={[styles.optionBadge, { backgroundColor: badgeBg }]}>
                  <Text style={[styles.optionBadgeText, { color: badgeText }]}>
                    {answerState !== "unanswered" && isCorrect
                      ? "✓"
                      : answerState !== "unanswered" && isSelected && !isCorrect
                      ? "✕"
                      : String.fromCharCode(65 + idx)}
                  </Text>
                </View>
                <Text style={[styles.optionText, { color: textColor }]}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Explanation & Next Question */}
        {answerState !== "unanswered" && (
          <View style={{ marginTop: 8 }}>
            {currentQ.explanation && (
              <View
                style={[
                  styles.explanationBox,
                  {
                    backgroundColor:
                      answerState === "correct" ? colors.correct + "15" : colors.wrong + "15",
                    borderColor: answerState === "correct" ? colors.correct : colors.wrong,
                  },
                ]}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <Feather
                    name={answerState === "correct" ? "check-circle" : "info"}
                    size={15}
                    color={answerState === "correct" ? colors.correct : colors.wrong}
                  />
                  <Text
                    style={{
                      fontFamily: "Inter_700Bold",
                      fontSize: 13,
                      color: answerState === "correct" ? colors.correct : colors.wrong,
                    }}
                  >
                    {answerState === "correct" ? "Correct Answer!" : "Did You Know?"}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.explanationText,
                    { color: colors.foreground, lineHeight: 18 },
                  ]}
                >
                  {currentQ.explanation}
                </Text>
              </View>
            )}

            <Pressable
              onPress={() => {
                soundEffects.playTick();
                advanceQuestion();
              }}
              style={{
                borderRadius: 16,
                overflow: "hidden",
                marginTop: 6,
                shadowColor: "#145C3A",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.25,
                shadowRadius: 8,
                elevation: 3,
              }}
            >
              <LinearGradient
                colors={["#145C3A", "#238451"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 14,
                  gap: 8,
                }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontFamily: "Inter_700Bold" }}>
                  {currentIndex + 1 < questions.length ? "Next Question" : "Complete Quest"}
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
  container: { flex: 1 },
  scroll: {
    paddingHorizontal: 20,
    maxWidth: 620,
    width: "100%",
    alignSelf: "center",
  },
  topHeader: {
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
    lineHeight: 18,
  },

  /* Streak Hero */
  streakHero: {
    flexDirection: "row",
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  streakMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  flameCircle: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  streakNumber: {
    fontSize: 34,
    fontFamily: "Inter_700Bold",
    lineHeight: 38,
  },
  streakLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  streakDivider: {
    width: StyleSheet.hairlineWidth,
    height: 38,
    marginHorizontal: 16,
  },
  streakBest: {
    alignItems: "center",
  },
  streakBestIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  streakBestNum: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  streakBestLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  /* Calendar */
  calendar: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 20,
  },
  calendarHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  calendarTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  calendarSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  calendarScroll: {
    gap: 8,
    paddingBottom: 6,
  },
  calDay: {
    alignItems: "center",
    gap: 6,
    width: 34,
  },
  calDayLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
  },
  calDayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  calDayNum: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  calendarLegend: {
    flexDirection: "row",
    gap: 16,
    justifyContent: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(150, 150, 150, 0.2)",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },

  /* Today Result */
  todayResult: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 16,
    gap: 14,
  },
  todayResultIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  todayResultBody: { flex: 1 },
  todayResultTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  todayResultScore: { fontSize: 13, fontFamily: "Inter_500Medium", marginTop: 2 },

  /* Start Button */
  startBtnWrap: {
    marginBottom: 24,
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    paddingVertical: 16,
    gap: 10,
    shadowColor: "#145C3A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  startBtnText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  doneNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginBottom: 24,
  },
  doneNoteText: { fontSize: 13, fontFamily: "Inter_500Medium" },

  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  questionPreview: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  qNumBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  qNumText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  qPreviewBody: { flex: 1 },
  qCatLabel: { fontSize: 11, fontFamily: "Inter_700Bold", marginBottom: 2 },
  qPreviewText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  qExplanationSmall: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 4, lineHeight: 16 },

  /* Curriculum Mix Card */
  curriculumMixCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    gap: 12,
  },
  curriculumHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  curriculumTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  curriculumSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  curriculumTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  curriculumTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  topicRow: {
    gap: 6,
  },
  topicMetaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  topicDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  topicName: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  topicCount: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  topicTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  topicFill: {
    height: 6,
    borderRadius: 3,
  },
  perksRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingTop: 12,
    borderTopWidth: 1,
    marginTop: 4,
  },
  perkItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  perkText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  perkDivider: {
    width: 1,
    height: 14,
  },

  /* Quiz HUD */
  quizTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  quizCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  quizCenterHeader: {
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
  },
  quizCountText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  quizScoreBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  quizScoreText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },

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
  timerPillText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },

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
  questionCardTag: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  questionCardText: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 27,
  },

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
