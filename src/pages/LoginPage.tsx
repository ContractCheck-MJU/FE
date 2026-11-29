import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, useMockApi } from "../api/index.ts";
import { useAuth } from "../auth/AuthProvider.tsx";
import { Disclaimer } from "../components/Disclaimer.tsx";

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
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">로그인</p>
        <h1>카카오로 시작합니다.</h1>
        <p className="lede">
          처음 로그인하면 계정이 만들어지고 무료 2회가 생깁니다. 위험 분석과 쉬운말 설명은 모델 연결 전에 열지 않습니다.
        </p>
      </div>
      {oauthError ? (
        <p className="error" role="alert">
          {oauthError}
        </p>
      ) : null}
      <button className="btn oauth-kakao" type="button" onClick={() => void startKakao()}>
        카카오 로그인
      </button>
      <Disclaimer />
      <Link to="/">소개로 돌아가기</Link>
    </div>
  );
}
