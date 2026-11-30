import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "../api/index.ts";
import type { AnalysisStatus, ContractStatus } from "../api/types.ts";
import { forgetAnalysis, recallAnalysis, rememberAnalysis } from "./store.ts";

/** 분석 결과를 다시 묻는 간격(ms) */
const POLL_MS = 1000;

/** 백엔드의 계약 상태는 분석과 따로 SPLIT에 머물러, 화면에서는 분석 상태를 겹쳐 보여 준다. */
export function statusWithAnalysis(contract: ContractStatus, analysis: AnalysisStatus | null): ContractStatus {
  const split = contract === "SPLIT" || contract === "ANALYZING" || contract === "ANALYZED";
  if (split && analysis === "ANALYZING") return "ANALYZING";
  if (split && analysis === "DONE") return "ANALYZED";
  return contract;
}

/** 한 계약서의 위험 분석: 접수하고, 끝날 때까지 결과를 다시 묻는다. */
export function useAnalysis(contractId: number) {
  const queryClient = useQueryClient();
  const [stored, setStored] = useState(() => ({ contractId, record: recallAnalysis(contractId) }));
  // 주소만 바뀌어 같은 화면이 다른 계약서를 보여 주면 그 계약서의 기록을 다시 읽는다.
  if (stored.contractId !== contractId) setStored({ contractId, record: recallAnalysis(contractId) });
  const record = stored.contractId === contractId ? stored.record : null;

  const result = useQuery({
    queryKey: ["analysis", record?.analysisId],
    queryFn: async () => {
      try {
        return await api.getAnalysis(record!.analysisId);
      } catch (error) {
        // 계약서나 계정이 지워져 사라진 분석은 기록을 버리고 처음 상태로 돌아간다.
        if (error instanceof ApiError && error.status === 404) {
          forgetAnalysis(contractId);
          setStored({ contractId, record: null });
        }
        throw error;
      }
    },
    enabled: record !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "DONE" || status === "FAILED") return false;
      const error = query.state.error;
      // 잠깐의 연결 실패는 계속 묻고, 로그인 만료·없는 분석 같은 요청 오류는 멈춘다.
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
      return POLL_MS;
    },
  });

  const start = useMutation({
    mutationFn: () => api.startAnalysis(contractId),
    onSuccess: (accepted) => {
      const next = { analysisId: accepted.analysisId, startedAt: Date.now() };
      rememberAnalysis(contractId, next);
      setStored({ contractId, record: next });
    },
    // 접수하면 이용권이 줄고, 402로 거절되면 남은 횟수가 화면과 다르다.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["credits"] }),
  });

  const status = record ? (result.data?.status ?? "ANALYZING") : null;

  return {
    /** 이 브라우저에서 접수한 분석이 없으면 null */
    status,
    data: record ? result.data : undefined,
    startedAt: record?.startedAt ?? null,
    start,
    error: start.error ?? result.error,
  };
}
