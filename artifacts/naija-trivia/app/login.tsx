import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";

type Colors = ReturnType<typeof useColors>;

function TabButton({
  label,
  active,
  onPress,
  colors,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  colors: Colors;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.tab,
        active && {
          backgroundColor: colors.card,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 4,
          elevation: 2,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text
        style={[
          styles.tabText,
          { color: active ? colors.foreground : colors.mutedForeground },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  autoCapitalize = "none",
  keyboardType = "default",
  icon,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  keyboardType?: "default" | "email-address";
  icon: keyof typeof Feather.glyphMap;
  colors: Colors;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.card,
            borderColor: focused ? colors.primary : colors.border,
            borderWidth: focused ? 1.5 : 1,
          },
        ]}
      >
        <Feather
          name={icon}
          size={18}
          color={focused ? colors.primary : colors.mutedForeground}
          style={styles.inputIcon}
        />
        <TextInput
          style={[styles.input, { color: colors.foreground }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={secureTextEntry && !showPassword}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {secureTextEntry && (
          <TouchableOpacity
            style={styles.eyeBtn}
            onPress={() => setShowPassword((p) => !p)}
            hitSlop={8}
          >
            <Feather
              name={showPassword ? "eye-off" : "eye"}
              size={18}
              color={colors.mutedForeground}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function SocialButton({
  label,
  icon,
  bgColor,
  textColor,
  borderColor,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
  borderColor: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.socialBtn, { backgroundColor: bgColor, borderColor }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.socialBtnIcon}>{icon}</View>
      <Text style={[styles.socialBtnText, { color: textColor }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function LoginScreen() {
  const colors = useColors();
  const { login, register, continueAsGuest } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot Password Modal State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (mode === "register") {
      if (!name.trim()) {
        setError("Please enter your full name");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match");
        return;
      }
    }
    if (!email.trim()) {
      setError("Please enter your email");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setIsSubmitting(true);
    try {
      if (mode === "register") {
        await register(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) {
      Alert.alert("Missing Email", "Please enter your registered email address.");
      return;
    }
    setForgotSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim());
      if (error) throw error;
      Alert.alert(
        "Reset Link Sent",
        `We have sent a password recovery link to ${forgotEmail}. Please check your inbox.`
      );
      setShowForgotModal(false);
      setForgotEmail("");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to send reset link.");
    } finally {
      setForgotSubmitting(false);
    }
  };

  const switchMode = (m: "login" | "register") => {
    setMode(m);
    setError(null);
  };

  const handleGoogleAuth = () => {
    Alert.alert(
      "Google Sign-In",
      "Google Sign-In will be available in the next release. For now, create an account with your email or continue as Guest!",
      [{ text: "OK" }]
    );
  };

  const handleAppleAuth = () => {
    Alert.alert(
      "Apple Sign-In",
      "Apple Sign-In is coming soon. Please sign in with your email or continue as Guest!",
      [{ text: "OK" }]
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header Hero */}
          <View style={styles.header}>
            <View style={styles.flagPill}>
              <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
              <View style={[styles.flagDot, { backgroundColor: "#FFFFFF" }]} />
              <View style={[styles.flagDot, { backgroundColor: "#008751" }]} />
              <Text style={[styles.flagText, { color: colors.primary }]}>NIGERIA TRIVIA</Text>
            </View>

            <View style={[styles.logoIconWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="lightning-bolt" size={32} color={colors.accent} />
            </View>

            <Text style={[styles.appTitle, { color: colors.foreground }]}>Naija Trivia</Text>
            <Text style={[styles.appTagline, { color: colors.mutedForeground }]}>
              Learn Nigeria. Play. Compete.
            </Text>
          </View>

          {/* Form Card */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Mode Switcher */}
            <View style={[styles.tabs, { backgroundColor: colors.muted }]}>
              <TabButton
                label="Sign In"
                active={mode === "login"}
                onPress={() => switchMode("login")}
                colors={colors}
              />
              <TabButton
                label="Create Account"
                active={mode === "register"}
                onPress={() => switchMode("register")}
                colors={colors}
              />
            </View>

            {/* Email Form */}
            <View style={styles.form}>
              {mode === "register" && (
                <FormInput
                  label="Full Name"
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Babatunde Adeyemi"
                  autoCapitalize="words"
                  icon="user"
                  colors={colors}
                />
              )}

              <FormInput
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                icon="mail"
                colors={colors}
              />

              <FormInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder={mode === "register" ? "At least 6 characters" : "Enter your password"}
                secureTextEntry
                icon="lock"
                colors={colors}
              />

              {mode === "register" && (
                <FormInput
                  label="Confirm Password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Repeat your password"
                  secureTextEntry
                  icon="lock"
                  colors={colors}
                />
              )}

              {mode === "login" && (
                <TouchableOpacity
                  style={{ alignSelf: "flex-end", marginTop: 4, marginBottom: 8 }}
                  onPress={() => setShowForgotModal(true)}
                >
                  <Text style={{ fontSize: 13, color: colors.primary, fontFamily: "Inter_600SemiBold" }}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              )}

              {error && (
                <View style={[styles.errorBox, { backgroundColor: colors.destructive + "15", borderColor: colors.destructive + "35" }]}>
                  <Feather name="alert-circle" size={15} color={colors.destructive} />
                  <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                </View>
              )}

              <TouchableOpacity
                onPress={handleSubmit}
                disabled={isSubmitting}
                activeOpacity={0.88}
                style={styles.submitBtnWrap}
              >
                <LinearGradient
                  colors={["#145C3A", "#238451"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.submitBtn, isSubmitting && { opacity: 0.7 }]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.submitBtnText}>
                      {mode === "login" ? "Sign In" : "Get Started"}
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {mode === "register" && (
                <Text style={{ fontSize: 11, color: colors.mutedForeground, textAlign: "center", marginTop: 8 }}>
                  By creating an account, you agree to Naija Trivia's Terms of Service and Privacy Policy.
                </Text>
              )}
            </View>

            {/* Social Options */}
            <View style={styles.socialDividerRow}>
              <View style={[styles.socialDividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.socialDividerText, { color: colors.mutedForeground }]}>
                or continue with
              </Text>
              <View style={[styles.socialDividerLine, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.socialRow}>
              <SocialButton
                label="Google"
                icon={<Text style={styles.googleG}>G</Text>}
                bgColor={colors.card}
                textColor={colors.foreground}
                borderColor={colors.border}
                onPress={handleGoogleAuth}
              />
              <SocialButton
                label="Apple"
                icon={<Feather name="command" size={16} color={colors.foreground} />}
                bgColor={colors.card}
                textColor={colors.foreground}
                borderColor={colors.border}
                onPress={handleAppleAuth}
              />
            </View>
          </View>

          {/* Quick Guest Access */}
          <View style={styles.guestSection}>
            <TouchableOpacity
              style={[styles.guestBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={continueAsGuest}
              activeOpacity={0.8}
            >
              <Feather name="play-circle" size={18} color={colors.primary} />
              <Text style={[styles.guestBtnText, { color: colors.foreground }]}>
                Continue as Guest
              </Text>
              <Feather name="arrow-right" size={15} color={colors.mutedForeground} />
            </TouchableOpacity>

            <Text style={[styles.guestNote, { color: colors.mutedForeground }]}>
              Play instantly without creating an account · Progress saves locally
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal visible={showForgotModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Reset Password</Text>
              <Pressable onPress={() => setShowForgotModal(false)}>
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
              Enter your registered email address to receive password recovery instructions.
            </Text>

            <FormInput
              label="Account Email"
              value={forgotEmail}
              onChangeText={setForgotEmail}
              placeholder="e.g. scholar@example.com"
              keyboardType="email-address"
              icon="mail"
              colors={colors}
            />

            <TouchableOpacity
              onPress={handleForgotPassword}
              disabled={forgotSubmitting}
              activeOpacity={0.88}
              style={{ marginTop: 16 }}
            >
              <LinearGradient
                colors={["#145C3A", "#238451"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.submitBtn, forgotSubmitting && { opacity: 0.7 }]}
              >
                {forgotSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Send Recovery Link</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 36,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
    paddingTop: 32,
    paddingBottom: 24,
  },
  flagPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 14,
  },
  flagDot: {
    width: 6,
    height: 10,
    borderRadius: 2,
  },
  flagText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.4,
    marginLeft: 4,
  },
  logoIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  appTitle: {
    fontSize: 30,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  appTagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    maxWidth: 290,
    lineHeight: 18,
  },

  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  tabs: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 11,
  },
  tabText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  form: {
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
  },
  inputIcon: {
    marginLeft: 14,
    marginRight: 4,
  },
  input: {
    flex: 1,
    height: 50,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  eyeBtn: {
    paddingHorizontal: 14,
    height: 50,
    justifyContent: "center",
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },

  submitBtnWrap: {
    marginTop: 6,
  },
  submitBtn: {
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },

  socialDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 18,
  },
  socialDividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  socialDividerText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  socialRow: {
    flexDirection: "row",
    gap: 10,
  },
  socialBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    gap: 8,
  },
  socialBtnIcon: {
    alignItems: "center",
    justifyContent: "center",
  },
  googleG: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#4285F4",
  },
  socialBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  /* Guest Section */
  guestSection: {
    marginTop: 20,
    alignItems: "center",
    gap: 8,
  },
  guestBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  guestBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  guestNote: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  modalSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
