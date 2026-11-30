import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import { vapidPublicKey } from "../api/config.ts";
import type { NotificationItem } from "../api/types.ts";
import { Empty, ErrorNote } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { Pagination } from "../components/Pagination.tsx";
import { formatDate, pageCount } from "../format.ts";
import {
  enableBrowserNotifications,
  getBrowserNotificationPermission,
  showBrowserNotification,
  type BrowserNotificationPermission,
} from "../notifications/browser.ts";
import {
  notificationLink,
  useNotificationActions,
  useNotificationList,
} from "../notifications/useNotifications.ts";

const LONG_PRESS_MS = 500;
const MOVE_CANCEL_PX = 10;
const MENU_WIDTH = 176;
const MENU_HEIGHT = 88;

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
  PAYMENT_DONE: "결제 완료",
};

type View = "inbox" | "archive";
type MenuState = { item: NotificationItem; x: number; y: number };

export function NotificationsPage() {
  const navigate = useNavigate();
  const [view, setView] = useState<View>("inbox");
  const [pages, setPages] = useState<Record<View, number>>({ inbox: 0, archive: 0 });
  const inbox = useNotificationList(false, pages.inbox, true);
  const archive = useNotificationList(true, pages.archive);
  const actions = useNotificationActions();
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const pressedBackdropRef = useRef(false);
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "note" | "error"; text: string } | null>(null);
  const archiveView = view === "archive";
  const list = archiveView ? archive : inbox;
  const items = list.data?.items ?? [];
  const totalPages = pageCount(list.data?.total ?? 0, list.data?.size || 20);
  const unread = inbox.data?.unread ?? 0;
  const archivedCount = archive.data?.total ?? 0;
  const actionError = actions.read.error ?? actions.readAll.error ?? actions.archive.error;

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu]);

  const menuStyle = (() => {
    if (!menu) return undefined;
    const left = Math.max(12, Math.min(menu.x, window.innerWidth - MENU_WIDTH - 12));
    const top =
      menu.y + MENU_HEIGHT > window.innerHeight - 16
        ? Math.max(12, menu.y - MENU_HEIGHT - 16)
        : Math.max(12, menu.y);
    return { left, top, width: MENU_WIDTH };
  })();

  /** 페이지의 마지막 항목을 옮기면 앞 페이지를 보여 준다. */
  function stepBackFrom(from: View) {
    if (items.length === 1 && pages[from] > 0) {
      setPages((current) => ({ ...current, [from]: current[from] - 1 }));
    }
  }

  function openItem(item: NotificationItem) {
    const to = notificationLink(item);
    if (!item.readAt) {
      // 읽은 알림은 서버가 보관함으로 옮긴다.
      actions.read.mutate(item.notificationId);
      if (!archiveView && !to) {
        stepBackFrom("inbox");
        setStatusMessage("알림을 읽고 보관함으로 옮겼습니다.");
      }
    }
    if (to) navigate(to);
  }

  function openMenu(item: NotificationItem, x: number, y: number) {
    pressedBackdropRef.current = false;
    setMenu({ item, x, y });
  }

  // 길게 누른 손가락을 떼는 동작이 메뉴를 바로 닫지 않도록, 배경에서 누르기 시작했을 때만 닫는다.
  function closeFromBackdrop() {
    if (pressedBackdropRef.current) setMenu(null);
  }

  function toggleArchive(item: NotificationItem) {
    setMenu(null);
    setStatusMessage("");
    const archived = !archiveView;
    actions.archive.mutate(
      { id: item.notificationId, archived },
      {
        onSuccess: () => {
          stepBackFrom(view);
          setStatusMessage(archived ? "알림을 보관했습니다." : "알림을 보관함에서 꺼냈습니다.");
        },
      },
    );
  }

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
          계약서 분석이 완료되거나 결제가 승인되거나 중요한 계약 일정이 다가오면 알려드립니다.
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
          앱이 열려 있는 동안 계약서 분석이 끝나거나 결제가 확인되면 화면 알림과 브라우저 알림이 함께 표시됩니다.
          {vapidPublicKey
            ? " 웹 푸시 키가 설정되어 백그라운드 푸시 구독도 지원합니다."
            : " 브라우저를 닫은 상태의 백그라운드 푸시는 서버 웹 푸시(VAPID) 설정이 필요합니다."}
        </p>
      </section>

      <div className="between">
        <div className="segmented notice-tabs" role="group" aria-label="알림 보기">
          <button type="button" aria-pressed={!archiveView} onClick={() => setView("inbox")}>
            <Icon name="bell" />
            알림
          </button>
          <button type="button" aria-pressed={archiveView} onClick={() => setView("archive")}>
            <Icon name="archive" />
            보관함{archivedCount > 0 ? ` ${archivedCount}` : ""}
          </button>
        </div>
        {archiveView ? null : (
          <button
            className="btn"
            type="button"
            disabled={unread === 0 || actions.readAll.isPending}
            onClick={() =>
              actions.readAll.mutate(undefined, {
                onSuccess: () => {
                  setPages((current) => ({ ...current, inbox: 0 }));
                  setStatusMessage("알림을 모두 읽고 보관함으로 옮겼습니다.");
                },
              })
            }
          >
            <Icon name="check" />
            모두 읽음
          </button>
        )}
      </div>

      <ErrorNote error={list.error ?? actionError} />
      {list.isLoading ? <p className="muted">알림을 불러오는 중입니다.</p> : null}
      {list.data && items.length === 0 ? (
        <Empty title={archiveView ? "보관한 알림이 없습니다" : "알림이 없습니다"} art="mail" />
      ) : null}
      {items.length > 0 ? (
        <>
          <p className="meta">
            {archiveView ? null : "읽은 알림은 보관함으로 이동합니다. "}
            알림을 길게 누르거나 우클릭하면 {archiveView ? "보관함에서 꺼낼" : "보관할"} 수 있습니다.
          </p>
          <ul className="card list notice-list" aria-label={archiveView ? "보관한 알림 목록" : "알림 목록"}>
            {items.map((item) => (
              <NotificationRow
                key={item.notificationId}
                item={item}
                active={menu?.item.notificationId === item.notificationId}
                onOpen={openItem}
                onLongPress={openMenu}
              />
            ))}
          </ul>
        </>
      ) : null}
      <Pagination
        page={pages[view]}
        totalPages={totalPages}
        onChange={(next) => setPages((current) => ({ ...current, [view]: next }))}
      />
      <p role="status" className="sr-only">
        {statusMessage}
      </p>

      {menu ? (
        <div
          className="context-backdrop"
          onPointerDown={(event) => {
            pressedBackdropRef.current = event.target === event.currentTarget;
          }}
          onClick={closeFromBackdrop}
          onContextMenu={(event) => {
            event.preventDefault();
            closeFromBackdrop();
          }}
        >
          <div
            className="context-menu"
            style={menuStyle}
            role="menu"
            aria-label="알림 메뉴"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="context-menu-title">{menu.item.title}</p>
            <button
              type="button"
              className="context-menu-item"
              role="menuitem"
              autoFocus
              onClick={() => toggleArchive(menu.item)}
            >
              <Icon name="archive" />
              {archiveView ? "보관 해제" : "보관"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** 누르면 읽음 처리, 길게 누르거나 우클릭하면 메뉴를 여는 알림 행 */
function NotificationRow({
  item,
  active,
  onOpen,
  onLongPress,
}: {
  item: NotificationItem;
  active: boolean;
  onOpen: (item: NotificationItem) => void;
  onLongPress: (item: NotificationItem, x: number, y: number) => void;
}) {
  const [pressing, setPressing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number; isTouch: boolean } | null>(null);
  const longPressedRef = useRef(false);

  function cancelPress() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
    setPressing(false);
  }

  useEffect(() => cancelPress, []);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancelPress();
    longPressedRef.current = false;
    const x = event.clientX;
    const y = event.clientY;
    startRef.current = { x, y, isTouch: event.pointerType !== "mouse" };
    setPressing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      longPressedRef.current = true;
      setPressing(false);
      navigator.vibrate?.(15);
      onLongPress(item, x, y + 8);
    }, LONG_PRESS_MS);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const start = startRef.current;
    if (!start || timerRef.current === null) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_CANCEL_PX) {
      cancelPress();
    }
  }

  function onClick() {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    onOpen(item);
  }

  function onContextMenu(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    // 터치의 길게 누르기는 타이머가 처리한다.
    if (startRef.current?.isTouch || longPressedRef.current) return;
    cancelPress();
    // 키보드(메뉴 키, Shift+F10)로 열면 좌표가 없을 수 있다.
    const rect = event.currentTarget.getBoundingClientRect();
    const pointed = event.clientX > 0 || event.clientY > 0;
    onLongPress(item, pointed ? event.clientX : rect.left + 16, pointed ? event.clientY : rect.bottom + 4);
  }

  const className = ["list-row", "notice", item.readAt ? "read" : "", pressing || active ? "pressing" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <li>
      <button
        type="button"
        className={className}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
        onClick={onClick}
        onContextMenu={onContextMenu}
        onKeyDown={() => {
          longPressedRef.current = false;
        }}
      >
        <i aria-hidden="true" />
        <span>
          {/* 화면에서는 점과 배경색으로 구분하고, 화면 읽기 프로그램에만 새 알림임을 알린다. */}
          {item.readAt ? null : <span className="sr-only">새 알림</span>}
          <span className="row-title">{item.title}</span>
          <span className="meta">
            {notificationTypeLabel[item.type] ?? item.type} · {formatDate(item.sentAt)}
          </span>
        </span>
      </button>
    </li>
  );
}
