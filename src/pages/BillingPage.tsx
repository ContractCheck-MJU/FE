import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api/index.ts";
import type { Payment } from "../api/types.ts";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote, Field } from "../components/Feedback.tsx";
import { pageError } from "../errors.ts";
import { formatDate, formatWon } from "../format.ts";
import { ledgerLabel, paymentLabel } from "../labels.ts";
import { canUseToss, requestTossPayment } from "../payments/toss.ts";

export function BillingPage() {
  const [params, setParams] = useSearchParams();
  const showLedger = params.get("tab") === "use";
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.credits(), throwOnError: pageError });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api.products(), throwOnError: pageError });
  const order = useMutation({
    mutationFn: (productId: number) => api.createOrder(productId),
    onSuccess: async (created) => {
      if (!canUseToss()) return;
      await requestTossPayment(created);
    },
  });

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
      <div className="segmented" role="group" aria-label="내역 종류">
        <button type="button" aria-pressed={!showLedger} onClick={() => setParams({}, { replace: true })}>
          결제 내역
        </button>
        <button type="button" aria-pressed={showLedger} onClick={() => setParams({ tab: "use" }, { replace: true })}>
          사용 내역
        </button>
      </div>
      {showLedger ? <Ledger /> : <Payments />}
    </div>
  );
}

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
  const payments = useQuery({ queryKey: ["payments"], queryFn: () => api.payments() });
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
  const items = payments.data?.items ?? [];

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
            <li key={payment.paymentId} className="list-row">
              <div>
                <h3>{payment.orderName}</h3>
                <p className="meta">
                  {formatWon(payment.amount)} · {paymentLabel[payment.status]} ·{" "}
                  {payment.approvedAt ? formatDate(payment.approvedAt) : "승인 전"}
                </p>
              </div>
              {payment.status === "DONE" ? (
                <button className="btn" type="button" onClick={() => setTarget(payment)}>
                  미사용분 취소
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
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

function Ledger() {
  const ledger = useQuery({ queryKey: ["ledger"], queryFn: () => api.ledger(), throwOnError: pageError });
  return (
    <>
      <ErrorNote error={ledger.error} />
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
            {ledger.data?.items.map((item, index) => (
              <tr key={`${item.createdAt}-${index}`}>
                <td>{ledgerLabel[item.type]}</td>
                <td className="amount">{item.amount > 0 ? `+${item.amount}` : item.amount}</td>
                <td>{formatDate(item.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function BillingSuccessPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("결제를 확인하고 있습니다.");
  const paymentKey = params.get("paymentKey") ?? "";
  const orderId = params.get("orderId") ?? "";
  const amount = Number(params.get("amount") ?? 0);

  useEffect(() => {
    let ignore = false;
    void api
      .confirmPayment({ paymentKey, orderId, amount })
      .then(async (result) => {
        if (ignore) return;
        setMessage(`결제가 완료되었습니다. 분석 ${result.creditsAdded}회가 추가되었습니다.`);
        await queryClient.invalidateQueries({ queryKey: ["credits"] });
        await queryClient.invalidateQueries({ queryKey: ["payments"] });
      })
      .catch((error: unknown) => {
        if (ignore) return;
        if (error instanceof ApiError && error.code === "ALREADY_CONFIRMED") {
          setMessage("이미 처리된 결제입니다.");
          return;
        }
        setMessage(error instanceof ApiError ? error.message : "결제 승인에 실패했습니다.");
      });
    return () => {
      ignore = true;
    };
  }, [amount, orderId, paymentKey, queryClient]);

  return (
    <div className="narrow">
      <div className="page-head">
        <h1>결제 결과</h1>
      </div>
      <p className="card">{message}</p>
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
