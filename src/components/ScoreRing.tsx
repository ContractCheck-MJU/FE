import type { RiskLevel } from "../api/types.ts";

type Props = {
  value: number;
  level: RiskLevel;
  label: string;
};

/** 0~100 점수를 원형 링으로 보여 준다. 소개 화면의 링과 같은 SVG라 브라우저마다 모양이 같다. */
export function ScoreRing({ value, level, label }: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <svg className={`ring ring-${level}`} viewBox="0 0 96 96" role="img" aria-label={label}>
      <circle className="ring-track" cx="48" cy="48" r="40" />
      <circle
        className="ring-value"
        cx="48"
        cy="48"
        r="40"
        pathLength={100}
        strokeDasharray={`${clamped} 100`}
        transform="rotate(-90 48 48)"
      />
      <text x="48" y="48">
        {clamped}
      </text>
    </svg>
  );
}
