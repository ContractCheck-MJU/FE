import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "../components/Icons.tsx";

export function TermsPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo({ top: 0 });
    }
  }, [hash]);
  return (
    <div className="wrap terms-page">
      <Link className="text-btn back-link" to="/">
        <Icon name="back" />
        홈으로
      </Link>
      <div className="page-head">
        <div>
          <h1>이용약관 및 개인정보 처리방침</h1>
          <p className="sub">시행일: 2026년 11월 30일</p>
        </div>
        <div className="actions">
          <a className="btn btn-quiet" href="#terms">
            이용약관
          </a>
          <a className="btn btn-quiet" href="#privacy">
            개인정보 처리방침
          </a>
        </div>
      </div>

      <article id="terms" className="card terms-card stack">
        <h2>서비스 이용약관</h2>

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

      <article id="privacy" className="card terms-card stack">
        <h2>개인정보 처리방침</h2>

        <section className="terms-section">
          <h3>1. 수집하는 정보</h3>
          <p>
            로그인 식별을 위한 소셜 계정 식별자 및 닉네임, 이용자가 직접 올린 계약서 파일·조항·일정 정보, 결제 승인
            확인에 필요한 주문 정보를 처리합니다.
          </p>
        </section>

        <section className="terms-section">
          <h3>2. 개인정보 보호 조치</h3>
          <p>
            계약서 본문에 포함된 이름, 연락처, 주민등록번호, 주소, 계좌번호 등 식별 정보는 위험 분석 및 쉬운말 설명
            생성 과정에 전달되기 전에 자동으로 가림 처리(마스킹)됩니다.
          </p>
        </section>

        <section className="terms-section">
          <h3>3. 보관 기간 및 삭제</h3>
          <p>
            이용자는 계약서 상세 화면에서 언제든 계약서 원본과 조항을 직접 삭제할 수 있으며, 내 정보 화면에서 회원
            탈퇴를 요청하면 관련 계정 및 서비스 이용 데이터가 지체 없이 파기됩니다(관계 법령상 보관이 필요한 결제 기록
            제외).
          </p>
        </section>
      </article>
    </div>
  );
}
