import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { forgetAnalysis } from "../analysis/store.ts";
import { statusWithAnalysis, useAnalysis } from "../analysis/useAnalysis.ts";
import { useReadingClause } from "../analysis/useReadingClause.ts";
import { api, ApiError } from "../api/index.ts";
import type { ContractStatus } from "../api/types.ts";
import { AnalysisPanel } from "../components/AnalysisPanel.tsx";
import { ClauseDetailCard } from "../components/ClauseDetailCard.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { ProcessSteps } from "../components/ProcessSteps.tsx";
import { RiskBadge } from "../components/RiskBadge.tsx";
import { pageError } from "../errors.ts";
import { formatDate } from "../format.ts";
import { contractStatusLabel, contractTypeLabel, riskLabel } from "../labels.ts";

function busy(status?: ContractStatus) {
  return status === "UPLOADED" || status === "OCR" || status === "ANALYZING";
}

const clauseAnchor = (clauseId: number) => `clause-${clauseId}`;

export function ContractPage() {
  const params = useParams();
  const contractId = Number(params.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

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
  const openFile = useMutation({
    mutationFn: () => api.fileUrl(contractId),
    onSuccess: (file) => window.open(file.url, "_blank", "noopener"),
  });

  const detail = contract.data;
  const items = clauses.data?.items ?? [];

  const analysis = useAnalysis(contractId);
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.credits() });
  const split = current === "SPLIT" || current === "ANALYZING" || current === "ANALYZED";
  const shown = current ? statusWithAnalysis(current, analysis.status) : undefined;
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

  // /contracts/abc처럼 번호가 아닌 주소는 서버에 묻지 않고 404 화면으로 보낸다.
  if (!Number.isInteger(contractId)) throw new ApiError(404, "CONTRACT_NOT_FOUND", "계약서를 찾을 수 없습니다.");

  return (
    <>
      <Link className="text-btn back-link" to="/contracts">
        <Icon name="back" />
        내 계약서
      </Link>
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
        <div className="actions">
          <button className="btn" type="button" disabled={openFile.isPending} onClick={() => openFile.mutate()}>
            원본 보기
          </button>
          <button className="btn btn-quiet btn-danger" type="button" onClick={() => setConfirming(true)}>
            삭제
          </button>
        </div>
      </div>
      <ErrorNote error={contract.error ?? status.error ?? openFile.error ?? clauses.error} />
      {shown ? <ProcessSteps status={shown} /> : null}
      {busy(current) && !split && status.data ? (
        <div className="bar" role="progressbar" aria-label="처리율" aria-valuenow={status.data.progress}>
          <i style={{ width: `${status.data.progress}%` }} />
        </div>
      ) : null}
      {current === "FAILED" ? (
        <p className="error">{status.data?.errorMessage ?? detail?.errorMessage ?? "처리에 실패했습니다."}</p>
      ) : null}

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
              {items.map((clause) => (
                <button
                  key={clause.clauseId}
                  className="nav-row"
                  type="button"
                  onClick={() => document.getElementById(clauseAnchor(clause.clauseId))?.scrollIntoView({ block: "center" })}
                >
                  {clause.title}
                  {results.has(clause.clauseId) ? (
                    <span className="count">{riskLabel[results.get(clause.clauseId)!.riskLevel]}</span>
                  ) : null}
                </button>
              ))}
            </nav>
          ) : null}
        </aside>
        <article className="sheet document">
          <p className="doc-title">{detail?.title ?? "계약서"}</p>
          {items.length === 0 ? <p className="muted">아직 나뉜 조항이 없습니다.</p> : null}
          {items.map((clause, index) => {
            const result = results.get(clause.clauseId);
            return (
              <section
                key={clause.clauseId}
                className={index === reading ? "article reading" : "article"}
                id={clauseAnchor(clause.clauseId)}
              >
                <h2>
                  <span className={result?.riskLevel === "HIGH" ? "clause-name hl" : "clause-name"}>
                    {clause.title || `조항 ${clause.no}`}
                  </span>
                  {result ? <RiskBadge level={result.riskLevel} /> : null}
                </h2>
                <p className="body">{clause.text}</p>
                {result ? <ClauseDetailCard clause={clause} result={result} /> : null}
              </section>
            );
          })}
        </article>
      </div>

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
