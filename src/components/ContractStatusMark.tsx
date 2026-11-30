import type { ContractStatus } from "../api/types.ts";
import { contractStatusLabel } from "../labels.ts";
import { Icon } from "./Icons.tsx";

type Props = {
  status: ContractStatus;
  /** 분할까지 끝났지만 분석이 실패한 경우 */
  analysisFailed?: boolean;
};

/** 목록의 상태. 앞의 둥근 표시로 대기·진행 중·완료·실패를 한눈에 구분한다. */
export function ContractStatusMark({ status, analysisFailed = false }: Props) {
  const extracting = status === "UPLOADED" || status === "OCR";
  const kind = analysisFailed || status === "FAILED"
    ? "failed"
    : extracting || status === "ANALYZING"
      ? "running"
      : status === "ANALYZED"
        ? "done"
        : "ready";
  const label = analysisFailed ? "분석 실패" : extracting ? "텍스트 추출 중" : contractStatusLabel[status];

  return (
    <span className={`status status-${kind}`}>
      <i aria-hidden="true">{kind === "done" ? <Icon name="check" /> : null}</i>
      {label}
    </span>
  );
}
