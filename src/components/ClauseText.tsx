import { useLayoutEffect, useRef } from "react";
import type { CompareView } from "../analysis/replacement.ts";
import { playReplacement } from "../motion/highlight.ts";

type Props = {
  text: string;
  /** 위험 등급 형광펜 클래스. 분석 전이면 없다 */
  markClass?: string;
  replacement?: string;
  view: CompareView;
  playing: boolean;
  onPlayed: () => void;
};

/** 계약서 본문의 조항 한 개. 문구를 바꾼 조항은 보기 방식에 따라 원본, 비교, 교체본으로 보여 준다. */
export function ClauseText({ text, markClass, replacement, view, playing, onPlayed }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!playing || !root) return;
    root.closest(".article")?.scrollIntoView({ block: "start" });
    let cancelled = false;
    const animations = playReplacement(root);
    Promise.all(animations.map((animation) => animation.finished)).then(
      () => {
        if (!cancelled) onPlayed();
      },
      // 화면을 벗어나면 애니메이션이 취소되며 finished가 거절된다.
      () => {},
    );
    return () => {
      cancelled = true;
      animations.forEach((animation) => animation.cancel());
    };
  }, [playing, replacement, onPlayed]);

  if (replacement === undefined || view === "original") {
    return <p className="body">{markClass ? <span className={markClass}>{text}</span> : text}</p>;
  }

  return (
    <div ref={ref}>
      {view === "compare" ? (
        <p className="body">
          <span className="sr-only">기존 문구: </span>
          <del className="clause-old">
            <span className={markClass}>
              <span className="clause-strike" data-strike="">
                {text}
              </span>
            </span>
          </del>
        </p>
      ) : null}
      <div className="clause-new" data-new="">
        <p className="clause-new-label">교체 문구</p>
        <p className="body">
          <ins>{replacement}</ins>
        </p>
      </div>
    </div>
  );
}
