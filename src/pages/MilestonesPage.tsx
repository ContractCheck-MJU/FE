import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "../api/index.ts";
import type { Milestone, MilestoneDates, MilestoneType } from "../api/types.ts";
import { Dialog } from "../components/Dialog.tsx";
import { Empty, ErrorNote, Field } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { downloadText } from "../download.ts";
import { pageError } from "../errors.ts";
import { daysUntil, dday, formatDate, toIsoDate } from "../format.ts";
import { milestoneLabel } from "../labels.ts";

const emptyDates: MilestoneDates = { contractDate: "", balanceDate: "", moveInDate: "", endDate: "" };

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
  const [target, setTarget] = useState<Milestone | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["milestones"] });

  const toggle = useMutation({
    mutationFn: (input: { id: number; done: boolean }) => api.updateMilestone(input.id, { done: input.done }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteMilestone(id),
    onSuccess: async () => {
      setTarget(null);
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
        <Calendar marked={new Set(items.map((item) => item.dueDate))} />
        {list.data && items.length === 0 ? (
          <Empty title="일정이 없습니다" art="calendar">
            계약서에서 만들거나 직접 추가하세요
          </Empty>
        ) : null}
        {items.length > 0 ? (
          <ul className="card list">
            {items.map((item) => {
              const late = !item.done && daysUntil(item.dueDate) < 0;
              return (
                <li key={item.milestoneId} className={["event", late ? "late" : "", item.done ? "done" : ""].join(" ")}>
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
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ id: item.milestoneId, done: !item.done })}
                    >
                      <Icon name="check" />
                    </button>
                    <button
                      className="icon-btn"
                      type="button"
                      aria-label={`${item.title} 삭제`}
                      onClick={() => setTarget(item)}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <Dialog open={dialog === "generate"} title="계약서에서 일정 만들기" onClose={() => setDialog(null)}>
        <GenerateForm onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog open={dialog === "add"} title="일정 추가" onClose={() => setDialog(null)}>
        <AddForm onDone={() => setDialog(null)} />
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
            onClick={() => target && remove.mutate(target.milestoneId)}
          >
            삭제
          </button>
        </div>
      </Dialog>
    </>
  );
}

function Calendar({ marked }: { marked: Set<string> }) {
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const year = month.getFullYear();
  const index = month.getMonth();
  const [today] = useState(() => toIsoDate(new Date()));
  const blanks = month.getDay();
  const days = new Date(year, index + 1, 0).getDate();
  const move = (step: number) => setMonth(new Date(year, index + step, 1));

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
        {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
          <b key={day}>{day}</b>
        ))}
        {Array.from({ length: blanks }, (_, position) => (
          <span key={`blank-${position}`} />
        ))}
        {Array.from({ length: days }, (_, position) => {
          const iso = toIsoDate(new Date(year, index, position + 1));
          const hasEvent = marked.has(iso);
          return (
            <span key={iso} className={iso === today ? "today" : undefined}>
              {hasEvent ? (
                <em className="hl" aria-label={`${position + 1}일, 일정 있음`}>
                  {position + 1}
                </em>
              ) : (
                position + 1
              )}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function GenerateForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const contracts = useQuery({ queryKey: ["contracts"], queryFn: () => api.listContracts() });
  const [contractId, setContractId] = useState(0);
  const [dates, setDates] = useState<MilestoneDates>(emptyDates);
  const generate = useMutation({
    mutationFn: () => api.generateMilestones(contractId, dates),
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
      {dateFields.map(({ key, label }) => (
        <Field key={key} label={label}>
          <input type="date" value={dates[key]} onChange={(event) => setDates({ ...dates, [key]: event.target.value })} />
        </Field>
      ))}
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
        <button className="btn btn-primary" type="submit" disabled={!contractId || generate.isPending}>
          일정 생성
        </button>
      </div>
    </form>
  );
}

function AddForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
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
