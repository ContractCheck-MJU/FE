import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { vapidPublicKey } from "../api/config.ts";
import { api } from "../api/index.ts";
import { Empty, ErrorNote } from "../components/Feedback.tsx";
import { pageError } from "../errors.ts";
import { formatDate } from "../format.ts";
import {
  enableBrowserNotifications,
  getBrowserNotificationPermission,
  showBrowserNotification,
  type BrowserNotificationPermission,
} from "../notifications/browser.ts";

const permissionLabel: Record<BrowserNotificationPermission, string> = {
  granted: "허용됨",
  denied: "차단됨",
  default: "설정 전",
  unsupported: "미지원",
};

const notificationTypeLabel: Record<string, string> = {
  EMAIL: "이메일",
  PUSH: "푸시",
  ANALYSIS_DONE: "분석 완료",
  ANALYSIS_FAILED: "분석 실패",
};

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ["notifications"], queryFn: () => api.notifications(), throwOnError: pageError });
  const mark = useMutation({
    mutationFn: (id: number) => api.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "note" | "error"; text: string } | null>(null);
  const items = list.data?.items ?? [];

  async function onEnable() {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await enableBrowserNotifications();
      setPermission(result.permission);
      if (result.permission === "unsupported") {
        setFeedback({ kind: "note", text: "이 브라우저는 브라우저 알림을 지원하지 않습니다." });
      } else if (result.permission === "denied") {
        setFeedback({
          kind: "error",
          text: "알림이 차단되어 있습니다. 브라우저 사이트 설정에서 알림 권한을 허용해 주세요.",
        });
      } else if (result.permission === "granted") {
        setFeedback({
          kind: "ok",
          text: result.pushSubscribed
            ? "브라우저 알림과 웹 푸시 구독을 켰습니다."
            : result.pushError
              ? `브라우저 알림을 켰습니다. (웹 푸시 등록 보류: ${result.pushError})`
              : "브라우저 알림을 켰습니다. 이제 테스트 알림을 보내 확인할 수 있습니다.",
        });
      } else {
        setFeedback({ kind: "note", text: "알림 권한 요청이 닫혔습니다. 다시 시도해 주세요." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function onTestNotification() {
    setBusy(true);
    setFeedback(null);
    try {
      let current = getBrowserNotificationPermission();
      if (current === "default") {
        const enabled = await enableBrowserNotifications();
        current = enabled.permission;
      }
      setPermission(current);

      if (current === "unsupported") {
        setFeedback({ kind: "note", text: "이 브라우저는 브라우저 알림을 지원하지 않습니다." });
        return;
      }
      if (current !== "granted") {
        setFeedback({
          kind: "error",
          text: "브라우저 알림 권한이 필요합니다. 브라우저 사이트 설정에서 알림을 허용해 주세요.",
        });
        return;
      }

      const shown = await showBrowserNotification({
        title: "자취방 계약서 · 테스트 알림",
        body: "계약서 분석 완료와 주요 일정 알림이 이렇게 표시됩니다.",
        url: "/notifications",
        tag: `test-${Date.now()}`,
      });
      if (shown) {
        setFeedback({ kind: "ok", text: "테스트 알림을 보냈습니다. 화면이나 알림 센터를 확인해 주세요." });
      } else {
        setFeedback({ kind: "error", text: "브라우저 알림을 표시하지 못했습니다. OS 방해금지 모드를 확인해 주세요." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <h1>알림</h1>
      </div>

      <section className="card stack" aria-label="브라우저 알림 설정 및 테스트">
        <div className="between">
          <h2>브라우저 알림</h2>
          <span
            className={
              permission === "granted"
                ? "pill notice-perm-granted"
                : permission === "denied"
                  ? "pill notice-perm-denied"
                  : "pill"
            }
          >
            {permissionLabel[permission]}
          </span>
        </div>
        <p className="muted">
          계약서 분석이 완료되거나 중요한 계약 일정이 다가오면 브라우저 알림으로 바로 알려드립니다.
        </p>
        <div className="actions">
          {permission !== "granted" && permission !== "unsupported" ? (
            <button className="btn btn-primary" type="button" disabled={busy || permission === "denied"} onClick={onEnable}>
              {busy ? "확인 중…" : "브라우저 알림 켜기"}
            </button>
          ) : null}
          <button
            className={permission === "granted" ? "btn btn-primary" : "btn"}
            type="button"
            disabled={busy || permission === "unsupported" || permission === "denied"}
            onClick={onTestNotification}
          >
            테스트 알림 보내기
          </button>
        </div>
        {feedback ? (
          <p className={feedback.kind} role="status">
            {feedback.text}
          </p>
        ) : null}
        <p className="meta">
          앱이 열려 있는 동안 계약서 분석이 끝나면 화면 알림과 브라우저 알림이 함께 표시됩니다.
          {vapidPublicKey
            ? " 웹 푸시 키가 설정되어 백그라운드 푸시 구독도 지원합니다."
            : " 브라우저를 닫은 상태의 백그라운드 푸시는 서버 웹 푸시(VAPID) 설정이 필요합니다."}
        </p>
      </section>

      <ErrorNote error={list.error ?? mark.error} />
      {list.isLoading ? <p className="muted">알림을 불러오는 중입니다.</p> : null}
      {list.data && items.length === 0 ? <Empty title="알림이 없습니다" art="mail" /> : null}
      {items.length > 0 ? (
        <ul className="card list">
          {items.map((item) => (
            <li key={item.notificationId} className={item.readAt ? "list-row notice read" : "list-row notice"}>
              <i aria-hidden="true" />
              <div>
                <h3>{item.title}</h3>
                <p className="meta">
                  {notificationTypeLabel[item.type] ?? item.type} · {formatDate(item.sentAt)} ·{" "}
                  {item.readAt ? "읽음" : "안 읽음"}
                </p>
              </div>
              {item.readAt ? null : (
                <button className="btn" type="button" onClick={() => mark.mutate(item.notificationId)}>
                  읽음
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
