import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.tsx";
import { Art, SignatureArt, type ArtName } from "../components/Art.tsx";
import { HeroContract } from "../components/HeroContract.tsx";
import { drawOnView } from "../motion/highlight.ts";

const worries: { title: string; description: string; example?: string }[] = [
  {
    title: "갱신요구권 포기",
    description: "한 번 더 살겠다고 요구할 권리를 미리 내려놓게 하는 문장",
    example: "갱신요구권을 행사하지 않기로 한다",
  },
  {
    title: "위약금",
    description: "계약을 어겼을 때 물어야 하는 금액을 미리 정하는 문장",
    example: "보증금 전액을 위약금으로 몰수한다",
  },
  {
    title: "원상복구",
    description: "퇴거할 때 어디까지 고쳐야 하는지 정하는 문장",
    example: "도배·장판 비용은 임차인이 전부 부담한다",
  },
  { title: "연체이자", description: "월세가 밀렸을 때 붙는 이자와 그 뒤의 처리를 정하는 문장" },
];

const scopes: { art: ArtName; title: string; description: string }[] = [
  { art: "folder", title: "계약서 보관", description: "올린 원본을 다시 열어 봅니다" },
  { art: "clauses", title: "조항 목록", description: "긴 계약서를 조항 단위로 나눠 읽습니다" },
  { art: "calendar", title: "일정", description: "잔금, 입주, 만기 날짜와 알림을 챙깁니다" },
  { art: "tickets", title: "플랜", description: "남은 크레딧과 결제 내역을 확인합니다" },
];

const steps = [
  { title: "카카오 로그인", description: "처음이면 계정이 만들어집니다" },
  { title: "업로드", description: "PDF, JPG, PNG를 20MB까지 올립니다" },
  { title: "조항 확인", description: "나뉜 조항을 하나씩 읽습니다" },
  { title: "일정 정리", description: "날짜를 넣어 일정을 만듭니다" },
];

/* 백엔드 상품(BE V5__seed_products.sql)과 같아야 한다. 상품이 바뀌면 여기도 고친다. */
const prices = [
  { name: "무료 2회", note: "첫 로그인 때 지급", price: "0원" },
  { name: "분석 5회", note: "1회당 980원", price: "4,900원" },
  { name: "분석 20회", note: "1회당 745원", price: "14,900원" },
];

const faqs: { q: string; a: string; linkTo?: string; linkLabel?: string }[] = [
  {
    q: "어떤 파일을 올릴 수 있나요?",
    a: "PDF, JPG, PNG 파일을 20MB까지 올릴 수 있습니다. 휴대폰으로 찍은 계약서 사진도 글자를 읽어 조항 단위로 나눠 줍니다.",
  },
  {
    q: "무료로 몇 번까지 확인할 수 있나요?",
    a: "카카오 로그인으로 처음 시작하면 무료 분석 2회가 지급됩니다. 크레딧은 업로드가 아니라 위험 분석을 시작할 때 1회 차감되며, 분석이 실패하면 자동으로 복구됩니다.",
  },
  {
    q: "계약서에 적힌 개인정보는 안전하게 처리되나요?",
    a: "이름, 연락처, 주민등록번호, 주소, 계좌번호 등 민감한 정보는 분석과 쉬운말 설명에 쓰이기 전에 자동으로 가림 처리됩니다. 계약서 상세 화면에서 언제든 원본과 조항을 삭제할 수 있습니다.",
  },
  {
    q: "조항별 쉬운말 설명은 크레딧이 또 차감되나요?",
    a: "아니요. 위험 분석을 마친 계약서의 조항별 쉬운말 설명과 수정 문구 제안은 추가 크레딧 없이 확인할 수 있습니다(조항당 최대 4회).",
  },
  {
    q: "분석 결과를 법률 자문으로 사용해도 되나요?",
    a: "이 서비스는 계약서 이해를 돕기 위한 참고용 분석이며 법률 자문이 아닙니다. 중요한 계약 체결이나 분쟁 대응 전에는 반드시 변호사 등 전문가의 확인을 받으세요.",
  },
  {
    q: "결제한 크레딧은 취소할 수 있나요?",
    a: "카드 결제로 구매한 미사용 크레딧은 플랜 화면의 결제 내역에서 취소할 수 있습니다. 자세한 기준은 이용약관에서 확인하실 수 있습니다.",
    linkTo: "/terms",
    linkLabel: "이용약관 보기",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const { hash } = useLocation();
  const start = user ? "/contracts/new" : "/login";
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => (root.current ? drawOnView(root.current) : undefined), []);

  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div ref={root} className="landing">
      <section className="wrap hero">
        <div className="hero-copy">
          <h1>
            이 계약서,
            <br />
            그냥 서명해도 될까?
          </h1>
          <p className="hero-lead">월세·전세 계약서를 PDF나 사진으로 올리고, 서명 전에 조항과 일정을 확인하세요</p>
          <div className="actions">
            <Link className="btn btn-primary btn-lg" to={start}>
              계약서 업로드
            </Link>
            <a className="btn btn-lg" href="#how">
              이용절차 보기
            </a>
          </div>
        </div>
        <HeroContract />
      </section>

      <section className="band">
        <div className="wrap band-split">
          <h2>
            계약서에서
            <br />
            자주 보는 조항
          </h2>
          <ul className="worries">
            {worries.map((worry) => (
              <li key={worry.title}>
                <h3>{worry.title}</h3>
                <p>{worry.description}</p>
                {worry.example ? (
                  <q>
                    <span className="hl" data-mark>
                      {worry.example}
                    </span>
                  </q>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="wrap band-split">
          <h2>
            계약서만 올리면
            <br />
            모두 정리돼요
          </h2>
          <ul className="scopes">
            {scopes.map((scope) => (
              <li key={scope.title}>
                <Art name={scope.art} />
                <div className="scope-text">
                  <h3>{scope.title}</h3>
                  <p>{scope.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band" id="how">
        <div className="wrap">
          <h2>이용절차</h2>
          <p className="band-sub">간편하게 이용하세요</p>
          <ol className="flow" data-flow>
            {steps.map((step, index) => (
              <li key={step.title}>
                <span aria-hidden="true">{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band" id="price">
        <div className="wrap band-split">
          <div>
            <h2>플랜</h2>
            <p className="band-sub">무료체험 후 결정하세요</p>
          </div>
          <div>
            <ul className="prices">
              {prices.map((item) => (
                <li key={item.name}>
                  <div>
                    <h3>{item.name}</h3>
                    <p className="meta">{item.note}</p>
                  </div>
                  <strong>{item.price}</strong>
                </li>
              ))}
            </ul>
            <Link className="btn" to={user ? "/billing" : "/login"}>
              플랜 확인
            </Link>
          </div>
        </div>
      </section>

      <section className="band" id="faq">
        <div className="wrap band-split">
          <div>
            <h2>자주 묻는 질문</h2>
            <p className="band-sub">사용 전에 궁금한 점을 모았어요</p>
          </div>
          <div className="faq-list">
            {faqs.map((item) => (
              <details key={item.q} className="faq-item" name="landing-faq">
                <summary>{item.q}</summary>
                <div className="faq-answer">
                  <p>{item.a}</p>
                  {item.linkTo && item.linkLabel ? (
                    <Link className="text-btn faq-link" to={item.linkTo}>
                      {item.linkLabel}
                    </Link>
                  ) : null}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap closing">
          <div className="closing-say">
            <SignatureArt />
            <h2>
              계약 전,{" "}
              <span className="hl" data-mark>
                조항부터
              </span>{" "}
              확인해 보세요
            </h2>
          </div>
          <Link className="btn btn-primary btn-lg" to={start}>
            {user ? "계약서 업로드" : "로그인하고 업로드"}
          </Link>
        </div>
      </section>
    </div>
  );
}
