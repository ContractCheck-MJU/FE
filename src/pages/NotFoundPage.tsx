import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.tsx";
import { ErrorScreen } from "../components/ErrorScreen.tsx";

export function NotFoundPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  // 주소를 직접 열어 들어왔으면 앱 안에 돌아갈 화면이 없다.
  const canGoBack = useLocation().key !== "default";

  return (
    <ErrorScreen
      art="missing"
      title="페이지를 찾을 수 없습니다"
      detail="오류 404"
      actions={
        <>
          <Link className="btn btn-primary" to={user ? "/contracts" : "/"}>
            {user ? "내 계약서로" : "첫 화면으로"}
          </Link>
          {canGoBack ? (
            <button className="btn" type="button" onClick={() => navigate(-1)}>
              이전 화면
            </button>
          ) : null}
        </>
      }
    >
      주소가 바뀌었거나 잘못 입력됐을 수 있습니다.
    </ErrorScreen>
  );
}
