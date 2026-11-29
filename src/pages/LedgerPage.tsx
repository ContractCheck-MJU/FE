import { Navigate } from "react-router-dom";

/** 사용 내역은 플랜 화면의 탭이다. 기존 /credits 주소는 그 탭으로 보낸다. */
export function LedgerPage() {
  return <Navigate to="/billing?tab=use" replace />;
}
