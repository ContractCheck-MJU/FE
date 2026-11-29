import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/index.ts";
import { Empty, ErrorNote } from "../components/Feedback.tsx";
import { pageError } from "../errors.ts";
import { formatDate } from "../format.ts";

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ["notifications"], queryFn: () => api.notifications(), throwOnError: pageError });
  const mark = useMutation({
    mutationFn: (id: number) => api.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const items = list.data?.items ?? [];

  return (
    <div className="narrow">
      <div className="page-head">
        <h1>알림</h1>
      </div>
      <ErrorNote error={list.error ?? mark.error} />
      {list.isLoading ? <p className="muted">알림을 불러오는 중입니다.</p> : null}
      {list.data && items.length === 0 ? <Empty title="알림이 없습니다" art="mail" /> : null}
      {items.length > 0 ? (
        <ul className="card list">
          {items.map((item) => (
            <li key={item.notificationId} className={item.readAt ? "list-row notice read" : "list-row notice"}>
              <i aria-hidden="true" />
              <div>
                <h3>{item.title}</h3>
                <p className="meta">
                  {item.type} · {formatDate(item.sentAt)} · {item.readAt ? "읽음" : "안 읽음"}
                </p>
              </div>
              {item.readAt ? null : (
                <button className="btn" type="button" onClick={() => mark.mutate(item.notificationId)}>
                  읽음
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
