import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { useColors } from "@/hooks/useColors";

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  icon?: keyof typeof Feather.glyphMap;
  iconPosition?: "left" | "right";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconPosition = "left",
  disabled = false,
  loading = false,
  style,
}: ButtonProps) {
  const colors = useColors();

  // Variant styling
  const isPrimary = variant === "primary";
  const isSecondary = variant === "secondary";
  const isOutline = variant === "outline";
  const isDanger = variant === "danger";

  let bg = colors.primary;
  let textCol = "#FFFFFF";
  let borderCol = "transparent";

  if (isSecondary) {
    bg = colors.card;
    textCol = colors.foreground;
    borderCol = colors.border;
  } else if (isOutline) {
    bg = "transparent";
    textCol = colors.primary;
    borderCol = colors.primary;
  } else if (isDanger) {
    bg = colors.wrong;
    textCol = "#FFFFFF";
    borderCol = "transparent";
  } else if (variant === "ghost") {
    bg = "transparent";
    textCol = colors.mutedForeground;
    borderCol = "transparent";
  }

  // Size styling
  const padV = size === "sm" ? 8 : size === "lg" ? 16 : 12;
  const padH = size === "sm" ? 14 : size === "lg" ? 22 : 18;
  const fontSz = size === "sm" ? 13 : size === "lg" ? 16 : 14;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bg,
          borderColor: borderCol,
          borderWidth: isOutline || isSecondary ? 1 : 0,
          paddingVertical: padV,
          paddingHorizontal: padH,
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed && !disabled ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textCol} size="small" />
      ) : (
        <View style={styles.contentRow}>
          {icon && iconPosition === "left" && (
            <Feather
              name={icon}
              size={fontSz + 2}
              color={textCol}
              style={{ marginRight: 8 }}
            />
          )}
          <Text style={[styles.text, { color: textCol, fontSize: fontSz }]}>
            {label}
          </Text>
          {icon && iconPosition === "right" && (
            <Feather
              name={icon}
              size={fontSz + 2}
              color={textCol}
              style={{ marginLeft: 8 }}
            />
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontFamily: "Inter_600SemiBold",
    letterSpacing: -0.2,
  },
});
