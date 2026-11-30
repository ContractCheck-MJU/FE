/**
 * 수정 제안으로 바꿔 본 문구. 서버의 계약서는 바꾸지 않고, 계약서별로 이 브라우저에만 남기는 미리보기다.
 */
export type Replacements = Record<number, string>;

export type CompareView = "original" | "compare" | "revised";

const QUOTED = /“([^”]+)”|‘([^’]+)’|「([^」]+)」|"([^"]+)"|'([^']+)'/g;

/**
 * 수정 제안에서 조항에 넣을 문장을 고른다. 안내 말 속에 따옴표로 묶은 계약서 문장이 있으면 그 문장만 쓰고,
 * 없으면 제안 전체를 쓴다. 원문을 그대로 인용한 부분은 새 문구가 아니다.
 */
export function replacementText(suggestion: string, original: string): string {
  const quoted = [...suggestion.matchAll(QUOTED)]
    .map((match) => (match.slice(1).find(Boolean) ?? "").trim())
    .filter((sentence) => sentence.length >= 10 && /다\.?$/.test(sentence) && !original.includes(sentence));
  return quoted.length > 0 ? quoted.join("\n") : suggestion.trim();
}

const key = (contractId: number) => `replacement:${contractId}`;

export function recallReplacements(contractId: number): Replacements {
  try {
    const raw = JSON.parse(localStorage.getItem(key(contractId)) ?? "{}") as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, text]) => typeof text === "string" && text));
  } catch {
    return {};
  }
}

export function rememberReplacements(contractId: number, replacements: Replacements) {
  try {
    if (Object.keys(replacements).length === 0) localStorage.removeItem(key(contractId));
    else localStorage.setItem(key(contractId), JSON.stringify(replacements));
  } catch {
    // 저장소를 쓸 수 없어도 지금 화면에서는 바꾼 문구를 계속 보여 준다.
  }
}
