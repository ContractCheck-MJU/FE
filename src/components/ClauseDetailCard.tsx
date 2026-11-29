import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { forgetExplanationId, recallExplanationId, rememberExplanationId } from "../analysis/store.ts";
import { api, ApiError } from "../api/index.ts";
import type { AnalysisClause, Clause, Explanation, RiskLevel } from "../api/types.ts";
import { formatPercent } from "../format.ts";
import { citationLabel, riskLabel } from "../labels.ts";
import { Disclaimer } from "./Disclaimer.tsx";
import { ErrorNote } from "./Feedback.tsx";
import { Icon } from "./Icons.tsx";
import { ScoreRing } from "./ScoreRing.tsx";

type Props = {
  clause: Clause;
  result: AnalysisClause;
};

const senderLabel: Record<RiskLevel, string> = {
  HIGH: "서명 전에 확인할 문장",
  CAUTION: "한 번 더 확인할 문장",
  SAFE: "조항 분석 결과",
};

function scoreToPercent(score: number) {
  if (!Number.isFinite(score)) return 0;
  return score <= 1 ? Math.round(Math.max(0, score) * 100) : Math.round(Math.min(100, score));
}

export function ClauseDetailCard({ clause, result }: Props) {
  const [savedId, setSavedId] = useState<number | null>(() => recallExplanationId(clause.clauseId));
  const [expanded, setExpanded] = useState<boolean>(
    () => result.riskLevel !== "SAFE" || recallExplanationId(clause.clauseId) !== null,
  );
  const [created, setCreated] = useState<Explanation | null>(null);

  const recalled = useQuery({
    queryKey: ["explanation", savedId],
    queryFn: () => api.getExplanation(savedId as number, clause.clauseId),
    enabled: savedId !== null && created === null,
  });

  useEffect(() => {
    if (recalled.error instanceof ApiError && recalled.error.status === 404) {
      forgetExplanationId(clause.clauseId);
    }
  }, [recalled.error, clause.clauseId]);

  const explain = useMutation({
    mutationFn: () => api.createExplanation(clause.clauseId, "기본"),
    onSuccess: (data) => {
      setCreated(data);
      setSavedId(data.explanationId);
      rememberExplanationId(clause.clauseId, data.explanationId);
    },
  });

  const explanation = created ?? recalled.data ?? null;
  const usedUp = explain.error instanceof ApiError && explain.error.code === "REGENERATE_LIMIT";
  const score = scoreToPercent(result.score);
  const safe = result.riskLevel === "SAFE";
  // 모델은 아직 위험 유형을 배우지 않아 RISK_CANDIDATE 같은 내부 코드를 준다. 사람이 읽는 한글 유형만 보여 준다.
  const typeText = /[가-힣]/.test(result.riskType) && result.riskType !== "미분류" ? result.riskType : null;

  if (!expanded) {
    return (
      <div className="clause-detail-toggle">
        <button className="text-btn" type="button" onClick={() => setExpanded(true)}>
          세부 분석 보기
        </button>
      </div>
    );
  }

  return (
    <div className="chat clause-chat" aria-label={`${clause.title || `조항 ${clause.no}`} 세부 분석`}>
      <span className={`avatar avatar-${result.riskLevel}`} aria-hidden="true">
        <Icon name="marker" />
      </span>
      <div className="thread">
        <div className="clause-thread-head">
          <p className="sender">{senderLabel[result.riskLevel]}</p>
          {result.riskLevel === "SAFE" ? (
            <button className="text-btn meta" type="button" onClick={() => setExpanded(false)}>
              접기
            </button>
          ) : null}
        </div>

        {explanation ? (
          <p className="bubble clause-explain-text">{explanation.text}</p>
        ) : null}

        <div className="bubble score-bubble">
          <div className="verdict">
            <span className={`risk-tag risk-tag-${result.riskLevel}`}>{riskLabel[result.riskLevel]}</span>
            <span>{typeText ?? (safe ? "특이 사항을 찾지 못했습니다" : "확인이 필요한 문장")}</span>
            {result.lowConfidence ? <span className="meta">판정 신뢰도 낮음</span> : null}
            {/* 보정하지 않은 모델 출력이라 위험도나 확률로 부르지 않는다. 안전 조항은 백엔드가 0을 준다. */}
            {safe ? null : <span className="meta score-note">원 안은 모델 점수이며 위험 확률이 아닙니다</span>}
          </div>
          {safe ? null : <ScoreRing value={score} level={result.riskLevel} label={`모델 점수 100점 중 ${score}점`} />}
        </div>

        {explanation?.suggestion ? (
          <div className="bubble suggestion-bubble">
            <p className="eyebrow">수정 제안</p>
            <p>{explanation.suggestion}</p>
          </div>
        ) : null}

        {explanation && explanation.citations.length > 0 ? (
          <div className="clause-citations">
            {explanation.citations.map((citation, index) => (
              <div key={`${citation.type}-${citation.title}-${index}`} className="citation-chip">
                <span className="pill">{citationLabel[citation.type]}</span>
                <span>{citation.title}</span>
                {citation.ref ? <span className="meta">{citation.ref}</span> : null}
                {citation.score != null ? <span className="meta">유사도 {formatPercent(citation.score)}</span> : null}
                {citation.url ? (
                  <a className="text-btn meta" href={citation.url} target="_blank" rel="noreferrer">
                    원문
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        <div className="clause-detail-actions">
          <button
            className={explanation ? "btn btn-quiet" : "btn"}
            type="button"
            disabled={explain.isPending || recalled.isLoading || Boolean(usedUp)}
            onClick={() => explain.mutate()}
          >
            {explain.isPending
              ? "쉬운말 설명을 만드는 중…"
              : recalled.isLoading
                ? "저장된 설명을 불러오는 중…"
                : explanation
                  ? "다시 설명"
                  : "쉬운말 설명·수정 제안 보기"}
          </button>
          {usedUp ? <span className="meta">이 조항은 더 이상 다시 설명할 수 없습니다.</span> : null}
        </div>

        <ErrorNote error={explain.error} />
        {explanation ? <Disclaimer text={explanation.disclaimer} /> : null}
      </div>
    </div>
  );
}
