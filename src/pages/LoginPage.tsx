import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, useMockApi } from "../api/index.ts";
import { useAuth } from "../auth/AuthProvider.tsx";
import { Art } from "../components/Art.tsx";
import { Icon } from "../components/Icons.tsx";
import { KakaoLoginButton } from "../components/KakaoLoginButton.tsx";

/** BE가 소셜 로그인에 실패하면 /login?error=... 로 돌려보낸다. */
const oauthErrors: Record<string, string> = {
  oauth_denied: "카카오 로그인 동의가 취소되었습니다. 다시 시도해 주세요.",
  oauth_failed: "카카오 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.",
};

export function LoginPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const oauthError = oauthErrors[params.get("error") ?? ""];

  if (!loading && user) return <Navigate to="/contracts" replace />;

  async function startKakao() {
    await api.loginWithKakao();
    // 실제 BE는 여기서 페이지가 카카오로 넘어간다. 목업은 화면에서 이어 간다.
    if (useMockApi) {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/contracts");
    }
  }

  return (
    <div className="login">
      <Link className="brand" to="/">
        자취방 계약서
      </Link>
      <Art name="clauses" big />
      <h1>카카오로 시작하기</h1>
      <p className="muted">
        처음 로그인하면 계정이 만들어지고 무료 2회가 생깁니다. 위험 분석과 쉬운말 설명은 모델 연결 전에 열지 않습니다.
      </p>
      {oauthError ? (
        <p className="error" role="alert">
          {oauthError}
        </p>
      ) : null}
      <KakaoLoginButton onClick={() => void startKakao()} />
      <Link className="text-btn login-back" to="/">
        <Icon name="back" />
        소개로 돌아가기
      </Link>
    </div>
  );
}
