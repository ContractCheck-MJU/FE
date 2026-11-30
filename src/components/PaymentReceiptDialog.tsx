import { useEffect, useId, useRef } from "react";
import type { Payment, PaymentStatus } from "../api/types.ts";
import { formatDateTime, formatWon } from "../format.ts";
import { paymentLabel } from "../labels.ts";
import { bankName } from "../payments/banks.ts";
import { Icon } from "./Icons.tsx";

type PaymentReceiptDialogProps = {
  payment: Payment | null;
  onClose: () => void;
  onCancelRequest?: (payment: Payment) => void;
};

type StatusTone = "done" | "pending" | "canceled";

function statusToneOf(status: PaymentStatus): StatusTone {
  if (status === "DONE") return "done";
  if (status === "CANCELED" || status === "FAILED") return "canceled";
  return "pending";
}

function isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/** 결제 내역을 영수증 형태로 보여 주는 네이티브 modal <dialog>. */
export function PaymentReceiptDialog({ payment, onClose, onCancelRequest }: PaymentReceiptDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = payment !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.setAttribute("closedby", "any");
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Safari 등 closedby 미지원 브라우저에서 바깥 클릭으로 닫기 폴백
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = isOutsideDialog(event, dialog);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutsideDialog(event, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const tone = payment ? statusToneOf(payment.status) : "pending";
  const methodText = payment ? (payment.method ?? (payment.virtualAccount ? "가상계좌" : null)) : null;
  const canCancel = Boolean(payment && onCancelRequest && payment.status === "DONE" && payment.method !== "가상계좌");

  return (
    <dialog
      ref={ref}
      className="receipt-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onClose();
      }}
    >
      {payment ? (
        <div className="receipt-paper">
          <header className="receipt-head">
            <div>
              <p className="receipt-brand">자취방 계약서</p>
              <h1 id={titleId} className="receipt-heading">
                결제 영수증
              </h1>
            </div>
            <button className="icon-btn" type="button" aria-label="닫기" onClick={onClose}>
              <Icon name="close" />
            </button>
          </header>

          <section className="receipt-hero">
            <span className={`receipt-status receipt-status-${tone}`}>{paymentLabel[payment.status]}</span>
            <p className={`receipt-amount ${payment.status === "CANCELED" ? "is-canceled" : ""}`}>
              {formatWon(payment.amount)}
            </p>
            <p className="receipt-item">{payment.orderName}</p>
          </section>

          <div className="receipt-tear" aria-hidden="true" />

          <dl className="receipt-rows">
            <div className="receipt-row">
              <dt>결제 번호</dt>
              <dd>#{payment.paymentId}</dd>
            </div>
            {payment.orderId ? (
              <div className="receipt-row">
                <dt>주문 번호</dt>
                <dd className="receipt-code">{payment.orderId}</dd>
              </div>
            ) : null}
            <div className="receipt-row">
              <dt>결제 상태</dt>
              <dd>{paymentLabel[payment.status]}</dd>
            </div>
            {methodText ? (
              <div className="receipt-row">
                <dt>결제 수단</dt>
                <dd>{methodText}</dd>
              </div>
            ) : null}
            <div className="receipt-row">
              <dt>승인 일시</dt>
              <dd>{payment.approvedAt ? formatDateTime(payment.approvedAt) : "승인 전"}</dd>
            </div>
          </dl>

          {payment.virtualAccount ? (
            <>
              <div className="receipt-subdivider" aria-hidden="true" />
              <div className="receipt-section">
                <p className="receipt-section-title">무통장입금 계좌</p>
                <dl className="receipt-rows">
                  <div className="receipt-row">
                    <dt>입금 은행</dt>
                    <dd>{bankName(payment.virtualAccount.bankCode)}</dd>
                  </div>
                  <div className="receipt-row">
                    <dt>계좌번호</dt>
                    <dd className="receipt-account-number">{payment.virtualAccount.accountNumber}</dd>
                  </div>
                  {payment.virtualAccount.dueDate ? (
                    <div className="receipt-row">
                      <dt>입금 기한</dt>
                      <dd>{formatDateTime(payment.virtualAccount.dueDate)}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </>
          ) : null}

          <div className="receipt-tear" aria-hidden="true" />

          <div className="receipt-total">
            <span>{payment.status === "CANCELED" ? "취소 금액" : "총 결제 금액"}</span>
            <strong>{formatWon(payment.amount)}</strong>
          </div>

          <div className="receipt-actions">
            {canCancel ? (
              <button
                className="btn btn-quiet btn-danger dialog-extra"
                type="button"
                onClick={() => onCancelRequest?.(payment)}
              >
                미사용분 취소
              </button>
            ) : null}
            <button className="btn btn-primary" type="button" autoFocus onClick={onClose}>
              닫기
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
