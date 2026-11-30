import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api/index.ts";
import type { LedgerType, Payment, PaymentMethod, PaymentStatus } from "../api/types.ts";
import { DepositAccountCard } from "../components/DepositAccountCard.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote, Field } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { Pagination } from "../components/Pagination.tsx";
import { PaymentReceiptDialog } from "../components/PaymentReceiptDialog.tsx";
import { pageError } from "../errors.ts";
import { formatDate, formatWon } from "../format.ts";
import { ledgerLabel, paymentLabel } from "../labels.ts";
import { canUseToss, requestTossPayment } from "../payments/toss.ts";

const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: "CARD", label: "카드" },
  { value: "VIRTUAL_ACCOUNT", label: "무통장입금" },
];

export function BillingPage() {
  const [params, setParams] = useSearchParams();
  const showLedger = params.get("tab") === "use";
  const historyTabsRef = useRef<HTMLDivElement>(null);
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.credits(), throwOnError: pageError });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api.products(), throwOnError: pageError });
  const [method, setMethod] = useState<PaymentMethod>("CARD");
  const order = useMutation({
    mutationFn: (productId: number) => api.createOrder(productId),
    onSuccess: async (created) => {
      if (!canUseToss()) return;
      await requestTossPayment(created, method);
    },
  });

  function selectHistoryTab(next: "pay" | "use") {
    setParams(next === "use" ? { tab: "use" } : {}, { replace: true });
    requestAnimationFrame(() => {
      historyTabsRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <div>
          <h1>플랜</h1>
          <p className="sub">분석을 시작할 때 무료부터 사용합니다</p>
        </div>
      </div>
      <ErrorNote error={credits.error ?? products.error ?? order.error} />
      <div className="card balance">
        <Balance label="무료" count={credits.data?.freeRemaining} />
        <Balance label="유료" count={credits.data?.paidRemaining} />
      </div>
      {canUseToss() ? (
        <div className="field">
          <span>결제 수단</span>
          <div className="segmented" role="group" aria-label="결제 수단">
            {paymentMethods.map((item) => (
              <button key={item.value} type="button" aria-pressed={method === item.value} onClick={() => setMethod(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
          {method === "VIRTUAL_ACCOUNT" ? (
            <p className="meta">발급된 계좌에 입금하면 이용권이 추가됩니다. 이 방식은 화면에서 취소할 수 없습니다.</p>
          ) : null}
        </div>
      ) : null}
      <ul className="card list">
        {products.data?.items.map((product) => (
          <li key={product.id} className="list-row product">
            <div>
              <h2>{product.name}</h2>
              <p className="meta">1회당 {formatWon(Math.round(product.price / product.credits))}</p>
            </div>
            <span className="price">{formatWon(product.price)}</span>
            {canUseToss() ? (
              <button className="btn" type="button" disabled={order.isPending} onClick={() => order.mutate(product.id)}>
                결제
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div ref={historyTabsRef} className="segmented history-tabs" role="group" aria-label="내역 종류">
        <button type="button" aria-pressed={!showLedger} onClick={() => selectHistoryTab("pay")}>
          결제 내역
        </button>
        <button type="button" aria-pressed={showLedger} onClick={() => selectHistoryTab("use")}>
          사용 내역
        </button>
      </div>
      {showLedger ? <Ledger /> : <Payments />}
    </div>
  );
}

/** 입금이나 승인이 아직 끝나지 않은 상태 */
const unfinished: PaymentStatus[] = ["IN_PROGRESS", "WAITING_FOR_DEPOSIT"];

function Balance({ label, count }: { label: string; count?: number }) {
  return (
    <div>
      <span className="meta">{label}</span>
      <strong>{count == null ? "…" : `${count}회`}</strong>
      {count == null ? null : <Tickets count={count} />}
    </div>
  );
}

/** 남은 크레딧이 있으면 이용권 그림, 없으면 빈 자리 */
function Tickets({ count }: { count: number }) {
  const front = "M4 16h68v12a6 6 0 0 0 0 12v12H4V40a6 6 0 0 0 0-12z";
  return (
    <svg className="tickets" viewBox="0 0 88 56" aria-hidden="true">
      {count > 0 ? (
        <>
          {count > 1 ? <path className="raised" d="M16 4h68v12a6 6 0 0 0 0 12v12H16V28a6 6 0 0 0 0-12z" /> : null}
          <path className="paper" d={front} />
          <path className="marker" d="M16 30h32v8H16z" />
          <path strokeDasharray="3 3" d="M56 20v28" />
        </>
      ) : (
        <path className="blank" d={front} />
      )}
    </svg>
  );
}

function Payments() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const payments = useQuery({
    queryKey: ["payments", page, LEDGER_PAGE_SIZE],
    queryFn: () => api.payments(page, LEDGER_PAGE_SIZE),
    placeholderData: keepPreviousData,
    // 입금을 기다리는 결제가 있으면 확인될 때까지 다시 묻는다. 서버는 이때 토스에 조회한다.
    refetchInterval: (query) =>
      query.state.data?.items.some((item) => item.status === "WAITING_FOR_DEPOSIT") ? 5000 : false,
  });
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [target, setTarget] = useState<Payment | null>(null);
  const [reason, setReason] = useState("단순 변심");
  const cancel = useMutation({
    mutationFn: (paymentId: number) => api.cancelPayment(paymentId, reason),
    onSuccess: async () => {
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
      await queryClient.invalidateQueries({ queryKey: ["credits"] });
      await queryClient.invalidateQueries({ queryKey: ["ledger"] });
    },
  });
  const rawItems = payments.data?.items ?? [];
  const serverPaged =
    typeof payments.data?.total === "number" &&
    typeof payments.data?.size === "number" &&
    payments.data.size > 0 &&
    rawItems.length <= payments.data.size &&
    payments.data.total >= rawItems.length;
  const pageSize = serverPaged ? payments.data!.size : LEDGER_PAGE_SIZE;
  const total = serverPaged ? payments.data!.total : rawItems.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const items = serverPaged ? rawItems : rawItems.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const waiting = rawItems.filter((item) => item.status === "WAITING_FOR_DEPOSIT").length;
  const activeReceipt = receipt ? (rawItems.find((item) => item.paymentId === receipt.paymentId) ?? receipt) : null;

  // 대기 중이던 결제가 끝나면 이용권과 사용 내역이 바뀐다.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ["credits"] });
    void queryClient.invalidateQueries({ queryKey: ["ledger"] });
  }, [waiting, queryClient]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (target) cancel.mutate(target.paymentId);
  }

  return (
    <>
      <ErrorNote error={payments.error} />
      {payments.data && items.length === 0 ? <p className="muted">결제 내역이 없습니다.</p> : null}
      {items.length > 0 ? (
        <ul className="card list">
          {items.map((payment) => (
            <li key={payment.paymentId} className="list-row payment-row">
              <div className="payment-main">
                <button
                  type="button"
                  className="payment-trigger"
                  onClick={() => setReceipt(payment)}
                  aria-label={`${payment.orderName} 결제 상세 확인`}
                >
                  <span className="payment-info">
                    <span className="row-title">{payment.orderName}</span>
                    <span className="meta">
                      {formatWon(payment.amount)} · {paymentLabel[payment.status]} ·{" "}
                      {payment.approvedAt ? formatDate(payment.approvedAt) : "승인 전"}
                    </span>
                  </span>
                  <span className="payment-cue" aria-hidden="true">
                    상세 확인
                    <Icon name="right" />
                  </span>
                </button>
                {payment.status === "WAITING_FOR_DEPOSIT" && payment.virtualAccount ? (
                  <DepositAccountCard account={payment.virtualAccount} amount={payment.amount} />
                ) : null}
              </div>
              {payment.status === "DONE" && payment.method !== "가상계좌" ? (
                <button className="btn" type="button" onClick={() => setTarget(payment)}>
                  미사용분 취소
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
      <PaymentReceiptDialog
        payment={activeReceipt}
        onClose={() => setReceipt(null)}
        onCancelRequest={(payment) => {
          setReceipt(null);
          setTarget(payment);
        }}
      />
      <Dialog open={target !== null} title="미사용분 취소" onClose={() => setTarget(null)}>
        <form className="stack" onSubmit={onSubmit}>
          <p className="muted">
            {target?.orderName} · {target ? formatWon(target.amount) : ""}
          </p>
          <Field label="취소 사유">
            <input value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <ErrorNote error={cancel.error} />
          <div className="dialog-actions">
            <button className="btn" type="button" onClick={() => setTarget(null)}>
              닫기
            </button>
            <button className="btn btn-primary" type="submit" disabled={cancel.isPending}>
              결제 취소
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

const LEDGER_PAGE_SIZE = 10;

/** 백엔드는 차감·환불도 양수로 내려 주므로 구분(type)에 맞춰 부호를 정한다. */
function signedLedgerAmount(type: LedgerType, amount: number) {
  const magnitude = Math.abs(amount);
  if (magnitude === 0) return 0;
  return type === "USE" || type === "REFUND" ? -magnitude : magnitude;
}

function Ledger() {
  const [page, setPage] = useState(0);
  const ledger = useQuery({
    queryKey: ["ledger", page, LEDGER_PAGE_SIZE],
    queryFn: () => api.ledger(page, LEDGER_PAGE_SIZE),
    placeholderData: keepPreviousData,
    throwOnError: pageError,
  });
  const items = ledger.data?.items ?? [];
  const total = ledger.data?.total ?? 0;
  const size = ledger.data?.size ?? LEDGER_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / size));

  return (
    <>
      <ErrorNote error={ledger.error} />
      {ledger.data && total === 0 ? <p className="muted">사용 내역이 없습니다.</p> : null}
      {items.length > 0 ? (
        <div className="card list">
          <table>
            <thead>
              <tr>
                <th>구분</th>
                <th className="amount">크레딧</th>
                <th>날짜</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const signed = signedLedgerAmount(item.type, item.amount);
                return (
                  <tr key={`${item.createdAt}-${item.type}-${index}`}>
                    <td>{ledgerLabel[item.type]}</td>
                    <td className={`amount ${signed < 0 ? "amount-minus" : signed > 0 ? "amount-plus" : ""}`}>
                      {signed > 0 ? `+${signed}` : signed}
                    </td>
                    <td>{formatDate(item.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </>
  );
}

export function BillingSuccessPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const paymentKey = params.get("paymentKey") ?? "";
  const orderId = params.get("orderId") ?? "";
  const amount = Number(params.get("amount") ?? 0);

  // 승인은 한 번만 보낸다. useQuery는 화면이 다시 그려져도 같은 요청을 반복하지 않는다.
  const confirm = useQuery({
    queryKey: ["payment-confirm", orderId],
    queryFn: () => api.confirmPayment({ paymentKey, orderId, amount }),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const alreadyConfirmed = confirm.error instanceof ApiError && confirm.error.code === "ALREADY_CONFIRMED";
  const waitingNow = confirm.data?.status === "WAITING_FOR_DEPOSIT";
  // 입금 대기이거나 이미 접수된 주문(새로고침)이면 결제 내역에서 지금 상태를 읽는다.
  const history = useQuery({
    queryKey: ["payments"],
    queryFn: () => api.payments(),
    enabled: waitingNow || alreadyConfirmed,
    refetchInterval: (query) => {
      const status = query.state.data?.items.find((item) => item.orderId === orderId)?.status;
      return status === undefined || unfinished.includes(status) ? 3000 : false;
    },
  });
  const found = history.data?.items.find((item) => item.orderId === orderId);
  const account = found ? found.virtualAccount : confirm.data?.virtualAccount;
  const waiting = found ? found.status === "WAITING_FOR_DEPOSIT" : waitingNow;
  const finished = confirm.data?.status === "DONE" || found?.status === "DONE";

  useEffect(() => {
    if (!finished) return;
    for (const key of ["credits", "payments", "ledger", "notifications"]) void queryClient.invalidateQueries({ queryKey: [key] });
  }, [finished, queryClient]);

  let message = "결제를 확인하고 있습니다.";
  if (finished) {
    message =
      confirm.data?.status === "DONE"
        ? `결제가 완료되었습니다. 분석 ${confirm.data.creditsAdded}회가 추가되었습니다.`
        : "입금이 확인되었습니다. 이용권이 추가되었습니다.";
  } else if (waiting) {
    message = "아래 계좌로 입금해 주세요. 입금이 확인되면 이 화면이 바뀝니다.";
  } else if (alreadyConfirmed) {
    message = "이미 처리된 결제입니다.";
  } else if (confirm.error) {
    message = confirm.error instanceof ApiError ? confirm.error.message : "결제 승인에 실패했습니다.";
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <h1>결제 결과</h1>
      </div>
      <div className="card stack">
        <p role="status">{message}</p>
        {waiting && account ? <DepositAccountCard account={account} amount={found?.amount ?? amount} /> : null}
      </div>
      <ErrorNote error={history.error} />
      <Link className="btn" to="/billing">
        플랜으로
      </Link>
    </div>
  );
}
export function BillingFailPage() {
  const [params] = useSearchParams();
  return (
    <div className="narrow">
      <div className="page-head">
        <h1>결제가 취소되었습니다.</h1>
      </div>
      <p className="error">{params.get("message") ?? params.get("code") ?? "결제창에서 완료되지 않았습니다."}</p>
      <Link className="btn" to="/billing">
        다시 선택
      </Link>
    </div>
  );
}
