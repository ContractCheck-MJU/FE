import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/index.ts";
import type { ContractStatus } from "../api/types.ts";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { ProcessSteps } from "../components/ProcessSteps.tsx";
import { formatDate } from "../format.ts";
import { contractStatusLabel, contractTypeLabel } from "../labels.ts";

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
            {current ? contractStatusLabel[current] : "상태를 확인하고 있습니다."}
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
      {current ? <ProcessSteps status={current} /> : null}
      {busy(current) && status.data ? (
        <div className="bar" role="progressbar" aria-label="처리율" aria-valuenow={status.data.progress}>
          <i style={{ width: `${status.data.progress}%` }} />
        </div>
      ) : null}
      {current === "FAILED" ? (
        <p className="error">{status.data?.errorMessage ?? detail?.errorMessage ?? "처리에 실패했습니다."}</p>
      ) : null}

      <div className="reader">
        <aside className="reader-panel">
          <p className="note">위험 등급과 쉬운말 설명은 모델이 연결된 뒤에 엽니다. 지금은 올린 계약서와 조항 문장만 봅니다.</p>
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
                </button>
              ))}
            </nav>
          ) : null}
        </aside>
        <article className="sheet document">
          <p className="doc-title">{detail?.title ?? "계약서"}</p>
          {items.length === 0 ? <p className="muted">아직 나뉜 조항이 없습니다.</p> : null}
          {items.map((clause) => (
            <section key={clause.clauseId} className="article" id={clauseAnchor(clause.clauseId)}>
              <h2>{clause.title}</h2>
              <p className="body">{clause.text}</p>
            </section>
          ))}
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
