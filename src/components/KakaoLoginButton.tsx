/**
 * 카카오 로그인 디자인 가이드: https://developers.kakao.com/docs/ko/kakaologin/design-guide
 * 배경 #FEE500, 심볼 #000, 라벨 #000 85%, 모서리 12px, OS 기본 글꼴. 색은 바꾸지 않는다(hover 포함).
 *
 * TODO: 심볼 경로는 직접 입력한 것이다. 가이드는 모양 변경을 금지하므로
 * 카카오 디벨로퍼스 > 도구 > 리소스 다운로드의 공식 파일로 교체해야 한다.
 *
 * 클래스 이름은 광고·SNS 차단 확장이 숨길 수 있어 btn-kakao를 쓰지 않는다.
 */
export function KakaoLoginButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="oauth-kakao" type="button" onClick={onClick}>
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d="M9 .6C4.03.6 0 3.71 0 7.55c0 2.39 1.56 4.5 3.93 5.75l-1 3.66c-.09.32.28.58.56.39l4.39-2.89c.37.04.74.06 1.12.06 4.97 0 9-3.12 9-6.97S13.97.6 9 .6" />
      </svg>
      <span>카카오 로그인</span>
    </button>
  );
}
