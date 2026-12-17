import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { Drawer } from "@common/components/Drawer";
import type { GuideConfig } from "@common/components/GuideTour";
import { SearchInput } from "@common/components/SearchInput";
import { SearchSelect } from "@common/components/SearchSelect";
import { TableBlock } from "@common/components/TableBlock";
import { TableEmptyState } from "@common/components/TableEmptyState";
import { useFeatures } from "@common/hooks/useFeatures";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Mono, Muted } from "../components/Marks";
import { PageShell } from "../components/PageShell";
import { PATTERN_APP, PatternFeature } from "../features";
import { fmtNum } from "../utils/format";
import {
  CONDS,
  HAS_SUB,
  PERIODS,
  STATES,
  T_KINDS,
  BUSY,
  TOO_SLOW,
  condOf,
  hasCondition,
  isTKind,
  placeholderFor,
  readTFilters,
  shortMd5,
  tErrorText,
  toTParams,
} from "./format";
import { ReleaseTag } from "./ReleaseTag";
import { countTachyon, getTachyonCategories, getTachyonSubtypes, getTachyonSummary, listTachyon } from "./service";
import { TachyonDetail } from "./TachyonDetail";
import type { TCond, TCount, TFilters, TKind, TOption, TRow, TSubtypes, TSummary } from "./types";

const PAGE_SIZE = 50;

export const TACHYON_GUIDE: GuideConfig = {
  id: "pattern/tachyon@1",
  steps: [
    {
      target: "tachyon-kinds",
      title: "Tachyon 패턴 종류",
      body: "Tachyon 엔진 패턴을 종류(PE · P2E · P3E · PPE · Script · Binary)별 탭으로 봅니다. Photon 패턴과는 섞지 않습니다. 탭 옆 숫자는 조건 없는 전체 건수(매일 갱신되는 통계 값)이고, 조건을 넣으면 지금 탭 숫자만 다시 셉니다.",
    },
    {
      target: "tachyon-subs",
      title: "하위 종류",
      body: "PPE · Script · Binary 탭은 하위 종류(VB · ELF · Delphi · .NET, 스크립트 · 파일 형식)로 한 번 더 좁힐 수 있습니다.",
    },
    {
      target: "tachyon-search",
      title: "검색",
      body: "맨 앞에서 무엇으로 찾을지 고릅니다 — 샘플 MD5(여러 개는 , 또는 줄바꿈), 진단명(분류를 고르고 이름 앞부분), 타사 진단명(앞부분), CRC 키(PE 계열은 CRC 4개 + 파일 크기, Script 는 CRC, Binary 는 패턴 MD5). 탭을 바꿔도 조건은 남습니다(CRC 키는 종류마다 형식이 달라 지웁니다).",
    },
    {
      target: "tachyon-filters",
      title: "거르기",
      body: "등록일 기간과 패턴 상태(등록 · 예외 · 해제 …)로 거릅니다. 맞는 패턴이 1만 건을 넘으면 숫자는 \"1만 건 넘음\"으로만 보이고 목록은 계속 넘길 수 있습니다. 검색이 10초를 넘으면 멈추니 분류나 등록일로 좁혀 주세요.",
    },
    {
      target: "tachyon-table",
      title: "패턴 목록",
      body: "최근 등록한 패턴부터 보여 줍니다. 진단명은 분류.이름.크기.변종, 키 칸은 종류마다 다릅니다(CRC · 해시). 샘플 MD5 가 \"샘플 없음\"이면 근거 샘플이 없는 패턴입니다.",
    },
    {
      target: "tachyon-row",
      title: "상세 · 샘플 받기",
      body: "줄을 누르면 오른쪽에 패턴 · 진단명 · 근거 샘플 · 예외 이력이 열립니다. 샘플 앱 다운로드 권한이 있으면 근거 샘플을 ZIP 으로 받습니다(비밀번호는 샘플 앱과 같음, 서버에 파일이 없으면 버튼이 꺼짐). 같은 MD5 가 샘플 앱에 있으면 \"샘플 앱에서 보기\"로 넘어갑니다.",
    },
  ],
};

const mono = (v: ReactNode) => <Mono>{v}</Mono>;

function sampleCell(r: TRow) {
  if (!r.sample_md5) return <Muted>샘플 없음</Muted>;
  return (
    <span title={r.sample_md5}>
      <Mono>{shortMd5(r.sample_md5)}</Mono>
    </span>
  );
}

const thirdCell = (r: TRow) =>
  r.third_name ? (
    <span title={r.third_name} style={{ display: "inline-block", maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom" }}>
      {r.third_name}
    </span>
  ) : (
    <Muted>—</Muted>
  );

function columnsFor(kind: TKind, first: TRow | undefined): TableColumn<TRow>[] {
  const id: TableColumn<TRow> = { key: "id", label: "번호", render: (r) => <span data-guide={r === first ? "tachyon-row" : undefined}>{mono(r.id)}</span> };
  const diag: TableColumn<TRow> = {
    key: "diagname",
    label: "진단명",
    cellStyle: { textAlign: "left" },
    render: (r) =>
      r.diagname ?? (
        <span title="이 종류의 진단명 이름을 찾지 못했어요">
          <Muted>{r.category ? `${r.category}.?` : "-"}</Muted>
        </span>
      ),
  };
  const state: TableColumn<TRow> = { key: "release_state", label: "패턴 상태", render: (r) => <ReleaseTag state={r.release_state} name={r.release_name} /> };
  const sub: TableColumn<TRow> = { key: "sub_name", label: "종류", render: (r) => r.sub_name ?? "-" };
  const size: TableColumn<TRow> = { key: "pattern_size", label: "파일 크기", render: (r) => fmtNum(r.pattern_size) };
  const sample: TableColumn<TRow> = { key: "sample_md5", label: "샘플 MD5", render: sampleCell };
  const third: TableColumn<TRow> = { key: "third_name", label: "타사 진단명", cellStyle: { textAlign: "left" }, render: thirdCell };
  const reg: TableColumn<TRow> = { key: "register_date", label: "등록일", render: (r) => r.register_date ?? "-" };
  const crc4: TableColumn<TRow> = { key: "crc", label: "CRC1 · CRC2 · CRC3 · CRC4", render: (r) => mono((r.crc ?? []).join(" ")) };
  switch (kind) {
    case "ppe":
      return [id, diag, sub, state, crc4, size, sample, third, reg];
    case "script":
      return [
        id, diag, sub, state,
        { key: "crc", label: "CRC", render: (r) => mono(r.crc?.[0] ?? "-") },
        { key: "sha256", label: "SHA256", render: (r) => (r.sha256 ? <span title={r.sha256}>{mono(shortMd5(r.sha256))}</span> : <Muted>—</Muted>) },
        sample, third, reg,
      ];
    case "binary":
      return [id, diag, sub, state, { key: "hash", label: "패턴 MD5", render: (r) => (r.hash ? <span title={r.hash}>{mono(shortMd5(r.hash))}</span> : "-") }, size, sample, third, reg];
    default:
      return [id, diag, state, crc4, size, sample, third, reg];
  }
}

/** 탭 — 탭 옆 숫자: 조건 없으면 통계 표 값, 조건이 있으면 지금 탭만(목록 건수) */
function KindTabs({ kind, summary, current, conditioned, onChange }: {
  kind: TKind;
  summary: TSummary | null;
  current: string | null;
  conditioned: boolean;
  onChange: (k: TKind) => void;
}) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const totals = new Map(summary?.kinds.map((k) => [k.kind, k.total]) ?? []);
  const desc = conditioned ? "조건이 있으면 지금 탭 숫자만 다시 셈" : T_KINDS.find((k) => k.kind === kind)?.desc;
  return (
    <div role="tablist" aria-label="Tachyon 패턴 종류" data-guide="tachyon-kinds" style={{ display: "flex", gap: "4px", borderBottom: `1px solid ${c.border}`, marginBottom: "10px", flexShrink: 0 }}>
      {T_KINDS.map((k) => {
        const on = k.kind === kind;
        const n = conditioned ? (on ? current : null) : totals.get(k.kind) != null ? fmtNum(totals.get(k.kind)) : null;
        return (
          <button
            key={k.kind}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(k.kind)}
            title={conditioned ? undefined : k.kind === "ppe" ? "조건 없는 전체 건수 (10분마다 셈)" : "조건 없는 전체 건수 — 통계 표 값, 하루 늦을 수 있음"}
            style={{ background: "none", border: 0, borderBottom: `2px solid ${on ? c.primary : "transparent"}`, marginBottom: "-1px", padding: "10px 16px", fontFamily: theme.fontFamily, fontSize: theme.fontSize.base, fontWeight: 600, color: on ? c.primary : c.textMuted, cursor: "pointer", whiteSpace: "nowrap" }}
          >
            {k.label}
            {n && <small style={{ fontWeight: 400, marginLeft: "6px", color: c.textMuted, fontSize: theme.fontSize.sm }}>{n}</small>}
          </button>
        );
      })}
      <span style={{ marginLeft: "auto", alignSelf: "center", color: c.textMuted, fontSize: theme.fontSize.sm, padding: "0 4px", whiteSpace: "nowrap" }}>{desc}</span>
    </div>
  );
}

/** 하위 종류 칩 (PPE · Script · Binary) */
function SubChips({ options, value, onChange }: { options: TOption[]; value?: string; onChange: (v?: string) => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const chip = (on: boolean) => ({
    border: `1px solid ${on ? c.primary : c.border}`,
    background: on ? c.primary : c.surface,
    color: on ? "#fff" : c.text,
    borderRadius: "999px",
    padding: "3px 12px",
    fontSize: theme.fontSize.sm,
    cursor: "pointer",
    fontFamily: theme.fontFamily,
  });
  return (
    <div role="group" aria-label="하위 종류" data-guide="tachyon-subs" style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px", flexShrink: 0 }}>
      <button type="button" style={chip(!value)} aria-pressed={!value} onClick={() => onChange(undefined)}>
        전체
      </button>
      {options.map((o) => (
        <button key={o.id} type="button" style={chip(value === String(o.id))} aria-pressed={value === String(o.id)} onClick={() => onChange(String(o.id))}>
          <span title={o.full_name}>{o.name}</span>
        </button>
      ))}
    </div>
  );
}

/** 알림 한 줄 (목업 ④) */
function Note({ tone, children }: { tone: "warn" | "info"; children: ReactNode }) {
  const { theme, isDarkMode } = useThemeStore();
  const warn = tone === "warn";
  return (
    <div
      role={warn ? "alert" : "note"}
      style={{
        fontSize: theme.fontSize.sm,
        color: warn ? (isDarkMode ? "#fcd34d" : "#9a3412") : isDarkMode ? "#93c5fd" : "#1e40af",
        background: warn ? (isDarkMode ? "#451a03" : "#fff7ed") : isDarkMode ? "#172554" : "#eff6ff",
        border: `1px solid ${warn ? (isDarkMode ? "#78350f" : "#fed7aa") : isDarkMode ? "#1e3a8a" : "#bfdbfe"}`,
        borderRadius: theme.radius.sm,
        padding: "8px 12px",
        marginBottom: "8px",
      }}
    >
      {children}
    </div>
  );
}

/** 쪽 넘김 — 건수를 모르면 쪽 번호만, 1만 넘음은 "+" */
function Pager({ page, total, capped, hasPrev, hasNext, onPrev, onNext, loading }: {
  page: number;
  total: number | null;
  capped: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  loading: boolean;
}) {
  const { theme } = useThemeStore();
  if (!hasPrev && !hasNext && page === 1) return null;
  const pages = total != null ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;
  const label = pages == null ? `${fmtNum(page)} 쪽` : `${fmtNum(page)} / ${fmtNum(pages)}${capped ? "+" : ""}`;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", height: "48px", flexShrink: 0, fontSize: theme.fontSize.base }}>
      <Button type="button" variant="secondary" disabled={!hasPrev || loading} onClick={onPrev}>
        이전
      </Button>
      <span>{label}</span>
      <Button type="button" variant="secondary" disabled={!hasNext || loading} onClick={onNext}>
        다음
      </Button>
    </div>
  );
}

/** 결과 — 쿼리마다 다시 마운트한다 (옛 응답 · 오류가 새 표에 남지 않게). 목록을 먼저 그리고 건수는 따로 (리뷰 M1) */
function Results({ kind, filters, conditioned, onRowClick, onCount }: {
  kind: TKind;
  filters: TFilters;
  conditioned: boolean;
  onRowClick: (r: TRow) => void;
  onCount: (label: string | null) => void;
}) {
  const { theme } = useThemeStore();
  const [error, setError] = useState<string | null>(null);
  // null = 아직 모름(세는 중), "failed" = 건수 요청 자체가 실패
  const [meta, setMeta] = useState<TCount | "failed" | null>(null);
  // 진단명 조건이면 BE 가 진단명 인덱스 순서로 준다 (운영 측정 판정)
  const [order, setOrder] = useState<string>(filters.diag ? "diag" : "recent");
  const counting = useRef(false);
  const fetcher = useCallback(
    (cursor?: string, snapshotIdx?: number, size?: number) =>
      listTachyon(kind, filters, cursor, snapshotIdx, size).then(
        (p) => {
          setError(null);
          if (p.order) setOrder(p.order);
          if (!cursor && !counting.current) {
            counting.current = true;
            if (!p.has_more) {
              // 첫 쪽에 다 들어왔다 — 세지 않는다
              setMeta({ total: p.items.length, total_capped: false, total_from: "count" });
            } else {
              countTachyon(kind, filters, p.snapshot_idx).then(setMeta, () => setMeta("failed"));
            }
          }
          // usePagedNav 는 total 숫자만 받는다 — 쪽 넘김은 Pager 가 has_more 로
          return { ...p, total: 0 };
        },
        (e: unknown) => {
          setError(tErrorText(e));
          throw e;
        },
      ),
    [kind, filters],
  );
  const nav = usePagedNav<TRow>({ fetcher, size: PAGE_SIZE });

  const known = meta && meta !== "failed" ? meta : null;
  const countLabel = meta == null ? null : meta === "failed" || meta.total == null ? "?" : meta.total_capped ? "1만+" : fmtNum(meta.total);
  useEffect(() => onCount(conditioned ? countLabel : null), [countLabel, conditioned, onCount]);

  const failed = meta === "failed" || (known != null && known.total == null);
  const sorted = order === "diag" ? "진단명순" : "최근 등록순";
  let head: string;
  if (!conditioned) head = sorted;
  else if (meta == null) head = `세는 중… · ${sorted}`;
  else if (failed) head = `건수를 세지 못했어요 · ${sorted}`;
  else if (known?.total_capped) head = `1만 건 넘음 · ${sorted}`;
  else head = `${fmtNum(known?.total ?? 0)}건 · ${sorted}`;
  const slow = error === TOO_SLOW || error === BUSY;

  return (
    <>
      {slow && <Note tone="warn">{error === TOO_SLOW ? `${TOO_SLOW} (흔한 이름 앞부분 · 넓은 타사 진단명처럼 맞는 게 너무 많을 때)` : BUSY}</Note>}
      {conditioned && known?.total_capped && !error && (
        <Note tone="info">맞는 패턴이 1만 건을 넘어요. 숫자는 "1만 건 넘음"으로만 보이고, 목록은 {sorted}으로 계속 넘길 수 있어요.</Note>
      )}
      {conditioned && failed && !error && <Note tone="info">건수를 세지 못했어요(10초 넘음). 목록은 {sorted}으로 계속 넘길 수 있어요.</Note>}
      <TableBlock guide="tachyon-table">
        <div style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted, margin: "0 0 8px" }}>{head}</div>
        <style>{`.tachyon-table th, .tachyon-table td { padding-left: 10px !important; padding-right: 10px !important; }`}</style>
        <div className="tachyon-table" style={{ overflowX: "auto" }}>
          <BaseTable items={nav.items} columns={columnsFor(kind, nav.items[0])} rowKey={(r) => r.id} onRowClick={onRowClick} />
        </div>
        {nav.loading && nav.items.length === 0 && <TableEmptyState>불러오는 중...</TableEmptyState>}
        {!nav.loading && error && !slow && (
          <TableEmptyState>
            <span role="alert" style={{ color: theme.colors.danger }}>
              {error}
            </span>
          </TableEmptyState>
        )}
        {!nav.loading && !error && nav.items.length === 0 && <TableEmptyState>조건에 맞는 패턴이 없어요</TableEmptyState>}
        <div style={{ marginTop: "auto" }}>
          <Pager page={nav.page} total={known?.total ?? null} capped={known?.total_capped ?? false} hasPrev={nav.hasPrev} hasNext={nav.hasNext} onPrev={nav.prev} onNext={nav.next} loading={nav.loading} />
        </div>
        {!conditioned && <div style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted, textAlign: "right" }}>탭 숫자 = 통계 표 값, 하루 늦을 수 있음 (PPE 는 10분마다 셈)</div>}
      </TableBlock>
    </>
  );
}

/** 검색 칸 (목업 ① ②) — 조건 고르기 · [분류] · 값 · 검색 · 초기화 / 등록일 · 패턴 상태 */
function SearchForm({ kind, applied, categories, onSearch, onReset }: {
  kind: TKind;
  applied: TFilters;
  categories: TOption[];
  onSearch: (f: TFilters) => void;
  onReset: () => void;
}) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const [cond, setCond] = useState<TCond>(condOf(applied));
  const [value, setValue] = useState(applied[condOf(applied)] ?? "");
  const [category, setCategory] = useState(applied.category ?? "");
  const [days, setDays] = useState(applied.days ?? "");
  const [state, setState] = useState(applied.state ?? "");
  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => {
    // 뒤로 가기 · 탭 변경 때 칸을 주소에 맞춘다
    const k = condOf(applied);
    setCond(k);
    setValue(applied[k] ?? "");
    setCategory(applied.category ?? "");
    setDays(applied.days ?? "");
    setState(applied.state ?? "");
    setHint(null);
  }, [applied]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (cond === "diag" && !v && category) {
      setHint("이름 앞부분을 넣어 주세요");
      return;
    }
    setHint(null);
    const f: TFilters = { days: days || undefined, state: state || undefined, sub: applied.sub };
    if (v) f[cond] = cond === "md5" ? v.replace(/\s*[\n,]\s*/g, ",").replace(/,+$/, "") : v;
    if (cond === "diag" && v && category) f.category = category;
    onSearch(f);
  };
  // 붙여 넣은 줄바꿈은 , 로 (한 줄 칸이라 줄바꿈이 사라진다)
  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (cond !== "md5") return;
    const text = e.clipboardData.getData("text");
    if (!/[\r\n]/.test(text)) return;
    e.preventDefault();
    const joined = text.split(/[\r\n]+/).map((s) => s.trim()).filter(Boolean).join(", ");
    setValue((cur) => (cur.trim() ? `${cur.trim()}, ${joined}` : joined));
  };
  const compact = { minWidth: 0, width: "auto" };
  const label = { fontSize: theme.fontSize.sm, color: c.textMuted, whiteSpace: "nowrap" as const };
  return (
    <form
      onSubmit={submit}
      style={{ background: c.surface, border: `1px solid ${c.border}`, borderRadius: theme.radius.md, boxShadow: theme.shadow.card, padding: "14px 20px", marginBottom: "12px", display: "flex", flexDirection: "column", gap: "10px", flexShrink: 0 }}
    >
      <div data-guide="tachyon-search" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <SearchSelect aria-label="찾을 조건" value={cond} onChange={(e) => { setCond(e.target.value as TCond); setValue(""); setHint(null); }} style={compact}>
          {CONDS.map((o) => (
            <option key={o.cond} value={o.cond}>
              {o.label}
            </option>
          ))}
        </SearchSelect>
        {cond === "diag" && (
          <SearchSelect aria-label="분류" value={category} onChange={(e) => setCategory(e.target.value)} style={compact}>
            <option value="">분류 · 전체</option>
            {categories.map((o) => (
              <option key={o.id} value={String(o.id)}>
                {o.name}
              </option>
            ))}
          </SearchSelect>
        )}
        <SearchInput
          aria-label="찾을 값"
          placeholder={placeholderFor(cond, kind)}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={paste}
          spellCheck={false}
          style={{ flex: 1, minWidth: "200px", fontFamily: cond === "md5" || cond === "crc" ? "monospace" : undefined }}
        />
        {cond === "diag" && <span style={label}>이름 앞부분</span>}
        <Button type="submit">검색</Button>
        <Button type="button" variant="secondary" onClick={onReset}>
          초기화
        </Button>
      </div>
      <div data-guide="tachyon-filters" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <span style={label}>등록일</span>
        <SearchSelect aria-label="등록일" value={days} onChange={(e) => setDays(e.target.value)} style={compact}>
          {PERIODS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SearchSelect>
        <span aria-hidden style={{ width: "1px", height: "20px", background: c.border, margin: "0 6px" }} />
        <span style={label}>패턴 상태</span>
        <SearchSelect aria-label="패턴 상태" value={state} onChange={(e) => setState(e.target.value)} style={compact}>
          {STATES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SearchSelect>
        {hint && (
          <span role="alert" style={{ color: c.danger, fontSize: theme.fontSize.sm }}>
            {hint}
          </span>
        )}
      </div>
    </form>
  );
}

function TachyonContent() {
  const [params, setParams] = useSearchParams();
  const kindParam = params.get("kind");
  const kind: TKind = isTKind(kindParam) ? kindParam : "pe";
  // 열린 상세(id)는 주소에 두되 목록 쿼리에서는 뺀다 — 서랍을 열고 닫아도 표가 다시 불리지 않게 (리뷰 M12)
  const query = useMemo(() => {
    const p = new URLSearchParams(params);
    p.delete("id");
    return p.toString();
  }, [params]);
  const openId = Number(params.get("id")) || null;
  const applied = useMemo(() => readTFilters(new URLSearchParams(query)), [query]);
  const conditioned = hasCondition(applied);

  const [summary, setSummary] = useState<TSummary | null>(null);
  const [subtypes, setSubtypes] = useState<TSubtypes | null>(null);
  const [categories, setCategories] = useState<TOption[]>([]);
  useEffect(() => {
    getTachyonSummary().then(setSummary, () => setSummary(null));
    getTachyonSubtypes().then(setSubtypes, () => setSubtypes(null));
    getTachyonCategories().then(setCategories, () => setCategories([]));
  }, []);

  const [count, setCount] = useState<string | null>(null);

  const open = (r: TRow) => {
    const p = new URLSearchParams(params);
    p.set("id", String(r.id));
    setParams(p);
  };
  const close = () => {
    const p = new URLSearchParams(params);
    p.delete("id");
    setParams(p, { replace: true });
  };
  const changeKind = (k: TKind) => {
    if (k === kind) return;
    setParams(toTParams(k, applied, true));
  };
  const setSub = (v?: string) => setParams(toTParams(kind, { ...applied, sub: v }));
  const search = (f: TFilters) => setParams(toTParams(kind, f));
  const reset = () => setParams(toTParams(kind, {}));
  const subOptions = HAS_SUB.includes(kind) && subtypes ? subtypes[kind as "ppe" | "script" | "binary"] : null;

  return (
    <>
      <KindTabs kind={kind} summary={summary} current={count} conditioned={conditioned} onChange={changeKind} />
      {subOptions && <SubChips options={subOptions} value={applied.sub} onChange={setSub} />}
      <SearchForm kind={kind} applied={applied} categories={categories} onSearch={search} onReset={reset} />
      <Results key={`${kind}?${query}`} kind={kind} filters={applied} conditioned={conditioned} onRowClick={open} onCount={setCount} />
      <Drawer isOpen={openId !== null} onClose={close} width="600px">
        {openId !== null && <TachyonDetail key={`${kind}-${openId}`} kind={kind} id={openId} onClose={close} />}
      </Drawer>
    </>
  );
}

/** Tachyon 패턴 검색 `/tachyon` (목업 tachyon v3) — isarc-db tachyon 표 6종, 읽기 + 근거 샘플 받기 */
export function TachyonPage() {
  const { can, loaded } = useFeatures(PATTERN_APP);
  return (
    <PageShell title="Tachyon 패턴" guide={TACHYON_GUIDE}>
      {loaded && (can(PatternFeature.VIEW) ? <TachyonContent /> : <AppCenterMessage>패턴을 볼 권한이 없습니다</AppCenterMessage>)}
    </PageShell>
  );
}
