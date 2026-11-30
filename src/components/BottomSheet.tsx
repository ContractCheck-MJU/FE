import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Icon } from "./Icons.tsx";

type BottomSheetProps = {
  open: boolean;
  title: string;
  badge?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

type Snap = "half" | "full";

const HALF_RATIO = 0.58;
const FULL_RATIO = 0.92;
const DRAG_THRESHOLD_PX = 4;
const DISMISS_PULL_PX = 90;
const FLICK_VELOCITY = 0.55;

let supportsDisplayTransition: boolean | undefined;

/** Firefox 등 allow-discrete 파싱은 되지만 display 전환을 실행하지 않는 브라우저를 판별한다. */
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (typeof window === "undefined" || !window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return typeof window !== "undefined" && Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay();
}

function isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function snapCssHeight(snap: Snap) {
  return snap === "full" ? `${FULL_RATIO * 100}dvh` : `${HALF_RATIO * 100}dvh`;
}

/**
 * 모바일에서 아래에서 위로 올라오는 네이티브 <dialog> 바텀 시트.
 * 상단 핸들/머리글 드래그로 최대 높이(92dvh)까지 펼치거나 아래로 내려 닫을 수 있다.
 */
export function BottomSheet({ open, title, badge, onClose, children }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closingRef = useRef(false);
  const snapRef = useRef<Snap>("half");
  const [announcement, setAnnouncement] = useState("");
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const applySnap = useCallback((next: Snap, announceText?: string) => {
    snapRef.current = next;
    const dialog = ref.current;
    if (dialog) {
      dialog.style.setProperty("--sheet-h", snapCssHeight(next));
      dialog.style.setProperty("--sheet-drag-y", "0px");
    }
    if (announceText) setAnnouncement(announceText);
  }, []);

  const dismiss = useCallback(async () => {
    const dialog = ref.current;
    if (!dialog || !dialog.open || closingRef.current) return;
    dialog.removeAttribute("data-dragging");
    if (!supportsTopLayerExit()) {
      closingRef.current = true;
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((animation) => animation.finished)),
          new Promise((resolve) => window.setTimeout(resolve, 400)),
        ]);
      }
      dialog.removeAttribute("data-closing");
      closingRef.current = false;
    }
    if (dialog.open) dialog.close();
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.setAttribute("closedby", "any");
    if (open && !dialog.open) {
      dialog.removeAttribute("data-closing");
      dialog.removeAttribute("data-dragging");
      closingRef.current = false;
      applySnap("half");
      dialog.showModal();
    } else if (!open && dialog.open) {
      void dismiss();
    }
  }, [open, dismiss, applySnap]);

  useEffect(() => {
    if (!announcement) return;
    const timer = window.setTimeout(() => setAnnouncement(""), 1000);
    return () => window.clearTimeout(timer);
  }, [announcement]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        void dismiss();
      }
    };
    dialog.addEventListener("cancel", handleCancel);

    // Safari 등 closedby 미지원 브라우저에서 배경 탭으로 닫기 폴백
    const needsLightDismissFallback = !("closedBy" in HTMLDialogElement.prototype);
    let pressedOutside = false;
    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutsideDialog(event, dialog);
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutsideDialog(event, dialog)) {
        void dismiss();
      }
      pressedOutside = false;
    };

    if (needsLightDismissFallback) {
      dialog.addEventListener("pointerdown", handlePointerDown);
      dialog.addEventListener("pointerup", handlePointerUp);
    }

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      if (needsLightDismissFallback) {
        dialog.removeEventListener("pointerdown", handlePointerDown);
        dialog.removeEventListener("pointerup", handlePointerUp);
      }
    };
  }, [dismiss]);

  function onDragPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    const control = target.closest("button, a, input, select, textarea");
    if (control && !control.hasAttribute("data-sheet-handle")) return;

    const dialog = ref.current;
    if (!dialog) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: dialog.getBoundingClientRect().height,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocityY: 0,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onDragPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const dialog = ref.current;
    if (!drag || !dialog || drag.pointerId !== event.pointerId) return;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;

    const deltaY = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.abs(deltaY) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      dialog.setAttribute("data-dragging", "");
    }

    const dt = event.timeStamp - drag.lastTime;
    if (dt > 0) {
      drag.velocityY = (event.clientY - drag.lastY) / dt;
    }
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;

    const vh = window.innerHeight || 1;
    const halfH = Math.round(vh * HALF_RATIO);
    const maxH = Math.round(vh * FULL_RATIO);
    const desiredH = drag.startHeight - deltaY;

    if (desiredH >= halfH) {
      const clampedH = Math.min(maxH, desiredH);
      dialog.style.setProperty("--sheet-h", `${clampedH}px`);
      dialog.style.setProperty("--sheet-drag-y", "0px");
    } else {
      const pullDown = Math.max(0, halfH - desiredH);
      dialog.style.setProperty("--sheet-h", `${halfH}px`);
      dialog.style.setProperty("--sheet-drag-y", `${pullDown}px`);
    }
  }

  function finishDrag(event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const drag = dragRef.current;
    const dialog = ref.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;

    if (!dialog) return;
    dialog.removeAttribute("data-dragging");

    if (!drag.moved) return;
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    if (cancelled) {
      applySnap(snapRef.current);
      return;
    }

    const vh = window.innerHeight || 1;
    const halfH = Math.round(vh * HALF_RATIO);
    const maxH = Math.round(vh * FULL_RATIO);
    const deltaY = event.clientY - drag.startY;
    const desiredH = drag.startHeight - deltaY;

    // 아래로 빠르게 튕기거나 기본 높이보다 충분히 내리면 시트를 닫는다.
    if ((snapRef.current === "half" && drag.velocityY > FLICK_VELOCITY) || desiredH < halfH - DISMISS_PULL_PX) {
      void dismiss();
      return;
    }
    // 전체 높이에서 아래로 빠르게 튕기면 기본 높이로 줄인다.
    if (snapRef.current === "full" && drag.velocityY > FLICK_VELOCITY) {
      applySnap("half", "기본 높이로 줄였습니다");
      return;
    }
    // 위로 빠르게 튕기거나 중간 이상 올리면 한계 높이까지 펼친다.
    if (drag.velocityY < -FLICK_VELOCITY || desiredH >= (halfH + maxH) / 2) {
      applySnap("full", "전체 높이로 펼쳤습니다");
      return;
    }
    applySnap("half", "기본 높이로 줄였습니다");
  }

  function onHandleClick() {
    if (suppressClickRef.current) return;
    const next: Snap = snapRef.current === "full" ? "half" : "full";
    applySnap(next, next === "full" ? "전체 높이로 펼쳤습니다" : "기본 높이로 줄였습니다");
  }

  function onHandleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      applySnap("full", "전체 높이로 펼쳤습니다");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (snapRef.current === "full") {
        applySnap("half", "기본 높이로 줄였습니다");
      } else {
        void dismiss();
      }
    }
  }

  return (
    <dialog
      ref={ref}
      className="bottom-sheet"
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) {
          ref.current.returnValue = "";
          ref.current.removeAttribute("data-dragging");
        }
        onClose();
      }}
    >
      {children ? (
        <div className="bottom-sheet-inner">
          <div
            className="sheet-drag-zone"
            onPointerDown={onDragPointerDown}
            onPointerMove={onDragPointerMove}
            onPointerUp={(event) => finishDrag(event, false)}
            onPointerCancel={(event) => finishDrag(event, true)}
            onLostPointerCapture={(event) => finishDrag(event, false)}
          >
            <button
              type="button"
              className="sheet-handle-btn"
              data-sheet-handle=""
              aria-label="시트 높이 조절 핸들. 위·아래로 끌거나 방향키로 높이를 조절하고 닫을 수 있습니다."
              onClick={onHandleClick}
              onKeyDown={onHandleKeyDown}
            >
              <span className="sheet-handle" aria-hidden="true" />
            </button>
            <header className="sheet-head">
              <div className="sheet-title-row">
                <h1 id={titleId} className="sheet-title">
                  {title}
                </h1>
                {badge}
              </div>
              <button className="icon-btn" type="button" aria-label="닫기" onClick={() => void dismiss()}>
                <Icon name="close" />
              </button>
            </header>
          </div>
          <div className="sheet-body">{children}</div>
          <div className="sr-only" aria-live="polite">
            {announcement}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
