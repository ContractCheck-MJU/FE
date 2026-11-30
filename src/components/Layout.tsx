import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { api, ApiError } from "../api/index.ts";
import { useAuth } from "../auth/AuthProvider.tsx";
import { useLogout } from "../auth/useLogout.ts";
import { errorKindOf } from "../errors.ts";
import {
  enableBrowserNotifications,
  getBrowserNotificationPermission,
  hasPromptedBrowserNotification,
  markBrowserNotificationPrompted,
} from "../notifications/browser.ts";
import { useAnalysisNotifications } from "../notifications/useAnalysisNotifications.ts";
import { useNotificationActions, useNotificationAlerts } from "../notifications/useNotifications.ts";

import { Disclaimer } from "./Disclaimer.tsx";
import { ErrorNote } from "./Feedback.tsx";
import { Icon, type IconName } from "./Icons.tsx";
import { ErrorScreen } from "./ErrorScreen.tsx";

type Section = "contracts" | "upload" | "milestones" | "notifications" | "billing" | "me";

type NavItem = { section: Section; to: string; label: string; icon: IconName };

const items = {
  contracts: { section: "contracts", to: "/contracts", label: "계약서", icon: "file" },
  upload: { section: "upload", to: "/contracts/new", label: "업로드", icon: "plus" },
  milestones: { section: "milestones", to: "/milestones", label: "일정", icon: "calendar" },
  notifications: { section: "notifications", to: "/notifications", label: "알림", icon: "bell" },
  billing: { section: "billing", to: "/billing", label: "플랜", icon: "ticket" },
  me: { section: "me", to: "/me", label: "내 정보", icon: "user" },
} satisfies Record<Section, NavItem>;

const sideItems: NavItem[] = [items.contracts, items.milestones, items.notifications, items.billing, items.me];
const tabItems: NavItem[] = [items.contracts, items.milestones, items.upload, items.billing, items.me];

function sectionOf(pathname: string): Section | null {
  if (pathname === "/contracts/new") return "upload";
  if (pathname.startsWith("/contracts")) return "contracts";
  if (pathname.startsWith("/billing") || pathname === "/credits") return "billing";
  return Object.values(items).find((item) => item.to === pathname)?.section ?? null;
}

/** 읽지 않은 알림 건수를 겹쳐 보여 주는 종 아이콘. 읽는 이름은 감싸는 링크가 알려 준다. */
function BellIcon({ count }: { count: number }) {
  return (
    <span className="bell">
      <Icon name="bell" />
      {count > 0 ? (
        <span className="bell-badge" aria-hidden="true">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </span>
  );
}

function SiteFooter() {
  return (
    <footer className="foot">
      <Disclaimer />
      <p className="disclaimer foot-notice">
        본 프로젝트는 명지대학교 2026-2 생성형 인공지능 프로젝트의 시연 페이지입니다.
      </p>
      <p className="foot-links">
        <Link to="/terms">이용약관</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy">개인정보 처리방침</Link>
      </p>
    </footer>
  );
}

export function Layout() {
  const { user, loading, error } = useAuth();
  const { pathname, hash } = useLocation();
  const isPublic = pathname === "/" || pathname === "/login" || pathname === "/terms" || pathname === "/privacy";

  useLayoutEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [pathname, hash]);

  // 서버에 닿지 못한 것은 로그아웃이 아니다. 로그인 화면으로 보내지 않고 오류 화면에서 다시 시도하게 한다.
  if (!isPublic && !user && error) {
    return <ErrorScreen kind={errorKindOf(error)} traceId={error instanceof ApiError ? error.traceId : undefined} />;
  }
  if (!isPublic && user) return <AppShell />;

  return (
    <div className={isPublic ? "frame guest" : "frame"}>
      {pathname === "/" || pathname === "/terms" || pathname === "/privacy" ? <SiteHeader /> : null}
      {/* 로그인 확인 중인 앱 화면에는 손님용 머리글을 띄우지 않는다 */}
      <main className={isPublic || loading ? "guest-main" : "page"}>
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

/** 소개 화면의 머리글 */
function SiteHeader() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const logout = useLogout();

  return (
    <>
      <header className="site-header-bar">
        <div className="wrap site-header">
          <Link className="brand" to="/">
            자취방 계약서
          </Link>
          <nav className={open ? "site-links open" : "site-links"} aria-label="소개 메뉴" onClick={() => setOpen(false)}>
            <Link to="/#how">이용절차</Link>
            <Link to="/#price">플랜</Link>
            <Link to="/#faq">자주 묻는 질문</Link>
            {user ? (
              <>
                <Link className="menu-only" to="/contracts">
                  내 계약서
                </Link>
                <button className="menu-only text-btn" type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>
                  로그아웃
                </button>
              </>
            ) : null}
          </nav>
          <div className="site-actions">
            {user ? (
              <>
                <Link className="wide-only text-btn" to="/contracts">
                  내 계약서
                </Link>
                <button className="wide-only text-btn" type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>
                  로그아웃
                </button>
              </>
            ) : (
              <Link className="text-btn" to="/login">
                로그인
              </Link>
            )}
            {user ? (
              <Link className="text-btn site-user" to="/me" aria-label={`${user.nickname} 내 정보로 이동`}>
                <Icon name="user" />
                <span className="site-user-name">{user.nickname}</span>
              </Link>
            ) : (
              <Link className="btn btn-primary" to="/login">
                시작하기
              </Link>
            )}
            <button
              className="icon-btn menu-btn"
              type="button"
              aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              <Icon name={open ? "close" : "menu"} />
            </button>
          </div>
        </div>
      </header>
      <div className="wrap">
        <ErrorNote error={logout.error} />
      </div>
    </>
  );
}

/** 로그인 뒤의 화면 틀. 넓은 화면은 사이드바, 좁은 화면은 머리글과 하단 탭을 쓴다. */
function AppShell() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const current = sectionOf(pathname);
  const logout = useLogout();
  const { toast, dismissToast } = useAnalysisNotifications();
  const alerts = useNotificationAlerts();
  const { read } = useNotificationActions();
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);

  // 처음 앱에 들어왔을 때 브라우저 알림 허용을 한 번 요청한다.
  // 사용자 클릭 없이 요청이 차단되는 브라우저(Safari·Firefox 등)에서는 허용 배너를 띄운다.
  useEffect(() => {
    if (getBrowserNotificationPermission() !== "default" || hasPromptedBrowserNotification()) return;
    markBrowserNotificationPrompted();
    const started = Date.now();
    void enableBrowserNotifications().then((result) => {
      if (result.permission === "default" && Date.now() - started < 150) {
        setShowNotifPrompt(true);
      }
    });
  }, []);

  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.credits() });
  const contracts = useQuery({ queryKey: ["contracts"], queryFn: () => api.listContracts() });

  const remaining = credits.data ? credits.data.freeRemaining + credits.data.paidRemaining : null;
  const creditText = remaining == null ? "플랜" : `${remaining}회 남음`;
  const unread = alerts.unread;
  const unreadLabel = unread ? `알림, 읽지 않음 ${unread}건` : "알림";

  const counts: Partial<Record<Section, string | number>> = {
    contracts: contracts.data?.total || undefined,
    billing: remaining == null ? undefined : creditText,
  };

  return (
    <div className="frame shell">
      <aside className="side">
        <Link className="brand" to="/">
          자취방 계약서
        </Link>
        <Link className="btn btn-primary" to="/contracts/new">
          <Icon name="plus" />
          계약서 업로드
        </Link>
        <nav className="side-nav" aria-label="주요 메뉴">
          {sideItems.map((item) => (
            <Link
              key={item.to}
              className="nav-row"
              to={item.to}
              aria-current={current === item.section ? "page" : undefined}
              aria-label={item.section === "notifications" ? unreadLabel : undefined}
            >
              {item.section === "notifications" ? <BellIcon count={unread} /> : <Icon name={item.icon} />}
              {item.label}
              {counts[item.section] != null ? <span className="count">{counts[item.section]}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="account">
          <Link className="account-name" to="/me">
            {user?.nickname}
          </Link>
          <button
            className="icon-btn"
            type="button"
            aria-label="로그아웃"
            title="로그아웃"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <div className="column">
        <header className="mobile-top">
          <Link className="brand" to="/">
            자취방 계약서
          </Link>
          <Link className="btn btn-quiet credit" to="/billing">
            {creditText}
          </Link>
          <Link className="icon-btn" to="/notifications" aria-label={unreadLabel}>
            <BellIcon count={unread} />
          </Link>
          <button
            className="icon-btn"
            type="button"
            aria-label="로그아웃"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <Icon name="logout" />
          </button>
        </header>
        <main className="page">
          <ErrorNote error={logout.error} />
          <Outlet />
        </main>
        <SiteFooter />
        <nav className="tabbar" aria-label="모바일 메뉴">
          {tabItems.map((item) => (
            <Link key={item.to} to={item.to} aria-current={current === item.section ? "page" : undefined}>
              <Icon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      {toast ? (
        <aside className="toast-banner" role="status" aria-live="polite">
          <div className="toast-body">
            <strong>{toast.status === "DONE" ? "계약서 분석 완료" : "계약서 분석 실패"}</strong>
            <p className="muted">
              {toast.status === "DONE"
                ? toast.highCount > 0 || toast.cautionCount > 0
                  ? `${toast.title} · 위험 ${toast.highCount}건, 주의 ${toast.cautionCount}건`
                  : `${toast.title} 분석이 끝났습니다.`
                : `${toast.title} 분석에 실패했습니다.`}
            </p>
          </div>
          <div className="toast-actions">
            {pathname !== `/contracts/${toast.contractId}` ? (
              <Link
                className="btn btn-primary"
                to={`/contracts/${toast.contractId}`}
                onClick={() => {
                  // 결과를 보러 가면 이 계약의 분석 알림은 확인한 것이다.
                  for (const item of alerts.items) {
                    if (!item.readAt && item.contractId === toast.contractId && item.type.startsWith("ANALYSIS_")) {
                      read.mutate(item.notificationId);
                    }
                  }
                  dismissToast();
                }}
              >
                결과 보기
              </Link>
            ) : null}
            <button className="icon-btn" type="button" aria-label="알림 닫기" onClick={dismissToast}>
              <Icon name="close" />
            </button>
          </div>
        </aside>
      ) : alerts.toast ? (
        <aside className="toast-banner" role="status" aria-live="polite">
          <div className="toast-body">
            <strong>결제 완료</strong>
            <p className="muted">{alerts.toast.title}</p>
          </div>
          <div className="toast-actions">
            {pathname !== "/billing" ? (
              <Link
                className="btn btn-primary"
                to="/billing"
                onClick={() => {
                  if (alerts.toast) read.mutate(alerts.toast.notificationId);
                  alerts.dismissToast();
                }}
              >
                플랜 보기
              </Link>
            ) : null}
            <button className="icon-btn" type="button" aria-label="알림 닫기" onClick={alerts.dismissToast}>
              <Icon name="close" />
            </button>
          </div>
        </aside>
      ) : showNotifPrompt ? (
        <aside className="toast-banner" role="region" aria-label="브라우저 알림 허용 안내">
          <div className="toast-body">
            <strong>알림을 켜시겠어요?</strong>
            <p className="muted">계약서 분석 완료와 주요 일정 알림을 바로 받아볼 수 있습니다.</p>
          </div>
          <div className="toast-actions">
            <button
              className="btn btn-primary"
              type="button"
              onClick={async () => {
                setShowNotifPrompt(false);
                await enableBrowserNotifications();
              }}
            >
              허용
            </button>
            <button className="btn" type="button" onClick={() => setShowNotifPrompt(false)}>
              나중에
            </button>
          </div>
        </aside>
      ) : null}
    </div>
  );
}

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted">로그인 상태를 확인하고 있습니다.</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">권한을 확인하고 있습니다.</p>;
  if (user?.role !== "ADMIN") return <Navigate to="/contracts" replace />;
  return <Outlet />;
}
