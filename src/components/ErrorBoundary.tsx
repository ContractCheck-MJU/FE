import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorScreen } from "./ErrorScreen.tsx";

type Props = {
  children: ReactNode;
  /** 이 값이 바뀌면(다른 화면으로 옮기면) 오류를 잊고 다시 그린다 */
  resetKey?: string;
};

type State = { failed: boolean; resetKey?: string };

/** 화면을 그리다 난 오류를 받아 빈 화면 대신 안내를 보여 준다. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): State | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    // 라우터까지 고장 났을 수 있어 첫 화면은 일반 링크로 새로 불러온다.
    return (
      <ErrorScreen
        art="torn"
        title="화면을 표시하지 못했습니다"
        actions={
          <>
            <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
              새로고침
            </button>
            <a className="btn" href="/">
              첫 화면으로
            </a>
          </>
        }
      >
        일시적인 문제일 수 있습니다. 새로고침해도 같으면 잠시 뒤 다시 시도해 주세요.
      </ErrorScreen>
    );
  }
}
