import { Link } from "react-router-dom";
import { Icon } from "../components/Icons.tsx";

export function PrivacyPage() {
  return (
    <div className="wrap terms-page">
      <Link className="text-btn back-link" to="/">
        <Icon name="back" />
        홈으로
      </Link>
      <div className="page-head">
        <div>
          <h1>개인정보 처리방침</h1>
          <p className="sub">시행일: 2026년 11월 30일</p>
        </div>
        <div className="actions">
          <Link className="btn btn-quiet" to="/terms">
            서비스 이용약관
          </Link>
        </div>
      </div>

      <article className="card terms-card stack">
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
