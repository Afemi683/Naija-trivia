import React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { useColors } from "@/hooks/useColors";

export interface BadgeProps {
  label: string;
  variant?: "success" | "warning" | "error" | "info" | "neutral" | "primary";
  customColor?: string;
  style?: ViewStyle;
}

export function Badge({
  label,
  variant = "primary",
  customColor,
  style,
}: BadgeProps) {
  const colors = useColors();

  let tint = colors.primary;
  if (customColor) {
    tint = customColor;
  } else if (variant === "success") {
    tint = colors.correct;
  } else if (variant === "warning") {
    tint = "#F59E0B";
  } else if (variant === "error") {
    tint = colors.wrong;
  } else if (variant === "info") {
    tint = "#3B82F6";
  } else if (variant === "neutral") {
    tint = colors.mutedForeground;
  }

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: tint + "18",
          borderColor: tint + "40",
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: tint }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.3,
  },
});
