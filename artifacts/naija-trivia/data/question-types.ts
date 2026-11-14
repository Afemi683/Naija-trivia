export type Category = "history" | "geography" | "current-affairs";
export type Difficulty = "easy" | "medium" | "hard";

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  category: Category;
  difficulty: Difficulty;
  explanation?: string;
}

export const CATEGORIES: Record<
  Category,
  {
    label: string;
    icon: string;
    description: string;
    color: string;
    gradient: [string, string];
    banner: any;
  }
> = {
  history: {
    label: "History",
    icon: "book",
    description: "Ancient kingdoms, colonial era & independence",
    color: "#8B5CF6",
    gradient: ["#6D28D9", "#8B5CF6"],
    banner: require("@/assets/images/history_banner.jpg"),
  },
  geography: {
    label: "Geography",
    icon: "map",
    description: "States, rivers, mountains & majestic landmarks",
    color: "#0EA5E9",
    gradient: ["#0284C7", "#0EA5E9"],
    banner: require("@/assets/images/geography_banner.jpg"),
  },
  "current-affairs": {
    label: "Current Affairs",
    icon: "trending-up",
    description: "Modern democracy, leaders, culture & global impact",
    color: "#F59E0B",
    gradient: ["#D97706", "#F59E0B"],
    banner: require("@/assets/images/current_affairs_banner.jpg"),
  },
};
