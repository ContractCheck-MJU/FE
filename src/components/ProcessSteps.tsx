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

export function ProcessSteps({ status, failedStep = "OCR" }: { status: StepStatus; failedStep?: ContractStatus }) {
  const list = useRef<HTMLOListElement>(null);
  const failed = status === "FAILED";
  const failedIndex = failed ? Math.max(0, steps.findIndex((step) => step.status === failedStep)) : -1;
  const running = failed ? -1 : steps.findIndex((step) => step.status === runningStep[status]);
  const index = failed ? failedIndex : running >= 0 ? running : steps.findIndex((step) => step.status === status);

  // 화면에 처음 나타날 때만 이어지는 모습을 보여 준다.
  useEffect(() => {
    if (list.current) connectSteps(list.current);
  }, []);

  return (
    <ol ref={list} className="steps" aria-label="처리 단계">
      {steps.map((step, position) => {
        const state = failed
          ? position < failedIndex
            ? "done"
            : position === failedIndex
              ? "failed"
              : undefined
          : position === running
            ? "running"
            : position <= index
              ? "done"
              : undefined;
        return (
          <li key={step.status} className={state} aria-current={position === index ? "step" : undefined}>
            <span
              className="dot"
              role={state === "running" || state === "failed" ? "img" : undefined}
              aria-label={state === "running" ? "진행 중" : state === "failed" ? "실패" : undefined}
            >
              {state === "done" ? <Icon name="check" /> : state === "failed" ? "!" : null}
            </span>
            {step.label}
          </li>
        );
      })}
    </ol>
  );
}
