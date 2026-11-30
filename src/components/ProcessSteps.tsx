import { useEffect, useRef } from "react";
import type { ContractStatus } from "../api/types.ts";
import { connectSteps } from "../motion/highlight.ts";
import { Icon } from "./Icons.tsx";

const steps: { status: ContractStatus; label: string }[] = [
  { status: "UPLOADED", label: "업로드" },
  { status: "OCR", label: "텍스트 추출" },
  { status: "SPLIT", label: "조항 분할" },
  { status: "ANALYZING", label: "분석" },
  { status: "ANALYZED", label: "완료" },
];

/** UPLOADING은 서버에 계약서가 생기기 전, 파일을 보내는 동안이다. */
type StepStatus = ContractStatus | "UPLOADING";

/**
 * 이 상태에서 돌고 있는 단계. 앞 단계는 모두 끝난 것이다.
 * UPLOADED는 업로드가 끝나고 텍스트 추출을 기다리거나 시작한 상태다.
 * 조항 분할은 백엔드에 따로 알려 주는 상태가 없어, 끝난 뒤(SPLIT)에만 표시된다.
 */
const runningStep: Partial<Record<StepStatus, ContractStatus>> = {
  UPLOADING: "UPLOADED",
  UPLOADED: "OCR",
  OCR: "OCR",
  ANALYZING: "ANALYZING",
};

export function ProcessSteps({ status }: { status: StepStatus }) {
  const list = useRef<HTMLOListElement>(null);
  const running = steps.findIndex((step) => step.status === runningStep[status]);
  const index = running >= 0 ? running : steps.findIndex((step) => step.status === status);

  // 화면에 처음 나타날 때만 이어지는 모습을 보여 준다.
  useEffect(() => {
    if (list.current) connectSteps(list.current);
  }, []);

  return (
    <ol ref={list} className="steps" aria-label="처리 단계">
      {steps.map((step, position) => {
        const state = position === running ? "running" : position <= index ? "done" : undefined;
        return (
          <li key={step.status} className={state} aria-current={position === index ? "step" : undefined}>
            <span
              className="dot"
              role={state === "running" ? "img" : undefined}
              aria-label={state === "running" ? "진행 중" : undefined}
            >
              {state === "done" ? <Icon name="check" /> : null}
            </span>
            {step.label}
          </li>
        );
      })}
      {status === "FAILED" ? (
        <li className="failed" aria-current="step">
          <span className="dot">!</span>
          실패
        </li>
      ) : null}
    </ol>
  );
}
