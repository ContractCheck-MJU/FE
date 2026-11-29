import type { ReactNode } from "react";
import { ApiError, errorText } from "../api/index.ts";
import { Art, type ArtName } from "./Art.tsx";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  const trace = error instanceof ApiError ? error.traceId : undefined;
  return (
    <p className="error" role="alert">
      {errorText(error)}
      {trace ? <span className="muted"> · {trace}</span> : null}
    </p>
  );
}

type EmptyProps = {
  title: string;
  art?: ArtName;
  action?: ReactNode;
  children?: ReactNode;
};

export function Empty({ title, art, action, children }: EmptyProps) {
  return (
    <div className="card empty">
      {art ? <Art name={art} big /> : null}
      <h2>{title}</h2>
      {children ? <p className="muted">{children}</p> : null}
      {action}
    </div>
  );
}
