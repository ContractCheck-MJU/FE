import type { Clause } from "../api/types.ts";

const ARTICLE_RE = /^제\s*\d+\s*조/;
const SPECIAL_TITLE_RE = /특약/;
const SPECIAL_TEXT_RE = /^(?:[\s[\](※*\-•·\d.)①②③④⑤⑥⑦⑧⑨⑩])*특약/;

export type ClauseLabel = {
  title: string;
  isSpecial: boolean;
};

/**
 * 계약서 조항 목록에서 특약사항을 감지하고 표시 제목을 만든다.
 * 제목·본문 앞부분에 '특약'이 있거나, 마지막 '제N조' 뒤에 제목 없이 이어지는 조항을 특약으로 본다.
 */
export function buildClauseLabels(clauses: Clause[]): Map<number, ClauseLabel> {
  let lastArticleIndex = -1;
  clauses.forEach((clause, index) => {
    const title = clause.title.trim();
    const text = clause.text.trim();
    if (ARTICLE_RE.test(title) || (!title && ARTICLE_RE.test(text))) {
      lastArticleIndex = index;
    }
  });

  const map = new Map<number, ClauseLabel>();
  let specialCount = 0;

  clauses.forEach((clause, index) => {
    const rawTitle = clause.title.trim();
    const rawText = clause.text.trim();
    const isSpecial =
      SPECIAL_TITLE_RE.test(rawTitle) ||
      SPECIAL_TEXT_RE.test(rawText) ||
      (lastArticleIndex >= 0 && index > lastArticleIndex && !ARTICLE_RE.test(rawTitle));

    if (isSpecial) {
      specialCount += 1;
      const title = rawTitle
        ? SPECIAL_TITLE_RE.test(rawTitle)
          ? rawTitle
          : `특약 · ${rawTitle}`
        : `특약 ${specialCount}`;
      map.set(clause.clauseId, { title, isSpecial: true });
    } else {
      map.set(clause.clauseId, {
        title: rawTitle || `조항 ${clause.no}`,
        isSpecial: false,
      });
    }
  });

  return map;
}
