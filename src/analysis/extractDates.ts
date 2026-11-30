import { api } from "../api/index.ts";
import type { Clause, MilestoneDates, MilestoneType } from "../api/types.ts";

export type ExtractedContractDates = MilestoneDates & {
  foundCount: number;
  hasAny: boolean;
};

type DateMatch = {
  iso: string;
  start: number;
  end: number;
};

const DATE_PATTERN =
  /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?|(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})(?:\.)?/g;

const RANGE_PATTERN =
  /(\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일?|\d{4}\s*[.\-/]\s*\d{1,2}\s*[.\-/]\s*\d{1,2}\.?)\s*(?:부터|~|〜|–|—|-)\s*(\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일?|\d{4}\s*[.\-/]\s*\d{1,2}\s*[.\-/]\s*\d{1,2}\.?)\s*(?:까지)?/g;

const DATE_TEXT =
  "(\\d{4}\\s*년\\s*\\d{1,2}\\s*월\\s*\\d{1,2}\\s*일?|\\d{4}\\s*[.\\-/]\\s*\\d{1,2}\\s*[.\\-/]\\s*\\d{1,2}\\.?)";

// 표준 임대차계약서의 문장. 항목 이름(잔금 등)은 OCR에서 값과 떨어지므로 문장 자체로 날짜의 뜻을 판단한다.
/** "…까지 임차인에게 인도하며": 입주(인도)일 */
const MOVE_IN_SENTENCE = new RegExp(`${DATE_TEXT}\\s*까지\\s*(?:임차인에게\\s*)?인도`);
/** "인도일로부터 …까지": 만기일 */
const END_SENTENCE = new RegExp(`인도\\s*일\\s*(?:로)?\\s*부터\\s*${DATE_TEXT}\\s*까지`);
/** "…에 지불한다": 잔금일. 중도금 문장은 "지불하며"로 끝난다. */
const BALANCE_SENTENCE = new RegExp(`${DATE_TEXT}\\s*에\\s*지불\\s*한다`);
/** 날짜만 적힌 줄: 맺음말 아래의 계약 체결 일자. */
const DATE_ONLY_LINE = new RegExp(`^[ \\t]*${DATE_TEXT}[ \\t]*$`, "gm");

function toValidIso(yearRaw: string, monthRaw: string, dayRaw: string): string | null {
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);
  if (!Number.isInteger(year) || year < 1990 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseSingleDate(fragment: string): string | null {
  DATE_PATTERN.lastIndex = 0;
  const match = DATE_PATTERN.exec(fragment);
  if (!match) return null;
  if (match[1] && match[2] && match[3]) return toValidIso(match[1], match[2], match[3]);
  if (match[4] && match[5] && match[6]) return toValidIso(match[4], match[5], match[6]);
  return null;
}

function findDateInSentence(text: string, sentence: RegExp): string {
  const match = sentence.exec(text);
  return match ? (parseSingleDate(match[1]) ?? "") : "";
}

function findAllDates(text: string): DateMatch[] {
  const matches: DateMatch[] = [];
  DATE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = DATE_PATTERN.exec(text)) !== null) {
    const iso = match[1]
      ? toValidIso(match[1], match[2], match[3])
      : toValidIso(match[4], match[5], match[6]);
    if (!iso) continue;
    matches.push({ iso, start: match.index, end: match.index + match[0].length });
  }
  return matches;
}

function extractRange(text: string): { start: string; end: string } | null {
  RANGE_PATTERN.lastIndex = 0;
  let fallback: { start: string; end: string } | null = null;
  let match: RegExpExecArray | null;
  while ((match = RANGE_PATTERN.exec(text)) !== null) {
    const start = parseSingleDate(match[1]);
    const end = parseSingleDate(match[2]);
    if (!start || !end || end < start) continue;
    const context = text.slice(Math.max(0, match.index - 32), Math.min(text.length, match.index + match[0].length + 24));
    if (/(임대차|계약\s*기간|존속\s*기간|기간|입주|인도|만기|종료)/.test(context)) {
      return { start, end };
    }
    if (!fallback) fallback = { start, end };
  }
  return fallback;
}

function findDateByKeywords(text: string, dates: DateMatch[], pattern: RegExp, excludeCloser?: RegExp): string {
  // 날짜 바로 앞 문맥(줄바꿈·구분자·직전 날짜 이후)에 키워드가 있는 경우를 우선한다.
  for (let index = 0; index < dates.length; index += 1) {
    const item = dates[index];
    const prevEnd = index > 0 ? dates[index - 1].end : 0;
    const rawStart = Math.max(prevEnd, item.start - 28);
    let before = text.slice(rawStart, item.start);
    const sep = Math.max(before.lastIndexOf("\n"), before.lastIndexOf(";"), before.lastIndexOf("·"));
    if (sep >= 0) before = before.slice(sep + 1);
    const match = pattern.exec(before);
    if (!match) continue;
    if (excludeCloser) {
      const afterKeyword = before.slice(match.index + match[0].length);
      if (excludeCloser.test(afterKeyword)) continue;
    }
    return item.iso;
  }
  // 날짜 바로 뒤 문맥(예: "2026년 2월 28일 잔금 지급")도 확인한다.
  for (let index = 0; index < dates.length; index += 1) {
    const item = dates[index];
    const nextStart = index + 1 < dates.length ? dates[index + 1].start : text.length;
    let after = text.slice(item.end, Math.min(nextStart, item.end + 20));
    const sep = after.search(/[\n;·]/);
    if (sep >= 0) after = after.slice(0, sep);
    if (pattern.test(after)) return item.iso;
  }
  return "";
}

/**
 * 계약서 원문(maskedText)과 분할된 조항에서 계약일·잔금일·입주일·만기일을 추출한다.
 */
export function extractContractDates(input: {
  maskedText?: string | null;
  clauses?: Pick<Clause, "title" | "text">[];
}): ExtractedContractDates {
  const parts: string[] = [];
  if (input.clauses && input.clauses.length > 0) {
    for (const clause of input.clauses) {
      parts.push(`${clause.title} ${clause.text}`.trim());
    }
  }
  const masked = input.maskedText?.trim() ?? "";
  if (masked) parts.push(masked);

  const combined = parts.join("\n");
  if (!combined) {
    return { contractDate: "", balanceDate: "", moveInDate: "", endDate: "", foundCount: 0, hasAny: false };
  }

  const dates = findAllDates(combined);
  const range = extractRange(combined);

  let contractDate = findDateByKeywords(
    combined,
    dates,
    /(계약\s*체결일|계약\s*일자|계약일|체결일|작성일|계약서\s*작성|계약금)/,
    /(잔금|중도금|입주|인도|만기|종료)/,
  );
  const balanceDate =
    findDateInSentence(combined, BALANCE_SENTENCE) ||
    findDateByKeywords(
      combined,
      dates,
      /(잔금\s*지급일|잔금일|잔금\s*지급|잔금)/,
      /(계약일|체결일|입주|인도|만기|종료)/,
    );
  let endDate =
    findDateInSentence(combined, END_SENTENCE) ||
    range?.end ||
    findDateByKeywords(combined, dates, /(만기일|만기|만료일|만료|종료일|계약\s*종료)/, /(입주|인도|잔금)/);
  let moveInDate = findDateInSentence(combined, MOVE_IN_SENTENCE) || range?.start || "";
  if (!moveInDate) {
    const found = findDateByKeywords(combined, dates, /(입주일|입주|인도일|인도|개시일|시작일)/, /(만기|종료|잔금)/);
    // "인도일로부터 …까지"의 만기일을 입주일로 다시 쓰지 않는다.
    moveInDate = found === endDate ? "" : found;
  }

  // 한국 표준임대차계약서는 하단 서명란 위에 단독 날짜(예: "2026년 2월 15일")로 계약일을 적는 경우가 많다.
  // 날짜만 적힌 마지막 줄은 입주일보다 늦어도 계약일이다(입주한 뒤에 계약서를 쓰는 경우).
  if (!contractDate && masked) {
    const lines = [...masked.matchAll(DATE_ONLY_LINE)];
    const last = lines.at(-1);
    contractDate = (last && parseSingleDate(last[1])) || "";
  }
  if (!contractDate && masked) {
    const tail = masked.slice(-420);
    const tailDates = findAllDates(tail);
    const tailCandidate = [...tailDates].reverse().find((item) => {
      if (item.iso === endDate || item.iso === balanceDate) return false;
      if (moveInDate && item.iso > moveInDate) return false;
      const around = tail.slice(Math.max(0, item.start - 16), Math.min(tail.length, item.end + 16));
      if (/(잔금|만기|종료|생년월일|주민)/.test(around)) return false;
      return true;
    });
    if (tailCandidate) contractDate = tailCandidate.iso;
  }

  // 시작일과 종료일이 역전되어 뽑힌 예외 상황은 방어한다.
  if (moveInDate && endDate && endDate < moveInDate) {
    endDate = "";
  }

  const foundCount = [contractDate, balanceDate, moveInDate, endDate].filter(Boolean).length;
  return {
    contractDate,
    balanceDate,
    moveInDate,
    endDate,
    foundCount,
    hasAny: foundCount > 0,
  };
}

// remind는 서버의 일괄 생성 API가 쓰는 알림 일수와 같다.
const partialEntries: Array<{ key: keyof MilestoneDates; type: MilestoneType; title: string; remind: number }> = [
  { key: "contractDate", type: "CONTRACT", title: "계약일", remind: 7 },
  { key: "balanceDate", type: "BALANCE", title: "잔금", remind: 7 },
  { key: "moveInDate", type: "MOVE_IN", title: "입주", remind: 1 },
  { key: "endDate", type: "END", title: "계약 만기", remind: 30 },
];

/**
 * 계약서 날짜를 일정에 등록한다.
 * 네 날짜가 모두 있으면 일괄 생성 API(갱신 거절 통지 마감 포함)를 쓰고, 일부만 있으면 입력된 날짜만 개별 등록한다.
 */
export async function registerContractMilestones(contractId: number, dates: MilestoneDates) {
  // 일괄 생성 API는 잔금·입주가 계약일보다 빠르면 거절한다. 그때는 날짜를 하나씩 등록한다.
  const ordered =
    dates.balanceDate >= dates.contractDate &&
    dates.moveInDate >= dates.contractDate &&
    dates.endDate >= dates.moveInDate;
  if (dates.contractDate && dates.balanceDate && dates.moveInDate && dates.endDate && ordered) {
    return api.generateMilestones(contractId, dates);
  }
  const filled = partialEntries.filter(({ key }) => Boolean(dates[key]));
  if (filled.length === 0) {
    throw new Error("등록할 날짜를 하나 이상 입력해 주세요.");
  }
  const items = [];
  for (const entry of filled) {
    items.push(
      await api.createMilestone({
        contractId,
        type: entry.type,
        title: entry.title,
        dueDate: dates[entry.key],
        remindDays: [entry.remind],
      }),
    );
  }
  return { items };
}
