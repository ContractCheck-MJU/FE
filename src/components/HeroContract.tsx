import { useEffect, useRef } from "react";
import { playContract } from "../motion/highlight.ts";
import { Icon } from "./Icons.tsx";

/** 소개 화면의 예시 계약서. 값은 설명용이며 실제 분석 결과가 아니다. */
export function HeroContract() {
  const sheet = useRef<HTMLElement>(null);
  const pen = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!sheet.current || !pen.current) return;
    return playContract(sheet.current, pen.current);
  }, []);

  return (
    <article ref={sheet} className="sheet hero-sheet" aria-label="예시 계약서">
      <svg ref={pen} className="pen" viewBox="0 0 160 40" aria-hidden="true">
        <path fill="#e8bd00" d="M0 28 12 14h10v14z" />
        <path fill="#3f3a33" d="M22 11h14v20H22z" />
        <rect fill="#ffe14a" x="36" y="6" width="92" height="28" rx="4" />
        <path fill="#efca24" d="M36 24h92v6a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4z" />
        <path fill="#fff3a6" d="M40 10h84v3H40z" />
        <path fill="#1f1b16" d="M128 6h22a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8h-22z" />
        <path fill="#3f3a33" d="M134 10h18v3h-18z" />
      </svg>
      <p className="meta">예시</p>
      <p className="doc-title">주택 임대차 계약서</p>
      <div className="article">
        <h3>제1조 (계약기간)</h3>
        <p className="body">임대차 기간은 2026.03.01부터 2027.02.28까지(1년)로 한다.</p>
      </div>
      <div className="article">
        <h3>제2조 (갱신요구권)</h3>
        <p className="body">
          <span className="hl">임차인은 계약 만료 시 계약갱신요구권을 행사하지 않기로 하며, 이의를 제기하지 않는다.</span>
        </p>
        <div className="chat">
          <span className="avatar" data-arrive="0" aria-hidden="true">
            <Icon name="marker" />
          </span>
          <div className="thread">
            <p className="sender" data-arrive="0">
              서명 전에 확인할 조항
            </p>
            <p className="bubble" data-arrive="150">
              갱신요구권을 미리 포기하는 약정은 임차인에게 불리합니다
            </p>
            <div className="bubble score-bubble" data-arrive="500">
              <div className="verdict">
                <span className="risk-tag">위험</span>
                <span>종합 위험 72점</span>
              </div>
              <svg className="ring" viewBox="0 0 96 96" role="img" aria-label="100점 중 72점">
                <circle className="ring-track" cx="48" cy="48" r="40" />
                <circle
                  className="ring-value"
                  data-score
                  cx="48"
                  cy="48"
                  r="40"
                  pathLength={100}
                  strokeDasharray="72 100"
                  transform="rotate(-90 48 48)"
                />
                <text x="48" y="48">
                  72
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>
      <div className="article">
        <h3>제3조 (위약금)</h3>
        <p className="body">
          임차인이 계약을 위반하면 임대인은 <span className="hl">보증금 전액을 위약금으로 몰수</span>하고, 임차인은
          반환을 청구할 수 없다.
        </p>
      </div>
      <div className="article">
        <h3>제4조 (원상복구)</h3>
        <p className="body">퇴거 시 통상적인 사용에 따른 손모를 포함하여 도배·장판 비용은 임차인이 전부 부담한다.</p>
      </div>
    </article>
  );
}
