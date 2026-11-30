import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import {
  clearAnalysisWatching,
  hasNotifiedAnalysis,
  listWatchingAnalyses,
  markAnalysisNotified,
  subscribeWatchingAnalyses,
} from "../analysis/store.ts";
import { api, ApiError } from "../api/index.ts";
import { showBrowserNotification } from "./browser.ts";

export type AnalysisToast = {
  id: number;
  contractId: number;
  title: string;
  status: "DONE" | "FAILED";
  highCount: number;
  cautionCount: number;
};

const WATCH_POLL_MS = 2000;

/**
 * 진행 중인 계약서 분석을 앱 전역에서 감시해 완료·실패 시 브라우저 알림과 화면 알림 배너를 띄운다.
 * 다른 화면으로 이동해 있어도 분석이 끝나면 바로 알 수 있다.
 */
export function useAnalysisNotifications() {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<AnalysisToast | null>(null);
  const [watchCount, setWatchCount] = useState(() => listWatchingAnalyses().length);

  useEffect(() => {
    return subscribeWatchingAnalyses(() => {
      setWatchCount(listWatchingAnalyses().length);
    });
  }, []);

  useEffect(() => {
    if (watchCount === 0) return;
    let cancelled = false;

    const check = async () => {
      const entries = listWatchingAnalyses();
      for (const entry of entries) {
        if (cancelled) return;
        try {
          const analysis = await queryClient.fetchQuery({
            queryKey: ["analysis", entry.analysisId],
            queryFn: () => api.getAnalysis(entry.analysisId),
            staleTime: 800,
          });
          if (cancelled) return;
          if (analysis.status === "ANALYZING") continue;

          clearAnalysisWatching(entry.contractId);
          if (hasNotifiedAnalysis(entry.analysisId)) continue;
          markAnalysisNotified(entry.analysisId);

          void queryClient.invalidateQueries({ queryKey: ["notifications"] });
          void queryClient.invalidateQueries({ queryKey: ["credits"] });
          void queryClient.invalidateQueries({ queryKey: ["contracts"] });
          void queryClient.invalidateQueries({ queryKey: ["contract", entry.contractId] });

          const name = entry.title?.trim() || "계약서";
          const highCount = analysis.clauses.filter((item) => item.riskLevel === "HIGH").length;
          const cautionCount = analysis.clauses.filter((item) => item.riskLevel === "CAUTION").length;

          const body =
            analysis.status === "DONE"
              ? highCount > 0 || cautionCount > 0
                ? `"${name}" 분석 완료 · 위험 ${highCount}건, 주의 ${cautionCount}건`
                : `"${name}" 분석이 완료되었습니다. 결과를 확인해 보세요.`
              : `"${name}" 분석에 실패했습니다. 사용한 이용권은 반환됩니다.`;

          void showBrowserNotification({
            title: analysis.status === "DONE" ? "계약서 분석 완료" : "계약서 분석 실패",
            body,
            url: `/contracts/${entry.contractId}`,
            tag: `analysis-${entry.analysisId}`,
          });

          setToast({
            id: entry.analysisId,
            contractId: entry.contractId,
            title: name,
            status: analysis.status,
            highCount,
            cautionCount,
          });
        } catch (error) {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
            clearAnalysisWatching(entry.contractId);
          }
        }
      }
    };

    void check();
    const timer = window.setInterval(() => {
      void check();
    }, WATCH_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [queryClient, watchCount]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 9000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dismissToast = useCallback(() => setToast(null), []);

  return { toast, dismissToast };
}
