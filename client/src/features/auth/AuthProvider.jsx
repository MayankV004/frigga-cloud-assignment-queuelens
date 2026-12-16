import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryKeys.js';
import {
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
} from './authApi.js';
import { AuthContext } from './authContext.js';

export function AuthProvider({ children }) {
  const qc = useQueryClient();

  const meQuery = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: async () => {
      try {
        return await fetchCurrentUser();
      } catch (err) {
        if (err?.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const loginMutation = useMutation({
    mutationFn: loginAccount,
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(queryKeys.auth.me, user);
    },
  });

  const registerMutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(queryKeys.auth.me, user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logoutAccount,
    onSettled: () => {
      qc.clear();
      qc.setQueryData(queryKeys.auth.me, null);
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: meQuery.data ?? null,
        isLoading: meQuery.isLoading,
        isError: meQuery.isError,
        login: loginMutation.mutateAsync,
        register: registerMutation.mutateAsync,
        logout: logoutMutation.mutateAsync,
        isLoggingOut: logoutMutation.isPending,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
