import type { Citation } from "../api/types.ts";
import { formatPercent } from "../format.ts";
import { citationLabel } from "../labels.ts";

/** 설명의 근거. 제목을 누르면 법령 조문이나 판례 본문이 펼쳐진다. */
export function CitationList({ citations }: { citations: Citation[] }) {
  return (
    <div className="clause-citations">
      <p className="eyebrow">관련 법령·판례 {citations.length}건</p>
      {citations.map((citation, index) => (
        <details key={`${citation.type}-${citation.title}-${index}`} className="citation">
          <summary>
            <span className="pill">{citationLabel[citation.type]}</span>
            <span className="citation-title">{citation.title}</span>
            {/* 법령 제목에는 조문 번호가 이미 들어 있다 */}
            {citation.ref && !citation.title.includes(citation.ref) ? (
              <span className="meta citation-ref">{citation.ref}</span>
            ) : null}
          </summary>
          <div className="citation-body">
            <p className="citation-text">{citation.text ?? "본문을 불러오지 못했습니다."}</p>
            <p className="row meta">
              {citation.score != null ? <span>검색 유사도 {formatPercent(citation.score)}</span> : null}
              {citation.url ? (
                <a href={citation.url} target="_blank" rel="noreferrer">
                  원문 보기
                </a>
              ) : null}
            </p>
          </div>
        </details>
      ))}
    </div>
  );
}
