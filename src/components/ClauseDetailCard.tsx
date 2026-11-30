import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { clauseExplanationKey, loadClauseExplanation, savedExplanationId } from "../analysis/explanation.ts";
import { replacementText } from "../analysis/replacement.ts";
import { rememberExplanationId } from "../analysis/store.ts";
import { api, ApiError } from "../api/index.ts";
import type { AnalysisClause, Clause, RiskLevel } from "../api/types.ts";
import { CitationList } from "./CitationList.tsx";
import { Disclaimer } from "./Disclaimer.tsx";
import { ErrorNote } from "./Feedback.tsx";
import { Icon } from "./Icons.tsx";

type Props = {
  clause: Clause;
  result: AnalysisClause;
  inSheet?: boolean;
  /** 계약서 본문에 바꿔 넣은 문구 */
  replaced?: string;
  onReplace: (text: string) => void;
  onRestore: () => void;
};

const senderLabel: Record<RiskLevel, string> = {
  HIGH: "서명 전에 확인할 조항",
  CAUTION: "한 번 더 확인할 조항",
  SAFE: "조항 분석 결과",
};

export function ClauseDetailCard({ clause, result, inSheet = false, replaced, onReplace, onRestore }: Props) {
  const queryClient = useQueryClient();
  const autoLoad = result.riskLevel !== "SAFE";
  const [hasSaved] = useState<boolean>(() => savedExplanationId(clause.clauseId, result.explanationId ?? null) !== null);
  const [expanded, setExpanded] = useState<boolean>(() => inSheet || autoLoad || hasSaved);

  const loaded = useQuery({
    queryKey: clauseExplanationKey(clause.clauseId),
    queryFn: () => loadClauseExplanation(clause.clauseId, autoLoad, result.explanationId ?? null),
    enabled: autoLoad || hasSaved,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const explain = useMutation({
    mutationFn: () => api.createExplanation(clause.clauseId, "기본"),
    onSuccess: (data) => {
      rememberExplanationId(clause.clauseId, data.explanationId);
      queryClient.setQueryData(clauseExplanationKey(clause.clauseId), data);
    },
  });

  const explanation = loaded.data ?? null;
  const loadingInitial = loaded.isLoading && !explanation;
  const generating = explain.isPending || (loadingInitial && !hasSaved);
  const activeError = explain.error ?? loaded.error;
  const usedUp = activeError instanceof ApiError && activeError.code === "REGENERATE_LIMIT";
  const suggestion = result.riskLevel !== "SAFE" ? explanation?.suggestion : undefined;
  const nextText = suggestion ? replacementText(suggestion, clause.text) : "";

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
      <span className={`avatar avatar-${result.riskLevel}${generating ? " is-busy" : ""}`} aria-hidden="true">
        <Icon name="marker" />
      </span>
      <div className="thread">
        <div className="clause-thread-head">
          <p className="sender">{senderLabel[result.riskLevel]}</p>
          <div className="clause-head-actions">
            {explanation && !loadingInitial ? (
              <button
                className={explain.isPending ? "icon-btn clause-refresh is-spinning" : "icon-btn clause-refresh"}
                type="button"
                aria-label="다시 설명"
                title="다시 설명"
                disabled={explain.isPending || Boolean(usedUp)}
                onClick={() => explain.mutate()}
              >
                <Icon name="refresh" />
              </button>
            ) : null}
            {!inSheet && result.riskLevel === "SAFE" ? (
              <button className="text-btn meta" type="button" onClick={() => setExpanded(false)}>
                접기
              </button>
            ) : null}
          </div>
        </div>

        {loadingInitial ? (
          <p className="bubble muted" role="status">
            {hasSaved ? "저장된 설명을 불러오는 중…" : "쉬운말 설명과 수정 제안을 만드는 중…"}
          </p>
        ) : null}

        {explanation ? (
          <div className="bubble explain-bubble">
            <p className="eyebrow">쉬운 설명</p>
            <p className="clause-explain-text">{explanation.text}</p>
          </div>
        ) : null}

        {suggestion ? (
          <div className="bubble suggestion-bubble">
            <p className="eyebrow">수정 제안</p>
            <p className="suggestion-text">{suggestion}</p>
            <div className="suggestion-actions">
              {replaced !== nextText ? (
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={explain.isPending}
                  onClick={() => onReplace(nextText)}
                >
                  {replaced === undefined ? "문구 교체" : "새 문구로 교체"}
                </button>
              ) : null}
              {replaced !== undefined ? (
                <button className="btn" type="button" onClick={onRestore}>
                  원래대로
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {explanation && explanation.citations.length > 0 ? <CitationList citations={explanation.citations} /> : null}

        {!loadingInitial && !explanation ? (
          <div className="clause-detail-actions">
            <button
              className="btn"
              type="button"
              disabled={explain.isPending || Boolean(usedUp)}
              onClick={() => explain.mutate()}
            >
              {explain.isPending
                ? "쉬운말 설명을 만드는 중…"
                : result.riskLevel === "SAFE"
                  ? "쉬운말 설명 보기"
                  : "쉬운말 설명·수정 제안 보기"}
            </button>
          </div>
        ) : null}

        {usedUp ? <span className="meta">이 조항은 더 이상 다시 설명할 수 없습니다.</span> : null}

        <ErrorNote error={activeError} />
        {explanation ? <Disclaimer text={explanation.disclaimer} /> : null}
      </div>
    </div>
  );
}
