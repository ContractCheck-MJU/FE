/**
 * 계약서별로 접수한 분석 ID를 이 브라우저에 남긴다.
 * 백엔드에는 계약서의 분석을 찾는 API가 없고 계약 상태도 SPLIT에 머물러, ID를 잃으면 결과를 다시 열 수 없다.
 */
export type AnalysisRecord = { analysisId: number; startedAt: number };

const key = (contractId: number) => `analysis:${contractId}`;

export function recallAnalysis(contractId: number): AnalysisRecord | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key(contractId)) ?? "null") as Partial<AnalysisRecord> | null;
    return typeof raw?.analysisId === "number" && typeof raw.startedAt === "number"
      ? { analysisId: raw.analysisId, startedAt: raw.startedAt }
      : null;
  } catch {
    return null;
  }
}

export function rememberAnalysis(contractId: number, record: AnalysisRecord) {
  try {
    localStorage.setItem(key(contractId), JSON.stringify(record));
  } catch {
    // 저장소를 쓸 수 없어도 지금 화면에서는 결과를 계속 보여 준다.
  }
}

export function forgetAnalysis(contractId: number) {
  try {
    localStorage.removeItem(key(contractId));
  } catch {
    // 지울 수 없으면 다음 조회에서 404로 다시 걸러진다.
  }
}

const explanationKey = (clauseId: number) => `explanation:${clauseId}`;

export function recallExplanationId(clauseId: number): number | null {
  try {
    const raw = Number(localStorage.getItem(explanationKey(clauseId)));
    return Number.isInteger(raw) && raw > 0 ? raw : null;
  } catch {
    return null;
  }
}

export function rememberExplanationId(clauseId: number, explanationId: number) {
  try {
    localStorage.setItem(explanationKey(clauseId), String(explanationId));
  } catch {
    // 저장소를 쓸 수 없어도 지금 화면에서는 설명을 계속 보여 준다.
  }
}

export function forgetExplanationId(clauseId: number) {
  try {
    localStorage.removeItem(explanationKey(clauseId));
  } catch {
    // 지울 수 없으면 다음 조회에서 404로 다시 걸러진다.
  }
}
