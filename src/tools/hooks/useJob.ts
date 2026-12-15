import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { errorText } from "../../utils/format";
import { getJob } from "../services/toolsService";
import type { JobDetail } from "../types";
import { jobBusy } from "../utils/tree";

export const POLL_MS = 1000;

/**
 * 작업 하나를 읽고, 추출이나 예외 · 등록이 도는 동안 1초마다 다시 읽는다.
 * 요청은 겹치지 않는다 — 앞 요청이 끝난 뒤에 다음을 건다. 작업 id 가 바뀌면 늦게 온 앞 응답은 버린다.
 */
export function useJob(jobId: string | null) {
  const [job, setJob] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const gen = useRef(0);
  const inflight = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const load = useCallback(async () => {
    if (!jobId) return;
    if (inflight.current) {
      again.current = true; // 지금 요청이 끝나면 한 번 더
      return;
    }
    clear();
    inflight.current = true;
    again.current = false;
    const my = gen.current;
    let next: number | null = null;
    try {
      const j = await getJob(jobId);
      if (my !== gen.current) return;
      setJob(j);
      setError(null);
      busyRef.current = jobBusy(j);
      if (busyRef.current) next = POLL_MS;
    } catch (e) {
      if (my !== gen.current) return;
      if (axios.isAxiosError(e) && e.response?.status === 404) {
        setGone(true);
        setJob(null);
        busyRef.current = false;
      } else {
        setError(errorText(e));
        if (busyRef.current) next = POLL_MS; // 잠깐 끊긴 것 — 도는 중이면 계속 본다
      }
    } finally {
      if (my === gen.current) {
        inflight.current = false;
        if (again.current) next = 0;
        if (next != null) timer.current = setTimeout(() => void load(), next);
      }
    }
  }, [jobId]);

  useEffect(() => {
    gen.current += 1;
    inflight.current = false;
    again.current = false;
    busyRef.current = false;
    clear();
    setJob(null);
    setError(null);
    setGone(false);
    void load();
    return () => {
      gen.current += 1; // 화면을 떠난 뒤 온 응답은 버린다
      clear();
    };
  }, [load]);

  /** 시작 · 중지 직후처럼 지금 바로 다시 읽기 (도는 중이면 그 뒤로 1초마다 이어진다) */
  const refresh = useCallback(() => void load(), [load]);

  return { job, error, gone, refresh, setJob };
}
