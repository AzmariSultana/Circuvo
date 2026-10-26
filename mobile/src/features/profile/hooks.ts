import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { UploadFile } from "@/api/client";
import { getMyProfile, updateMyProfile, uploadAvatar, type UpdateProfileInput } from "@/api/users";
import { useAuth } from "@/features/auth/AuthProvider";
import { queryKeys } from "@/features/queryKeys";

export function useProfile() {
  return useQuery({ queryKey: queryKeys.profile, queryFn: async () => (await getMyProfile()).user });
}

/** Saves profile changes, then refreshes both the profile and the signed-in user shown across the app. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { reloadUser } = useAuth();
  return useMutation({
    mutationFn: async ({ changes, avatar }: { changes: UpdateProfileInput; avatar?: UploadFile }) => {
      if (Object.keys(changes).length > 0) await updateMyProfile(changes);
      if (avatar) await uploadAvatar(avatar);
    },
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.profile }), reloadUser()]);
    },
  });
}
