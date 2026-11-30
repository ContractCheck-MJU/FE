import { useEffect, useState } from "react";

/** 한 조항에 머무는 시간(ms). index.css의 .article.reading 애니메이션 길이와 맞춘다. */
const STEP_MS = 900;

/**
 * 분석 중에 형광펜이 머무는 조항의 순번. 쉬는 동안에는 -1.
 * 기다리는 모습을 보여 주는 장식이며 모델이 실제로 읽는 위치는 아니다.
 */
export function useReadingClause(active: boolean, count: number) {
  const [step, setStep] = useState(0);
  const moving = active && count > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(() => setStep((value) => value + 1), STEP_MS);
    return () => window.clearInterval(timer);
  }, [moving]);

  return moving ? step % count : -1;
}
