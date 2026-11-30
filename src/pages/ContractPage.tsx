import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buildClauseLabels } from "../analysis/clauseLabel.ts";
import { riskExplanationQuery } from "../analysis/explanation.ts";
import { extractContractDates, registerContractMilestones } from "../analysis/extractDates.ts";
import { forgetAnalysis } from "../analysis/store.ts";
import { statusWithAnalysis, useAnalysis } from "../analysis/useAnalysis.ts";
import { useReadingClause } from "../analysis/useReadingClause.ts";
import { rememberReplacements, replacementText, type CompareView, type Replacements } from "../analysis/replacement.ts";
import { useReplacements } from "../analysis/useReplacements.ts";
import { api, ApiError } from "../api/index.ts";
import type { ContractStatus, MilestoneDates } from "../api/types.ts";
import { AnalysisPanel } from "../components/AnalysisPanel.tsx";
import { BottomSheet } from "../components/BottomSheet.tsx";
import { ClauseDetailCard } from "../components/ClauseDetailCard.tsx";
import { ClausePopover } from "../components/ClausePopover.tsx";
import { ClauseText } from "../components/ClauseText.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote, Field } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { PaperClip } from "../components/PaperClip.tsx";
import { ProcessSteps } from "../components/ProcessSteps.tsx";
import { RiskBadge } from "../components/RiskBadge.tsx";
import { pageError } from "../errors.ts";
import { formatDate } from "../format.ts";
import { contractStatusLabel, contractTypeLabel, riskLabel } from "../labels.ts";

const milestoneFields: Array<{ key: keyof MilestoneDates; label: string }> = [
  { key: "contractDate", label: "계약일" },
  { key: "balanceDate", label: "잔금일" },
  { key: "moveInDate", label: "입주일" },
  { key: "endDate", label: "만기일" },
];

const compareViews: Array<{ key: CompareView; label: string }> = [
  { key: "original", label: "원본" },
  { key: "revised", label: "수정본" },
];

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
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const titleInputRef = useRef<HTMLInputElement>(null);
  const cancelingTitleRef = useRef(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [milestoneForm, setMilestoneForm] = useState<MilestoneDates>({
    contractDate: "",
    balanceDate: "",
    moveInDate: "",
    endDate: "",
  });
  const [milestonesSaved, setMilestonesSaved] = useState(false);
  const [sheetClauseId, setSheetClauseId] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeOverlay = useCallback(() => {
    setSheetOpen(false);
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
      rememberReplacements(contractId, {});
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
  const rename = useMutation({
    mutationFn: (title: string) => api.updateContract(contractId, title),
    onSuccess: async (_updated, nextTitle) => {
      queryClient.setQueryData(["contract", contractId], (prev: typeof detail) =>
        prev ? { ...prev, title: nextTitle } : prev,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["contract", contractId] }),
        queryClient.invalidateQueries({ queryKey: ["contracts"] }),
      ]);
      setEditingTitle(false);
    },
  });
  const saveMilestones = useMutation({
    mutationFn: () => registerContractMilestones(contractId, milestoneForm),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["milestones"] });
      setMilestonesSaved(true);
      setMilestoneOpen(false);
    },
  });

  const detail = contract.data;
  const maskedText = detail?.maskedText;
  const items = useMemo(() => clauses.data?.items ?? [], [clauses.data?.items]);
  const clauseLabels = useMemo(() => buildClauseLabels(items), [items]);
  const extractedDates = useMemo(
    () => extractContractDates({ maskedText, clauses: items }),
    [maskedText, items],
  );

  const openMilestoneDialog = useCallback(() => {
    saveMilestones.reset();
    setMilestoneForm({
      contractDate: extractedDates.contractDate,
      balanceDate: extractedDates.balanceDate,
      moveInDate: extractedDates.moveInDate,
      endDate: extractedDates.endDate,
    });
    setMilestoneOpen(true);
  }, [extractedDates, saveMilestones]);

  useEffect(() => {
    if (!editingTitle) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [editingTitle]);

  const startTitleEdit = useCallback(() => {
    if (!detail) return;
    cancelingTitleRef.current = false;
    rename.reset();
    setTitleDraft(detail.title);
    setEditingTitle(true);
  }, [detail, rename]);

  const cancelTitleEdit = useCallback(() => {
    cancelingTitleRef.current = true;
    rename.reset();
    setEditingTitle(false);
  }, [rename]);

  const commitTitleEdit = useCallback(() => {
    if (cancelingTitleRef.current || rename.isPending) return;
    const nextTitle = titleDraft.trim();
    if (!nextTitle || (detail && nextTitle === detail.title)) {
      setEditingTitle(false);
      return;
    }
    rename.mutate(nextTitle);
  }, [detail, rename, titleDraft]);

  function onTitleSubmit(event: FormEvent) {
    event.preventDefault();
    commitTitleEdit();
  }

  function onMilestoneSubmit(event: FormEvent) {
    event.preventDefault();
    saveMilestones.mutate();
  }

  const analysis = useAnalysis(contractId);
  const replacements = useReplacements(contractId);
  const replacedCount = items.filter((clause) => replacements.items[clause.clauseId] !== undefined).length;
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

  // 수정 제안은 주의·위험 조항에만 있어 일괄 교체도 이 조항들이 대상이다.
  const replaceable = items.flatMap((clause) => {
    const result = results.get(clause.clauseId);
    return result && result.riskLevel !== "SAFE" ? [{ clause, result }] : [];
  });
  const allReplaced = replaceable.every(({ clause }) => replacements.items[clause.clauseId] !== undefined);
  const showCompareBar = replacedCount > 0 || replaceable.length > 0;
  const replaceAll = useMutation({
    mutationFn: async ({ targets }: { contractId: number; targets: typeof replaceable }) => {
      const loaded = await Promise.allSettled(
        targets.map(async ({ clause, result }) => {
          const explanation = await queryClient.fetchQuery(riskExplanationQuery(result));
          return { clause, suggestion: explanation?.suggestion };
        }),
      );
      const texts: Replacements = {};
      for (const item of loaded) {
        if (item.status !== "fulfilled" || !item.value.suggestion) continue;
        const { clause, suggestion } = item.value;
        texts[clause.clauseId] = replacementText(suggestion, clause.text);
      }
      return { texts, failed: loaded.filter((item) => item.status === "rejected").length };
    },
    onSuccess: ({ texts }, variables) => replacements.replaceMany(variables.contractId, texts),
  });
  const replaceFailed = replaceAll.variables?.contractId === contractId ? (replaceAll.data?.failed ?? 0) : 0;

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
      void queryClient.prefetchQuery(riskExplanationQuery(clause));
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
        <div className="contract-head-main">
          {editingTitle ? (
            <form className="contract-title-form" onSubmit={onTitleSubmit}>
              <input
                ref={titleInputRef}
                className="contract-title-input"
                value={titleDraft}
                maxLength={100}
                enterKeyHint="done"
                aria-label="계약서 제목"
                placeholder="계약서 제목"
                disabled={rename.isPending}
                onChange={(event) => setTitleDraft(event.target.value)}
                onBlur={commitTitleEdit}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    cancelTitleEdit();
                  }
                }}
              />
            </form>
          ) : (
            <div className="contract-title-row">
              <h1>{detail?.title ?? "계약서"}</h1>
              {detail ? (
                <button
                  className="icon-btn contract-title-edit"
                  type="button"
                  aria-label="계약서 제목 수정"
                  title="제목 수정"
                  onClick={startTitleEdit}
                >
                  <Icon name="pencil" />
                </button>
              ) : null}
            </div>
          )}
          <p className="sub">
            {detail
              ? `${contractTypeLabel[detail.contractType]} · ${formatDate(detail.createdAt)} · 조항 ${items.length}개 · `
              : ""}
            {shown ? contractStatusLabel[shown] : "상태를 확인하고 있습니다."}
          </p>
        </div>
      </div>
      <ErrorNote error={contract.error ?? status.error ?? openFile.error ?? clauses.error ?? rename.error} />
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
              extractedDates={extractedDates}
              milestonesSaved={milestonesSaved}
              onRegisterMilestones={openMilestoneDialog}
            />
          ) : null}
          {items.length > 0 ? (
            <nav className="card toc" aria-label="조항 목차">
              {items.map((clause) => {
                const label = clauseLabels.get(clause.clauseId);
                const level = results.get(clause.clauseId)?.riskLevel;
                return (
                  <button
                    key={clause.clauseId}
                    className="nav-row"
                    type="button"
                    onClick={() => document.getElementById(clauseAnchor(clause.clauseId))?.scrollIntoView({ block: "center" })}
                  >
                    <span className="toc-label">{label?.title ?? (clause.title || `조항 ${clause.no}`)}</span>
                    {level ? <span className={`count count-${level}`}>{riskLabel[level]}</span> : null}
                  </button>
                );
              })}
            </nav>
          ) : null}
        </aside>
        <article className={showCompareBar ? "sheet document has-compare" : "sheet document"}>
          <PaperClip />
          {detail ? <p className="meta doc-kind">{contractTypeLabel[detail.contractType]} 계약서</p> : null}
          <p className="doc-title">{detail?.title ?? "계약서"}</p>
          {showCompareBar ? (
            <div className="compare-bar">
              {replacedCount > 0 ? (
                <div className="segmented" role="group" aria-label="계약서 보기 방식">
                  {compareViews.map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={replacements.view === key}
                      onClick={() => replacements.setView(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="meta">조항 {replacedCount}개 교체</p>
              <div className="compare-actions">
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={allReplaced || replaceAll.isPending}
                  onClick={() => replaceAll.mutate({ contractId, targets: replaceable })}
                >
                  {replaceAll.isPending ? "교체하는 중…" : "일괄 교체"}
                </button>
                <button
                  className="btn"
                  type="button"
                  disabled={replacedCount === 0 || replaceAll.isPending}
                  onClick={() => {
                    replaceAll.reset();
                    replacements.restoreAll();
                  }}
                >
                  교체 취소
                </button>
              </div>
              {replaceFailed > 0 ? (
                <p className="error compare-error" role="alert">
                  조항 {replaceFailed}개는 수정 제안을 불러오지 못해 바꾸지 않았습니다.
                </p>
              ) : null}
            </div>
          ) : null}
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
                  <span
                    className={
                      result?.riskLevel === "HIGH" || result?.riskLevel === "CAUTION"
                        ? "clause-name hl"
                        : "clause-name"
                    }
                  >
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
                      onClick={() => {
                        if (!isMobile && isOpen) {
                          closeOverlay();
                          return;
                        }
                        setSheetClauseId(clause.clauseId);
                        setSheetOpen(true);
                        if (isMobile) {
                          document
                            .getElementById(clauseAnchor(clause.clauseId))
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }}
                    >
                      <Icon name="marker" />
                    </button>
                  ) : null}
                </h2>
                <ClauseText
                  text={clause.text}
                  markClass={
                    result
                      ? `clause-body-mark clause-body-mark-${result.riskLevel}${isOpen ? " is-highlighted" : ""}`
                      : undefined
                  }
                  replacement={replacements.items[clause.clauseId]}
                  view={replacements.view}
                  playing={replacements.playing === clause.clauseId}
                  onPlayed={replacements.finishPlaying}
                />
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
            <ClauseDetailCard
              key={activeClause.clauseId}
              clause={activeClause}
              result={activeResult}
              inSheet
              replaced={replacements.items[activeClause.clauseId]}
              onReplace={(text) => {
                replacements.replace(activeClause.clauseId, text);
                // 모바일 시트는 본문을 가리므로 닫고 바뀌는 모습을 보여 준다.
                if (isMobile) closeOverlay();
              }}
            />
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
              title={activeTitle}
              badge={activeBadge}
              onClose={closeOverlay}
            >
              {detailNode}
            </ClausePopover>
          </>
        );
      })()}

      <Dialog open={milestoneOpen} title="계약 일정에 추가" onClose={() => setMilestoneOpen(false)}>
        <form className="stack" onSubmit={onMilestoneSubmit}>
          <p className="muted">
            {extractedDates.hasAny
              ? `계약서에서 날짜 ${extractedDates.foundCount}건을 찾았습니다. 확인 후 일정에 추가하세요.`
              : "계약서에서 날짜를 자동으로 찾지 못했습니다. 원하는 날짜를 직접 입력해 추가하세요."}
          </p>
          {milestoneFields.map(({ key, label }) => (
            <Field key={key} label={extractedDates[key] ? `${label} (자동 추출)` : label}>
              <input
                type="date"
                value={milestoneForm[key]}
                onChange={(event) => setMilestoneForm({ ...milestoneForm, [key]: event.target.value })}
              />
            </Field>
          ))}
          <p className="meta">
            {milestoneForm.contractDate &&
            milestoneForm.balanceDate &&
            milestoneForm.moveInDate &&
            milestoneForm.endDate
              ? "네 날짜가 모두 입력되어 갱신 거절 통지 마감까지 함께 생성됩니다."
              : "계약일 등 입력한 날짜만 먼저 일정에 추가할 수 있습니다."}
          </p>
          <ErrorNote error={saveMilestones.error} />
          <div className="dialog-actions">
            <button className="btn" type="button" onClick={() => setMilestoneOpen(false)}>
              취소
            </button>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={
                saveMilestones.isPending ||
                !(
                  milestoneForm.contractDate ||
                  milestoneForm.balanceDate ||
                  milestoneForm.moveInDate ||
                  milestoneForm.endDate
                )
              }
            >
              {saveMilestones.isPending ? "추가 중…" : "일정에 추가"}
            </button>
          </div>
        </form>
      </Dialog>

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
