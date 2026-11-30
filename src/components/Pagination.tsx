import { Icon } from "./Icons.tsx";

type Props = {
  /** 0부터 시작하는 현재 페이지 번호 */
  page: number;
  totalPages: number;
  onChange: (nextPage: number) => void;
};

/** 목록 하단의 페이지 이동 막대. 1페이지뿐이면 숨긴다. */
export function Pagination({ page, totalPages, onChange }: Props) {
  if (totalPages <= 1) return null;

  const windowSize = 5;
  const half = Math.floor(windowSize / 2);
  let start = Math.max(0, page - half);
  const end = Math.min(totalPages - 1, start + windowSize - 1);
  start = Math.max(0, end - windowSize + 1);

  const pages: number[] = [];
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }

  return (
    <nav className="pagination" aria-label="페이지 이동">
      <button
        className="icon-btn"
        type="button"
        aria-label="이전 페이지"
        disabled={page <= 0}
        onClick={() => onChange(page - 1)}
      >
        <Icon name="left" />
      </button>
      {pages.map((index) => (
        <button
          key={index}
          className="page-num"
          type="button"
          aria-current={index === page ? "page" : undefined}
          onClick={() => onChange(index)}
        >
          {index + 1}
        </button>
      ))}
      <button
        className="icon-btn"
        type="button"
        aria-label="다음 페이지"
        disabled={page >= totalPages - 1}
        onClick={() => onChange(page + 1)}
      >
        <Icon name="right" />
      </button>
    </nav>
  );
}
