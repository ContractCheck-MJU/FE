import type { DepositAccount } from "../api/types.ts";
import { formatDateTime, formatWon } from "../format.ts";
import { bankName } from "../payments/banks.ts";

/** 무통장입금 안내: 어느 계좌로, 얼마를, 언제까지 */
export function DepositAccountCard({ account, amount }: { account: DepositAccount; amount: number }) {
  return (
    <dl className="deposit">
      <dt>은행</dt>
      <dd>{bankName(account.bankCode)}</dd>
      <dt>계좌번호</dt>
      <dd className="deposit-number">{account.accountNumber}</dd>
      <dt>입금 금액</dt>
      <dd>{formatWon(amount)}</dd>
      {account.dueDate ? (
        <>
          <dt>입금 기한</dt>
          <dd>{formatDateTime(account.dueDate)}</dd>
        </>
      ) : null}
    </dl>
  );
}
