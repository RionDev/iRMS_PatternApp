import { AppCenterMessage } from "@common/components/AppCenterMessage";
import type { TableColumn } from "@common/components/BaseTable";
import { Drawer } from "@common/components/Drawer";
import type { GuideConfig } from "@common/components/GuideTour";
import { SearchBar } from "@common/components/SearchBar";
import { SearchInput } from "@common/components/SearchInput";
import { SearchSelect } from "@common/components/SearchSelect";
import { TableBlock } from "@common/components/TableBlock";
import { TableEmptyState } from "@common/components/TableEmptyState";
import { useFeatures } from "@common/hooks/useFeatures";
import { useThemeStore } from "@common/stores/themeStore";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { KindTabs } from "../components/KindTabs";
import { Mono, Muted, Tag, YesNo } from "../components/Marks";
import { PagedTable } from "../components/PagedTable";
import { PageShell } from "../components/PageShell";
import { ExceptKeyDrawer } from "../components/ExceptKeyDetail";
import { SignatureDetail } from "../components/SignatureDetail";
import { PATTERN_APP, PatternFeature } from "../features";
import { exportSignaturesCsv, getSummary, listSignatures } from "../services/patternService";
import type { Kind, SearchRow, SignatureFilters, SignatureSummary, Tab } from "../types/pattern";
import { saveBlob } from "../utils/saveBlob";
import { Button } from "@common/components/Button";
import { EXPORT_CSV_MAX_ROWS, HAS_DEPLOY, HAS_SECTION, KIND_LABEL, SECTIONS, errorText, filtersFor, fmtDate, fmtNum, hashLength, isKeyedSearch, isKind, isMd5 } from "../utils/format";

const PAGE_SIZE = 50;

const SEARCH_GUIDE: GuideConfig = {
  id: "pattern/search@4",
  steps: [
    {
      target: "pattern-kinds",
      title: "종류 탭",
      body: "처음에는 전체 탭이 열립니다 — HDB · HSB · IHB · MDB · LDB 다섯 종류를 최근 등록 순으로 함께 보여 줍니다. 한 종류만 보려면 그 탭을 고릅니다. 탭 옆 숫자는 전체 패턴 수(근거 샘플을 넣었으면 그 샘플 기준), 오른쪽 글은 그 탭 설명입니다.",
    },
    {
      target: "pattern-search",
      title: "검색",
      body: "진단명이나 패턴 값(해시 전체)으로 찾습니다. 진단명은 Trojan/Agent.3 처럼 카테고리/패밀리.변종 으로 넣고, 단어 하나만 넣으면 그 글자가 들어간 패밀리와 같은 이름의 카테고리를 찾습니다. 끝에 종류 글자(.H .S .I .M .L)를 붙이면 그 종류만 찾습니다. 전체 탭에서는 해시 길이로 종류를 고릅니다 — 16자 IHB · MDB, 32자 HDB, 64자 HSB. IHB · MDB 를 해시로 찾으면 예외 키 표에 있는 키도 같이 보입니다.",
    },
    {
      target: "pattern-sample",
      title: "근거 샘플",
      body: "샘플 MD5 를 넣으면 그 샘플이 근거인 패턴만 보입니다 — LDB 는 그 샘플이 속한 클러스터의 패턴입니다. 예외 · 화이트 샘플이면 IHB · MDB 탭에 그 샘플을 근거로 쓴 예외 키 줄이 보입니다. 샘플 앱 상세의 \"이 샘플이 근거인 패턴\" 에서 넘어오면 채워져 있고, 탭을 바꿔도 남으며 탭 숫자도 이 샘플 기준입니다. × 로 지웁니다. 다른 조건과 같이 걸립니다.",
    },
    {
      target: "pattern-filters",
      title: "거르기",
      body: "예외 여부, 배포 여부(HDB · IHB · MDB), 영역(MDB 탭), 등록일이나 마지막 관측일 기준 기간으로 거릅니다. 조건을 고른 뒤 검색을 누릅니다. 전체 탭에서 배포를 고르면 배포 정보가 없는 HSB · LDB 는 빠집니다. 예외 키가 든 줄에는 영역만 걸리고 예외 · 배포 · 기간은 걸리지 않습니다.",
    },
    {
      target: "pattern-table",
      title: "패턴 목록",
      body: "최근 등록한 패턴부터 보여 줍니다. 전체 탭은 맨 앞 종류 칸이 있고, 종류마다 다른 값은 패턴 값 · 세부 두 칸에 모았습니다(없는 값은 -). IHB · MDB 를 해시로 찾거나 예외 · 화이트 근거 샘플로 거르면 맨 앞 구분 칸에 패턴 또는 예외 키가 보입니다 — 같은 키가 패턴과 예외 키 표에 다 있으면 한 줄(예외 키)로 보이고 등록일 · 관측 수는 예외 키 값, 예외 키만 있으면 패턴 칸은 - 입니다.",
    },
    {
      target: "pattern-export",
      title: "CSV 내보내기",
      body: "지금 탭 · 조건(근거 샘플 포함) 그대로 검색 결과를 CSV 파일로 받습니다. 전체 탭은 화면 순서대로 다섯 종류를 한 파일에 담고 칸은 해시 · 크기 · 함수 개수처럼 나눠 넣습니다(없는 칸은 빈칸). 구분 칸이 보이는 검색이면 CSV 도 맨 앞에 구분 칸이 있고, 끝에 패턴 등록일 · 패턴 관측 수 칸이 붙습니다. 최대 100,000줄까지 담기고, 동시에 여러 개를 받으면 잠시 기다려야 할 수 있습니다.",
    },
    { target: "pattern-row", title: "상세", body: "줄을 누르면 오른쪽에 그 종류의 상세가 열립니다. 근거 샘플(LDB 는 서브시그)과 예외 이력을 보고, 진단명이나 샘플 MD5 를 복사하고, \"샘플 앱에서 보기\" 로 샘플 앱으로 넘어가 근거 샘플을 엽니다(샘플 앱 권한이 있을 때, 뒤로 가기로 돌아옴). 예외 키 줄은 위에 예외 키 표 정보(등록일 · 관측 수 · 근거 샘플), 아래에 같은 키의 패턴 상세가 보입니다." },
  ],
};

// sample(근거 샘플)도 탭을 바꿔도 남는다 — toParams 가 모든 칸을 다음 탭 주소로 옮긴다
const FILTER_KEYS: (keyof SignatureFilters)[] = ["q", "except", "deployed", "section", "date_by", "days", "from", "to", "sample"];

function readFilters(params: URLSearchParams): SignatureFilters {
  const f: Record<string, string> = {};
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (v) f[k] = v;
  }
  // 기간(from · to)과 최근 N일은 함께 쓰지 않는다 — 주소에 기간이 있으면 days 를 버린다
  if (f.from || f.to) delete f.days;
  return f as SignatureFilters;
}

/** 전체 탭은 기본이라 주소에 kind 를 넣지 않는다 */
function toParams(tab: Tab, f: SignatureFilters): URLSearchParams {
  const p = new URLSearchParams(tab === "all" ? {} : { kind: tab });
  for (const [k, v] of Object.entries(filtersFor(tab, f))) if (v) p.set(k, v);
  return p;
}

const diagCell = { textAlign: "left" as const };

const dash = <Muted>-</Muted>;
/** 예외 키만 있는 줄 — 패턴 칸은 "-" */
const excOnly = (r: SearchRow) => r.source === "exception";

/** 줄 key — 예외 키만 있는 줄은 패턴 id 가 없다 */
const rowKey = (r: SearchRow) => (r.id != null ? `${r.kind}-p${r.id}` : `${r.kind}-e${r.except_key?.id}`);

/** 전체 탭 종류 꼬리표 (목업 ktag) */
function KindTag({ kind }: { kind: Kind }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <span style={{ display: "inline-block", minWidth: "38px", padding: "2px 6px", borderRadius: theme.radius.sm, fontSize: "11px", fontWeight: 700, letterSpacing: ".3px", background: c.surfaceMuted, color: c.text, border: `1px solid ${c.border}` }}>
      {KIND_LABEL[kind]}
    </span>
  );
}

const ellipsis = { maxWidth: "230px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const, textAlign: "left" as const };

/** 전체 탭 "패턴 값" — 해시(HSB 는 줄임, 상세에 전체) 또는 LDB 클러스터 번호 */
function patternValue(r: SearchRow) {
  if (r.kind === "ldb") return <span title={`클러스터 ${r.cluster_id}`}>클러스터 {r.cluster_id}</span>;
  return (
    <span title={r.hash ?? undefined}>
      <Mono>{r.hash}</Mono>
    </span>
  );
}

/** 전체 탭 "세부" — HDB · HSB 크기, IHB 함수 개수, MDB 크기 + 영역, LDB 서브시그 수 */
function detailValue(r: SearchRow) {
  switch (r.kind) {
    case "ihb":
      return <Muted>함수 {fmtNum(r.count)}개</Muted>;
    case "mdb":
      return (
        <Muted>
          {fmtNum(r.size)} B · <Tag>{r.section_type}</Tag>
        </Muted>
      );
    case "ldb":
      return <Muted>서브시그 {fmtNum(r.subsig_count)}개</Muted>;
    default:
      return <Muted>{fmtNum(r.size)} B</Muted>;
  }
}

function columnsFor(kind: Tab, first: SearchRow | undefined, keyed: boolean): TableColumn<SearchRow>[] {
  const diag: TableColumn<SearchRow> = {
    key: "diagname",
    label: "진단명",
    cellStyle: diagCell,
    render: (r) => (
      <b data-guide={r === first ? "pattern-row" : undefined} style={{ fontWeight: 500 }}>
        {excOnly(r) ? dash : r.diagname}
      </b>
    ),
  };
  // 예외 키가 든 줄(both · exception)의 등록일 · 관측 수는 예외 키 표 값
  const reg: TableColumn<SearchRow> = { key: "register_date", label: "등록일", render: (r) => fmtDate(r.except_key ? r.except_key.register_date : r.register_date) };
  const seen: TableColumn<SearchRow> = { key: "latest_date", label: "마지막 관측", render: (r) => (excOnly(r) ? dash : fmtDate(r.latest_date)) };
  const score: TableColumn<SearchRow> = { key: "score", label: "점수", render: (r) => (excOnly(r) ? dash : fmtNum(r.score)) };
  const except: TableColumn<SearchRow> = { key: "is_except", label: "예외", render: (r) => <YesNo value={r.is_except} on="예외" off="-" tone="warning" /> };
  const tail: TableColumn<SearchRow>[] = [
    reg,
    seen,
    { key: "seen_count", label: "관측 수", render: (r) => fmtNum(r.except_key ? r.except_key.seen_count : r.seen_count) },
    score,
    except,
    { key: "deployed", label: "배포", render: (r) => <YesNo value={r.deployed} on="배포 중" off="안 됨" tone="success" /> },
  ];
  // IHB · MDB 해시 검색: 예외 키 표도 같이 찾는다 — 맨 앞 구분 칸 (기본 목록 · 진단명 검색은 지금 그대로)
  const source: TableColumn<SearchRow>[] = keyed
    ? [{ key: "source", label: "구분", render: (r) => (r.except_key ? <Tag tone="exc">예외 키</Tag> : <Tag>패턴</Tag>) }]
    : [];
  const hash = (label: string): TableColumn<SearchRow> => ({ key: "hash", label, render: (r) => <Mono>{r.hash}</Mono> });
  const size: TableColumn<SearchRow> = { key: "size", label: "크기", render: (r) => fmtNum(r.size) };
  switch (kind) {
    case "all":
      // 목업 ①: [구분] 종류 · 진단명 · 패턴 값 · 세부 · 등록일 · 마지막 관측 · 관측 수 · 점수 · 예외 · 배포 (HSB · LDB 관측 수 · 배포는 -)
      return [
        ...source,
        { key: "kind", label: "종류", render: (r) => <KindTag kind={r.kind} /> },
        diag,
        { key: "hash", label: "패턴 값", cellStyle: ellipsis, render: patternValue },
        { key: "detail", label: "세부", render: detailValue },
        ...tail,
      ];
    case "hdb":
      return [diag, hash("MD5"), size, ...tail];
    case "hsb":
      return [diag, hash("SHA256"), size, reg, { key: "expire_date", label: "만료일", render: (r) => (r.expire_date ? fmtDate(r.expire_date) : <Muted>-</Muted>) }, score, except];
    case "ihb":
      return [...source, diag, hash("import 해시"), { key: "count", label: "함수 개수", render: (r) => fmtNum(r.count) }, ...tail];
    case "mdb":
      return [...source, diag, hash("섹션 해시"), size, { key: "section_type", label: "영역", render: (r) => <Tag>{r.section_type}</Tag> }, ...tail];
    case "ldb":
      return [
        diag,
        {
          key: "cluster_id",
          label: "클러스터",
          render: (r) => (
            <>
              {r.cluster_id} <Muted>({fmtNum(r.member_count)}개)</Muted>
            </>
          ),
        },
        { key: "subsig_count", label: "서브시그", render: (r) => `${fmtNum(r.subsig_count)}개` },
        reg,
        seen,
        score,
        except,
      ];
  }
}

/** 검색 결과 표 — 쿼리마다 key 로 다시 마운트한다. nav · 오류 state 가 이 안에 있어 쿼리끼리 섞이지 않는다. */
function SearchResults({ kind, filters, onRowClick }: { kind: Tab; filters: SignatureFilters; onRowClick: (r: SearchRow) => void }) {
  const [error, setError] = useState<string | null>(null);
  const fetcher = useCallback(
    (cursor?: string, snapshotIdx?: number, size?: number) =>
      listSignatures(kind, filters, cursor, snapshotIdx, size).then(
        (p) => {
          setError(null);
          return p;
        },
        (e: unknown) => {
          setError(errorText(e));
          throw e;
        },
      ),
    [kind, filters],
  );
  const nav = usePagedNav<SearchRow>({ fetcher, size: PAGE_SIZE });
  const { can } = useFeatures(PATTERN_APP);
  const { theme } = useThemeStore();
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportCsv = async () => {
    if (busy) return;
    setBusy(true);
    setExportError(null);
    try {
      const { blob, filename } = await exportSignaturesCsv(kind, filters);
      saveBlob(blob, filename);
    } catch (e) {
      setExportError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {can(PatternFeature.EXPORT_CSV) && (
        <div data-guide="pattern-export" style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", marginBottom: "8px" }}>
          {exportError && (
            <span role="alert" style={{ color: theme.colors.danger, fontSize: theme.fontSize.sm }}>
              {exportError}
            </span>
          )}
          {nav.total > EXPORT_CSV_MAX_ROWS && <span style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>최대 100,000줄</span>}
          <Button variant="secondary" type="button" disabled={busy} onClick={exportCsv}>
            {busy ? "내려받는 중…" : "CSV 내보내기"}
          </Button>
        </div>
      )}
      <AllNotice kind={kind} filters={filters} />
      <PagedTable
      guide="pattern-table"
      nav={nav}
      // 구분 칸: IHB · MDB 해시 검색, 또는 예외 · 화이트 근거 샘플(BE 가 줄마다 source 를 준다)
      columns={columnsFor(kind, nav.items[0], isKeyedSearch(kind, filters.q) || nav.items.some((r) => r.source != null))}
      rowKey={rowKey}
      onRowClick={onRowClick}
      empty="조건에 맞는 패턴이 없습니다"
      error={error ?? nav.error}
      dense
    />
    </>
  );
}

/** 전체 탭 표 위 한 줄 알림 — 해시 길이로 고른 종류, 배포 거르기로 빠진 HSB · LDB */
function AllNotice({ kind, filters }: { kind: Tab; filters: SignatureFilters }) {
  const { theme, isDarkMode } = useThemeStore();
  if (kind !== "all") return null;
  const len = hashLength(filters.q);
  const lines: string[] = [];
  if (len === 16) lines.push("16자 해시 → IHB · MDB 패턴과 예외 키를 함께 찾았습니다. (32자 = HDB, 64자 = HSB)");
  else if (len === 32) lines.push("32자 해시 → HDB 에서 찾았습니다. (16자 = IHB · MDB, 64자 = HSB)");
  else if (len === 64) lines.push("64자 해시 → HSB 에서 찾았습니다. (16자 = IHB · MDB, 32자 = HDB)");
  if (filters.deployed) lines.push("배포 정보는 HDB · IHB · MDB 에만 있어 HSB · LDB 는 빠졌습니다.");
  if (!lines.length) return null;
  return (
    <div
      role="note"
      style={{
        fontSize: theme.fontSize.sm,
        color: isDarkMode ? "#fcd34d" : "#92400e",
        background: isDarkMode ? "#451a03" : "#fffbeb",
        border: `1px solid ${isDarkMode ? "#78350f" : "#fde68a"}`,
        borderRadius: theme.radius.sm,
        padding: "6px 10px",
        marginBottom: "8px",
      }}
    >
      {lines.map((l) => (
        <div key={l}>{l}</div>
      ))}
    </div>
  );
}

/** 통계 화면에서 넘어온 기간(from · to) — 고르기에 없는 값이라 꼬리표로 보이고 × 로 지운다 */
function SpanChip({ from, to, by, onClear }: { from?: string; to?: string; by?: string; onClear: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const span = from && to && from === to ? from : `${from ?? ""} ~ ${to ?? ""}`;
  return (
    <span
      style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap", fontSize: theme.fontSize.sm, color: c.primary, border: `1px solid ${c.primary}`, borderRadius: theme.radius.sm, padding: "4px 8px" }}
    >
      {by === "seen" ? "마지막 관측일" : "등록일"} {span}
      <button type="button" aria-label="기간 지우기" onClick={onClear} style={{ border: 0, background: "none", color: c.primary, cursor: "pointer", padding: 0, fontSize: theme.fontSize.base, lineHeight: 1 }}>
        ×
      </button>
    </span>
  );
}

/** 근거 샘플 칸 (목업 ④) — "근거 샘플" 이름표 + MD5 입력 + × (주소 sample 을 지운다). 직접 넣어 찾을 수도 있다 */
function SampleField({ value, invalid, onChange, onClear }: { value: string; invalid: boolean; onChange: (v: string) => void; onClear: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const on = value.trim() !== "";
  return (
    <span
      data-guide="pattern-sample"
      title={invalid ? "근거 샘플은 MD5(32자리 16진수)로 넣어 주세요" : "그 샘플이 근거인 패턴만 (MD5)"}
      style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexShrink: 0, border: `1px solid ${invalid ? c.danger : on ? c.primary : c.border}`, borderRadius: theme.radius.sm, padding: "0 6px 0 8px", background: c.surface, height: "32px" }}
    >
      <span style={{ fontSize: theme.fontSize.sm, color: on ? c.primary : c.textMuted, whiteSpace: "nowrap" }}>근거 샘플</span>
      <input
        aria-label="근거 샘플 MD5"
        aria-invalid={invalid || undefined}
        placeholder="MD5"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        style={{ border: 0, outline: "none", background: "transparent", color: c.text, fontFamily: "monospace", fontSize: theme.fontSize.sm, width: on ? "238px" : "96px" }}
      />
      {on && (
        <button type="button" aria-label="근거 샘플 지우기" onClick={onClear} style={{ border: 0, background: "none", color: c.textMuted, cursor: "pointer", padding: 0, fontSize: theme.fontSize.base, lineHeight: 1 }}>
          ×
        </button>
      )}
      {invalid && (
        <span role="alert" style={{ color: c.danger, fontSize: theme.fontSize.sm, whiteSpace: "nowrap" }}>
          MD5 32자리
        </span>
      )}
    </span>
  );
}

function SearchContent() {
  const [params, setParams] = useSearchParams();
  const kindParam = params.get("kind");
  const kind: Tab = isKind(kindParam) ? kindParam : "all"; // 주소에 kind 가 없으면 전체 탭
  const query = params.toString();
  const applied = useMemo(() => filtersFor(kind, readFilters(new URLSearchParams(query))), [kind, query]);

  const [draft, setDraft] = useState<SignatureFilters>(applied);
  useEffect(() => setDraft(applied), [applied]); // 뒤로 가기 · 탭 변경 때 칸을 쿼리에 맞춘다

  // 탭 숫자 — 근거 샘플이 있으면 그 샘플 기준 (BE summary?sample=)
  const [summary, setSummary] = useState<SignatureSummary | null>(null);
  const sampleParam = applied.sample;
  useEffect(() => {
    let live = true;
    setSummary(null);
    getSummary(sampleParam).then(
      (s) => live && setSummary(s),
      () => live && setSummary(null),
    );
    return () => {
      live = false;
    };
  }, [sampleParam]);


  const [selected, setSelected] = useState<SearchRow | null>(null);

  const changeKind = (k: Tab) => {
    if (k === kind) return;
    setSelected(null);
    setParams(toParams(k, applied));
  };
  const [sampleError, setSampleError] = useState(false);
  const search = () => {
    const sample = draft.sample?.trim() || undefined;
    if (sample && !isMd5(sample)) {
      setSampleError(true);
      return;
    }
    setSampleError(false);
    setParams(toParams(kind, { ...draft, q: draft.q?.trim() || undefined, sample: sample?.toLowerCase() }));
  };
  const clearSample = () => {
    setSampleError(false);
    setDraft({ ...draft, sample: undefined });
    setParams(toParams(kind, { ...applied, sample: undefined }));
  };
  const clearSpan = () => setParams(toParams(kind, { ...applied, from: undefined, to: undefined }));
  const reset = () => {
    setSampleError(false);
    setDraft({});
    setParams(toParams(kind, {}));
  };

  const set = (k: keyof SignatureFilters) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value || undefined });
  const compact = { minWidth: 0, width: "auto" };
  // 근거 샘플로 거르면 HSB 0 은 "그 샘플 근거 패턴 없음" — 빈 표 문구로 보인다
  const hsbEmpty = kind === "hsb" && !applied.sample && summary?.kinds.find((k) => k.kind === "hsb")?.total === 0;

  return (
    <>
      <KindTabs kind={kind} summary={summary} onChange={changeKind} />
      <SearchBar guide="pattern-search" onSearch={search} onReset={reset}>
        <SearchInput
          aria-label="진단명 또는 패턴 값"
          placeholder="진단명 (예: Trojan/Agent.3) 또는 패턴 값"
          value={draft.q ?? ""}
          onChange={set("q")}
          style={{ flex: 1, minWidth: "200px" }}
        />
        <SampleField value={draft.sample ?? ""} invalid={sampleError} onChange={(v) => setDraft({ ...draft, sample: v || undefined })} onClear={clearSample} />
        <div data-guide="pattern-filters" style={{ display: "flex", gap: "8px", alignItems: "center", flexShrink: 0 }}>
          <SearchSelect aria-label="예외" value={draft.except ?? ""} onChange={set("except")} style={compact}>
            <option value="">예외 전체</option>
            <option value="1">예외만</option>
            <option value="0">예외 아님</option>
          </SearchSelect>
          {(kind === "all" || HAS_DEPLOY.includes(kind)) && (
            <SearchSelect aria-label="배포" value={draft.deployed ?? ""} onChange={set("deployed")} style={compact}>
              <option value="">배포 전체</option>
              <option value="1">배포 중</option>
              <option value="0">배포 안 됨</option>
            </SearchSelect>
          )}
          {kind !== "all" && HAS_SECTION.includes(kind) && (
            <SearchSelect aria-label="영역" value={draft.section ?? ""} onChange={set("section")} style={compact}>
              <option value="">영역 전체</option>
              {SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SearchSelect>
          )}
          <SearchSelect aria-label="기간 기준" value={draft.date_by ?? "reg"} onChange={set("date_by")} style={compact}>
            <option value="reg">등록일</option>
            <option value="seen">마지막 관측일</option>
          </SearchSelect>
          <SearchSelect aria-label="기간" value={draft.days ?? ""} onChange={(e) => setDraft({ ...draft, days: e.target.value || undefined, from: undefined, to: undefined })} style={compact}>
            <option value="">기간 전체</option>
            <option value="7">최근 7일</option>
            <option value="30">최근 30일</option>
            <option value="90">최근 90일</option>
            <option value="365">최근 1년</option>
          </SearchSelect>
          {(applied.from || applied.to) && <SpanChip from={applied.from} to={applied.to} by={applied.date_by} onClear={clearSpan} />}
        </div>
      </SearchBar>
      {hsbEmpty ? (
        <TableBlock guide="pattern-table">
          <TableEmptyState>등록된 {KIND_LABEL.hsb} 패턴이 없습니다</TableEmptyState>
        </TableBlock>
      ) : (
        // 쿼리(종류 + 조건)마다 다시 마운트 — 요청 중에 탭 · 검색을 바꿔도 옛 응답 · 옛 오류가 새 표에 남지 않는다
        // (common usePagedNav 는 요청 중이면 새 요청을 버린다)
        <SearchResults key={`${kind}?${query}`} kind={kind} filters={applied} onRowClick={setSelected} />
      )}
      <Drawer isOpen={selected !== null} onClose={() => setSelected(null)} width="560px">
        {selected &&
          (selected.except_key ? (
            <ExceptKeyDrawer key={`${selected.kind}-${rowKey(selected)}`} row={selected} onClose={() => setSelected(null)} />
          ) : (
            <SignatureDetail key={`${selected.kind}-${selected.id}`} kind={selected.kind} id={selected.id!} onClose={() => setSelected(null)} />
          ))}
      </Drawer>
    </>
  );
}

export function SearchPage() {
  const { can, loaded } = useFeatures(PATTERN_APP);
  return (
    <PageShell title="패턴 검색" guide={SEARCH_GUIDE}>
      {loaded && (can(PatternFeature.VIEW) ? <SearchContent /> : <AppCenterMessage>패턴을 볼 권한이 없습니다</AppCenterMessage>)}
    </PageShell>
  );
}
