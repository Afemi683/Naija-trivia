import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

function TabIcon({
  iconType,
  name,
  color,
  size,
  focused,
  activeColor,
}: {
  iconType: "feather" | "mci";
  name: string;
  color: any;
  size: number;
  focused: boolean;
  activeColor: string;
}) {
  return (
    <View style={[styles.iconWrap, focused && { backgroundColor: activeColor + "1A" }]}>
      {iconType === "feather" ? (
        <Feather name={name as any} size={size} color={color} />
      ) : (
        <MaterialCommunityIcons name={name as any} size={size + 2} color={color} />
      )}
    </View>
  );
}

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomInset = Platform.OS === "ios" ? Math.max(0, insets.bottom - 12) : 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 52 + bottomInset,
          paddingBottom: bottomInset > 0 ? bottomInset : 2,
          paddingTop: 3,
          elevation: 4,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -1 },
          shadowOpacity: 0.04,
          shadowRadius: 4,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: "Inter_600SemiBold",
          marginTop: 0,
          marginBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size, focused }: any) => (
            <TabIcon
              iconType="feather"
              name="home"
              size={size}
              color={color}
              focused={focused}
              activeColor={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, size, focused }: any) => (
            <TabIcon
              iconType="feather"
              name="compass"
              size={size}
              color={color}
              focused={focused}
              activeColor={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: "Ranks",
          tabBarIcon: ({ color, size, focused }: any) => (
            <TabIcon
              iconType="mci"
              name={focused ? "trophy" : "trophy-outline"}
              size={size}
              color={color}
              focused={focused}
              activeColor={colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="achievements"
        options={{
          title: "Badges",
          tabBarIcon: ({ color, size, focused }: any) => (
            <TabIcon
              iconType="feather"
              name="award"
              size={size}
              color={color}
              focused={focused}
              activeColor={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size, focused }: any) => (
            <TabIcon
              iconType="feather"
              name="user"
              size={size}
              color={color}
              focused={focused}
              activeColor={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="daily"
        options={{
          href: null, // Hidden from bottom bar, accessible via navigation
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 44,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
});
