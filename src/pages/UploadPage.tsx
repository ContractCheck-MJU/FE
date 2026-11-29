import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/index.ts";
import type { ContractType } from "../api/types.ts";
import { Art } from "../components/Art.tsx";
import { ErrorNote, Field } from "../components/Feedback.tsx";
import { ProcessSteps } from "../components/ProcessSteps.tsx";
import { contractTypeLabel } from "../labels.ts";
import { drawMark } from "../motion/highlight.ts";

const contractTypes: ContractType[] = ["MONTHLY", "JEONSE"];

/** 백엔드의 제목 길이 제한(ContractService.MAX_TITLE_LENGTH) */
const MAX_TITLE_LENGTH = 200;

/** 파일 이름에서 확장자를 뗀 제목. macOS 파일 이름은 한글 자모가 분리돼 올 수 있어 NFC로 합친다. */
function titleFromFile(file: File) {
  return file.name
    .normalize("NFC")
    .replace(/\.(pdf|jpe?g|png)$/i, "")
    .trim()
    .slice(0, MAX_TITLE_LENGTH);
}

function localFileError(file: File | null) {
  if (!file) return "파일을 선택해 주세요.";
  const name = file.name.toLowerCase();
  const ok =
    file.type === "application/pdf" ||
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    name.endsWith(".pdf") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png");
  if (!ok) return "PDF, JPG, PNG 파일만 올릴 수 있습니다.";
  if (file.size > 20 * 1024 * 1024) return "파일은 20MB 이하만 올릴 수 있습니다.";
  return null;
}

export function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => api.credits() });
  const [title, setTitle] = useState("");
  const [filledTitle, setFilledTitle] = useState("");
  const [contractType, setContractType] = useState<ContractType>("MONTHLY");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileName = useRef<HTMLSpanElement>(null);
  const remaining = (credits.data?.freeRemaining ?? 0) + (credits.data?.paidRemaining ?? 0);
  const accepted = file !== null && localFileError(file) === null;

  // 올릴 수 있는 파일을 고르면 이름에 형광펜을 긋는다.
  useEffect(() => {
    const animation = accepted && fileName.current ? drawMark(fileName.current) : null;
    return () => animation?.cancel();
  }, [file, accepted]);

  const upload = useMutation({
    mutationFn: () =>
      api.createContract({ file: file as File, title, contractType }, (ratio) => setProgress(ratio)),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      navigate(`/contracts/${result.contractId}`);
    },
  });

  function choose(next: File | null) {
    setFile(next);
    setLocalError(null);
    if (!next || localFileError(next)) return;
    // 직접 고쳐 쓴 제목은 지키고, 비어 있거나 자동으로 채운 그대로일 때만 새 파일 이름으로 바꾼다.
    if (title.trim() && title !== filledTitle) return;
    const suggested = titleFromFile(next);
    setTitle(suggested);
    setFilledTitle(suggested);
  }

  function onDrag(event: DragEvent) {
    event.preventDefault();
    setDragging(true);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0] ?? null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const message = localFileError(file);
    if (!title.trim()) {
      setLocalError("제목을 입력해 주세요.");
      return;
    }
    if (message) {
      setLocalError(message);
      return;
    }
    setLocalError(null);
    upload.mutate();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>계약서 업로드</h1>
          <p className="sub">{credits.data ? `${remaining}회 남음` : "남은 크레딧을 확인하고 있습니다."}</p>
        </div>
      </div>
      {remaining === 0 && credits.data ? (
        <p className="note">
          남은 크레딧이 없습니다. <Link to="/billing">플랜을 먼저 확인해 주세요.</Link>
        </p>
      ) : null}
      <ErrorNote error={credits.error} />
      {upload.isPending ? <ProcessSteps status="UPLOADING" /> : null}
      <form className="upload" onSubmit={onSubmit}>
        <label
          className={dragging ? "drop dragging" : "drop"}
          onDragEnter={onDrag}
          onDragOver={onDrag}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
          />
          <Art name="upload" big />
          <strong>
            <span ref={fileName} className={accepted ? "hl" : undefined}>
              {file?.name ?? "파일 선택"}
            </span>
          </strong>
          <span className="meta">
            끌어다 놓아도 됩니다
            <br />
            PDF, JPG, PNG · 20MB 이하
          </span>
        </label>
        <div className="stack upload-fields">
          <Field label="제목">
            <input
              value={title}
              maxLength={MAX_TITLE_LENGTH}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="파일을 고르면 파일 이름으로 채워집니다"
            />
          </Field>
          <div className="field">
            <span>계약 유형</span>
            <div className="segmented" role="group" aria-label="계약 유형">
              {contractTypes.map((type) => (
                <button key={type} type="button" aria-pressed={contractType === type} onClick={() => setContractType(type)}>
                  {contractTypeLabel[type]}
                </button>
              ))}
            </div>
          </div>
          <p className="note">올리면 계약서를 조항으로 나눕니다. 위험 분석은 조항을 확인한 뒤 계약서 화면에서 시작합니다.</p>
          {localError ? (
            <p className="error" role="alert">
              {localError}
            </p>
          ) : null}
          <ErrorNote error={upload.error} />
          {progress != null ? (
            <div className="bar" role="progressbar" aria-label="업로드 진행률" aria-valuenow={Math.round(progress * 100)}>
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          ) : null}
          <button className="btn btn-primary btn-lg" type="submit" disabled={upload.isPending || remaining === 0}>
            {upload.isPending ? "업로드 중…" : "업로드"}
          </button>
        </div>
      </form>
    </>
  );
}
