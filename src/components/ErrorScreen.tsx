import { useEffect, useRef, type ReactNode } from "react";
import { drawMark } from "../motion/highlight.ts";
import { Art, type ArtName } from "./Art.tsx";

type Props = {
  art: ArtName;
  title: string;
  /** 할 수 있는 일. 첫 번째를 주 버튼으로 둔다 */
  actions: ReactNode;
  children: ReactNode;
  /** 문의할 때 알려 줄 짧은 표시(오류 번호, 추적 ID) */
  detail?: string;
};

/** 화면 전체를 쓸 수 없을 때의 안내. 없는 주소, 화면 오류, 서버 연결 실패가 함께 쓴다. */
export function ErrorScreen({ art, title, actions, children, detail }: Props) {
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const animation = mark.current ? drawMark(mark.current, 200) : null;
    return () => animation?.cancel();
  }, [title]);

  return (
    <section className="fault">
      <Art name={art} big />
      <h1>
        <span ref={mark} className="hl">
          {title}
        </span>
      </h1>
      <p className="muted">{children}</p>
      <div className="actions">{actions}</div>
      {detail ? <p className="meta">{detail}</p> : null}
    </section>
  );
}
