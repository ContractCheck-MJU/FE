import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { statusWithAnalysis, useAnalysis } from "../analysis/useAnalysis.ts";
import { api } from "../api/index.ts";
import type { ContractSummary, Milestone } from "../api/types.ts";
import { ContractStatusMark } from "../components/ContractStatusMark.tsx";
import { Empty, ErrorNote } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { Pagination } from "../components/Pagination.tsx";
import { pageError } from "../errors.ts";
import { daysUntil, dday, formatDate } from "../format.ts";
import { contractTypeLabel } from "../labels.ts";
import { drawMark } from "../motion/highlight.ts";

const CONTRACT_PAGE_SIZE = 10;

/** 아직 끝내지 않은 일정 가운데 오늘 이후 가장 가까운 것 */
function nextMilestone(list: Milestone[]) {
  return list
    .filter((item) => !item.done && daysUntil(item.dueDate) >= 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}

export function ContractListPage() {
  const [page, setPage] = useState(0);
  const contracts = useQuery({
    queryKey: ["contracts", page, CONTRACT_PAGE_SIZE],
    queryFn: () => api.listContracts(page, CONTRACT_PAGE_SIZE),
    placeholderData: keepPreviousData,
    throwOnError: pageError,
    // 텍스트를 추출하는 계약서가 있으면 끝날 때까지 목록을 다시 불러온다.
    refetchInterval: (query) =>
      query.state.data?.items.some((item) => item.status === "UPLOADED" || item.status === "OCR") ? 2000 : false,
  });
  const milestones = useQuery({ queryKey: ["milestones"], queryFn: () => api.milestones() });
  const next = nextMilestone(milestones.data?.items ?? []);
  const list = contracts.data?.items ?? [];
  const total = contracts.data?.total ?? list.length;
  const pageSize = contracts.data?.size ?? CONTRACT_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <div className="page-head">
        <h1>내 계약서</h1>
        {/* 빈 목록에는 가운데에 같은 버튼이 있다 */}
        {contracts.data && list.length === 0 ? null : (
          <Link className="btn btn-primary" to="/contracts/new">
            <Icon name="plus" />
            계약서 업로드
          </Link>
        )}
      </div>
      <ErrorNote error={contracts.error ?? milestones.error} />
      {contracts.isLoading ? <p className="muted">목록을 불러오는 중입니다.</p> : null}
      {contracts.data && list.length === 0 ? (
        <Empty
          title="아직 계약서가 없습니다"
          art="clauses"
          action={
            <Link className="btn btn-primary" to="/contracts/new">
              계약서 업로드
            </Link>
          }
        >
          PDF나 사진으로 첫 계약서를 올려 보세요
        </Empty>
      ) : null}
      {next ? (
        <NextDeadline
          key={next.milestoneId}
          milestone={next}
          contractTitle={list.find((item) => item.contractId === next.contractId)?.title}
        />
      ) : null}
      {list.length > 0 ? (
        <div className="card list">
          <div className="list-row contract-row list-head" aria-hidden="true">
            <span>계약서</span>
            <span>유형</span>
            <span>올린 날</span>
            <span>상태</span>
          </div>
          {list.map((contract) => (
            <ContractRow key={contract.contractId} contract={contract} />
          ))}
        </div>
      ) : null}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </>
  );
}

function ContractRow({ contract }: { contract: ContractSummary }) {
  // 이 브라우저에서 접수한 분석이 있으면 끝날 때까지 상태를 다시 묻는다.
  const analysis = useAnalysis(contract.contractId);
  // 분석을 조회하지 못했으면 진행 중이라고 단정하지 않고 계약 상태만 보여 준다.
  const analysisStatus = analysis.error && !analysis.data ? null : analysis.status;
  const status = statusWithAnalysis(contract.status, analysisStatus);
  const mark = (
    <ContractStatusMark status={status} analysisFailed={contract.status === "SPLIT" && analysisStatus === "FAILED"} />
  );

  return (
    <Link className="list-row contract-row" to={`/contracts/${contract.contractId}`}>
      <span>
        <span className="row-title">{contract.title}</span>
        <span className="meta narrow-only">
          {contractTypeLabel[contract.contractType]} · {formatDate(contract.createdAt)} · {mark}
        </span>
      </span>
      <span className="wide-only">{contractTypeLabel[contract.contractType]}</span>
      <span className="wide-only">{formatDate(contract.createdAt)}</span>
      <span className="wide-only">{mark}</span>
    </Link>
  );
}

function NextDeadline({ milestone, contractTitle }: { milestone: Milestone; contractTitle?: string }) {
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const animation = mark.current ? drawMark(mark.current, 300) : null;
    return () => animation?.cancel();
  }, []);

  return (
    <div className="card next-deadline">
      <span className="figure">
        <span ref={mark} className="hl">
          {dday(milestone.dueDate)}
        </span>
      </span>
      <div>
        <h3>{milestone.title}</h3>
        <p className="meta">
          {formatDate(milestone.dueDate)}
          {contractTitle ? ` · ${contractTitle}` : ""}
        </p>
      </div>
      <Link className="btn" to="/milestones">
        일정 보기
      </Link>
    </div>
  );
}
