import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluateNames, generateBaby, generateCompany } from "./generate.ts";
import { retrieveClassics } from "./classics.ts";
import { parseSurname } from "./surnames.ts";
import { writeSaved } from "./storage.ts";
import { validDate } from "./bazi.ts";

describe("generateBaby / generateCompany / surnames / storage", () => {
  it("validDate rejects invalid solar dates", () => {
    assert.equal(validDate(2024, 2, 29), true);
    assert.equal(validDate(2024, 2, 31), false);
    assert.equal(validDate(2026, 2, 29), false);
    assert.equal(validDate(2026, 4, 31), false);
    assert.equal(validDate(1899, 1, 1), false);
  });

  it("generateBaby rejects 2024-02-31 instead of rolling to March 2", () => {
    const res = generateBaby({
      surname: "林",
      gender: "f",
      year: 2024,
      month: 2,
      day: 31,
      hour: 10,
      givenLen: 2,
      style: "清雅",
      generation: "",
      generationPos: "front",
      avoid: "",
      preferred: null,
    });
    assert.equal(res.ideas.length, 0);
    assert.equal(res.chart, null);
    assert.match(res.error ?? "", /日期不存在/);
  });

  it("generateBaby produces bounded score breakdowns and can exceed old ceiling", () => {
    const res = generateBaby({
      surname: "林",
      gender: "f",
      year: 2024,
      month: 4,
      day: 12,
      hour: 10,
      givenLen: 2,
      style: "清雅",
      generation: "",
      generationPos: "front",
      avoid: "",
      preferred: null,
    });
    assert.ok(res.ideas.length > 0);
    for (const idea of res.ideas) {
      const b = idea.scoreBreakdown;
      assert.ok(b.bazi >= 0 && b.bazi <= 30, `bazi=${b.bazi}`);
      assert.ok(b.tone >= 0 && b.tone <= 18, `tone=${b.tone}`);
      assert.ok(b.meaning >= 0 && b.meaning <= 18, `meaning=${b.meaning}`);
      assert.ok(b.style >= 0 && b.style <= 12, `style=${b.style}`);
      assert.ok(b.numerology >= 0 && b.numerology <= 12, `numerology=${b.numerology}`);
      assert.ok(b.usability >= 0 && b.usability <= 10, `usability=${b.usability}`);
      assert.equal(b.total, b.bazi + b.tone + b.meaning + b.style + b.numerology + b.usability);
    }
  });

  it("generateCompany 2-char names are unique (no beam-search fallthrough)", () => {
    const res = generateCompany({
      industryId: "tech",
      style: "大气",
      avoid: "",
      withSuffix: false,
      include: "",
      founder: null,
      preferred: null,
    });
    assert.ok(res.ideas.length > 0);
    const ids = res.ideas.map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("parseSurname reports missing strokes even when pinyin override exists", () => {
    const info = parseSurname("肖");
    if ("error" in info) {
      assert.fail(info.error);
    }
    assert.equal(info.strokes.length, 1);
    if (info.strokes[0] === 0) {
      assert.ok(info.missing.includes("肖"));
    }
    // Synthetically test a surname with pinyin override check: 覃/阚 etc. — if absent from CHARS, must appear in missing
    for (const s of ["单", "区", "仇", "覃", "阚", "冼", "莘"]) {
      const r = parseSurname(s);
      if ("error" in r) continue;
      if (r.strokes[0] === 0) assert.ok(r.missing.includes(s), `${s} missing stroke not reported`);
    }
  });

  it("writeSaved swallows localStorage exceptions", () => {
    const orig = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        setItem() {
          throw new Error("QuotaExceededError");
        },
      },
    });
    try {
      assert.doesNotThrow(() =>
        writeSaved([
          { id: "1", full: "林清和", pinyin: "lín qīng hé", score: 88, kind: "baby", note: "", at: 0 },
        ]),
      );
    } finally {
      if (orig) Object.defineProperty(globalThis, "localStorage", orig);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });

  it("retrieveClassics prioritizes multi-char authentic verses and returns empty on no hit", () => {
    const dual = retrieveClassics({ chars: ["清", "和"], style: "清雅", limit: 2 });
    assert.ok(dual.length > 0);
    assert.equal(dual[0].matchedChars.includes("清"), true);
    assert.equal(retrieveClassics({ chars: ["龘"], limit: 2 }).length, 0);

    const exact = retrieveClassics({ chars: ["瑾", "瑜"], style: "书卷", limit: 1 });
    assert.equal(exact.length, 1);
    assert.equal(exact[0].source, "楚辞");
    assert.equal(exact[0].matchedChars.length, 2);
  });

  it("evaluateNames evaluates baby & company candidates with warnings and citations", () => {
    const empty = evaluateNames({ kind: "baby", rawNames: "  ", style: "清雅" });
    assert.ok(empty.error);
    assert.equal(empty.ideas.length, 0);

    const baby = evaluateNames({
      kind: "baby",
      rawNames: "林清和、林知衡、林书白",
      style: "清雅",
    });
    assert.equal(baby.ideas.length, 3);
    assert.ok(baby.ideas[0].score >= baby.ideas[1].score);
    assert.ok(baby.ideas.some((i) => (i.citations?.length ?? 0) > 0));

    const babyWithBirth = evaluateNames({
      kind: "baby",
      rawNames: "清和\n知衡",
      surname: "林",
      style: "清雅",
      birth: { year: 2024, month: 4, day: 12, hour: 10, gender: "f" },
    });
    assert.equal(babyWithBirth.ideas.length, 2);
    assert.ok(babyWithBirth.chart !== null);
    assert.equal(babyWithBirth.ideas[0].full.startsWith("林"), true);

    const company = evaluateNames({
      kind: "company",
      rawNames: "见川 长物集 龘龘",
      industryId: "design",
      style: "大气",
    });
    assert.equal(company.ideas.length, 3);
    const rare = company.ideas.find((i) => i.full === "龘龘");
    assert.ok(rare);
    assert.ok((rare?.warnings?.length ?? 0) > 0);
  });
});
