import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { api, ApiError, useMockApi } from "../api/index.ts";
import type { AuthMe } from "../api/types.ts";

type AuthValue = {
  user: AuthMe | null;
  loading: boolean;
  /** 로그인 여부를 확인하지 못한 이유(서버 연결 실패·서버 오류). 로그아웃 상태(401)는 오류가 아니다. */
  error: unknown;
  retry: () => void;
};

const AuthContext = createContext<AuthValue>({ user: null, loading: true, error: null, retry: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api.me(),
    retry: false,
  });

  useEffect(() => {
    if (!useMockApi) void api.ensureCsrf().catch(() => undefined);
  }, []);

  const loggedOut = me.error instanceof ApiError && me.error.status === 401;
  const value = {
    user: me.data ?? null,
    loading: me.isLoading && !loggedOut,
    error: loggedOut ? null : me.error,
    retry: () => void me.refetch(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
