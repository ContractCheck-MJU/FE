import { ApiError } from "./api/index.ts";

/** 화면 전체를 대신하는 오류의 종류. 숫자는 HTTP 상태 코드다. */
export const errorKinds = ["400", "401", "403", "404", "429", "500", "502", "503", "504", "network", "crash"] as const;
export type ErrorKind = (typeof errorKinds)[number];

export function isErrorKind(value: unknown): value is ErrorKind {
  return errorKinds.includes(value as ErrorKind);
}

export function errorKindOf(error: unknown): ErrorKind {
  // API 응답이 아닌 오류는 화면을 그리다 난 것이다.
  if (!(error instanceof ApiError)) return "crash";
  if (error.status === 0) return "network";
  const code = String(error.status);
  if (isErrorKind(code)) return code;
  return error.status >= 500 ? "500" : "400";
}

/**
 * 화면의 주 조회에 `throwOnError`로 넘긴다. 처음부터 아무것도 보여 줄 수 없을 때만 전체 오류 화면으로 보낸다.
 * 이미 보여 주던 내용이 있거나 부가 조회·저장 요청의 실패는 그 자리의 ErrorNote가 알린다.
 */
export function pageError(error: Error, query: { state: { data: unknown } }) {
  return query.state.data === undefined && error instanceof ApiError;
}
