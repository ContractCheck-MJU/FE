import { ApiError } from "../api/index.ts";
import { ErrorScreen } from "./ErrorScreen.tsx";

export function ServerErrorScreen({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const api = error instanceof ApiError ? error : null;
  const detail = [api?.status ? `오류 ${api.status}` : null, api?.traceId].filter(Boolean).join(" · ");

  return (
    <ErrorScreen
      art="unplugged"
      title="서버에 연결하지 못했습니다"
      detail={detail || undefined}
      actions={
        <>
          <button className="btn btn-primary" type="button" onClick={onRetry}>
            다시 시도
          </button>
          <a className="btn" href="/">
            첫 화면으로
          </a>
        </>
      }
    >
      인터넷 연결을 확인해 주세요. 연결이 정상이면 서버를 점검 중일 수 있으니 잠시 뒤 다시 시도해 주세요.
    </ErrorScreen>
  );
}
