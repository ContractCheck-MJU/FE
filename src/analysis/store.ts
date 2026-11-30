/**
 * 계약서별로 이 브라우저에서 접수한 분석의 시각을 남긴다. 진행 중에 지난 시간을 보여 주는 데만 쓴다.
 * 어느 분석을 보여 줄지는 계약 조회의 analysisId가 정한다.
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
