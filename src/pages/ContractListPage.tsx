import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/index.ts";
import type { Milestone } from "../api/types.ts";
import { Empty, ErrorNote } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { pageError } from "../errors.ts";
import { daysUntil, dday, formatDate } from "../format.ts";
import { contractStatusLabel, contractTypeLabel } from "../labels.ts";
import { drawMark } from "../motion/highlight.ts";

/** 아직 끝내지 않은 일정 가운데 오늘 이후 가장 가까운 것 */
function nextMilestone(list: Milestone[]) {
  return list
    .filter((item) => !item.done && daysUntil(item.dueDate) >= 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}

export function ContractListPage() {
  const contracts = useQuery({ queryKey: ["contracts"], queryFn: () => api.listContracts(), throwOnError: pageError });
  const milestones = useQuery({ queryKey: ["milestones"], queryFn: () => api.milestones() });
  const next = nextMilestone(milestones.data?.items ?? []);
  const list = contracts.data?.items ?? [];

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
            <Link key={contract.contractId} className="list-row contract-row" to={`/contracts/${contract.contractId}`}>
              <span>
                <span className="row-title">{contract.title}</span>
                <span className="meta narrow-only">
                  {contractTypeLabel[contract.contractType]} · {formatDate(contract.createdAt)} ·{" "}
                  {contractStatusLabel[contract.status]}
                </span>
              </span>
              <span className="wide-only">{contractTypeLabel[contract.contractType]}</span>
              <span className="wide-only">{formatDate(contract.createdAt)}</span>
              <span className="wide-only">{contractStatusLabel[contract.status]}</span>
            </Link>
          ))}
        </div>
      ) : null}
    </>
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
