import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { extractContractDates, registerContractMilestones } from "../analysis/extractDates.ts";
import { api } from "../api/index.ts";
import type { CalendarHoliday, Milestone, MilestoneDates, MilestoneType } from "../api/types.ts";
import { Dialog } from "../components/Dialog.tsx";
import { Empty, ErrorNote, Field } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { downloadText } from "../download.ts";
import { pageError } from "../errors.ts";
import { daysUntil, dday, formatDate, toIsoDate } from "../format.ts";
import { milestoneLabel } from "../labels.ts";

const dateFields: { key: keyof MilestoneDates; label: string }[] = [
  { key: "contractDate", label: "계약일" },
  { key: "balanceDate", label: "잔금일" },
  { key: "moveInDate", label: "입주일" },
  { key: "endDate", label: "만기일" },
];

/** 끝내지 않은 일정을 날짜순으로 먼저, 끝낸 일정은 뒤에 둔다. */
function timeline(list: Milestone[]) {
  return [...list].sort((a, b) => Number(a.done) - Number(b.done) || a.dueDate.localeCompare(b.dueDate));
}

export function MilestonesPage() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ["milestones"], queryFn: () => api.milestones(), throwOnError: pageError });
  const [dialog, setDialog] = useState<"generate" | "add" | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [target, setTarget] = useState<Milestone | null>(null);
  const [menu, setMenu] = useState<{ item: Milestone; x: number; y: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["milestones"] });

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu]);

  const menuStyle = (() => {
    if (!menu) return undefined;
    const width = 168;
    const height = 88;
    const left = Math.max(12, Math.min(menu.x, window.innerWidth - width - 12));
    const top =
      menu.y + height > window.innerHeight - 16
        ? Math.max(12, menu.y - height)
        : Math.max(12, menu.y);
    return { left, top, width };
  })();

  const toggle = useMutation({
    mutationFn: (input: { id: number; done: boolean }) => api.updateMilestone(input.id, { done: input.done }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (item: Milestone) => api.deleteMilestone(item.milestoneId),
    onSuccess: async (_data, item) => {
      setTarget(null);
      setStatusMessage(`${item.title} 일정을 삭제했습니다.`);
      await refresh();
    },
  });

  const items = timeline(list.data?.items ?? []);

  return (
    <>
      <div className="page-head">
        <h1>계약 일정</h1>
        <div className="actions">
          <button className="btn" type="button" onClick={() => setDialog("generate")}>
            계약서에서 만들기
          </button>
          <button className="btn btn-primary" type="button" onClick={() => setDialog("add")}>
            일정 추가
          </button>
        </div>
      </div>
      <ErrorNote error={list.error ?? toggle.error} />
      {list.isLoading ? <p className="muted">일정을 불러오는 중입니다.</p> : null}
      <div className="schedule">
        <Calendar
          marked={new Set(items.map((item) => item.dueDate))}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />
        {list.data && items.length === 0 ? (
          <Empty title="일정이 없습니다" art="calendar">
            계약서에서 만들거나 직접 추가하세요
          </Empty>
        ) : null}
        {items.length > 0 ? (
          <ul className="card list" role="list" aria-label="계약 일정 목록">
            {items.map((item) => {
              const late = !item.done && daysUntil(item.dueDate) < 0;
              return (
                <SwipeableMilestoneRow
                  key={item.milestoneId}
                  item={item}
                  late={late}
                  menuOpen={menu?.item.milestoneId === item.milestoneId}
                  pendingDelete={target?.milestoneId === item.milestoneId}
                  toggling={toggle.isPending}
                  onToggle={() => toggle.mutate({ id: item.milestoneId, done: !item.done })}
                  onRequestDelete={() => setTarget(item)}
                  onOpenMenu={(x, y) => setMenu({ item, x, y })}
                />
              );
            })}
          </ul>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {statusMessage}
      </p>

      {menu ? (
        <div
          className="context-backdrop"
          onClick={() => setMenu(null)}
          onContextMenu={(event) => {
            event.preventDefault();
            setMenu(null);
          }}
        >
          <div
            className="context-menu"
            style={menuStyle}
            role="menu"
            aria-label={`${menu.item.title} 메뉴`}
            onClick={(event) => event.stopPropagation()}
          >
            <p className="context-menu-title">{menu.item.title}</p>
            <button
              type="button"
              className="context-menu-item context-menu-item-danger"
              role="menuitem"
              autoFocus
              onClick={() => {
                const picked = menu.item;
                setMenu(null);
                setTarget(picked);
              }}
            >
              <Icon name="trash" />
              삭제
            </button>
          </div>
        </div>
      ) : null}

      <Dialog open={dialog === "generate"} title="계약서에서 일정 만들기" onClose={() => setDialog(null)}>
        <GenerateForm onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog open={dialog === "add"} title="일정 추가" onClose={() => setDialog(null)}>
        <AddForm initialDate={selectedDate ?? undefined} onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog open={target !== null} title="이 일정을 삭제할까요?" onClose={() => setTarget(null)}>
        <p className="muted">{target?.title}</p>
        <ErrorNote error={remove.error} />
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={() => setTarget(null)}>
            취소
          </button>
          <button
            className="btn btn-danger"
            type="button"
            disabled={remove.isPending}
            onClick={() => target && remove.mutate(target)}
          >
            삭제
          </button>
        </div>
      </Dialog>
    </>
  );
}

type SwipeableMilestoneRowProps = {
  item: Milestone;
  late: boolean;
  menuOpen: boolean;
  pendingDelete: boolean;
  toggling: boolean;
  onToggle: () => void;
  onRequestDelete: () => void;
  onOpenMenu: (x: number, y: number) => void;
};

/**
 * CSS Scroll Snap 기반 왼쪽 스와이프 삭제 행.
 * 왼쪽으로 밀면 빨간 삭제 배경과 휴지통 아이콘이 드러나고, 임계점을 넘으면 삭제 확인 모달을 연다.
 * 모달에서 취소하면 원래 위치로 부드럽게 되돌아간다.
 */
function SwipeableMilestoneRow({
  item,
  late,
  menuOpen,
  pendingDelete,
  toggling,
  onToggle,
  onRequestDelete,
  onOpenMenu,
}: SwipeableMilestoneRowProps) {
  const itemRef = useRef<HTMLLIElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const armedRef = useRef(true);
  const wasPendingRef = useRef(false);
  const requestDeleteRef = useRef(onRequestDelete);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    requestDeleteRef.current = onRequestDelete;
  }, [onRequestDelete]);

  useEffect(() => {
    const row = itemRef.current;
    const track = trackRef.current;
    const content = contentRef.current;
    if (!row || !track || !content) return;

    const activateThreshold = 0.75;
    // 40% 이상 왼쪽으로 스와이프(보이는 영역 60% 미만)하면 삭제 확인 모달을 연다.
    const commitThreshold = 0.6;
    let innerObserver: IntersectionObserver | null = null;

    const viewportObserver = new IntersectionObserver((entries) => {
      const visible = entries.at(-1)?.isIntersecting ?? false;
      if (visible) {
        if (!innerObserver) {
          innerObserver = new IntersectionObserver(
            (innerEntries) => {
              const entry = innerEntries.at(-1);
              if (!entry) return;
              const ratio = entry.intersectionRatio;

              if (ratio >= 0.92) {
                armedRef.current = true;
                setActivating(false);
                return;
              }

              setActivating(ratio < activateThreshold);

              if (ratio < commitThreshold && armedRef.current) {
                armedRef.current = false;
                requestDeleteRef.current();
              }
            },
            { root: track, threshold: [commitThreshold, activateThreshold, 0.92] },
          );
        }
        innerObserver.observe(content);
      } else {
        innerObserver?.unobserve(content);
      }
    });

    viewportObserver.observe(row);
    return () => {
      viewportObserver.disconnect();
      innerObserver?.disconnect();
    };
  }, []);

  // 삭제 모달을 닫거나 취소했을 때 왼쪽으로 밀려 있던 행을 제자리로 되돌린다.
  useEffect(() => {
    if (wasPendingRef.current && !pendingDelete) {
      const track = trackRef.current;
      if (track && track.scrollLeft > 0) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        track.scrollTo({ left: 0, behavior: reduce ? "instant" : "smooth" });
      }
    }
    wasPendingRef.current = pendingDelete;
  }, [pendingDelete]);

  function onContextMenu(event: MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    onOpenMenu(event.clientX, event.clientY);
  }

  return (
    <li
      ref={itemRef}
      className={[
        "event-swipe",
        late ? "late" : "",
        item.done ? "done" : "",
        activating ? "is-activating" : "",
        menuOpen ? "is-menu-open" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="event-delete-cue" aria-hidden="true">
        <Icon name="trash" />
        <span>삭제</span>
      </div>
      <div ref={trackRef} className="event-track">
        <div ref={contentRef} className="event-content" onContextMenu={onContextMenu}>
          <span className="when">{item.done ? "완료" : dday(item.dueDate)}</span>
          <div>
            <h3>{item.title}</h3>
            <p className="meta">
              {formatDate(item.dueDate)} · {milestoneLabel[item.type] ?? item.type} · 알림{" "}
              {item.remindDays.join(", ")}일 전{late ? " · 지난 일정" : ""}
            </p>
          </div>
          <div className="tools">
            <button
              className="icon-btn check"
              type="button"
              aria-pressed={item.done}
              aria-label={`${item.title} ${item.done ? "완료 취소" : "완료"}`}
              disabled={toggling}
              onClick={onToggle}
            >
              <Icon name="check" />
            </button>
            <button
              className="icon-btn event-delete-alt"
              type="button"
              aria-label={`${item.title} 삭제`}
              onClick={onRequestDelete}
            >
              <Icon name="trash" />
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

function useTodayIso() {
  const [today, setToday] = useState(() => toIsoDate(new Date()));

  useEffect(() => {
    const sync = () => {
      const next = toIsoDate(new Date());
      setToday((current) => (current === next ? current : next));
    };

    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = window.setTimeout(sync, nextMidnight.getTime() - now.getTime() + 100);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [today]);

  return today;
}

function Calendar({
  marked,
  selectedDate,
  onSelectDate,
}: {
  marked: Set<string>;
  selectedDate: string | null;
  onSelectDate: (iso: string | null) => void;
}) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const year = month.getFullYear();
  const index = month.getMonth();
  const today = useTodayIso();
  const blanks = month.getDay();
  const days = new Date(year, index + 1, 0).getDate();
  const move = (step: number) => setMonth(new Date(year, index + step, 1));

  const holidaysQuery = useQuery({
    queryKey: ["holidays", year, index + 1],
    queryFn: () => api.holidays(year, index + 1),
    staleTime: Infinity,
  });
  const monthHolidays = holidaysQuery.data?.items ?? [];
  const holidaysByDate = new Map<string, CalendarHoliday[]>();
  for (const item of monthHolidays) {
    const existing = holidaysByDate.get(item.date);
    if (existing) existing.push(item);
    else holidaysByDate.set(item.date, [item]);
  }

  return (
    <section className="card calendar">
      <div className="calendar-head">
        <button className="icon-btn" type="button" aria-label="이전 달" onClick={() => move(-1)}>
          <Icon name="left" />
        </button>
        <h2>
          {year}년 {index + 1}월
        </h2>
        <button className="icon-btn" type="button" aria-label="다음 달" onClick={() => move(1)}>
          <Icon name="right" />
        </button>
      </div>
      <div className="calendar-grid">
        {["일", "월", "화", "수", "목", "금", "토"].map((day, dayIndex) => (
          <b key={day} className={dayIndex === 0 ? "calendar-sun" : undefined}>
            {day}
          </b>
        ))}
        {Array.from({ length: blanks }, (_, position) => (
          <span key={`blank-${position}`} className="calendar-blank" aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, position) => {
          const dayNum = position + 1;
          const iso = toIsoDate(new Date(year, index, dayNum));
          const isToday = iso === today;
          const isSelected = iso === selectedDate;
          const hasEvent = marked.has(iso);
          const dayHolidays = holidaysByDate.get(iso) ?? [];
          const isPublicHoliday = dayHolidays.some((item) => item.holiday);
          const isObservance = !isPublicHoliday && dayHolidays.length > 0;
          const isSunday = (blanks + position) % 7 === 0;
          const labelParts = [`${year}년 ${index + 1}월 ${dayNum}일`];
          if (isToday) labelParts.push("오늘");
          if (dayHolidays.length > 0) labelParts.push(dayHolidays.map((item) => item.name).join(", "));
          if (hasEvent) labelParts.push("계약 일정 있음");

          return (
            <button
              key={iso}
              type="button"
              title={dayHolidays.length > 0 ? dayHolidays.map((item) => item.name).join(" · ") : undefined}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={isSelected}
              aria-label={labelParts.join(", ")}
              className={[
                "calendar-day",
                isToday ? "today" : "",
                isSelected ? "is-selected" : "",
                isPublicHoliday || isSunday ? "calendar-red" : "",
                isObservance ? "calendar-observance" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelectDate(isSelected ? null : iso)}
            >
              {hasEvent ? <em className="hl">{dayNum}</em> : <span>{dayNum}</span>}
              {dayHolidays.length > 0 ? (
                <i
                  className={isPublicHoliday ? "calendar-dot calendar-dot-holiday" : "calendar-dot"}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>
      {monthHolidays.length > 0 ? (
        <ul className="calendar-holidays" aria-label={`${index + 1}월 공휴일 및 주요 기념일`}>
          {monthHolidays.map((item) => (
            <li key={`${item.date}-${item.name}`} className={item.holiday ? "is-holiday" : undefined}>
              <span className="calendar-holiday-date">
                {Number(item.date.slice(5, 7))}.{Number(item.date.slice(8, 10))}
              </span>
              <span>{item.name}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function GenerateForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const contracts = useQuery({ queryKey: ["contracts"], queryFn: () => api.listContracts() });
  const [contractId, setContractId] = useState(0);
  const [overrides, setOverrides] = useState<{ contractId: number; values: Partial<MilestoneDates> }>({
    contractId: 0,
    values: {},
  });
  const detail = useQuery({
    queryKey: ["contract", contractId],
    queryFn: () => api.getContract(contractId),
    enabled: contractId > 0,
  });
  const clauses = useQuery({
    queryKey: ["clauses", contractId],
    queryFn: () => api.clauses(contractId),
    enabled: contractId > 0,
  });
  const extracted = useMemo(
    () =>
      contractId > 0 && (detail.data || clauses.data)
        ? extractContractDates({ maskedText: detail.data?.maskedText, clauses: clauses.data?.items })
        : null,
    [contractId, detail.data, clauses.data],
  );
  const currentOverrides = overrides.contractId === contractId ? overrides.values : {};
  const dates: MilestoneDates = {
    contractDate: currentOverrides.contractDate ?? extracted?.contractDate ?? "",
    balanceDate: currentOverrides.balanceDate ?? extracted?.balanceDate ?? "",
    moveInDate: currentOverrides.moveInDate ?? extracted?.moveInDate ?? "",
    endDate: currentOverrides.endDate ?? extracted?.endDate ?? "",
  };
  const hasAnyDate = Boolean(dates.contractDate || dates.balanceDate || dates.moveInDate || dates.endDate);
  const hasAllDates = Boolean(dates.contractDate && dates.balanceDate && dates.moveInDate && dates.endDate);

  const generate = useMutation({
    mutationFn: () => registerContractMilestones(contractId, dates),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["milestones"] });
      onDone();
    },
  });
  const ics = useMutation({
    mutationFn: () => api.ics(contractId),
    onSuccess: (text) => downloadText("milestones.ics", text),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    generate.mutate();
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <Field label="계약서">
        <select value={contractId} onChange={(event) => setContractId(Number(event.target.value))}>
          <option value={0}>선택</option>
          {contracts.data?.items.map((item) => (
            <option key={item.contractId} value={item.contractId}>
              {item.title}
            </option>
          ))}
        </select>
      </Field>
      {contractId > 0 && extracted?.hasAny ? (
        <p className="note">계약서에서 날짜 {extracted.foundCount}건을 자동으로 채웠습니다. 필요하면 수정해 주세요.</p>
      ) : null}
      {dateFields.map(({ key, label }) => (
        <Field key={key} label={label}>
          <input
            type="date"
            value={dates[key]}
            onChange={(event) =>
              setOverrides({
                contractId,
                values: { ...currentOverrides, [key]: event.target.value },
              })
            }
          />
        </Field>
      ))}
      <p className="meta">
        {hasAllDates
          ? "네 날짜가 모두 입력되어 갱신 거절 통지 마감까지 함께 등록됩니다."
          : "계약일 등 입력된 날짜만 먼저 등록할 수도 있습니다."}
      </p>
      <ErrorNote error={contracts.error ?? generate.error ?? ics.error} />
      <div className="dialog-actions">
        <button
          className="btn btn-quiet dialog-extra"
          type="button"
          disabled={!contractId || ics.isPending}
          onClick={() => ics.mutate()}
        >
          .ics 받기
        </button>
        <button className="btn" type="button" onClick={onDone}>
          닫기
        </button>
        <button className="btn btn-primary" type="submit" disabled={!contractId || !hasAnyDate || generate.isPending}>
          일정 생성
        </button>
      </div>
    </form>
  );
}

function AddForm({ initialDate, onDone }: { initialDate?: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(initialDate ?? "");
  const [remindDays, setRemindDays] = useState("30,7,1");
  const create = useMutation({
    mutationFn: () =>
      api.createMilestone({
        type: "CUSTOM" satisfies MilestoneType,
        title,
        dueDate,
        remindDays: remindDays
          .split(",")
          .map((item) => Number(item.trim()))
          .filter((item) => Number.isFinite(item)),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["milestones"] });
      onDone();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <Field label="제목">
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <Field label="날짜">
        <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
      </Field>
      <Field label="알림 시점 (일 전, 쉼표로 구분)">
        <input value={remindDays} onChange={(event) => setRemindDays(event.target.value)} />
      </Field>
      <ErrorNote error={create.error} />
      <div className="dialog-actions">
        <button className="btn" type="button" onClick={onDone}>
          취소
        </button>
        <button className="btn btn-primary" type="submit" disabled={create.isPending}>
          추가
        </button>
      </div>
    </form>
  );
}
