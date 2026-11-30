import { tossClientKey } from "../api/config.ts";
import type { Order, PaymentMethod } from "../api/types.ts";

export function canUseToss() {
  return Boolean(tossClientKey);
}

export async function requestTossPayment(order: Order, method: PaymentMethod) {
  if (!tossClientKey) return;
  // 결제할 때만 내려받는다. @vite-ignore를 붙이면 번들에서 빠져 브라우저가 패키지를 찾지 못한다.
  const { loadTossPayments } = await import("@tosspayments/tosspayments-sdk");
  const tossPayments = await loadTossPayments(tossClientKey);
  const payment = tossPayments.payment({ customerKey: order.customerKey });
  const origin = window.location.origin;
  const request = {
    amount: { currency: "KRW", value: order.amount },
    orderId: order.orderId,
    orderName: order.orderName,
    successUrl: `${origin}/billing/success`,
    failUrl: `${origin}/billing/fail`,
  };
  if (method === "VIRTUAL_ACCOUNT") {
    // 계좌를 발급받고 하루 안에 입금한다.
    await payment.requestPayment({ ...request, method: "VIRTUAL_ACCOUNT", virtualAccount: { validHours: 24 } });
  } else {
    await payment.requestPayment({ ...request, method: "CARD" });
  }
}
