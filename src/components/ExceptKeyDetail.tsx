import { Button } from "@common/components/Button";
import { useThemeStore } from "@common/stores/themeStore";
import { useEffect, useState, type ReactNode } from "react";
import { getExceptKey } from "../services/patternService";
import type { ExceptKeyDetail as Detail, SearchRow } from "../types/pattern";
import { KIND_LABEL, errorText, fmtDateTime, fmtNum } from "../utils/format";
import { Mono, Muted, Tag } from "./Marks";
import { CloseButton, InfoList, SectionTitle, SignatureDetail, bytes, sampleRows } from "./SignatureDetail";

/** 키 값 한 줄 — IHB: 해시 · 함수 N개, MDB: 해시 · 크기 · 영역 */
function keyLine(r: Pick<SearchRow, "kind" | "hash" | "count" | "size" | "section_type">): string {
  if (r.kind === "ihb") return `${r.hash} · 함수 ${fmtNum(r.count)}개`;
  return `${r.hash} · ${bytes(r.size)} · ${r.section_type ?? "-"}`;
}

function sampleSource(d: Detail): [string, ReactNode][] {
  if (d.sample_pool === "exception") {
    if (!d.sample) return [["출처", <>예외 샘플 <Muted>(id {d.sample_id} — 샘플 표에 없음)</Muted></>]];
    return [["출처", <>예외 샘플 <Muted>(예외 · 등록 › 키 추출로 올린 샘플)</Muted></>], ...sampleRows(d.sample)];
  }
  // white = isarc-db 화이트 샘플 — 이 화면은 그 표를 읽지 않는다
  return [["출처", <>화이트 샘플 <Muted>(id {d.sample_id} — 이 화면에서는 샘플 정보를 보여 주지 않습니다)</Muted></>]];
}

/** 예외 키 부분 — 예외 키 표 한 행(등록일 · 관측 수 · 근거 샘플), 해시 · 샘플 MD5 복사 */
function ExceptKeyPart({ row }: { row: SearchRow }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const keyId = row.except_key!.id;

  useEffect(() => {
    let active = true;
    getExceptKey(row.kind, keyId)
      .then((d) => active && setDetail(d))
      .catch((e) => active && setError(errorText(e)));
    return () => {
      active = false;
    };
  }, [row.kind, keyId]);

  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ ok: true, text: `${what} 복사했습니다` });
    } catch {
      setNotice({ ok: false, text: `${what} 복사하지 못했습니다 — 브라우저가 클립보드 쓰기를 막았습니다. 값을 끌어 선택해 복사하세요` });
    }
  };

  return (
    <div style={{ padding: "20px 24px", borderBottom: row.source === "both" ? `8px solid ${c.surfaceMuted}` : undefined }}>
      <p style={{ display: "flex", alignItems: "center", gap: "8px", margin: "0 0 14px", fontSize: theme.fontSize.lg, fontWeight: 700 }}>
        <Tag tone="exc">예외 키</Tag> 예외 키 표 정보
      </p>
      {!detail && !error && <p style={{ color: c.textMuted, margin: 0 }}>불러오는 중...</p>}
      {error && (
        <p role="alert" style={{ color: c.danger, margin: 0 }}>
          {error}
        </p>
      )}
      {detail && (
        <>
          <div style={{ display: "flex", gap: "8px", marginBottom: notice ? "8px" : "20px", flexWrap: "wrap" }}>
            <Button type="button" variant="secondary" onClick={() => copy("해시를", detail.hash)}>
              해시 복사
            </Button>
            {detail.sample && (
              <Button type="button" variant="secondary" onClick={() => copy("샘플 MD5를", detail.sample!.md5)}>
                샘플 MD5 복사
              </Button>
            )}
          </div>
          {notice && (
            <p role="status" style={{ margin: "0 0 20px", fontSize: theme.fontSize.sm, color: notice.ok ? c.success : c.danger }}>
              {notice.text}
            </p>
          )}
          <InfoList
            rows={[
              ["등록일", fmtDateTime(detail.register_date)],
              ["관측 수", fmtNum(detail.seen_count)],
            ]}
          />
          <SectionTitle>근거 샘플</SectionTitle>
          {detail.sample_pool == null || detail.sample_id == null ? (
            <p style={{ margin: 0, color: c.textMuted }}>근거 샘플이 없습니다</p>
          ) : (
            <InfoList rows={sampleSource(detail)} />
          )}
        </>
      )}
    </div>
  );
}

/** 예외 키가 든 줄의 상세 — 위 "예외 키", 아래 "패턴"(같은 키의 패턴이 있을 때, 지금 패턴 상세 그대로) */
export function ExceptKeyDrawer({ row, onClose }: { row: SearchRow; onClose: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <div data-guide="pattern-detail" style={{ fontSize: theme.fontSize.base }}>
      <div style={{ padding: "20px 24px", borderBottom: `1px solid ${c.border}`, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ display: "inline-flex", gap: "6px" }}>
            <Tag>{KIND_LABEL[row.kind]}</Tag>
            <Tag tone="exc">예외 키</Tag>
          </span>
          <h2 style={{ margin: "6px 0 0", fontSize: theme.fontSize.xl, overflowWrap: "anywhere" }}>{row.source === "both" ? row.diagname : "예외 키"}</h2>
          <div style={{ marginTop: "4px", color: c.textMuted }}>
            <Mono wrap>{keyLine(row)}</Mono>
          </div>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <ExceptKeyPart row={row} />
      {row.source === "both" && row.id != null && <SignatureDetail kind={row.kind} id={row.id} part />}
    </div>
  );
}
