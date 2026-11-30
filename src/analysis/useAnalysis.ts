import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, ApiError } from "../api/index.ts";
import type { AnalysisStatus, ContractStatus } from "../api/types.ts";
import { markAnalysisWatching, recallAnalysis, rememberAnalysis } from "./store.ts";

/** 분석 결과를 다시 묻는 간격(ms) */
const POLL_MS = 1000;

/** 백엔드의 계약 상태는 분석과 따로 SPLIT에 머물러, 화면에서는 분석 상태를 겹쳐 보여 준다. */
export function statusWithAnalysis(contract: ContractStatus, analysis: AnalysisStatus | null): ContractStatus {
  const split = contract === "SPLIT" || contract === "ANALYZING" || contract === "ANALYZED";
  if (split && analysis === "ANALYZING") return "ANALYZING";
  if (split && analysis === "DONE") return "ANALYZED";
  return contract;
}

/**
 * 한 계약서의 위험 분석: 접수하고, 끝날 때까지 결과를 다시 묻는다.
 * 어느 분석인지는 서버의 계약 정보가 알려 주므로 어느 기기에서나 같은 결과가 보인다.
 *
 * @param enabled 분석이 있을 수 없는 계약(처리 중·실패)은 false로 두어 계약 정보를 묻지 않는다.
 */
export function useAnalysis(contractId: number, enabled = true) {
  const queryClient = useQueryClient();
  const contract = useQuery({
    queryKey: ["contract", contractId],
    queryFn: () => api.getContract(contractId),
    enabled: enabled && Number.isFinite(contractId),
  });
  // 방금 접수한 분석은 계약 정보를 다시 받기 전에도 바로 보여 준다.
  const [accepted, setAccepted] = useState<{ contractId: number; analysisId: number } | null>(null);
  const local = accepted?.contractId === contractId ? accepted.analysisId : 0;
  // 분석 ID는 접수한 순서로 커진다.
  const analysisId = Math.max(local, contract.data?.analysisId ?? 0) || null;
  // 접수 시각은 접수한 브라우저에만 있고, 지난 시간을 보여 주는 데만 쓴다.
  const record = recallAnalysis(contractId);

  const result = useQuery({
    queryKey: ["analysis", analysisId],
    queryFn: () => api.getAnalysis(analysisId!),
    enabled: analysisId !== null,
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
    onSuccess: ({ analysisId: next }) => {
      rememberAnalysis(contractId, { analysisId: next, startedAt: Date.now() });
      markAnalysisWatching({ contractId, analysisId: next, title: contract.data?.title });
      setAccepted({ contractId, analysisId: next });
      void queryClient.invalidateQueries({ queryKey: ["contract", contractId] });
    },
    // 접수하면 이용권이 줄고, 402로 거절되면 남은 횟수가 화면과 다르다.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["credits"] }),
  });

  const status = analysisId ? (result.data?.status ?? "ANALYZING") : null;

  // 진행 중인 분석을 보고 있다면, 다른 화면으로 이동해도 완료 알림을 받을 수 있게 감시 목록에 올린다.
  useEffect(() => {
    if (analysisId && status === "ANALYZING") {
      markAnalysisWatching({ contractId, analysisId, title: contract.data?.title });
    }
  }, [analysisId, contract.data?.title, contractId, status]);

  return {
    /** 접수한 분석이 없으면 null */
    status,
    data: analysisId ? result.data : undefined,
    startedAt: record && record.analysisId === analysisId ? record.startedAt : null,
    start,
    error: start.error ?? result.error,
  };
}
