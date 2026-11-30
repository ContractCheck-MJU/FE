import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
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
const LONG_PRESS_MS = 500;
const MOVE_CANCEL_PX = 10;

type ContractMenuState = {
  contract: ContractSummary;
  x: number;
  y: number;
  editing: boolean;
};

/** 아직 끝내지 않은 일정 가운데 오늘 이후 가장 가까운 것 */
function nextMilestone(list: Milestone[]) {
  return list
    .filter((item) => !item.done && daysUntil(item.dueDate) >= 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}

export function ContractListPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState<ContractMenuState | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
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
  const rename = useMutation({
    mutationFn: ({ contractId, title }: { contractId: number; title: string }) => api.updateContract(contractId, title),
    onSuccess: async (_data, variables) => {
      setMenu(null);
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      await queryClient.invalidateQueries({ queryKey: ["contract", variables.contractId] });
    },
  });
  const next = nextMilestone(milestones.data?.items ?? []);
  const list = contracts.data?.items ?? [];
  const total = contracts.data?.total ?? list.length;
  const pageSize = contracts.data?.size ?? CONTRACT_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(null);
        rename.reset();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu, rename]);

  function openMenu(contract: ContractSummary, x: number, y: number) {
    rename.reset();
    setDraftTitle(contract.title);
    setMenu({ contract, x, y, editing: false });
  }

  function closeMenu() {
    setMenu(null);
    rename.reset();
  }

  function onRenameSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = draftTitle.trim();
    if (!menu || !trimmed || trimmed === menu.contract.title) return;
    rename.mutate({ contractId: menu.contract.contractId, title: trimmed });
  }

  const menuStyle = (() => {
    if (!menu) return undefined;
    const width = menu.editing ? Math.min(296, window.innerWidth - 24) : 176;
    const height = menu.editing ? 148 : 88;
    const left = Math.max(12, Math.min(menu.x, window.innerWidth - width - 12));
    const top =
      menu.y + height > window.innerHeight - 16
        ? Math.max(12, menu.y - height)
        : Math.max(12, menu.y);
    return { left, top, width };
  })();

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
            <span>업로드 일자</span>
            <span>상태</span>
          </div>
          {list.map((contract) => (
            <ContractRow
              key={contract.contractId}
              contract={contract}
              active={menu?.contract.contractId === contract.contractId}
              onLongPress={openMenu}
            />
          ))}
        </div>
      ) : null}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      {menu ? (
        <div className="context-backdrop" onClick={closeMenu}>
          <div
            className="context-menu"
            style={menuStyle}
            role={menu.editing ? "group" : "menu"}
            aria-label={`${menu.contract.title} 메뉴`}
            onClick={(event) => event.stopPropagation()}
          >
            <p className="context-menu-title">{menu.contract.title}</p>
            {menu.editing ? (
              <form className="context-rename-form" onSubmit={onRenameSubmit}>
                <label className="sr-only" htmlFor="contract-rename-input">
                  계약서 이름
                </label>
                <input
                  id="contract-rename-input"
                  className="inline-input"
                  value={draftTitle}
                  maxLength={100}
                  autoFocus
                  onChange={(event) => setDraftTitle(event.target.value)}
                />
                <ErrorNote error={rename.error} />
                <div className="context-rename-actions">
                  <button className="btn btn-quiet" type="button" onClick={closeMenu}>
                    취소
                  </button>
                  <button
                    className="btn btn-primary"
                    type="submit"
                    disabled={!draftTitle.trim() || draftTitle.trim() === menu.contract.title || rename.isPending}
                  >
                    {rename.isPending ? "저장 중…" : "저장"}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                className="context-menu-item"
                role="menuitem"
                autoFocus
                onClick={() => {
                  setDraftTitle(menu.contract.title);
                  setMenu((prev) => (prev ? { ...prev, editing: true } : null));
                }}
              >
                <Icon name="pencil" />
                이름 변경
              </button>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function ContractRow({
  contract,
  active,
  onLongPress,
}: {
  contract: ContractSummary;
  active: boolean;
  onLongPress: (contract: ContractSummary, x: number, y: number) => void;
}) {
  // 접수한 분석이 있으면 끝날 때까지 상태를 다시 묻는다. 분석은 조항을 나눈 계약에만 있다.
  const analyzable = ["SPLIT", "ANALYZING", "ANALYZED"].includes(contract.status);
  const analysis = useAnalysis(contract.contractId, analyzable);
  // 분석을 조회하지 못했으면 진행 중이라고 단정하지 않고 계약 상태만 보여 준다.
  const analysisStatus = analysis.error && !analysis.data ? null : analysis.status;
  const status = statusWithAnalysis(contract.status, analysisStatus);
  const mark = (
    <ContractStatusMark status={status} analysisFailed={contract.status === "SPLIT" && analysisStatus === "FAILED"} />
  );
  const [pressing, setPressing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number; isTouch: boolean } | null>(null);
  const longPressedRef = useRef(false);

  function cancelPress() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
    setPressing(false);
  }

  useEffect(() => cancelPress, []);

  function onPointerDown(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancelPress();
    longPressedRef.current = false;
    const x = event.clientX;
    const y = event.clientY;
    startRef.current = { x, y, isTouch: event.pointerType !== "mouse" };
    setPressing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      longPressedRef.current = true;
      setPressing(false);
      navigator.vibrate?.(15);
      onLongPress(contract, x, y + 8);
    }, LONG_PRESS_MS);
  }

  function onPointerMove(event: PointerEvent<HTMLAnchorElement>) {
    const start = startRef.current;
    if (!start || timerRef.current === null) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_CANCEL_PX) {
      cancelPress();
    }
  }

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (longPressedRef.current) {
      event.preventDefault();
      longPressedRef.current = false;
    }
  }

  function onContextMenu(event: MouseEvent<HTMLAnchorElement>) {
    if (startRef.current?.isTouch || longPressedRef.current) {
      event.preventDefault();
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.key === "F2") {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      onLongPress(contract, rect.left + 16, rect.bottom + 4);
      return;
    }
    longPressedRef.current = false;
  }

  return (
    <Link
      className={pressing || active ? "list-row contract-row pressing" : "list-row contract-row"}
      to={`/contracts/${contract.contractId}`}
      title="길게 눌러 메뉴 열기"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onPointerLeave={cancelPress}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
    >
      <span>
        <span className="row-title">{contract.title}</span>
        <span className="meta narrow-only contract-meta">
          <span>
            {contractTypeLabel[contract.contractType]} · {formatDate(contract.createdAt)}
          </span>
          <span aria-hidden="true">·</span>
          {mark}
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
