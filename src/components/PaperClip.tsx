/**
 * 계약서 종이 위쪽에 끼운 클립 장식.
 * 종이 뒤로 들어가는 안쪽 철사는 종이 윗변(viewBox y=16)까지만 그려 끼운 것처럼 보이게 한다.
 */
export function PaperClip() {
  return (
    <svg className="paper-clip" viewBox="0 0 20 48" aria-hidden="true" focusable="false">
      <path d="M6 14v2M14 16V9a6 6 0 0 0-12 0v28a8 8 0 0 0 16 0V14" />
    </svg>
  );
}
