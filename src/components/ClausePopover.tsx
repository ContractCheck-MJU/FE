import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icons.tsx";

type ClausePopoverProps = {
  open: boolean;
  anchorEl: HTMLElement | null;
  title: string;
  badge?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

const supportsPopover = () => typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");
const supportsAnchor = () => typeof CSS !== "undefined" && CSS.supports("position-area: block-end");

/**
 * PC 화면에서 조항 옆 링크 버튼 클릭 시 말풍선 툴팁처럼 뜨는 오버레이.
 * 네이티브 Popover API + CSS Anchor Positioning을 쓰고, 미지원 브라우저에서는 버튼 좌표로 폴백 배치한다.
 */
export function ClausePopover({ open, anchorEl, title, badge, onClose, children }: ClausePopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [fallbackPos, setFallbackPos] = useState<{ left: number; top: number; flipped: boolean } | null>(null);
  const [anchorFlipped, setAnchorFlipped] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !supportsPopover()) return;
    if (open) {
      if (el.matches(":popover-open")) {
        el.hidePopover();
      }
      try {
        if (anchorEl) {
          (el as HTMLElement & { showPopover: (opts?: { source?: HTMLElement }) => void }).showPopover({
            source: anchorEl,
          });
        } else {
          el.showPopover();
        }
      } catch {
        el.showPopover();
      }
      if (anchorEl && supportsAnchor()) {
        const updateFlip = () => {
          const popRect = el.getBoundingClientRect();
          const ancRect = anchorEl.getBoundingClientRect();
          setAnchorFlipped(popRect.bottom <= ancRect.top + 8);
        };
        const raf = requestAnimationFrame(updateFlip);
        window.addEventListener("scroll", updateFlip, true);
        window.addEventListener("resize", updateFlip);
        return () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("scroll", updateFlip, true);
          window.removeEventListener("resize", updateFlip);
        };
      }
    } else if (el.matches(":popover-open")) {
      el.hidePopover();
    }
  }, [open, anchorEl]);

  // 네이티브 light-dismiss(바깥 클릭, Esc)로 닫히면 React 상태를 동기화한다.
  useEffect(() => {
    const el = ref.current;
    if (!el || !supportsPopover()) return;
    const onToggle = (event: Event) => {
      const toggle = event as ToggleEvent;
      if (toggle.newState === "closed") onClose();
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, [onClose]);

  // CSS Anchor Positioning 미지원 브라우저(Firefox 등)용 좌표 폴백
  useLayoutEffect(() => {
    if (!open || !anchorEl || supportsAnchor()) return;
    const update = () => {
      const rect = anchorEl.getBoundingClientRect();
      const width = Math.min(400, window.innerWidth - 32);
      const estHeight = Math.min(480, window.innerHeight * 0.65);
      const left = Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16));
      const flipped = rect.bottom + 12 + estHeight > window.innerHeight - 16 && rect.top - 12 - estHeight > 16;
      const top = flipped ? Math.max(16, rect.top - estHeight - 12) : Math.max(16, rect.bottom + 12);
      setFallbackPos({ left, top, flipped });
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, anchorEl]);

  const activeFallback = open && anchorEl && !supportsAnchor() ? fallbackPos : null;
  const flipped = activeFallback ? activeFallback.flipped : open && anchorFlipped;

  return (
    <div
      ref={ref}
      popover="auto"
      className={flipped ? "clause-popover is-flipped" : "clause-popover"}
      aria-labelledby={titleId}
      style={
        activeFallback
          ? { inset: "auto", left: activeFallback.left, top: activeFallback.top, margin: 0 }
          : undefined
      }
    >
      {open ? (
        <div className="clause-popover-card">
          <header className="clause-popover-head">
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
        </div>
      ) : null}
    </div>
  );
}
