import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buildClauseLabels } from "../analysis/clauseLabel.ts";
import { clauseExplanationKey, loadClauseExplanation } from "../analysis/explanation.ts";
import { forgetAnalysis } from "../analysis/store.ts";
import { statusWithAnalysis, useAnalysis } from "../analysis/useAnalysis.ts";
import { useReadingClause } from "../analysis/useReadingClause.ts";
import { api, ApiError } from "../api/index.ts";
import type { ContractStatus } from "../api/types.ts";
import { AnalysisPanel } from "../components/AnalysisPanel.tsx";
import { BottomSheet } from "../components/BottomSheet.tsx";
import { ClauseDetailCard } from "../components/ClauseDetailCard.tsx";
import { ClausePopover } from "../components/ClausePopover.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { ProcessSteps } from "../components/ProcessSteps.tsx";
import { RiskBadge } from "../components/RiskBadge.tsx";
import { pageError } from "../errors.ts";
import { formatDate } from "../format.ts";
import { contractStatusLabel, contractTypeLabel, riskLabel } from "../labels.ts";

const MOBILE_QUERY = "(max-width: 859px)";

function subscribeMobile(callback: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function useIsMobile() {
  return useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  );
}

function busy(status?: ContractStatus) {
  return status === "UPLOADED" || status === "OCR" || status === "ANALYZING";
}

const clauseAnchor = (clauseId: number) => `clause-${clauseId}`;

export function ContractPage() {
  const params = useParams();
  const contractId = Number(params.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const [confirming, setConfirming] = useState(false);
  const [sheetClauseId, setSheetClauseId] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [popoverAnchor, setPopoverAnchor] = useState<HTMLElement | null>(null);
  const toggleSuppressRef = useRef<number | null>(null);
  const closeOverlay = useCallback(() => {
    setSheetOpen(false);
    setPopoverAnchor(null);
  }, []);
  const [lastActive, setLastActive] = useState<{ contractId: number; status: ContractStatus | null }>({
    contractId,
    status: null,
  });

  const contract = useQuery({
    queryKey: ["contract", contractId],
    queryFn: () => api.getContract(contractId),
    enabled: Number.isFinite(contractId),
    throwOnError: pageError,
  });
  const status = useQuery({
    queryKey: ["contract-status", contractId],
    queryFn: () => api.contractStatus(contractId),
    enabled: Number.isFinite(contractId),
    refetchInterval: (query) => (busy(query.state.data?.status) ? 600 : false),
  });
  const current = status.data?.status ?? contract.data?.status;
  if (lastActive.contractId !== contractId) {
    setLastActive({ contractId, status: current && current !== "FAILED" ? current : null });
  } else if (current && current !== "FAILED" && lastActive.status !== current) {
    setLastActive({ contractId, status: current });
  }
  const clauses = useQuery({
    queryKey: ["clauses", contractId],
    queryFn: () => api.clauses(contractId),
    enabled: Number.isFinite(contractId),
  });

  useEffect(() => {
    if (!current) return;
    void queryClient.invalidateQueries({ queryKey: ["contract", contractId] });
    void queryClient.invalidateQueries({ queryKey: ["clauses", contractId] });
  }, [current, contractId, queryClient]);

  const remove = useMutation({
    mutationFn: () => api.deleteContract(contractId),
    onSuccess: async () => {
      forgetAnalysis(contractId);
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      navigate("/contracts");
    },
  });
  const retryUpload = useMutation({
    mutationFn: () => api.deleteContract(contractId),
    onSuccess: async () => {
      forgetAnalysis(contractId);
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      navigate("/contracts/new", { replace: true });
    },
  });
  const openFile = useMutation({
    mutationFn: () => api.fileUrl(contractId),
    onSuccess: (file) => window.open(file.url, "_blank", "noopener"),
  });

  const detail = contract.data;
  const items = useMemo(() => clauses.data?.items ?? [], [clauses.data?.items]);
  const clauseLabels = useMemo(() => buildClauseLabels(items), [items]);

  const analysis = useAnalysis(contractId);
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.credits() });
  const split = current === "SPLIT" || current === "ANALYZING" || current === "ANALYZED";
  const analysisFailed = split && analysis.status === "FAILED";
  const shown = current ? statusWithAnalysis(current, analysis.status) : undefined;
  const stepStatus = analysisFailed ? "FAILED" : shown;
  const failedStep: ContractStatus = analysisFailed
    ? "ANALYZING"
    : lastActive.status === "ANALYZING" || items.length > 0
      ? "ANALYZING"
      : detail?.maskedText?.trim()
        ? "SPLIT"
        : "OCR";
  const reading = useReadingClause(split && analysis.status === "ANALYZING", items.length);
  const results = new Map(
    (analysis.status === "DONE" ? analysis.data?.clauses : undefined)?.map((item) => [item.clauseId, item]),
  );

  // 분석이 끝나면 이용권이 바뀔 수 있다(실패하면 돌아온다).
  useEffect(() => {
    if (analysis.status === "DONE" || analysis.status === "FAILED") {
      void queryClient.invalidateQueries({ queryKey: ["credits"] });
    }
  }, [analysis.status, queryClient]);

  // 주의·위험 조항은 분석이 끝나면 모바일 바텀 시트를 열기 전에도 설명과 수정 제안을 미리 불러 둔다.
  useEffect(() => {
    if (analysis.status !== "DONE" || !analysis.data) return;
    for (const clause of analysis.data.clauses) {
      if (clause.riskLevel === "SAFE") continue;
      void queryClient.prefetchQuery({
        queryKey: clauseExplanationKey(clause.clauseId),
        queryFn: () => loadClauseExplanation(clause.clauseId, true),
        staleTime: Infinity,
      });
    }
  }, [analysis.status, analysis.data, queryClient]);

  // /contracts/abc처럼 번호가 아닌 주소는 서버에 묻지 않고 404 화면으로 보낸다.
  if (!Number.isInteger(contractId)) throw new ApiError(404, "CONTRACT_NOT_FOUND", "계약서를 찾을 수 없습니다.");

  return (
    <>
      <div className="between">
        <Link className="text-btn" to="/contracts">
          <Icon name="back" />
          내 계약서
        </Link>
        <div className="actions">
          <button className="btn" type="button" disabled={openFile.isPending} onClick={() => openFile.mutate()}>
            원본 보기
          </button>
          <button className="btn btn-quiet btn-danger" type="button" onClick={() => setConfirming(true)}>
            삭제
          </button>
        </div>
      </div>
      <div className="page-head">
        <div>
          <h1>{detail?.title ?? "계약서"}</h1>
          <p className="sub">
            {detail
              ? `${contractTypeLabel[detail.contractType]} · ${formatDate(detail.createdAt)} · 조항 ${items.length}개 · `
              : ""}
            {shown ? contractStatusLabel[shown] : "상태를 확인하고 있습니다."}
          </p>
        </div>
      </div>
      <ErrorNote error={contract.error ?? status.error ?? openFile.error ?? clauses.error} />
      {stepStatus ? <ProcessSteps status={stepStatus} failedStep={failedStep} /> : null}
      {busy(current) && !split && status.data ? (
        <div className="bar" role="progressbar" aria-label="처리율" aria-valuenow={status.data.progress}>
          <i style={{ width: `${status.data.progress}%` }} />
        </div>
      ) : null}
      {current === "FAILED" ? (
        <section className="card stack failed-card">
          <p className="error">{status.data?.errorMessage ?? detail?.errorMessage ?? "처리에 실패했습니다."}</p>
          <p className="muted">이 파일은 처리에 실패해 분석을 진행할 수 없습니다. 삭제한 뒤 다시 올려 주세요.</p>
          <ErrorNote error={retryUpload.error} />
          <div className="actions">
            <button
              className="btn btn-primary"
              type="button"
              disabled={retryUpload.isPending}
              onClick={() => retryUpload.mutate()}
            >
              {retryUpload.isPending ? "삭제하는 중…" : "삭제하고 다시 올리기"}
            </button>
            <Link className="btn" to="/contracts">
              내 계약서로
            </Link>
          </div>
        </section>
      ) : (
        <div className="reader">
        <aside className="reader-panel">
          {split ? (
            <AnalysisPanel
              status={analysis.status}
              data={analysis.data}
              startedAt={analysis.startedAt}
              clauseCount={items.length}
              remaining={credits.data ? credits.data.freeRemaining + credits.data.paidRemaining : undefined}
              starting={analysis.start.isPending}
              error={analysis.error}
              onStart={() => analysis.start.mutate()}
            />
          ) : null}
          {items.length > 0 ? (
            <nav className="card toc" aria-label="조항 목차">
              {items.map((clause) => {
                const label = clauseLabels.get(clause.clauseId);
                return (
                  <button
                    key={clause.clauseId}
                    className="nav-row"
                    type="button"
                    onClick={() => document.getElementById(clauseAnchor(clause.clauseId))?.scrollIntoView({ block: "center" })}
                  >
                    <span className="toc-label">{label?.title ?? (clause.title || `조항 ${clause.no}`)}</span>
                    {results.has(clause.clauseId) ? (
                      <span className="count">{riskLabel[results.get(clause.clauseId)!.riskLevel]}</span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          ) : null}
        </aside>
        <article className="sheet document">
          {detail ? <p className="meta doc-kind">{contractTypeLabel[detail.contractType]} 계약서</p> : null}
          <p className="doc-title">{detail?.title ?? "계약서"}</p>
          {items.length === 0 ? <p className="muted">아직 나뉜 조항이 없습니다.</p> : null}
          {items.map((clause, index) => {
            const result = results.get(clause.clauseId);
            const label = clauseLabels.get(clause.clauseId);
            const clauseTitle = label?.title ?? (clause.title || `조항 ${clause.no}`);
            const isOpen = sheetOpen && sheetClauseId === clause.clauseId;
            return (
              <section
                key={clause.clauseId}
                className={index === reading ? "article reading" : "article"}
                id={clauseAnchor(clause.clauseId)}
              >
                <h2>
                  <span className={result?.riskLevel === "HIGH" ? "clause-name hl" : "clause-name"}>
                    {clauseTitle}
                  </span>
                  {label?.isSpecial ? <span className="pill pill-special">특약</span> : null}
                  {result ? <RiskBadge level={result.riskLevel} /> : null}
                  {result ? (
                    <button
                      type="button"
                      className={
                        isOpen
                          ? `clause-sheet-trigger clause-sheet-trigger-${result.riskLevel} is-open`
                          : `clause-sheet-trigger clause-sheet-trigger-${result.riskLevel}`
                      }
                      aria-label={`${clauseTitle} 세부 설명 보기`}
                      aria-expanded={isOpen}
                      onPointerDown={() => {
                        toggleSuppressRef.current = !isMobile && isOpen ? clause.clauseId : null;
                      }}
                      onClick={(event) => {
                        if (toggleSuppressRef.current === clause.clauseId) {
                          toggleSuppressRef.current = null;
                          closeOverlay();
                          return;
                        }
                        setSheetClauseId(clause.clauseId);
                        setPopoverAnchor(event.currentTarget);
                        setSheetOpen(true);
                      }}
                    >
                      <Icon name="link" />
                    </button>
                  ) : null}
                </h2>
                <p className="body">{clause.text}</p>
              </section>
            );
          })}
        </article>
      </div>
      )}

      {(() => {
        const activeClause = sheetClauseId !== null
          ? items.find((item) => item.clauseId === sheetClauseId) ?? null
          : null;
        const activeResult = activeClause ? results.get(activeClause.clauseId) ?? null : null;
        const activeLabel = activeClause ? clauseLabels.get(activeClause.clauseId) : null;
        const activeTitle = activeLabel?.title ?? (activeClause ? activeClause.title || `조항 ${activeClause.no}` : "");
        const activeBadge = activeResult ? <RiskBadge level={activeResult.riskLevel} /> : null;
        const detailNode =
          activeClause && activeResult ? (
            <ClauseDetailCard key={activeClause.clauseId} clause={activeClause} result={activeResult} inSheet />
          ) : null;
        return (
          <>
            <BottomSheet
              open={isMobile && sheetOpen && Boolean(activeClause && activeResult)}
              title={activeTitle}
              badge={activeBadge}
              onClose={closeOverlay}
            >
              {detailNode}
            </BottomSheet>
            <ClausePopover
              open={!isMobile && sheetOpen && Boolean(activeClause && activeResult)}
              anchorEl={popoverAnchor}
              title={activeTitle}
              badge={activeBadge}
              onClose={closeOverlay}
            >
              {detailNode}
            </ClausePopover>
          </>
        );
      })()}

      <Dialog open={confirming} title="이 계약서를 삭제할까요?" onClose={() => setConfirming(false)}>
        <p className="muted">원본 파일과 조항이 삭제됩니다. 삭제한 뒤에는 되돌릴 수 없습니다.</p>
        <ErrorNote error={remove.error} />
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={() => setConfirming(false)}>
            취소
          </button>
          <button className="btn btn-danger" type="button" disabled={remove.isPending} onClick={() => remove.mutate()}>
            삭제
          </button>
        </div>
      </Dialog>
    </>
  );
}
