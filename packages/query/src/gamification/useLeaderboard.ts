import { useQuery } from "@tanstack/react-query";
import { gamificationService } from "@repo/services/gamificationService";
import { gamificationQueryKeys } from "./queryKeys";

export const useLeaderboard = (userId?: string, metric: string = "xp") => {
  return useQuery({
    queryKey: gamificationQueryKeys.leaderboard(userId, metric),
    queryFn: async () => {
      const response = await gamificationService.getLeaderboard(userId, metric);
      return response.data;
    },
    staleTime: 30 * 1000,
  });
};
