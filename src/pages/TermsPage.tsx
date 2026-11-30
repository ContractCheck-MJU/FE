import { Link, Navigate, useLocation } from "react-router-dom";
import { Icon } from "../components/Icons.tsx";

export function TermsPage() {
  const { hash } = useLocation();

  if (hash === "#privacy") {
    return <Navigate to="/privacy" replace />;
  }

  return (
    <div className="wrap terms-page">
      <Link className="text-btn back-link" to="/">
        <Icon name="back" />
        홈으로
      </Link>
      <div className="page-head">
        <div>
          <h1>서비스 이용약관</h1>
          <p className="sub">시행일: 2026년 11월 30일</p>
        </div>
        <div className="actions">
          <Link className="btn btn-quiet" to="/privacy">
            개인정보 처리방침
          </Link>
        </div>
      </div>

      <article className="card terms-card stack">
        <section className="terms-section">
          <h3>제1조 (목적)</h3>
          <p>
            이 약관은 자취방 계약서(이하 &ldquo;서비스&rdquo;)가 제공하는 주택 임대차 계약서 텍스트 추출, 조항 분석,
            쉬운말 설명 및 일정 관리 기능의 이용 조건과 절차를 정합니다.
          </p>
        </section>

        <section className="terms-section">
          <h3>제2조 (서비스 성격 및 면책)</h3>
          <p>
            서비스의 위험 판정, 쉬운말 설명, 수정 문구 제안은 계약서 이해를 돕기 위한 자동화 참고 자료이며 법률 자문이나
            법적 효력이 있는 검토가 아닙니다. 중요한 계약 체결·해지·분쟁 대응 전에는 반드시 변호사 등 전문가의 확인을
            받으시기 바랍니다.
          </p>
        </section>

        <section className="terms-section">
          <h3>제3조 (계정 및 이용권)</h3>
          <ul>
            <li>서비스는 소셜 로그인(카카오)을 통해 가입 및 이용할 수 있습니다.</li>
            <li>최초 가입 시 무료 분석 이용권 2회가 지급되며, 이용권은 위험 분석을 시작할 때 무료분부터 1회 차감됩니다.</li>
            <li>시스템 오류로 분석이 완료되지 못한 경우 차감된 이용권은 자동으로 복구됩니다.</li>
          </ul>
        </section>

        <section className="terms-section">
          <h3>제4조 (유료 결제 및 취소)</h3>
          <ul>
            <li>유료 이용권은 결제 완료 시 계정에 즉시 지급됩니다(무통장입금은 입금 확인 후 지급).</li>
            <li>카드로 결제한 미사용 이용권은 플랜 화면의 결제 내역에서 취소할 수 있습니다.</li>
            <li>이미 사용이 시작된 이용권은 취소 대상에서 제외될 수 있습니다.</li>
          </ul>
        </section>

        <section className="terms-section">
          <h3>제5조 (이용자의 의무)</h3>
          <p>
            이용자는 적법한 권한이 있는 본인의 계약서만 업로드해야 하며, 타인의 개인정보나 문서를 무단으로 올리거나
            서비스의 정상 운영을 방해하는 행위를 해서는 안 됩니다.
          </p>
        </section>
      </article>
    </div>
  );
}
