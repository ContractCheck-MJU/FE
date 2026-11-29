import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "../api/index.ts";

/**
 * 로그아웃·탈퇴 뒤에는 첫 화면을 새로 불러온다.
 * 로그인 상태, 사용자 데이터 캐시, CSRF 토큰이 한 번에 비워진다.
 */
export function endSession() {
  window.location.replace("/");
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      try {
        await api.logout();
      } catch (error) {
        // 세션이 이미 만료됐으면 BE가 401을 준다. 로그아웃된 것으로 본다.
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
    },
    onSuccess: endSession,
  });
}
