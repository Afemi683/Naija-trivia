import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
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

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: Platform.OS === "ios" ? 88 : 68,
          paddingBottom: Platform.OS === "ios" ? 28 : 10,
          paddingTop: 8,
          elevation: 8,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: "Inter_600SemiBold",
          marginTop: 2,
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
