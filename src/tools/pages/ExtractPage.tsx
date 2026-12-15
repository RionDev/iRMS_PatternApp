import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { useFeatures } from "@common/hooks/useFeatures";
import { useAuthStore } from "@common/stores/authStore";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { Mono } from "../../components/Marks";
import { PageShell } from "../../components/PageShell";
import { PATTERN_APP, PatternFeature } from "../../features";
import { errorText } from "../../utils/format";
import { ExceptDialog } from "../components/ExceptDialog";
import { KeyStateBadge, Pill } from "../components/Marks";
import { RegisterDialog } from "../components/RegisterDialog";
import { Button, Caption, Card, DangerButton, ErrorLine, useTableStyles } from "../components/ui";
import { useJob } from "../hooks/useJob";
import { createJob, deleteJob, listJobs, type UploadProgress } from "../services/toolsService";
import type { JobFile, JobSummary, OperationState } from "../types";
import { EXTRACT_GUIDE } from "../utils/guide";
import {
  KIND_LABEL,
  TREE_FILTERS,
  allRefKeys,
  extracting,
  fmtSize,
  jobCounts,
  keepExisting,
  keyValue,
  pickedNodes,
  refKey,
  treeRows,
  type TreeFilter,
} from "../utils/tree";

const MAX_FILE_MB = 200;

function fileNote(f: JobFile): string {
  if (f.status === "queued") return "대기 중…";
  if (f.status === "running") return "추출 중…";
  if (f.status === "fail") return `실패${f.message ? `: ${f.message}` : ""}`;
  return "키 없음";
}

function jobLabel(j: JobSummary): string {
  const d = new Date(j.created_at);
  const p = (n: number) => String(n).padStart(2, "0");
  const when = Number.isNaN(d.getTime()) ? j.created_at : `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  const op = j.operation;
  const opText = op ? ` · ${op.type === "except" ? "예외" : "등록"} ${({ running: "진행 중", stopped: "멈춤", done: "끝", interrupted: "중단됨" } as Record<OperationState, string>)[op.state]}` : "";
  const prog = j.progress.done < j.progress.total ? ` · 추출 ${j.progress.done}/${j.progress.total}` : "";
  return `${when} · 파일 ${j.file_count}${prog}${opText}`;
}

/** 키 추출 — 파일을 올려 키를 뽑고, 고른 키를 예외 · 등록한다 (photon-tool 추출 탭) */
export function ExtractPage() {
  const { can, loaded } = useFeatures(PATTERN_APP);
  const canExcept = can(PatternFeature.EXCEPT);
  const canRegister = can(PatternFeature.REGISTER);
  const allowed = canExcept || canRegister;
  return (
    <PageShell title="키 추출" guide={allowed ? EXTRACT_GUIDE : undefined}>
      {!loaded ? null : allowed ? <Extract canExcept={canExcept} canRegister={canRegister} /> : <AppCenterMessage>패턴 예외 · 등록 권한이 없습니다</AppCenterMessage>}
    </PageShell>
  );
}

function Extract({ canExcept, canRegister }: { canExcept: boolean; canRegister: boolean }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const user = useAuthStore((s) => s.user);
  const actor = user?.name || user?.id || "";
  const [params, setParams] = useSearchParams();
  const jobId = params.get("job");
  const { job, error: jobError, gone, refresh } = useJob(jobId);

  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [root, setRoot] = useState(false);
  const [upload, setUpload] = useState<UploadProgress | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [filter, setFilter] = useState<TreeFilter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<"except" | "register" | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadJobs = useCallback(() => {
    listJobs()
      .then(setJobs)
      .catch(() => undefined);
  }, []);
  useEffect(loadJobs, [loadJobs]);

  const openJob = useCallback(
    (id: string | null) => {
      const p = new URLSearchParams(params);
      if (id) p.set("job", id);
      else p.delete("job");
      setParams(p);
    },
    [params, setParams],
  );

  // 작업이 바뀌면 고른 키를 비우고, 같은 작업을 다시 읽으면 없어진 키만 뺀다
  useEffect(() => {
    setSelected(new Set());
    setDialog(null);
    setConfirmClear(false);
  }, [jobId]);
  useEffect(() => {
    if (job) setSelected((s) => (s.size ? keepExisting(job, s) : s));
  }, [job]);

  // 예외 · 등록이 끝나거나 멈추면 끝까지 반영한 줄의 키는 고르기에서 뺀다 (photon-tool 과 같음)
  const prevOp = useRef<string | undefined>(undefined);
  useEffect(() => {
    const op = job?.operation;
    const was = prevOp.current;
    prevOp.current = op?.state;
    if (was === "running" && op && op.state !== "running") {
      const done = new Set(op.rows.filter((r) => r.done).flatMap((r) => r.keys.map((key_id) => refKey({ file: r.file, node: r.node, key_id }))));
      if (done.size) setSelected((s) => new Set([...s].filter((k) => !done.has(k))));
      loadJobs();
    }
  }, [job?.operation, loadJobs]);

  // 추출이 끝나면 내 작업 목록의 진행 글자도 새로 받는다
  const isExtracting = extracting(job);
  const wasExtracting = useRef(false);
  useEffect(() => {
    if (wasExtracting.current && !isExtracting) loadJobs();
    wasExtracting.current = isExtracting;
  }, [isExtracting, loadJobs]);

  const counts = jobCounts(job);
  const rows = useMemo(() => treeRows(job, filter, selected), [job, filter, selected]);
  const allKeys = useMemo(() => allRefKeys(job), [job]);
  const picked = useMemo(() => pickedNodes(job, selected), [job, selected]);
  const headRef = useRef<HTMLInputElement>(null);
  const allPicked = allKeys.length > 0 && allKeys.every((k) => selected.has(k));
  const somePicked = selected.size > 0 && !allPicked;
  useEffect(() => {
    if (headRef.current) headRef.current.indeterminate = somePicked;
  }, [somePicked]);

  const toggle = (k: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const addFiles = (list: FileList | null) => {
    // 지금 배열로 옮긴다 — 입력 칸을 비우면 브라우저가 FileList 를 비운다
    const picked = list ? Array.from(list) : [];
    if (!picked.length) return;
    setFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}`));
      return [...prev, ...picked.filter((f) => !seen.has(`${f.name}:${f.size}`))];
    });
    setActionError(null);
  };

  const extract = async () => {
    if (!files.length) {
      setActionError("파일을 고르세요");
      inputRef.current?.click();
      return;
    }
    const big = files.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
    if (big) {
      setActionError(`파일 하나는 ${MAX_FILE_MB} MB 까지 올릴 수 있습니다: ${big.name}`);
      return;
    }
    setActionError(null);
    const total = files.reduce((s, f) => s + f.size, 0);
    setUpload({ loaded: 0, total });
    try {
      const id = await createJob(files, root, setUpload);
      setFiles([]);
      openJob(id);
      loadJobs();
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setUpload(null);
    }
  };

  const clearJob = async () => {
    if (!jobId) {
      setFiles([]);
      return;
    }
    if (selected.size && !confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    try {
      await deleteJob(jobId);
      setFiles([]);
      openJob(null);
      loadJobs();
    } catch (e) {
      setActionError(errorText(e));
    }
  };

  const pct = upload ? (upload.total ? Math.round((upload.loaded / upload.total) * 100) : 0) : counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const progressText = upload
    ? `올리는 중 ${pct}% (${fmtSize(upload.loaded)} / ${fmtSize(upload.total)})`
    : job
      ? `${counts.done} / ${counts.total} 파일 · 노드 ${counts.nodes} · 키 ${counts.keys} · 경고 ${counts.warn} · 실패 ${counts.fail}`
      : jobId && !gone
        ? "불러오는 중…"
        : "파일을 올리면 여기에 진행이 보입니다";

  const muted: CSSProperties = { color: c.textMuted, fontSize: theme.fontSize.sm };
  const selectStyle: CSSProperties = {
    font: "inherit",
    fontSize: theme.fontSize.base,
    border: `1px solid ${c.border}`,
    background: c.surface,
    color: c.text,
    padding: "7px 10px",
    borderRadius: "6px",
    minHeight: "34px",
  };
  const { table, th, td } = useTableStyles();
  const n = selected.size;
  // 멈췄거나 도는 예외 · 등록이 있으면 고른 키가 없어도 창을 열어 이어 본다
  const open = (t: "except" | "register") => !!job && (n > 0 || (job.operation?.type === t && job.operation.state !== "done"));

  return (
    <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
      <Card>
        <div style={{ display: "flex", gap: "10px", alignItems: "stretch", flexWrap: "wrap" }}>
          <label
            data-guide="tools-upload"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              addFiles(e.dataTransfer.files);
            }}
            style={{
              flex: 1,
              minWidth: "280px",
              border: `2px dashed ${dragOver ? c.primary : c.border}`,
              borderRadius: theme.radius.md,
              padding: "22px",
              textAlign: "center",
              color: c.textMuted,
              cursor: "pointer",
              background: dragOver ? `color-mix(in srgb, ${c.primary} 8%, transparent)` : undefined,
            }}
          >
            <input ref={inputRef} type="file" multiple aria-label="올릴 파일" style={{ display: "none" }} onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
            {files.length ? (
              <>
                <b style={{ color: c.text }}>
                  파일 {files.length}개 · {fmtSize(files.reduce((s, f) => s + f.size, 0))}
                </b>
                <br />
                <span style={muted}>
                  {files.slice(0, 5).map((f) => f.name).join(", ")}
                  {files.length > 5 ? ` 외 ${files.length - 5}개` : ""} — 더 놓으면 함께 올립니다
                </span>
              </>
            ) : (
              <>
                <b style={{ color: c.text }}>파일을 끌어다 놓거나 눌러서 고르세요</b>
                <br />
                <span style={muted}>여러 개 가능 · 파일당 최대 {MAX_FILE_MB} MB · 압축(SFX · 인스톨러 · MSI · CAB)과 팩(UPX 등)은 한 단계 풀어서 봅니다</span>
              </>
            )}
          </label>
          <div style={{ display: "grid", gap: "8px", alignContent: "center" }}>
            <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", fontSize: theme.fontSize.base, color: c.text }}>
              <input type="checkbox" checked={root} onChange={(e) => setRoot(e.target.checked)} />
              원본도 추출(아카이브 · 팩)
            </label>
            <Button onClick={extract} disabled={!!upload}>
              추출
            </Button>
            <div data-guide="tools-jobs">
              <select aria-label="내 작업" style={{ ...selectStyle, width: "100%" }} value={jobId ?? ""} onChange={(e) => openJob(e.target.value || null)}>
                <option value="">{jobs.length ? `내 작업 ${jobs.length}개 — 골라 열기` : "열린 작업 없음"}</option>
                {jobs.map((j) => (
                  <option key={j.job_id} value={j.job_id}>
                    {jobLabel(j)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <ErrorLine>{actionError}</ErrorLine>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", marginTop: "12px" }}>
          <div data-guide="tools-progress" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ height: "8px", width: "220px", background: `color-mix(in srgb, ${c.primary} 14%, transparent)`, borderRadius: "4px", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${pct}%`, background: c.primary, transition: "width .2s" }} />
            </div>
            <span style={muted}>{progressText}</span>
          </div>
          <span style={{ flex: 1 }} />
          <div data-guide="tools-filter" style={{ display: "flex", gap: "10px" }}>
            <select aria-label="거르기" style={selectStyle} value={filter} onChange={(e) => setFilter(e.target.value as TreeFilter)}>
              {TREE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <Button variant="secondary" onClick={clearJob} disabled={!jobId && !files.length}>
              {confirmClear ? `고른 키 ${n}개 버리고 비우기` : "비우기"}
            </Button>
          </div>
          {canExcept && (
            <span data-guide="tools-except">
              <DangerButton disabled={!open("except")} onClick={() => setDialog("except")}>
                예외… ({n})
              </DangerButton>
            </span>
          )}
          {canRegister && (
            <span data-guide="tools-register">
              <Button disabled={!open("register")} onClick={() => setDialog("register")}>
                등록… ({n})
              </Button>
            </span>
          )}
        </div>
      </Card>

      <Card guide="tools-tree">
        <ErrorLine>{gone ? "작업이 없습니다. 24시간이 지나 지워졌거나 다른 사람의 작업입니다" : jobError}</ErrorLine>
        <div style={{ overflowX: "auto" }}>
          <table style={table}>
            <thead>
              <tr>
                <th style={{ ...th, width: "28px" }}>
                  <input ref={headRef} type="checkbox" aria-label="전부 고르기" checked={allPicked} disabled={!allKeys.length} onChange={() => setSelected(allPicked ? new Set() : new Set(allKeys))} />
                </th>
                <th style={th}>파일 · 노드</th>
                <th style={th}>형식</th>
                <th style={th}>크기</th>
                <th style={th}>키</th>
                <th style={th}>값</th>
                <th style={th}>DB 상태</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const label = r.node?.label ?? r.file.name;
                const k = r.key && r.node ? refKey({ file: r.file.seq, node: r.node.id, key_id: r.key.key_id }) : null;
                const issue = r.first && r.depth === 0 && (r.file.status === "warn" || r.file.status === "fail");
                return (
                  <tr key={r.id}>
                    <td style={td}>{k && <input type="checkbox" aria-label={`${label} ${KIND_LABEL[r.key!.kind]} 고르기`} checked={selected.has(k)} onChange={() => toggle(k)} />}</td>
                    <td style={{ ...td, paddingLeft: `${8 + r.depth * 18}px` }}>
                      {r.first && (
                        <span style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}>
                          {r.depth > 0 ? `└ ${label}` : label}
                          {issue && (
                            <Pill tone={r.file.status === "fail" ? "red" : "amber"} title={r.file.message}>
                              {r.file.status === "fail" ? "실패" : "경고"}
                            </Pill>
                          )}
                        </span>
                      )}
                    </td>
                    <td style={td}>{r.first && r.node?.format}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{r.first && fmtSize(r.node?.size ?? r.file.size)}</td>
                    {r.key ? (
                      <>
                        <td style={td}>{KIND_LABEL[r.key.kind]}</td>
                        <td style={{ ...td, wordBreak: "break-all" }}>
                          <Mono>{keyValue(r.key)}</Mono>
                        </td>
                        <td style={td}>
                          <KeyStateBadge state={r.key.db.state} diagname={r.key.db.diagname} />
                        </td>
                      </>
                    ) : (
                      <td colSpan={3} style={{ ...td, ...muted, color: r.file.status === "fail" ? c.danger : c.textMuted }}>
                        {r.node ? "키 없음" : fileNote(r.file)}
                      </td>
                    )}
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={7} style={{ ...td, ...muted, textAlign: "center", padding: "28px" }}>
                    {job ? "거른 결과가 없습니다" : "올린 파일의 키가 여기에 보입니다"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Caption>업로드한 파일과 풀린 항목은 이 작업을 비우거나 24시간이 지나면 지웁니다. 서버는 해시를 받지 않고 이 표의 줄 번호로만 예외 · 등록합니다.</Caption>
      </Card>

      {dialog === "except" && job && <ExceptDialog job={job} picked={picked} actor={actor} onClose={() => setDialog(null)} onChanged={refresh} />}
      {dialog === "register" && job && <RegisterDialog job={job} picked={picked} actor={actor} onClose={() => setDialog(null)} onChanged={refresh} />}
    </div>
  );
}
