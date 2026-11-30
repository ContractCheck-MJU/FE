import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Analysis, AnalysisStatus } from "../api/types.ts";
import { riskLabel } from "../labels.ts";
import { ErrorNote } from "./Feedback.tsx";
import { ScoreRing } from "./ScoreRing.tsx";

/** 이 시간이 지나도 끝나지 않으면 기다려도 된다고 알린다(초). */
const SLOW_AFTER = 30;

type Props = {
  status: AnalysisStatus | null;
  data?: Analysis;
  startedAt: number | null;
  clauseCount: number;
  /** 남은 이용권. 아직 모르면 undefined */
  remaining?: number;
  starting: boolean;
  error: unknown;
  onStart: () => void;
};

export function AnalysisPanel({ status, data, startedAt, clauseCount, remaining, starting, error, onStart }: Props) {
  const startButton = (label: string) =>
    remaining === 0 ? (
      <p className="muted">
        남은 이용권이 없습니다. <Link to="/billing">플랜을 확인해 주세요.</Link>
      </p>
    ) : (
      <button
        className="btn btn-primary"
        type="button"
        disabled={starting || clauseCount === 0}
        onClick={onStart}
      >
        {starting ? "접수하는 중…" : label}
      </button>
    );

  return (
    <section className="card analysis" aria-label="위험 분석">
      {status === null ? (
        <>
          <h2>위험 분석</h2>
          <p className="muted">
            조항 {clauseCount}개의 위험 등급을 판정합니다. 이용권 1회를 사용합니다
            {remaining === undefined ? "." : `(${remaining}회 남음).`}
          </p>
          {startButton("분석 시작")}
        </>
      ) : null}
      {status === "ANALYZING" ? <Analyzing startedAt={startedAt} clauseCount={clauseCount} /> : null}
      {status === "DONE" && data ? <Result data={data} /> : null}
      {status === "FAILED" ? (
        <>
          <h2>분석에 실패했습니다</h2>
          <p className="muted" role="alert">
            사용한 이용권은 돌려 드립니다. 잠시 뒤 다시 시도해 주세요.
          </p>
          {startButton("다시 분석")}
        </>
      ) : null}
      <ErrorNote error={error} />
    </section>
  );
}

function Analyzing({ startedAt, clauseCount }: { startedAt: number | null; clauseCount: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
  const elapsed = seconds < 60 ? `${seconds}초` : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;

  return (
    <>
      <div className="between">
        <h2 role="status">분석 중</h2>
        <span className="meta">{elapsed} 지남</span>
      </div>
      {/* 백엔드가 분석 진행률을 주지 않아 비율 없이 진행 중이라는 것만 보여 준다. */}
      <div className="bar waiting-bar" role="progressbar" aria-label="분석 진행 중">
        <i />
      </div>
      <p className="muted">
        {clauseCount > 0 ? `조항 ${clauseCount}개를 확인하고 있습니다.` : "조항을 확인하고 있습니다."}
      </p>
      <p className="meta">
        {seconds < SLOW_AFTER
          ? "다른 화면으로 옮겨도 분석은 계속됩니다."
          : "시간이 걸리고 있습니다. 나중에 이 계약서를 다시 열어 확인해도 됩니다."}
      </p>
    </>
  );
}

function Result({ data }: { data: Analysis }) {
  const count = (level: "HIGH" | "CAUTION" | "SAFE") =>
    data.clauses.filter((clause) => clause.riskLevel === level).length;

  const score = data.overallScore === null ? null : Math.round(data.overallScore);
  // 링의 색은 계약서에서 가장 높은 위험 등급을 따른다.
  const worst = count("HIGH") > 0 ? "HIGH" : count("CAUTION") > 0 ? "CAUTION" : "SAFE";

  return (
    <>
      <h2 role="status">분석 완료</h2>
      {score === null ? null : (
        <figure className="total-score">
          <ScoreRing value={score} level={worst} label={`종합 점수 100점 중 ${score}점`} />
          <figcaption className="meta">종합 점수 · 100점 만점</figcaption>
        </figure>
      )}
      <p className="row">
        {(["HIGH", "CAUTION", "SAFE"] as const).map((level) => (
          <span key={level} className={`badge badge-${level}`}>
            {riskLabel[level]} {count(level)}
          </span>
        ))}
      </p>
      <p className="meta">점수가 높을수록 위험·주의 조항이 적습니다. 모델이 판정한 참고용 결과입니다.</p>
    </>
  );
}
