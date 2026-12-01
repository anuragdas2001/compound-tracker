import { api } from "./api";

export interface DashboardPrefs {
  showGamificationRow?: boolean;
  showHeatmap?: boolean;
  showSuggestions?: boolean;
  showWeeklyChart?: boolean;
}

export interface UserSettingsData {
  id: string;
  userId: string;
  emailStreakReminder: boolean;
  emailWeeklyDigest: boolean;
  isPublicProfile: boolean;
  timezone: string;
  dayCutoffHour: number;
  activeTheme?: string;
  streakStyle?: string;
  dashboardPrefs?: DashboardPrefs | null;
}

export interface FriendEntry {
  friendshipId: string;
  id: string;
  name: string;
  username?: string;
  email?: string | null;
  image?: string | null;
  plan?: string;
  level: number;
  totalXp: number;
  sparks: number;
  relationType?: string;
  status?: string;
  createdAt?: string;
}

export interface FriendsListResponse {
  accepted: FriendEntry[];
  incomingRequests: FriendEntry[];
  outgoingRequests: FriendEntry[];
  following: FriendEntry[];
  followers: FriendEntry[];
}

export interface PublicProfileData {
  id: string;
  name: string;
  emailPrefix?: string | null;
  image?: string | null;
  plan?: string;
  isPrivate: boolean;
  message?: string;
  level?: number;
  totalXp?: number;
  sparks?: number;
  longestStreak?: number;
  totalHabits?: number;
  totalCheckIns?: number;
  achievementsCount?: number;
  achievements?: {
    key: string;
    title: string;
    description: string;
    xpReward?: number;
    sparksReward?: number;
    unlockedAt: string;
  }[];
  joinedAt?: string;
}

export const userService = {
  getProfile: (userId: string) =>
    api.get<any>(`/users/${userId}`),
  updateProfile: (userId: string, data: { name?: string; image?: string; currentPassword?: string; newPassword?: string }) =>
    api.patch<any>(`/users/${userId}/profile`, data),
  getSettings: (userId: string) =>
    api.get<UserSettingsData>(`/users/settings?userId=${userId}`),
  updateSettings: (userId: string, data: Partial<UserSettingsData>) =>
    api.patch<UserSettingsData>(`/users/settings?userId=${userId}`, data),
  getFriends: (userId: string) =>
    api.get<FriendsListResponse>(`/users/friends?userId=${userId}`),
  addFriend: (userId: string, friendEmailOrUsername: string, relationType: "FRIEND" | "FOLLOW" = "FRIEND") =>
    api.post<{ success: boolean; status?: string; message: string }>(
      `/users/friends?userId=${userId}`,
      { friendEmailOrUsername, relationType }
    ),
  respondToFriendRequest: (friendshipId: string, action: "ACCEPT" | "DECLINE") =>
    api.patch<{ success: boolean; message: string }>(
      `/users/friends/${friendshipId}/respond`,
      { action }
    ),
  removeFriend: (userId: string, friendId: string) =>
    api.delete<{ success: boolean; message: string }>(`/users/friends/${friendId}?userId=${userId}`),
  getPublicProfile: (usernameOrId: string) =>
    api.get<PublicProfileData>(`/users/profile/public/${usernameOrId}`),
  deleteAccount: (userId: string) =>
    api.delete<any>(`/users/${userId}`),
};
