import { api, ApiError } from "../api/index.ts";
import type { Explanation } from "../api/types.ts";
import { forgetExplanationId, recallExplanationId, rememberExplanationId } from "./store.ts";

export const clauseExplanationKey = (clauseId: number) => ["clause-explanation", clauseId] as const;

/**
 * 저장된 설명 ID가 있으면 먼저 조회하고, 없거나 만료(404)됐을 때
 * autoCreate가 켜져 있으면 기본 톤으로 쉬운말 설명과 수정 제안을 바로 생성한다.
 */
export async function loadClauseExplanation(clauseId: number, autoCreate: boolean): Promise<Explanation | null> {
  const savedId = recallExplanationId(clauseId);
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
