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
  view: "compare",
  playing: null,
});

export function useReplacements(contractId: number) {
  const [state, setState] = useState<State>(() => load(contractId));
  if (state.contractId !== contractId && Number.isInteger(contractId)) setState(load(contractId));

  const replace = useCallback((clauseId: number, text: string) => {
    setState((prev) => {
      const items = { ...prev.items, [clauseId]: text };
      rememberReplacements(prev.contractId, items);
      return { ...prev, items, view: "compare", playing: clauseId };
    });
  }, []);

  const restore = useCallback((clauseId: number) => {
    setState((prev) => {
      const items = { ...prev.items };
      delete items[clauseId];
      rememberReplacements(prev.contractId, items);
      return { ...prev, items, playing: null };
    });
  }, []);

  const setView = useCallback((view: CompareView) => {
    setState((prev) => ({ ...prev, view, playing: null }));
  }, []);

  const finishPlaying = useCallback(() => {
    setState((prev) => ({ ...prev, playing: null }));
  }, []);

  return { items: state.items, view: state.view, playing: state.playing, replace, restore, setView, finishPlaying };
}
