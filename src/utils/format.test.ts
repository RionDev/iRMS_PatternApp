import { describe, expect, it } from "vitest";
import { showsSourceColumn } from "./format";

describe("showsSourceColumn (구분 칸 — BE 와 같은 규칙)", () => {
  const md5 = "d4e35a0dfcad3fc54a11d885df349f9a";
  it("16자 해시 검색은 지금처럼", () => {
    expect(showsSourceColumn("ihb", { q: "f2d51a2671d997a4" })).toBe(true);
    expect(showsSourceColumn("hdb", { q: "f2d51a2671d997a4" })).toBe(false);
  });
  it("근거 샘플이면 IHB · MDB · 전체 탭(32 · 64자 해시 제외)", () => {
    expect(showsSourceColumn("mdb", { sample: md5 })).toBe(true);
    expect(showsSourceColumn("hdb", { sample: md5 })).toBe(false);
    expect(showsSourceColumn("all", { sample: md5 })).toBe(true);
    expect(showsSourceColumn("all", { sample: md5, q: md5 })).toBe(false);
    expect(showsSourceColumn("all", {})).toBe(false);
  });
});
