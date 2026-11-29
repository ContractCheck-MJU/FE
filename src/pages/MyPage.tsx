import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "../api/index.ts";
import { useAuth } from "../auth/AuthProvider.tsx";
import { endSession, useLogout } from "../auth/useLogout.ts";
import { Dialog } from "../components/Dialog.tsx";
import { ErrorNote, Field } from "../components/Feedback.tsx";
import { Icon } from "../components/Icons.tsx";
import { pageError } from "../errors.ts";
import { formatDate } from "../format.ts";
import { providerLabel, roleLabel } from "../labels.ts";

export function MyPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const member = useQuery({ queryKey: ["member"], queryFn: () => api.member(), throwOnError: pageError });
  const [nickname, setNickname] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [leaving, setLeaving] = useState(false);

  const save = useMutation({
    mutationFn: () => api.updateMember(nickname || member.data?.nickname || ""),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["member"] });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
  const logout = useLogout();
  const withdraw = useMutation({
    mutationFn: () => api.withdraw(),
    onSuccess: endSession,
  });

  function onSave(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  function onWithdraw(event: FormEvent) {
    event.preventDefault();
    if (confirmText === "탈퇴") withdraw.mutate();
  }

  function closeWithdraw() {
    setLeaving(false);
    setConfirmText("");
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <div>
          <h1>내 정보</h1>
          <p className="sub">
            {user ? providerLabel[user.provider] : ""} · {user ? roleLabel[user.role] : ""}
            {member.data ? ` · ${formatDate(member.data.createdAt)} 가입` : ""}
          </p>
        </div>
      </div>
      <ErrorNote error={member.error ?? save.error ?? logout.error} />
      <form className="card stack" onSubmit={onSave}>
        <Field label="닉네임">
          <input
            value={nickname || member.data?.nickname || ""}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={50}
          />
        </Field>
        <p className="meta">이메일 {member.data?.email ?? "없음"} · 역할은 이 화면에서 바꿀 수 없습니다</p>
        {save.isSuccess ? (
          <p className="ok" role="status">
            저장했습니다
          </p>
        ) : null}
        <button className="btn btn-primary start" type="submit" disabled={save.isPending}>
          저장
        </button>
      </form>
      <div className="between">
        <button className="btn" type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>
          <Icon name="logout" />
          로그아웃
        </button>
        <button className="btn btn-quiet btn-danger" type="button" onClick={() => setLeaving(true)}>
          회원 탈퇴
        </button>
      </div>

      <Dialog open={leaving} title="회원 탈퇴" onClose={closeWithdraw}>
        <form className="stack" onSubmit={onWithdraw}>
          <p className="muted">계약서 원본과 분석 결과, 모든 로그인 세션이 삭제됩니다. 남은 유료 크레딧은 소멸합니다.</p>
          <Field label="확인을 위해 ‘탈퇴’ 입력">
            <input value={confirmText} autoComplete="off" onChange={(event) => setConfirmText(event.target.value)} />
          </Field>
          <ErrorNote error={withdraw.error} />
          <div className="dialog-actions">
            <button className="btn" type="button" onClick={closeWithdraw}>
              취소
            </button>
            <button className="btn btn-danger" type="submit" disabled={confirmText !== "탈퇴" || withdraw.isPending}>
              탈퇴
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
