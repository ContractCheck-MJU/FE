import { api, ApiError } from "../api/index.ts";
import type { AnalysisClause, Explanation } from "../api/types.ts";
import { forgetExplanationId, recallExplanationId, rememberExplanationId } from "./store.ts";

export const clauseExplanationKey = (clauseId: number) => ["clause-explanation", clauseId] as const;

/** 주의·위험 조항의 설명 조회. 없으면 만들고, 한 번 불러온 설명은 다시 만들지 않는다. */
export const riskExplanationQuery = (clause: AnalysisClause) => ({
  queryKey: clauseExplanationKey(clause.clauseId),
  queryFn: () => loadClauseExplanation(clause.clauseId, true, clause.explanationId ?? null),
  staleTime: Infinity,
});

/**
 * 다시 불러올 설명 ID. 서버가 알려 준 것과 이 브라우저가 방금 만든 것 중 최근 것이다(ID는 만든 순서로 커진다).
 */
export function savedExplanationId(clauseId: number, serverId: number | null): number | null {
  return Math.max(serverId ?? 0, recallExplanationId(clauseId) ?? 0) || null;
}

/**
 * 저장된 설명 ID가 있으면 먼저 조회하고, 없거나 만료(404)됐을 때
 * autoCreate가 켜져 있으면 기본 톤으로 쉬운말 설명과 수정 제안을 바로 생성한다.
 */
export async function loadClauseExplanation(
  clauseId: number,
  autoCreate: boolean,
  serverId: number | null = null,
): Promise<Explanation | null> {
  const savedId = savedExplanationId(clauseId, serverId);
  if (savedId !== null) {
    try {
      return await api.getExplanation(savedId, clauseId);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        forgetExplanationId(clauseId);
      } else {
        throw error;
      }
    }
  }
  if (!autoCreate) return null;
  const created = await api.createExplanation(clauseId, "기본");
  rememberExplanationId(clauseId, created.explanationId);
  return created;
}
