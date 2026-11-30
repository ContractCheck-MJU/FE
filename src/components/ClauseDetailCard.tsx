import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { forgetExplanationId, recallExplanationId, rememberExplanationId } from "../analysis/store.ts";
import { api, ApiError } from "../api/index.ts";
import type { AnalysisClause, Clause, Explanation, RiskLevel } from "../api/types.ts";
import { CitationList } from "./CitationList.tsx";
import { Disclaimer } from "./Disclaimer.tsx";
import { ErrorNote } from "./Feedback.tsx";
import { Icon } from "./Icons.tsx";

type Props = {
  clause: Clause;
  result: AnalysisClause;
  inSheet?: boolean;
};

const senderLabel: Record<RiskLevel, string> = {
  HIGH: "서명 전에 확인할 문장",
  CAUTION: "한 번 더 확인할 문장",
  SAFE: "조항 분석 결과",
};

export function ClauseDetailCard({ clause, result, inSheet = false }: Props) {
  const queryClient = useQueryClient();
  const [savedId, setSavedId] = useState<number | null>(() => recallExplanationId(clause.clauseId));
  const [expanded, setExpanded] = useState<boolean>(
    () => inSheet || result.riskLevel !== "SAFE" || recallExplanationId(clause.clauseId) !== null,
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
      queryClient.setQueryData(["explanation", data.explanationId], data);
    },
  });

  const explanation = created ?? recalled.data ?? null;
  const usedUp = explain.error instanceof ApiError && explain.error.code === "REGENERATE_LIMIT";

  if (!inSheet && !expanded) {
    return (
      <div className="clause-detail-toggle">
        <button className="text-btn" type="button" onClick={() => setExpanded(true)}>
          세부 분석 보기
        </button>
      </div>
    );
  }

  return (
    <div
      className={inSheet ? "chat clause-chat clause-chat-sheet" : "chat clause-chat"}
      aria-label={`${clause.title || `조항 ${clause.no}`} 세부 분석`}
    >
      <span className={`avatar avatar-${result.riskLevel}`} aria-hidden="true">
        <Icon name="marker" />
      </span>
      <div className="thread">
        <div className="clause-thread-head">
          <p className="sender">{senderLabel[result.riskLevel]}</p>
          {!inSheet && result.riskLevel === "SAFE" ? (
            <button className="text-btn meta" type="button" onClick={() => setExpanded(false)}>
              접기
            </button>
          ) : null}
        </div>

        {explanation ? (
          <p className="bubble clause-explain-text">{explanation.text}</p>
        ) : null}

        {result.riskLevel !== "SAFE" && explanation?.suggestion ? (
          <div className="bubble suggestion-bubble">
            <p className="eyebrow">수정 제안</p>
            <p>{explanation.suggestion}</p>
          </div>
        ) : null}

        {explanation && explanation.citations.length > 0 ? <CitationList citations={explanation.citations} /> : null}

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
                  : result.riskLevel === "SAFE"
                    ? "쉬운말 설명 보기"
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
