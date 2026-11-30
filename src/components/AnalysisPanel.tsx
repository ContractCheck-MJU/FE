import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ExtractedContractDates } from "../analysis/extractDates.ts";
import type { Analysis, AnalysisStatus } from "../api/types.ts";
import { formatDate } from "../format.ts";
import { riskLabel } from "../labels.ts";
import { ErrorNote } from "./Feedback.tsx";
import { Icon } from "./Icons.tsx";
import { ScoreRing } from "./ScoreRing.tsx";

/** 이 시간이 지나도 끝나지 않으면 기다려도 된다고 알린다(초). */
const SLOW_AFTER = 30;

const extractedDateLabels: Array<{ key: keyof Pick<ExtractedContractDates, "contractDate" | "balanceDate" | "moveInDate" | "endDate">; label: string }> = [
  { key: "contractDate", label: "계약일" },
  { key: "balanceDate", label: "잔금일" },
  { key: "moveInDate", label: "입주일" },
  { key: "endDate", label: "만기일" },
];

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
  extractedDates?: ExtractedContractDates;
  milestonesSaved?: boolean;
  onRegisterMilestones?: () => void;
};

export function AnalysisPanel({
  status,
  data,
  startedAt,
  clauseCount,
  remaining,
  starting,
  error,
  onStart,
  extractedDates,
  milestonesSaved,
  onRegisterMilestones,
}: Props) {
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
      {status === "DONE" && data ? (
        <Result
          data={data}
          extractedDates={extractedDates}
          milestonesSaved={milestonesSaved}
          onRegisterMilestones={onRegisterMilestones}
        />
      ) : null}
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
        {startedAt === null ? null : <span className="meta">{elapsed} 지남</span>}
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

function Result({
  data,
  extractedDates,
  milestonesSaved,
  onRegisterMilestones,
}: {
  data: Analysis;
  extractedDates?: ExtractedContractDates;
  milestonesSaved?: boolean;
  onRegisterMilestones?: () => void;
}) {
  const counts = {
    HIGH: data.clauses.filter((clause) => clause.riskLevel === "HIGH").length,
    CAUTION: data.clauses.filter((clause) => clause.riskLevel === "CAUTION").length,
    SAFE: data.clauses.filter((clause) => clause.riskLevel === "SAFE").length,
  };

  const score = data.overallScore === null ? null : Math.round(data.overallScore);
  // 점수와 위험 조항 수를 함께 반영해 직관적인 종합 등급을 정한다.
  const verdict =
    counts.HIGH === 0 && counts.CAUTION === 0
      ? "SAFE"
      : score !== null && score < 70
        ? "HIGH"
        : counts.HIGH > 0 && score === null
          ? "HIGH"
          : "CAUTION";

  const foundRows = extractedDates
    ? extractedDateLabels.filter(({ key }) => Boolean(extractedDates[key]))
    : [];

  return (
    <>
      <div className="between">
        <h2 role="status">분석 완료</h2>
        <span className={`risk-tag risk-tag-${verdict}`}>{riskLabel[verdict]}</span>
      </div>
      {score === null ? null : (
        <figure className="total-score">
          <ScoreRing value={score} level={verdict} label={`안전 점수 100점 중 ${score}점`} />
          <figcaption className="score-caption">
            <strong>안전 점수 {score}점</strong>
            <span className="meta"> / 100</span>
          </figcaption>
        </figure>
      )}
      <ul className="risk-counts" aria-label="조항별 판정 요약">
        {(["HIGH", "CAUTION", "SAFE"] as const).map((level) => (
          <li
            key={level}
            className={counts[level] > 0 ? `risk-count risk-count-${level}` : "risk-count is-zero"}
          >
            <span className={`risk-count-label badge-${level}`}>{riskLabel[level]}</span>
            <strong>{counts[level]}</strong>
          </li>
        ))}
      </ul>
      <p className="meta analysis-note">점수가 높을수록 안전한 계약서입니다. 모델이 판정한 참고용 결과입니다.</p>
      {onRegisterMilestones ? (
        <div className="extracted-dates">
          <div className="between">
            <span className="eyebrow">계약 주요 일정</span>
            {foundRows.length > 0 ? <span className="meta">{foundRows.length}건 자동 추출</span> : null}
          </div>
          {foundRows.length > 0 ? (
            <dl className="extracted-date-list">
              {foundRows.map(({ key, label }) => (
                <div key={key} className="extracted-date-row">
                  <dt>{label}</dt>
                  <dd>{formatDate(extractedDates![key])}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="meta">계약서에서 날짜를 찾지 못했습니다. 직접 입력해 일정에 추가할 수 있습니다.</p>
          )}
          {milestonesSaved ? (
            <div className="extracted-date-actions">
              <Link className="btn btn-primary" to="/milestones">
                일정 보기
              </Link>
              <button className="btn" type="button" onClick={onRegisterMilestones}>
                다시 편집
              </button>
            </div>
          ) : (
            <button className="btn" type="button" onClick={onRegisterMilestones}>
              <Icon name="calendar" />
              일정에 추가
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}
