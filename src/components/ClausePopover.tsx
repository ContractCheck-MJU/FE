import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Icon } from "./Icons.tsx";

type ClausePopoverProps = {
  open: boolean;
  title: string;
  badge?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

type Rect = { left: number; top: number; width: number; height: number };
type ResizeCorner = "nw" | "se";

const MARGIN = 8;
const MAX_WIDTH = 640;
const KEY_STEP = 24;

const supportsPopover = () => typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

function bounds() {
  const vw = typeof window === "undefined" ? 1280 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const narrow = vw < 860;
  const minW = Math.min(narrow ? 240 : 280, vw - MARGIN * 2);
  const maxW = Math.max(minW, Math.min(MAX_WIDTH, vw - MARGIN * 2));
  const minH = Math.min(narrow ? 180 : 220, vh - MARGIN * 2);
  const maxH = Math.max(minH, Math.min(Math.round(vh * 0.84), vh - MARGIN * 2));
  return { vw, vh, narrow, minW, maxW, minH, maxH };
}

function defaultRect(): Rect {
  const { vw, vh, narrow, minW, maxW, minH, maxH } = bounds();
  if (narrow) {
    const width = Math.max(minW, Math.min(360, vw - 24));
    const height = Math.max(minH, Math.min(400, Math.round(vh * 0.48)));
    return {
      left: Math.max(MARGIN, Math.round((vw - width) / 2)),
      top: Math.max(MARGIN, vh - height - 68),
      width,
      height,
    };
  }
  const width = Math.max(minW, Math.min(400, maxW));
  const height = Math.max(minH, Math.min(500, Math.min(maxH, Math.round(vh * 0.65))));
  return {
    left: Math.max(MARGIN, vw - width - 24),
    top: Math.max(MARGIN, vh - height - 24),
    width,
    height,
  };
}

function clampRect(rect: Rect): Rect {
  const { vw, vh, minW, maxW, minH, maxH } = bounds();
  const width = Math.max(minW, Math.min(rect.width, maxW));
  const height = Math.max(minH, Math.min(rect.height, maxH));
  const left = Math.max(MARGIN, Math.min(rect.left, vw - width - MARGIN));
  const top = Math.max(MARGIN, Math.min(rect.top, vh - height - MARGIN));
  return { left, top, width, height };
}

function applyRectToDom(el: HTMLElement, next: Rect) {
  el.style.margin = "0";
  el.style.left = `${next.left}px`;
  el.style.top = `${next.top}px`;
  el.style.right = "auto";
  el.style.bottom = "auto";
  el.style.width = `${next.width}px`;
  el.style.height = `${next.height}px`;
}

/**
 * 조항 세부 설명을 플로팅 PIP 카드로 띄우는 비모달 오버레이(<dialog popover="manual">).
 * PC와 모바일 모두에서 제목바를 드래그해 자유롭게 이동하고, 좌상단·우하단 모서리 핸들로 크기를 조절할 수 있다.
 */
export function ClausePopover({ open, title, badge, onClose, children }: ClausePopoverProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [rendered, setRendered] = useState(open);
  const [rect, setRect] = useState<Rect | null>(null);
  const liveRectRef = useRef<Rect | null>(null);
  const [interacting, setInteracting] = useState<"drag" | ResizeCorner | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null);
  const resizeRef = useRef<{
    pointerId: number;
    corner: ResizeCorner;
    startX: number;
    startY: number;
    startRect: Rect;
  } | null>(null);

  if (open && !rendered) setRendered(true);

  const announce = useCallback((message: string) => {
    setAnnouncement(message);
  }, []);

  useEffect(() => {
    if (!announcement) return;
    const timer = window.setTimeout(() => setAnnouncement(""), 1000);
    return () => window.clearTimeout(timer);
  }, [announcement]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !supportsPopover()) return;
    if (open) {
      el.removeAttribute("data-closing");
      if (!el.matches(":popover-open")) el.showPopover();
      return;
    }
    if (!el.matches(":popover-open")) return;

    let cancelled = false;
    el.setAttribute("data-closing", "");
    const finish = () => {
      if (cancelled) return;
      el.removeAttribute("data-closing");
      if (el.matches(":popover-open")) el.hidePopover();
      setRendered(false);
    };
    const animations = el.getAnimations();
    const timer = window.setTimeout(finish, 260);
    if (animations.length > 0) {
      void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
        window.clearTimeout(timer);
        finish();
      });
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open]);

  // Esc 키로 닫기
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // 창 크기가 바뀌면 카드가 화면 밖으로 나가지 않게 보정
  useLayoutEffect(() => {
    if (!open) return;
    const onResize = () => {
      setRect((prev) => {
        if (!prev) return null;
        const clamped = clampRect(prev);
        liveRectRef.current = clamped;
        return clamped;
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  // 드래그·리사이즈 중에는 DOM 스타일을 직접 갱신해 60fps로 따라오고, 손을 뗄 때 React 상태에 확정한다.
  useEffect(() => {
    if (!open) return;

    const onPointerMove = (event: PointerEvent) => {
      const el = ref.current;
      const drag = dragRef.current;
      if (drag && drag.pointerId === event.pointerId && el) {
        const base = liveRectRef.current ?? defaultRect();
        const next = clampRect({
          ...base,
          left: event.clientX - drag.offsetX,
          top: event.clientY - drag.offsetY,
        });
        liveRectRef.current = next;
        applyRectToDom(el, next);
        return;
      }

      const rs = resizeRef.current;
      if (rs && rs.pointerId === event.pointerId && el) {
        const dx = event.clientX - rs.startX;
        const dy = event.clientY - rs.startY;
        const { vw, vh, minW, maxW, minH, maxH } = bounds();

        let next: Rect;
        if (rs.corner === "nw") {
          const right = rs.startRect.left + rs.startRect.width;
          const bottom = rs.startRect.top + rs.startRect.height;
          const maxLeftWidth = Math.min(maxW, right - MARGIN);
          const maxTopHeight = Math.min(maxH, bottom - MARGIN);
          const width = Math.max(minW, Math.min(maxLeftWidth, rs.startRect.width - dx));
          const height = Math.max(minH, Math.min(maxTopHeight, rs.startRect.height - dy));
          next = { left: right - width, top: bottom - height, width, height };
        } else {
          const maxRightWidth = Math.min(maxW, vw - MARGIN - rs.startRect.left);
          const maxBottomHeight = Math.min(maxH, vh - MARGIN - rs.startRect.top);
          const width = Math.max(minW, Math.min(maxRightWidth, rs.startRect.width + dx));
          const height = Math.max(minH, Math.min(maxBottomHeight, rs.startRect.height + dy));
          next = { left: rs.startRect.left, top: rs.startRect.top, width, height };
        }
        liveRectRef.current = next;
        applyRectToDom(el, next);
      }
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (dragRef.current?.pointerId === event.pointerId) {
        dragRef.current = null;
        if (liveRectRef.current) setRect(liveRectRef.current);
        setInteracting(null);
      }
      if (resizeRef.current?.pointerId === event.pointerId) {
        resizeRef.current = null;
        if (liveRectRef.current) setRect(liveRectRef.current);
        setInteracting(null);
      }
    };

    const onTouchMove = (event: TouchEvent) => {
      if (dragRef.current || resizeRef.current) {
        event.preventDefault();
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [open]);

  function currentRect(): Rect {
    if (liveRectRef.current) return liveRectRef.current;
    if (rect) return rect;
    const el = ref.current;
    if (el) {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        return { left: box.left, top: box.top, width: box.width, height: box.height };
      }
    }
    return defaultRect();
  }

  function onDragPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement;
    const control = target.closest("button, a, input, select, textarea");
    if (control && !control.hasAttribute("data-pip-handle")) return;

    const base = currentRect();
    liveRectRef.current = base;
    if (ref.current) applyRectToDom(ref.current, base);
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - base.left,
      offsetY: event.clientY - base.top,
    };
    setInteracting("drag");
  }

  function onHandleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const deltas: Record<string, [number, number, string]> = {
      ArrowLeft: [-KEY_STEP, 0, "왼쪽으로 이동했습니다"],
      ArrowRight: [KEY_STEP, 0, "오른쪽으로 이동했습니다"],
      ArrowUp: [0, -KEY_STEP, "위로 이동했습니다"],
      ArrowDown: [0, KEY_STEP, "아래로 이동했습니다"],
    };
    const move = deltas[event.key];
    if (!move) return;
    event.preventDefault();
    const base = currentRect();
    const next = clampRect({ ...base, left: base.left + move[0], top: base.top + move[1] });
    liveRectRef.current = next;
    setRect(next);
    announce(move[2]);
  }

  function resetLayout() {
    liveRectRef.current = null;
    setRect(null);
    announce("기본 위치와 크기로 되돌렸습니다");
  }

  function onResizePointerDown(corner: ResizeCorner, event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.stopPropagation();
    const startRect = currentRect();
    liveRectRef.current = startRect;
    if (ref.current) applyRectToDom(ref.current, startRect);
    resizeRef.current = {
      pointerId: event.pointerId,
      corner,
      startX: event.clientX,
      startY: event.clientY,
      startRect,
    };
    setInteracting(corner);
  }

  function onResizeKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const deltas: Record<string, [number, number, string]> = {
      ArrowLeft: [-KEY_STEP, 0, "너비를 줄였습니다"],
      ArrowRight: [KEY_STEP, 0, "너비를 넓혔습니다"],
      ArrowUp: [0, -KEY_STEP, "높이를 줄였습니다"],
      ArrowDown: [0, KEY_STEP, "높이를 늘렸습니다"],
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    const base = currentRect();
    const next = clampRect({ ...base, width: base.width + delta[0], height: base.height + delta[1] });
    liveRectRef.current = next;
    setRect(next);
    announce(delta[2]);
  }

  const dialogStyle: CSSProperties | undefined = rect
    ? {
        margin: 0,
        left: rect.left,
        top: rect.top,
        right: "auto",
        bottom: "auto",
        width: rect.width,
        height: rect.height,
      }
    : undefined;

  return (
    <dialog
      ref={ref}
      popover="manual"
      className="clause-popover"
      data-interacting={interacting ? "" : undefined}
      aria-labelledby={titleId}
      style={dialogStyle}
    >
      {rendered ? (
        <>
          <div className="clause-popover-card">
            <header
              className={interacting === "drag" ? "clause-popover-head dragging" : "clause-popover-head"}
              onPointerDown={onDragPointerDown}
              onDoubleClick={resetLayout}
            >
              <button
                type="button"
                className="pip-drag-handle"
                data-pip-handle=""
                aria-label="설명 카드 이동 핸들. 제목바를 끌거나 방향키로 이동할 수 있습니다. 두 번 누르면 기본 위치로 돌아갑니다."
                title="제목바를 끌어 이동 (더블클릭: 기본 위치)"
                onKeyDown={onHandleKeyDown}
              >
                <span className="pip-grip" aria-hidden="true" />
              </button>
              <div className="sheet-title-row">
                <h2 id={titleId} className="sheet-title">
                  {title}
                </h2>
                {badge}
              </div>
              <button className="icon-btn" type="button" aria-label="닫기" onClick={onClose}>
                <Icon name="close" />
              </button>
            </header>
            <div className="clause-popover-body">{children}</div>
            <div className="sr-only" aria-live="polite">
              {announcement}
            </div>
          </div>
          <button
            type="button"
            className="pip-resize pip-resize-nw"
            aria-label="왼쪽 위 크기 조절 핸들. 끌거나 방향키로 크기를 조절할 수 있습니다."
            title="끌어서 크기 조절"
            onPointerDown={(event) => onResizePointerDown("nw", event)}
            onKeyDown={onResizeKeyDown}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M 2.7 16.8 A 20 20 0 0 1 16.8 2.7" />
            </svg>
          </button>
          <button
            type="button"
            className="pip-resize pip-resize-se"
            aria-label="오른쪽 아래 크기 조절 핸들. 끌거나 방향키로 크기를 조절할 수 있습니다."
            title="끌어서 크기 조절"
            onPointerDown={(event) => onResizePointerDown("se", event)}
            onKeyDown={onResizeKeyDown}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M 2.7 16.8 A 20 20 0 0 1 16.8 2.7" />
            </svg>
          </button>
        </>
      ) : null}
    </dialog>
  );
}
