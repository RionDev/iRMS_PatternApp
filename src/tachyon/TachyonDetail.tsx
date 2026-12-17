import { Button } from "@common/components/Button";
import { useFeatures } from "@common/hooks/useFeatures";
import { useThemeStore } from "@common/stores/themeStore";
import { useEffect, useState, type ReactNode } from "react";
import { CloseButton } from "../components/SignatureDetail";
import { Mono, Muted } from "../components/Marks";
import { SAMPLE_APP, SAMPLE_DOWNLOAD, SAMPLE_SEARCH } from "../features";
import { fmtNum } from "../utils/format";
import { goTo } from "../utils/goTo";
import { saveBlob } from "../utils/saveBlob";
import { T_KIND_LABEL, downloadFailText, tErrorText } from "./format";
import { ReleaseTag } from "./ReleaseTag";
import { downloadTachyonSample, getSampleFile, getTachyon } from "./service";
import type { TDetail, TFileStatus, TKind } from "./types";

/** 이름 · 값 두 칸 (목업 ③) */
function Rows({ rows }: { rows: [string, ReactNode][] }) {
  const { theme } = useThemeStore();
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "150px minmax(0, 1fr)", gap: "9px 12px", margin: 0, fontSize: theme.fontSize.base }}>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt style={{ color: theme.colors.textMuted, whiteSpace: "nowrap" }}>{k}</dt>
          <dd style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, children, last }: { title: string; children: ReactNode; last?: boolean }) {
  const { theme } = useThemeStore();
  return (
    <section style={{ padding: "18px 24px", borderBottom: last ? undefined : `8px solid ${theme.colors.surfaceMuted}` }}>
      <h3 style={{ margin: "0 0 12px", fontSize: theme.fontSize.lg, fontWeight: 700 }}>{title}</h3>
      {children}
    </section>
  );
}

const pair = (a: ReactNode, b: ReactNode) => (
  <>
    {a} <Muted>·</Muted> {b}
  </>
);

function patternRows(d: TDetail): [string, ReactNode][] {
  const rows: [string, ReactNode][] = [["패턴 상태", <ReleaseTag state={d.release_state} name={d.release_name} />]];
  if (d.sub_name && (d.kind === "ppe" || d.kind === "script" || d.kind === "binary")) rows.push(["종류", d.sub_name]);
  if (d.crc && d.crc.length === 4) {
    rows.push(["CRC1 · CRC2", <Mono>{pair(d.crc[0], d.crc[1])}</Mono>], ["CRC3 · CRC4", <Mono>{pair(d.crc[2], d.crc[3])}</Mono>]);
  } else if (d.crc) {
    rows.push(["CRC", <Mono>{d.crc[0]}</Mono>]);
  }
  if (d.sha256) rows.push(["SHA256", <Mono>{d.sha256}</Mono>]);
  if (d.hash) rows.push(["패턴 MD5", <Mono>{d.hash}</Mono>]);
  if (d.pattern_size != null) rows.push(["파일 크기", fmtNum(d.pattern_size)]);
  if (d.repair_state != null) rows.push(["Repair State · Hash Flag", pair(d.repair_state, d.hash_flag ?? "-")]);
  if (d.p3e_offset != null) rows.push(["P3E 오프셋 · 크기 · CRC", <Mono>{d.p3e_offset} · {fmtNum(d.p3e_size)} · {d.p3e_crc}</Mono>]);
  if (d.cure_idx != null) rows.push(["치료 번호", d.cure_idx]);
  if (d.except_flag != null) rows.push(["예외 구분", <Mono>{d.except_flag}</Mono>]);
  rows.push(["등록일", d.register_date ?? "-"]);
  return rows;
}

function diagRows(d: TDetail): [string, ReactNode][] {
  const g = d.diag;
  const size = g.filesize ? fmtNum(g.filesize) : "0 (표시 안 함)";
  return [
    ["분류", g.category ?? <Muted>없음</Muted>],
    ["이름", g.name ?? <Muted>없음 (그 종류의 이름이 아님)</Muted>],
    ["크기 · poly", pair(size, g.poly ?? <Muted>없음</Muted>)],
  ];
}

/** 받기 버튼 상태 — 근거 샘플 없음 · 파일 확인 중 · 서버에 파일 없음 · 받을 수 있음 */
function useFileStatus(sampleId: number | null, enabled: boolean) {
  const [status, setStatus] = useState<TFileStatus | "loading" | null>(null);
  useEffect(() => {
    if (!enabled || sampleId == null) {
      setStatus(null);
      return;
    }
    let live = true;
    setStatus("loading");
    getSampleFile(sampleId).then(
      (s) => live && setStatus(s),
      // 확인 자체가 실패하면 버튼은 두고 받을 때 이유를 알린다
      () => live && setStatus({ exists: true, size: null, reason: null }),
    );
    return () => {
      live = false;
    };
  }, [sampleId, enabled]);
  return status;
}

/** tachyon 패턴 상세 — Drawer 안 (목업 ③): 패턴 · 진단명 · 근거 샘플(받기 · MD5 복사 · 샘플 앱에서 보기) · 예외 이력 */
export function TachyonDetail({ kind, id, onClose }: { kind: TKind; id: number; onClose: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const [detail, setDetail] = useState<TDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const canDownload = useFeatures(SAMPLE_APP).can(SAMPLE_DOWNLOAD);
  const canSampleSearch = useFeatures(SAMPLE_APP).can(SAMPLE_SEARCH);

  useEffect(() => {
    let live = true;
    setDetail(null);
    setError(null);
    setNotice(null);
    getTachyon(kind, id).then(
      (d) => live && setDetail(d),
      (e) => live && setError(tErrorText(e)),
    );
    return () => {
      live = false;
    };
  }, [kind, id]);

  const sample = detail?.sample ?? null;
  const file = useFileStatus(sample?.id ?? null, canDownload);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ ok: true, text: "MD5 를 복사했어요" });
    } catch {
      setNotice({ ok: false, text: "복사하지 못했어요 — 브라우저가 클립보드 쓰기를 막았어요. 값을 끌어 선택해 복사해 주세요" });
    }
  };

  const download = async () => {
    if (!sample || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const blob = await downloadTachyonSample(sample.id);
      saveBlob(blob, `${sample.md5}.zip`);
    } catch (e) {
      setNotice({ ok: false, text: downloadFailText(e) });
    } finally {
      setBusy(false);
    }
  };

  // 받기 버튼을 끌 이유 (목업 ④)
  let blocked: string | null = null;
  if (detail && !sample) blocked = "근거 샘플이 없는 패턴이에요";
  else if (file && file !== "loading" && !file.exists) {
    blocked = file.reason === "not_stored" ? "보관 서버가 달라 받을 수 없어요" : file.reason === "fetch_failed" ? null : "서버에 파일이 없어요 (오래된 샘플은 지워졌을 수 있어요)";
  }

  return (
    <div data-guide="tachyon-detail" style={{ fontSize: theme.fontSize.base }}>
      <div style={{ padding: "20px 24px", borderBottom: `1px solid ${c.border}`, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: theme.radius.sm, background: "#eff6ff", color: "#1d4ed8", fontSize: theme.fontSize.sm }}>
            {T_KIND_LABEL[kind]} {id}
          </span>
          <h2 style={{ margin: "6px 0 0", fontSize: theme.fontSize.xl, overflowWrap: "anywhere" }}>{detail ? detail.diag.diagname ?? <Muted>진단명 없음</Muted> : " "}</h2>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      {!detail && !error && <p style={{ color: c.textMuted, margin: 0, padding: "20px 24px" }}>불러오는 중...</p>}
      {error && (
        <p role="alert" style={{ color: c.danger, margin: 0, padding: "20px 24px" }}>
          {error}
        </p>
      )}
      {detail && (
        <>
          <Section title="패턴">
            <Rows rows={patternRows(detail)} />
            <h4 style={{ margin: "18px 0 10px", fontSize: theme.fontSize.base, fontWeight: 700 }}>진단명</h4>
            <Rows rows={diagRows(detail)} />
          </Section>
          <Section title="근거 샘플">
            {sample ? (
              <Rows
                rows={[
                  ["MD5", <Mono>{sample.md5}</Mono>],
                  ["파일 이름", <Mono>{sample.file_name ?? "-"}</Mono>],
                  ["크기", fmtNum(sample.file_size)],
                  ["샘플 상태", sample.state_name],
                  ["타사 진단명", sample.third_name ? `${sample.third_vendor ?? `회사 ${sample.third_idx}`} · ${sample.third_name}` : <Muted>없음</Muted>],
                  ["Locale · 등록일", pair(sample.locale_idx || "—", sample.register_date ?? "-")],
                ]}
              />
            ) : null}
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginTop: sample ? "16px" : 0 }}>
              {canDownload && (
                <Button type="button" onClick={download} disabled={!sample || busy || blocked !== null || file === "loading"}>
                  {busy ? "받는 중…" : "샘플 받기 (ZIP)"}
                </Button>
              )}
              {sample && (
                <Button type="button" variant="secondary" onClick={() => copy(sample.md5)}>
                  MD5 복사
                </Button>
              )}
              {sample && detail.in_photon && canSampleSearch && (
                <Button type="button" variant="secondary" onClick={() => goTo(`${SAMPLE_APP}/?hash=${encodeURIComponent(sample.md5)}`)}>
                  샘플 앱에서 보기
                </Button>
              )}
              {blocked && (canDownload || !sample) && <span style={{ color: c.textMuted }}>{blocked}</span>}
            </div>
            {notice && (
              <p role={notice.ok ? "status" : "alert"} style={{ margin: "10px 0 0", fontSize: theme.fontSize.sm, color: notice.ok ? c.success : c.danger }}>
                {notice.text}
              </p>
            )}
            {sample && (
              <p style={{ margin: "10px 0 0", fontSize: theme.fontSize.sm, color: c.textMuted }}>
                ZIP 비밀번호는 샘플 앱과 같아요.{detail.in_photon ? "" : " 같은 MD5 가 샘플 앱에는 없어요."}
              </p>
            )}
          </Section>
          <Section title="예외 이력" last>
            {detail.exceptions.length === 0 ? (
              <Muted>예외 이력 없음</Muted>
            ) : (
              detail.exceptions.map((e) => (
                <div key={e.id} style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "9px 0", borderBottom: `1px solid ${c.surfaceMuted}` }}>
                  <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    {e.exception_date ?? "-"} · {e.action_name} · {e.desc ?? ""}
                  </span>
                  <Muted>
                    <span style={{ whiteSpace: "nowrap" }}>{e.rule}</span>
                  </Muted>
                </div>
              ))
            )}
          </Section>
        </>
      )}
    </div>
  );
}
