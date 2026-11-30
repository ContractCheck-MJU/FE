import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { BrowserRouter, Route, Routes, useLocation, useParams } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { ErrorScreen } from "./components/ErrorScreen.tsx";
import { Layout, RequireAuth } from "./components/Layout.tsx";
import { isErrorKind } from "./errors.ts";
import { BillingFailPage, BillingPage, BillingSuccessPage } from "./pages/BillingPage.tsx";
import { ContractListPage } from "./pages/ContractListPage.tsx";
import { ContractPage } from "./pages/ContractPage.tsx";
import { LandingPage } from "./pages/LandingPage.tsx";
import { LedgerPage } from "./pages/LedgerPage.tsx";
import { LoginPage } from "./pages/LoginPage.tsx";
import { MilestonesPage } from "./pages/MilestonesPage.tsx";
import { MyPage } from "./pages/MyPage.tsx";
import { NotificationsPage } from "./pages/NotificationsPage.tsx";
import { PrivacyPage } from "./pages/PrivacyPage.tsx";
import { TermsPage } from "./pages/TermsPage.tsx";
import { UploadPage } from "./pages/UploadPage.tsx";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

/** 화면에서 난 오류는 화면 틀째 바꿔 보여 주고, 다른 주소로 옮기면(뒤로 가기) 다시 그린다. */
function RouteBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  const client = useQueryClient();
  // 실패한 조회를 남겨 두면 그 화면으로 돌아왔을 때 다시 묻지 않고 같은 오류를 낸다.
  const forgetFailed = () =>
    client.removeQueries({ predicate: (query) => query.state.status === "error" && query.queryKey[0] !== "me" });
  return (
    <ErrorBoundary resetKey={location.key} onCatch={forgetFailed}>
      {children}
    </ErrorBoundary>
  );
}

/** 오류 화면을 미리 보는 주소(/error/500 등). 모르는 값은 404다. */
function ErrorPreview() {
  const { kind } = useParams();
  return <ErrorScreen kind={isErrorKind(kind) ? kind : "404"} />;
}

export default function App() {
  return (
    // 라우터나 로그인 확인까지 고장 나면 바깥 경계가 받는다.
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <RouteBoundary>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route element={<RequireAuth />}>
                    <Route path="/contracts" element={<ContractListPage />} />
                    <Route path="/contracts/new" element={<UploadPage />} />
                    <Route path="/contracts/:id" element={<ContractPage />} />
                    <Route path="/milestones" element={<MilestonesPage />} />
                    <Route path="/notifications" element={<NotificationsPage />} />
                    <Route path="/billing" element={<BillingPage />} />
                    <Route path="/billing/success" element={<BillingSuccessPage />} />
                    <Route path="/billing/fail" element={<BillingFailPage />} />
                    <Route path="/credits" element={<LedgerPage />} />
                    <Route path="/me" element={<MyPage />} />
                  </Route>
                </Route>
                <Route path="/error/:kind" element={<ErrorPreview />} />
                <Route path="*" element={<ErrorScreen kind="404" />} />
              </Routes>
            </RouteBoundary>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
