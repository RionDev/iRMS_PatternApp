import { Button } from "@common/components/Button";
import { useFeatures } from "@common/hooks/useFeatures";
import { useThemeStore } from "@common/stores/themeStore";
import { useEffect, useState, type ReactNode } from "react";
import { SAMPLE_APP, SAMPLE_SEARCH } from "../features";
import { getSignature } from "../services/patternService";
import type { Kind, SampleRef, SignatureDetail as Detail } from "../types/pattern";
import { KIND_LABEL, errorText, fmtDate, fmtDateTime, fmtNum, rangeLabel } from "../utils/format";
import { Badge, Mono, Muted, Tag, YesNo } from "./Marks";

/** 왼쪽 이름 · 오른쪽 값 두 칸 목록 */
export function InfoList({ rows }: { rows: [string, ReactNode][] }) {
  const { theme } = useThemeStore();
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "148px minmax(0, 1fr)", gap: "10px 12px", margin: "0 0 20px", fontSize: theme.fontSize.base }}>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt style={{ color: theme.colors.textMuted, whiteSpace: "nowrap" }}>{k}</dt>
          <dd style={{ margin: 0, minWidth: 0 }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const { theme } = useThemeStore();
  return <p style={{ fontSize: theme.fontSize.lg, fontWeight: 700, margin: "0 0 10px" }}>{children}</p>;
}

export const bytes = (n: number | null) => (n == null ? "-" : `${fmtNum(n)} B`);

/** 새 창 표시 아이콘 (샘플 앱에서 보기) */
function ExternalIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ marginLeft: "6px", verticalAlign: "-2px" }}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export function sampleRows(s: SampleRef): [string, ReactNode][] {
  return [
    ["MD5", <Mono wrap>{s.md5}</Mono>],
    ["SHA256", s.sha256 ? <Mono wrap>{s.sha256}</Mono> : <Muted>없음</Muted>],
    ["크기", bytes(s.file_size)],
  ];
}

function mainRows(d: Detail): [string, ReactNode][] {
  const rows: [string, ReactNode][] = [
    ["종류", <Tag>{KIND_LABEL[d.kind]}</Tag>],
    ["진단명", d.diagname],
    ["카테고리 · 패밀리 · 변종", `${d.category} · ${d.family} · ${d.poly}`],
  ];
  if (d.kind === "hdb") rows.push(["MD5", <Mono wrap>{d.hash}</Mono>], ["크기", bytes(d.size)]);
  if (d.kind === "hsb") rows.push(["SHA256", <Mono wrap>{d.hash}</Mono>], ["크기", bytes(d.size)]);
  if (d.kind === "ihb") rows.push(["import 해시", <Mono wrap>{d.hash}</Mono>], ["함수 개수", fmtNum(d.count)]);
  if (d.kind === "mdb") rows.push(["섹션 해시", <Mono wrap>{d.hash}</Mono>], ["크기", bytes(d.size)], ["영역", d.section_type ?? "-"]);
  if (d.kind === "ldb") {
    rows.push(
      ["클러스터", `${d.cluster_id ?? "-"} · 멤버 ${fmtNum(d.member_count)}개`],
      ["대표 샘플", d.representative_sample ? <Mono wrap>{d.representative_sample.md5}</Mono> : <Muted>없음</Muted>],
    );
  }
  rows.push(["등록일", fmtDate(d.register_date)], ["마지막 관측", fmtDate(d.latest_date)]);
  if (d.kind === "hsb") rows.push(["만료일", d.expire_date ? fmtDate(d.expire_date) : <Muted>없음</Muted>]);
  if (d.seen_count != null) rows.push(["관측 수", fmtNum(d.seen_count)]);
  if (d.detect_ratio != null) rows.push(["진단율", `${d.detect_ratio}%`]);
  rows.push(["점수", fmtNum(d.score)], ["예외", <YesNo value={d.is_except} on="예외" off="아님" tone="warning" />]);
  if (d.deployed != null) rows.push(["배포", <YesNo value={d.deployed} on="배포 중" off="안 됨" tone="success" />]);
  return rows;
}

/** 닫기 단추 (상세 머리) */
export function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <Button type="button" variant="secondary" onClick={onClose} aria-label="닫기" style={{ padding: "4px 10px", display: "inline-flex", alignItems: "center" }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </Button>
  );
}

/** 패턴 상세 — Drawer 안에 그린다. 근거 샘플(LDB 는 서브시그) · 예외 이력, 진단명 · 샘플 MD5 복사,
 *  샘플 앱에서 보기(새 탭 /sample/?hash=<MD5> — 근거 샘플은 샘플 앱과 같은 photon-db sample_malware, 샘플 앱 search 권한이 있을 때만).
 *  part: 예외 키 상세 아래 "패턴" 부분으로 넣을 때 — 머리(종류 · 진단명 · 닫기) 대신 "패턴" 꼬리표 한 줄 */
export function SignatureDetail({ kind, id, onClose, part }: { kind: Kind; id: number; onClose?: () => void; part?: boolean }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const canSampleSearch = useFeatures(SAMPLE_APP).can(SAMPLE_SEARCH);

  useEffect(() => {
    let active = true;
    setDetail(null);
    setError(null);
    setNotice(null);
    getSignature(kind, id)
      .then((d) => active && setDetail(d))
      .catch((e) => active && setError(errorText(e)));
    return () => {
      active = false;
    };
  }, [kind, id]);

  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ ok: true, text: `${what} 복사했습니다` });
    } catch {
      setNotice({ ok: false, text: `${what} 복사하지 못했습니다 — 브라우저가 클립보드 쓰기를 막았습니다. 값을 끌어 선택해 복사하세요` });
    }
  };

  const cell = { padding: "6px 8px", borderBottom: `1px solid ${c.border}`, textAlign: "left" as const, fontSize: theme.fontSize.base };

  return (
    <div data-guide={part ? undefined : "pattern-detail"} style={{ fontSize: theme.fontSize.base }}>
      {!part && (
        <div style={{ padding: "20px 24px", borderBottom: `1px solid ${c.border}`, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
          <div style={{ minWidth: 0 }}>
            <Tag>{KIND_LABEL[kind]}</Tag>
            <h2 style={{ margin: "6px 0 0", fontSize: theme.fontSize.xl, overflowWrap: "anywhere" }}>{detail?.diagname ?? " "}</h2>
          </div>
          {onClose && <CloseButton onClose={onClose} />}
        </div>
      )}
      <div style={{ padding: "20px 24px" }}>
        {part && (
          <p style={{ margin: "0 0 14px" }}>
            <Tag>패턴</Tag>
          </p>
        )}
        {!detail && !error && <p style={{ color: c.textMuted, margin: 0 }}>불러오는 중...</p>}
        {error && (
          <p role="alert" style={{ color: c.danger, margin: 0 }}>
            {error}
          </p>
        )}
        {detail && (
          <>
            <div style={{ display: "flex", gap: "8px", marginBottom: notice ? "8px" : "20px", flexWrap: "wrap" }}>
              <Button type="button" variant="secondary" onClick={() => copy("진단명을", detail.diagname)}>
                진단명 복사
              </Button>
              {detail.sample && (
                <Button type="button" variant="secondary" onClick={() => copy("샘플 MD5를", detail.sample!.md5)}>
                  샘플 MD5 복사
                </Button>
              )}
              {detail.sample && canSampleSearch && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => window.open(`${SAMPLE_APP}/?hash=${encodeURIComponent(detail.sample!.md5)}`, "_blank", "noopener")}
                >
                  샘플 앱에서 보기
                  <ExternalIcon />
                </Button>
              )}
            </div>
            {notice && (
              <p role="status" style={{ margin: "0 0 20px", fontSize: theme.fontSize.sm, color: notice.ok ? c.success : c.danger }}>
                {notice.text}
              </p>
            )}
            <InfoList rows={mainRows(detail)} />

            {detail.kind === "ldb" ? (
              <>
                <SectionTitle>서브시그 {detail.subsigs.length}개</SectionTitle>
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "20px" }}>
                  <thead>
                    <tr style={{ color: c.textMuted }}>
                      <th style={{ ...cell, fontWeight: 600, width: "28px" }}>#</th>
                      <th style={{ ...cell, fontWeight: 600, whiteSpace: "nowrap" }}>EP 오프셋</th>
                      <th style={{ ...cell, fontWeight: 600 }}>범위</th>
                      <th style={{ ...cell, fontWeight: 600 }}>패턴</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.subsigs.map((s) => (
                      <tr key={s.subsig_idx}>
                        <td style={cell}>{s.subsig_idx}</td>
                        <td style={cell}>{s.offset_value}</td>
                        <td style={{ ...cell, whiteSpace: "nowrap" }}>{rangeLabel(s.offset_range)}</td>
                        <td style={cell}>
                          <Mono wrap>{s.signature}</Mono>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <>
                <SectionTitle>근거 샘플</SectionTitle>
                {detail.sample ? (
                  <InfoList rows={sampleRows(detail.sample)} />
                ) : (
                  <p style={{ margin: "0 0 20px", color: c.textMuted }}>근거 샘플이 없습니다 (IoC 로 등록했거나 샘플이 지워졌습니다)</p>
                )}
              </>
            )}

            {detail.exceptions.length > 0 && (
              <>
                <SectionTitle>예외 이력</SectionTitle>
                {detail.exceptions.map((e, i) => (
                  <div
                    key={i}
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${c.surfaceMuted}`, gap: "12px" }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      {e.action === 1 ? <Badge tone="warning">예외</Badge> : <Badge tone="muted">해제</Badge>}
                      <span style={{ overflowWrap: "anywhere" }}>
                        {e.reason_name ?? `사유 ${e.reason}`}
                        {e.desc && <Muted> · {e.desc}</Muted>}
                      </span>
                    </span>
                    <Muted>
                      <span style={{ whiteSpace: "nowrap" }}>
                        {e.actor} · {fmtDateTime(e.created_date)}
                      </span>
                    </Muted>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
