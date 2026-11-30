import { useCallback, useState } from "react";
import { recallReplacements, rememberReplacements, type CompareView, type Replacements } from "./replacement.ts";

type State = {
  contractId: number;
  items: Replacements;
  view: CompareView;
  /** 방금 바꿔서 움직임을 보여 줄 조항 */
  playing: number | null;
};

const load = (contractId: number): State => ({
  contractId,
  items: recallReplacements(contractId),
  view: "revised",
  playing: null,
});

export function useReplacements(contractId: number) {
  const [state, setState] = useState<State>(() => load(contractId));
  if (state.contractId !== contractId && Number.isInteger(contractId)) setState(load(contractId));

  const replace = useCallback((clauseId: number, text: string) => {
    setState((prev) => {
      const items = { ...prev.items, [clauseId]: text };
      rememberReplacements(prev.contractId, items);
      return { ...prev, items, view: "revised", playing: clauseId };
    });
  }, []);

  /**
   * 여러 조항을 한 번에 바꾼다. 화면이 조항마다 옮겨 다니지 않도록 움직임은 보여 주지 않는다.
   * 문구를 불러오는 사이에 다른 계약서로 옮겼으면 아무것도 하지 않는다.
   */
  const replaceMany = useCallback((contractId: number, texts: Replacements) => {
    setState((prev) => {
      if (prev.contractId !== contractId || Object.keys(texts).length === 0) return prev;
      const items = { ...prev.items, ...texts };
      rememberReplacements(prev.contractId, items);
      return { ...prev, items, view: "revised", playing: null };
    });
  }, []);

  const restoreAll = useCallback(() => {
    setState((prev) => {
      rememberReplacements(prev.contractId, {});
      return { ...prev, items: {}, playing: null };
    });
  }, []);

  const setView = useCallback((view: CompareView) => {
    setState((prev) => ({ ...prev, view, playing: null }));
  }, []);

  const finishPlaying = useCallback(() => {
    setState((prev) => ({ ...prev, playing: null }));
  }, []);

  const { items, view, playing } = state;
  return { items, view, playing, replace, replaceMany, restoreAll, setView, finishPlaying };
}
