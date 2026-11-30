import { Component, type ErrorInfo, type ReactNode } from "react";
import { ApiError } from "../api/index.ts";
import { errorKindOf } from "../errors.ts";
import { ErrorScreen } from "./ErrorScreen.tsx";

type Props = {
  children: ReactNode;
  /** 이 값이 바뀌면(다른 화면으로 옮기면) 오류를 잊고 다시 그린다. 없으면 브라우저 기록 이동 때 다시 그린다 */
  resetKey?: string;
  onCatch?: () => void;
};

type State = { error: unknown; resetKey?: string };

/** 화면을 그리다 난 오류와 주 조회 실패를 받아 종류에 맞는 전체 오류 화면을 보여 준다. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error ?? new Error("unknown") };
  }

  static getDerivedStateFromProps(props: Props, state: State): State | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  componentDidMount() {
    window.addEventListener("popstate", this.onPopState);
  }

  componentWillUnmount() {
    window.removeEventListener("popstate", this.onPopState);
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
    this.props.onCatch?.();
  }

  private onPopState = () => {
    if (this.props.resetKey === undefined && this.state.error) this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <ErrorScreen kind={errorKindOf(error)} traceId={error instanceof ApiError ? error.traceId : undefined} />;
  }
}
