import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useGame } from "@/context/GameContext";
import { useNetwork } from "@/context/NetworkContext";
import { ThemePreference, useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import soundEffects from "@/services/SoundEffects";
import {
  formatHour,
  HOUR_OPTIONS,
  useNotifications,
} from "@/hooks/useNotifications";

const TAB_BAR_H = Platform.OS === "ios" ? 88 : 68;

function InitialsAvatar({ name, size = 76 }: { name: string; size?: number }) {
  const colors = useColors();
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <LinearGradient
      colors={["#008751", "#059669"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        avatarStyles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[avatarStyles.text, { fontSize: size * 0.36, color: "#FFFFFF" }]}>
        {initials || "?"}
      </Text>
    </LinearGradient>
  );
}

const avatarStyles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  text: { fontFamily: "Inter_700Bold" },
});

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) {
  const colors = useColors();
  return (
    <View style={[statStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[statStyles.iconWrap, { backgroundColor: color + "18" }]}>{icon}</View>
      <Text style={[statStyles.value, { color: colors.foreground }]}>{value}</Text>
      <Text style={[statStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 6,
    minWidth: "46%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  value: { fontSize: 22, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5 },
});

function ThemeOptionButton({
  pref,
  label,
  icon,
}: {
  pref: ThemePreference;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}) {
  const colors = useColors();
  const { preference, setPreference } = useTheme();
  const active = preference === pref;

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        setPreference(pref);
      }}
      style={[
        themeStyles.option,
        {
          backgroundColor: active ? colors.primary : "transparent",
        },
      ]}
    >
      <Feather name={icon} size={15} color={active ? "#FFFFFF" : colors.mutedForeground} />
      <Text
        style={[
          themeStyles.optionText,
          { color: active ? "#FFFFFF" : colors.mutedForeground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const themeStyles = StyleSheet.create({
  option: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  optionText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

function NetworkStatusRow() {
  const colors = useColors();
  const { isOnline } = useNetwork();
  const { pendingSyncCount } = useGame();

  return (
    <View
      style={[
        netStyles.row,
        {
          backgroundColor: isOnline ? "#10B98114" : "#F59E0B14",
          borderColor: isOnline ? "#10B98135" : "#F59E0B35",
        },
      ]}
    >
      <Feather
        name={isOnline ? "wifi" : "wifi-off"}
        size={14}
        color={isOnline ? "#10B981" : "#F59E0B"}
      />
      <Text style={[netStyles.text, { color: isOnline ? "#10B981" : "#F59E0B" }]}>
        {isOnline ? "Network Connected · Live Sync Active" : "Offline Mode · Saved locally"}
      </Text>
      {pendingSyncCount > 0 && (
        <View style={[netStyles.badge, { backgroundColor: colors.accent + "22", borderColor: colors.accent }]}>
          <MaterialCommunityIcons name="cloud-upload-outline" size={11} color={colors.accent} />
          <Text style={[netStyles.badgeText, { color: colors.accent }]}>
            {pendingSyncCount} pending
          </Text>
        </View>
      )}
    </View>
  );
}

const netStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    marginBottom: 16,
  },
  text: { flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 10, fontFamily: "Inter_700Bold" },
});

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === "dark";
  const isWeb = Platform.OS === "web";
  const { user, role, isAdmin, isGuest, isOfflineGuest, logout, updateProfile } = useAuth();
  const { leaderboard, daily, pendingSyncCount } = useGame();
  const { isOnline } = useNetwork();
  const notif = useNotifications();
  const [isSoundMuted, setIsSoundMuted] = useState(soundEffects.getSfxMuted());

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
    if (Platform.OS === "android") {
      (RNStatusBar as any).setBackgroundColor?.("transparent", true);
      (RNStatusBar as any).setTranslucent?.(true);
    }
  }, [isDark]);

  // Edit Name Modal State
  const [isEditNameModalOpen, setIsEditNameModalOpen] = useState(false);
  const [editNameInput, setEditNameInput] = useState(user?.name ?? "");
  const [isSavingName, setIsSavingName] = useState(false);

  const topPad = isWeb ? 12 : Math.max(insets.top, 6);
  const botPad = (isWeb ? 24 : insets.bottom) + TAB_BAR_H;

  const totalGames = leaderboard.length;
  const totalScore = leaderboard.reduce((s, e) => s + e.score, 0);
  const totalQ = leaderboard.reduce((s, e) => s + e.totalQuestions, 0);
  const accuracy = totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0;
  const bestStreak = leaderboard.reduce((s, e) => Math.max(s, e.streak), 0);
  const gamesPlayed = daily.history.filter((r) => r.completed).length;
  const offlineGames = leaderboard.filter((e) => e.offlineMode).length;

  // Title rank
  const scholarRank =
    totalGames >= 30 && accuracy >= 80
      ? "Grand Naija Whiz 👑"
      : totalGames >= 15
      ? "Lagos Scholar ⭐"
      : totalGames >= 5
      ? "Rising Challenger 🇳🇬"
      : "Novice Explorer 🧭";

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          await logout();
        },
      },
    ]);
  };

  const handleToggleNotif = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await notif.toggle();
  };

  const handleHourSelect = async (h: number) => {
    Haptics.selectionAsync();
    await notif.setHour(h);
  };

  const guestLabel = isOfflineGuest ? "Offline Explorer" : "Guest Explorer";
  const guestDesc = isOfflineGuest
    ? "Playing offline · Progress saved to device"
    : "Scores saved on this device only";

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: topPad + 4, paddingBottom: botPad + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.topHeader}>
          <Text style={[styles.pageTitle, { color: colors.foreground }]}>Your Profile</Text>
          <Text style={[styles.pageSubtitle, { color: colors.mutedForeground }]}>
            Progress, preferences & settings
          </Text>
        </View>

        {/* Network status */}
        <NetworkStatusRow />

        {/* Identity Hero Card */}
        <View style={[styles.identityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {isGuest ? (
            <View
              style={[
                styles.guestAvatar,
                { backgroundColor: colors.muted, borderColor: colors.border },
              ]}
            >
              <Feather name="user" size={34} color={colors.mutedForeground} />
            </View>
          ) : (
            <InitialsAvatar name={user?.name ?? "?"} />
          )}

          <View style={styles.identityBody}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[styles.displayName, { color: colors.foreground }]}>
                {isGuest ? guestLabel : user?.name}
              </Text>
              {!isGuest && !!user && (
                <Pressable
                  onPress={() => {
                    setEditNameInput(user.name);
                    setIsEditNameModalOpen(true);
                  }}
                  hitSlop={10}
                  style={[styles.editIconBadge, { backgroundColor: colors.primaryLight }]}
                >
                  <Feather name="edit-2" size={12} color={colors.primary} />
                </Pressable>
              )}
            </View>
            <Text style={[styles.emailText, { color: colors.mutedForeground }]}>
              {isGuest ? guestDesc : user?.email}
            </Text>
            <View
              style={[
                styles.rankBadgePill,
                {
                  backgroundColor: colors.primary + "18",
                  borderColor: colors.primary + "40",
                },
              ]}
            >
              <Text style={[styles.rankBadgePillText, { color: colors.primary }]}>{scholarRank}</Text>
            </View>
          </View>
        </View>

        {/* Career Stats Grid */}
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>CAREER STATISTICS</Text>
        <View style={styles.statsGrid}>
          <StatCard
            label="Quizzes Played"
            value={String(totalGames)}
            icon={<Feather name="play" size={18} color={colors.primary} />}
            color={colors.primary}
          />
          <StatCard
            label="Overall Accuracy"
            value={`${accuracy}%`}
            icon={<Feather name="target" size={18} color={colors.accent} />}
            color={colors.accent}
          />
          <StatCard
            label="Best Streak"
            value={String(bestStreak)}
            icon={<MaterialCommunityIcons name="fire" size={18} color="#8B5CF6" />}
            color="#8B5CF6"
          />
          <StatCard
            label="Daily Streak"
            value={String(daily.streak)}
            icon={<MaterialCommunityIcons name="lightning-bolt" size={18} color="#F59E0B" />}
            color="#F59E0B"
          />
        </View>

        {/* Quest Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryRow}>
            <MaterialCommunityIcons name="calendar-check" size={20} color={colors.primary} />
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Daily quests completed</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>{gamesPlayed}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryRow}>
            <MaterialCommunityIcons name="trophy" size={20} color={colors.accent} />
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Longest daily streak</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>{daily.longestStreak} days</Text>
          </View>
          {offlineGames > 0 && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.summaryRow}>
                <Feather name="wifi-off" size={18} color="#F59E0B" />
                <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Offline games played</Text>
                <Text style={[styles.summaryValue, { color: colors.foreground }]}>{offlineGames}</Text>
              </View>
            </>
          )}
          {pendingSyncCount > 0 && isOnline && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.summaryRow}>
                <MaterialCommunityIcons name="cloud-upload-outline" size={18} color={colors.accent} />
                <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Pending cloud sync</Text>
                <Text style={[styles.summaryValue, { color: colors.accent }]}>{pendingSyncCount}</Text>
              </View>
            </>
          )}
        </View>

        {/* Appearance Control */}
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>THEME & APPEARANCE</Text>
        <View style={[styles.themeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ThemeOptionButton pref="light" label="Light" icon="sun" />
          <ThemeOptionButton pref="dark" label="Dark" icon="moon" />
          <ThemeOptionButton pref="system" label="System" icon="smartphone" />
        </View>

        {/* Audio & Sound Effects */}
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>AUDIO & GAME EFFECTS</Text>
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.notifToggleRow}>
            <View style={[styles.notifIconWrap, { backgroundColor: !isSoundMuted ? colors.primaryLight : colors.muted }]}>
              <Feather
                name={!isSoundMuted ? "volume-2" : "volume-x"}
                size={20}
                color={!isSoundMuted ? colors.primary : colors.mutedForeground}
              />
            </View>
            <View style={styles.notifToggleBody}>
              <Text style={[styles.notifToggleTitle, { color: colors.foreground }]}>Sound Effects & Chimes</Text>
              <Text style={[styles.notifToggleDesc, { color: colors.mutedForeground }]}>
                {!isSoundMuted
                  ? "Talking drum beats, answer chimes & streak fanfares active"
                  : "Sound effects currently muted"}
              </Text>
            </View>
            <Switch
              value={!isSoundMuted}
              onValueChange={(val) => {
                soundEffects.setSfxMuted(!val);
                setIsSoundMuted(!val);
                if (val) soundEffects.playTalkingDrum(1.2);
              }}
              trackColor={{ false: colors.muted, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Notifications */}
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>DAILY REMINDER</Text>
        <View style={[styles.notifCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.notifToggleRow}>
            <View style={[styles.notifIconWrap, { backgroundColor: notif.enabled ? "#F59E0B20" : colors.muted }]}>
              <MaterialCommunityIcons
                name="bell-ring-outline"
                size={20}
                color={notif.enabled ? "#F59E0B" : colors.mutedForeground}
              />
            </View>
            <View style={styles.notifToggleBody}>
              <Text style={[styles.notifToggleTitle, { color: colors.foreground }]}>Daily Quiz Alert</Text>
              <Text style={[styles.notifToggleDesc, { color: colors.mutedForeground }]}>
                {notif.isWeb
                  ? "Daily notifications for mobile devices"
                  : notif.enabled
                  ? `Scheduled for ${formatHour(notif.hour)} daily`
                  : "Never break your challenge streak"}
              </Text>
            </View>
            <Switch
              value={notif.enabled}
              onValueChange={handleToggleNotif}
              disabled={notif.loading || notif.isWeb}
              trackColor={{ false: colors.muted, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          {notif.enabled && !notif.isWeb && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <Text style={[styles.timePickerLabel, { color: colors.mutedForeground }]}>CHOOSE REMINDER HOUR</Text>
              <View style={styles.timePickerRow}>
                {HOUR_OPTIONS.map((h) => (
                  <Pressable
                    key={h}
                    onPress={() => handleHourSelect(h)}
                    style={[
                      styles.timePill,
                      {
                        backgroundColor: notif.hour === h ? colors.primary : colors.background,
                        borderColor: notif.hour === h ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.timePillText,
                        { color: notif.hour === h ? "#FFFFFF" : colors.mutedForeground },
                      ]}
                    >
                      {formatHour(h)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>

        {/* Administration Portal - Strictly Hidden from Guest Mode and Non-Admins */}
        {!isGuest && !!user && isAdmin && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
              ADMINISTRATION & SYSTEM
            </Text>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push("/admin");
              }}
              style={({ pressed }) => [
                styles.adminCard,
                {
                  backgroundColor: colors.card,
                  borderColor: pressed ? "#008751" : colors.border,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                },
              ]}
            >
              <LinearGradient
                colors={["#00875115", "#05966905"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.adminCardGradient}
              >
                <View style={[styles.adminIconBadge, { backgroundColor: "#00875120" }]}>
                  <MaterialCommunityIcons name="shield-crown" size={24} color="#008751" />
                </View>

                <View style={styles.adminCardBody}>
                  <View style={styles.adminTitleRow}>
                    <Text style={[styles.adminTitle, { color: colors.foreground }]}>Admin Dashboard</Text>
                    <View style={[styles.adminPill, { backgroundColor: "#00875120" }]}>
                      <Text style={[styles.adminPillText, { color: "#008751" }]}>ADMIN ROLE</Text>
                    </View>
                  </View>
                  <Text style={[styles.adminDesc, { color: colors.mutedForeground }]}>
                    Manage questions bank, categories, user roles & live quiz engine settings
                  </Text>
                </View>

                <Feather name="chevron-right" size={20} color={colors.primary} />
              </LinearGradient>
            </Pressable>
          </>
        )}

        {/* About & Project Info */}
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>ABOUT NAIJA TRIVIA</Text>
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryRow}>
            <MaterialCommunityIcons name="school-outline" size={20} color={colors.primary} />
            <Text style={[styles.summaryLabel, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              Computer Science Final-Year Project
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 19 }}>
            Naija Trivia is an educational gaming platform designed to help Nigerian students and scholars master Nigerian history, geography across 36 states & FCT, and current civic affairs through interactive learning.
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryRow}>
            <Feather name="shield" size={16} color={colors.primary} />
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Database & Sync Engine</Text>
            <Text style={[styles.summaryValue, { color: isOnline ? "#10B981" : "#F59E0B", fontSize: 12 }]}>
              {isOnline ? "Supabase Cloud Verified" : "Local SQLite Mode"}
            </Text>
          </View>
        </View>

        {/* Account / Session Actions */}
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>ACCOUNT</Text>
        {isGuest ? (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              logout();
            }}
          >
            <LinearGradient
              colors={["#008751", "#059669"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.actionBtnPrimary}
            >
              <Feather name="log-in" size={18} color="#FFFFFF" />
              <Text style={styles.actionBtnPrimaryText}>Sign In / Create Account</Text>
            </LinearGradient>
          </Pressable>
        ) : (
          <Pressable
            onPress={handleLogout}
            style={[
              styles.actionBtnLogout,
              { backgroundColor: colors.card, borderColor: colors.wrong + "50" },
            ]}
          >
            <Feather name="log-out" size={18} color={colors.wrong} />
            <Text style={[styles.actionBtnLogoutText, { color: colors.wrong }]}>Sign Out</Text>
          </Pressable>
        )}

        <Text style={[styles.versionText, { color: colors.mutedForeground }]}>
          Naija Trivia · SDK 58 · {isOnline ? "Live Connected" : "Local Mode"}
        </Text>
      </ScrollView>

      {/* Edit Profile Name Modal */}
      <Modal visible={isEditNameModalOpen} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Scholar Name</Text>
              <Pressable onPress={() => setIsEditNameModalOpen(false)}>
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
              This display name appears on your leaderboard entries and scholar badges.
            </Text>

            <TextInput
              style={[
                styles.modalInput,
                { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
              ]}
              value={editNameInput}
              onChangeText={setEditNameInput}
              placeholder="e.g. Chinua Achebe"
              placeholderTextColor={colors.mutedForeground}
            />

            <TouchableOpacity
              onPress={async () => {
                if (!editNameInput.trim()) {
                  Alert.alert("Name Required", "Please enter a display name.");
                  return;
                }
                setIsSavingName(true);
                try {
                  await updateProfile({ name: editNameInput.trim() });
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setIsEditNameModalOpen(false);
                } catch {
                  Alert.alert("Error", "Could not update name.");
                } finally {
                  setIsSavingName(false);
                }
              }}
              disabled={isSavingName}
              style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.modalSubmitText}>
                {isSavingName ? "Saving..." : "Save Display Name"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    marginBottom: 16,
  },
  pageTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },

  /* Identity Card */
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 16,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  guestAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  identityBody: {
    flex: 1,
    gap: 3,
  },
  displayName: {
    fontSize: 19,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.2,
  },
  emailText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  rankBadgePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  rankBadgePillText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },

  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    marginBottom: 12,
  },

  /* Stats */
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },

  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  summaryLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  summaryValue: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },

  /* Theme Card */
  themeCard: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    padding: 6,
    gap: 6,
    marginBottom: 24,
  },

  /* Notifications */
  notifCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24,
  },
  notifToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  notifIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  notifToggleBody: {
    flex: 1,
  },
  notifToggleTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  notifToggleDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  timePickerLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    marginBottom: 10,
  },
  timePickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timePill: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timePillText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  /* Admin Card */
  adminCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  adminCardGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 14,
  },
  adminIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  adminCardBody: {
    flex: 1,
  },
  adminTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  adminTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  adminPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminPillText: {
    color: "#D97706",
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  adminDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },

  /* Actions */
  actionBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    paddingVertical: 16,
    gap: 10,
    marginBottom: 16,
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  actionBtnPrimaryText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  actionBtnLogout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    gap: 8,
    marginBottom: 16,
  },
  actionBtnLogoutText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },

  versionText: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
    marginBottom: 16,
  },

  /* Edit Profile Name Modal */
  editIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  modalSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
    marginBottom: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    marginBottom: 20,
  },
  modalSubmitBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSubmitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
});
