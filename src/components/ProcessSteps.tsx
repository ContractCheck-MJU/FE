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

/** 이 상태에서는 해당 단계가 아직 진행 중이다. */
const running: ContractStatus[] = ["OCR", "ANALYZING"];

export function ProcessSteps({ status }: { status: ContractStatus }) {
  const list = useRef<HTMLOListElement>(null);
  const index = steps.findIndex((step) => step.status === status);

  // 화면에 처음 나타날 때만 이어지는 모습을 보여 준다.
  useEffect(() => {
    if (list.current) connectSteps(list.current);
  }, []);

  return (
    <ol ref={list} className="steps" aria-label="처리 단계">
      {steps.map((step, position) => {
        const isRunning = position === index && running.includes(status);
        const state = isRunning ? "running" : position <= index ? "done" : undefined;
        return (
          <li key={step.status} className={state} aria-current={position === index ? "step" : undefined}>
            <span className="dot">{state === "done" ? <Icon name="check" /> : null}</span>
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
