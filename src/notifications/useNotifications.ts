import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/index.ts";
import type { NotificationItem } from "../api/types.ts";
import { useAuth } from "../auth/AuthProvider.tsx";
import { pageError } from "../errors.ts";
import { showBrowserNotification } from "./browser.ts";

/** 무통장입금 확인처럼 서버가 만든 알림을 다른 화면에 있을 때도 받도록 다시 묻는 간격(ms) */
const POLL_MS = 30_000;
const TOAST_MS = 9000;

/**
 * 화면 알림을 이미 띄운 가장 큰 알림 ID를 회원별로 남긴다. 결제창에서 돌아오면 화면을 새로 열기 때문이다.
 * 읽음·보관 같은 알림 상태는 서버에만 있다.
 */
const alertedKey = (userId: number) => `notifications:alerted:${userId}`;

function recallAlerted(userId: number): number | null {
  try {
    const raw = localStorage.getItem(alertedKey(userId));
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
}

function rememberAlerted(userId: number, notificationId: number) {
  try {
    localStorage.setItem(alertedKey(userId), String(notificationId));
  } catch {
    // 저장소를 쓸 수 없으면 이번 화면에서만 기억한다.
  }
}

/** 알림을 눌렀을 때 갈 화면. 갈 곳이 없으면 null */
export function notificationLink(item: NotificationItem) {
  if (item.type === "PAYMENT_DONE") return "/billing";
  return item.contractId === null ? null : `/contracts/${item.contractId}`;
}

/**
 * 알림 목록 또는 보관함의 한 페이지. 읽음·보관 상태는 서버가 관리한다.
 *
 * @param page 화면 전체가 이 목록에 달려 있어 서버 오류를 오류 화면으로 보여 줄 때 true
 */
export function useNotificationList(archived: boolean, index = 0, page = false) {
  return useQuery({
    queryKey: ["notifications", archived, index],
    queryFn: () => api.notifications(index, archived),
    placeholderData: keepPreviousData,
    throwOnError: page ? pageError : false,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const onSettled = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
  const read = useMutation({ mutationFn: (id: number) => api.markNotificationRead(id), onSettled });
  const readAll = useMutation({ mutationFn: () => api.markAllNotificationsRead(), onSettled });
  const archive = useMutation({
    mutationFn: ({ id, archived }: { id: number; archived: boolean }) =>
      archived ? api.archiveNotification(id) : api.unarchiveNotification(id),
    onSettled,
  });
  return { read, readAll, archive };
}

/**
 * 앱 전역에서 알림을 주기적으로 확인한다. 읽지 않은 건수를 돌려주고,
 * 새 결제 알림이 생기면 화면 알림과 브라우저 알림을 띄운다(분석 알림은 useAnalysisNotifications가 띄운다).
 */
export function useNotificationAlerts() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id ?? 0;
  const latest = useQuery({
    queryKey: ["notifications", false, 0],
    queryFn: () => api.notifications(0, false),
    refetchInterval: POLL_MS,
  });
  const [toast, setToast] = useState<NotificationItem | null>(null);
  /** 지금까지 본 가장 큰 알림 ID. 첫 확인 전에는 null */
  const seenRef = useRef<number | null>(null);

  useEffect(() => {
    const list = latest.data?.items;
    if (!list || !userId) return;
    const seen = seenRef.current ?? recallAlerted(userId);
    const newest = Math.max(seen ?? 0, ...list.map((item) => item.notificationId));
    seenRef.current = newest;
    rememberAlerted(userId, newest);
    // 이 브라우저에서 처음 확인할 때 쌓여 있던 알림은 다시 띄우지 않는다.
    if (seen === null) return;

    const paid = list.filter((item) => item.type === "PAYMENT_DONE" && !item.readAt && item.notificationId > seen);
    if (paid.length === 0) return;
    for (const key of ["credits", "payments", "ledger"]) void queryClient.invalidateQueries({ queryKey: [key] });
    for (const item of paid) {
      void showBrowserNotification({
        title: "결제 완료",
        body: item.title,
        url: "/billing",
        tag: `notification-${item.notificationId}`,
      });
    }
    setToast(paid[0] ?? null);
  }, [latest.data, queryClient, userId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dismissToast = useCallback(() => setToast(null), []);

  return { unread: latest.data?.unread ?? 0, items: latest.data?.items ?? [], toast, dismissToast };
}
