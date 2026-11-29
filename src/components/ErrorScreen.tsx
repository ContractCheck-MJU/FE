import { useEffect, useRef } from "react";
import { useAuth } from "../auth/AuthProvider.tsx";
import type { ErrorKind } from "../errors.ts";
import { drawMark } from "../motion/highlight.ts";
import { Art, type ArtName } from "./Art.tsx";

/** 주 버튼: 다시 시도, 로그인, 첫 화면(또는 내 계약서), 이전 페이지 */
type Primary = "retry" | "login" | "home" | "back";

const screens: Record<ErrorKind, { art: ArtName; title: string; body: string; primary: Primary }> = {
  "400": {
    art: "mail",
    title: "잘못된 요청입니다",
    body: "요청을 처리할 수 없습니다. 이전 페이지에서 다시 시도해 주세요.",
    primary: "back",
  },
  "401": {
    art: "lock",
    title: "로그인이 필요합니다",
    body: "로그인이 만료됐거나 로그인하지 않았습니다. 다시 로그인해 주세요.",
    primary: "login",
  },
  "403": {
    art: "lock",
    title: "접근 권한이 없습니다",
    body: "지금 계정으로는 이 페이지를 볼 수 없습니다.",
    primary: "back",
  },
  "404": {
    art: "missing",
    title: "페이지를 찾을 수 없습니다",
    body: "주소가 바뀌었거나, 삭제됐거나, 잘못 입력됐을 수 있습니다.",
    primary: "home",
  },
  "429": {
    art: "hourglass",
    title: "요청이 너무 많습니다",
    body: "짧은 시간에 요청이 몰렸습니다. 잠시 뒤 다시 시도해 주세요.",
    primary: "retry",
  },
  "500": {
    art: "server",
    title: "서버에서 오류가 났습니다",
    body: "요청을 처리하다 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.",
    primary: "retry",
  },
  "502": {
    art: "server",
    title: "서버가 응답하지 않습니다",
    body: "서버와 잠시 연결되지 않습니다. 새 버전을 배포하는 중일 수 있습니다.",
    primary: "retry",
  },
  "503": {
    art: "server",
    title: "서비스를 잠시 쓸 수 없습니다",
    body: "점검 중이거나 이용자가 몰렸습니다. 잠시 뒤 다시 시도해 주세요.",
    primary: "retry",
  },
  "504": {
    art: "hourglass",
    title: "서버 응답이 늦어지고 있습니다",
    body: "정해진 시간 안에 답을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
    primary: "retry",
  },
  network: {
    art: "unplugged",
    title: "서버에 연결하지 못했습니다",
    body: "인터넷 연결을 확인한 뒤 다시 시도해 주세요.",
    primary: "retry",
  },
  crash: {
    art: "torn",
    title: "화면을 표시하지 못했습니다",
    body: "일시적인 문제일 수 있습니다. 새로고침해도 같으면 잠시 뒤 다시 시도해 주세요.",
    primary: "retry",
  },
};

function goBack() {
  // 주소를 직접 열어 돌아갈 곳이 없으면 첫 화면으로 간다.
  if (window.history.length > 1) window.history.back();
  else window.location.assign("/");
}

/**
 * 화면 전체를 쓸 수 없을 때의 안내.
 * 사이드바 같은 화면 틀 없이 혼자 한 화면을 차지하므로 Layout 밖에서 그린다.
 * 라우터까지 고장 났을 수 있어 이동은 일반 링크와 브라우저 기록만 쓴다.
 */
export function ErrorScreen({ kind, traceId }: { kind: ErrorKind; traceId?: string }) {
  const { user } = useAuth();
  const mark = useRef<HTMLSpanElement>(null);
  const { art, title, body, primary } = screens[kind];
  const signedIn = user !== null && kind !== "401";

  useEffect(() => {
    const animation = mark.current ? drawMark(mark.current, 200) : null;
    return () => animation?.cancel();
  }, [kind]);

  const style = (action: Primary) => (primary === action ? "btn btn-primary" : "btn");
  const back = (
    <button className={style("back")} type="button" onClick={goBack}>
      이전 페이지로
    </button>
  );
  const home = (
    <a className={style("home")} href={signedIn ? "/contracts" : "/"}>
      {signedIn ? "내 계약서로" : "첫 화면으로"}
    </a>
  );

  return (
    <div className="frame">
      <main className="guest-main">
        <section className="fault">
          <Art name={art} big />
          <h1>
            <span ref={mark} className="hl">
              {title}
            </span>
          </h1>
          <p className="muted">{body}</p>
          <div className="actions">
            {primary === "retry" ? (
              <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
                {kind === "crash" ? "새로고침" : "다시 시도"}
              </button>
            ) : null}
            {primary === "login" ? (
              <a className="btn btn-primary" href="/login">
                로그인하기
              </a>
            ) : null}
            {primary === "home" ? home : null}
            {back}
            {primary === "home" ? null : home}
          </div>
          {kind === "network" || kind === "crash" ? null : (
            <p className="meta">
              오류 {kind}
              {traceId ? ` · ${traceId}` : ""}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
