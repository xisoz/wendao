import { INDUSTRIES, type StyleId } from "./catalog.ts";
import { addElements, buildChart, lackElements, validDate } from "./bazi.ts";
import { retrieveClassics } from "./classics.ts";
import { NAME_POOL, lookup, lookupName } from "./lexicon.ts";
import { brandNumber, buildWuge, generates, wugeScore } from "./numerology.ts";
import { initialOf, openEnding, patternOf, toneMark } from "./pinyin.ts";
import { parseSurname, surnamePinyin } from "./surnames.ts";
import type { Chart, El, Gender, Lexeme, NameIdea, ScoreBreakdown, SurnameInfo } from "./types.ts";

const BAN = new Set("命弱吻呵呼叹告骨骚巫死病亡鬼偷骗恨毒惨坟尸凶祸巾帕布号".split(""));

const BAD_SOUND = ["fanjian", "wangba", "shibai", "daomei", "sangxin", "choulou", "baichi"];
const AWKWARD_SOUNDS = [
  ...BAD_SOUND,
  "duzi",
  "shizhen",
  "fantong",
  "wuli",
  "laishi",
  "meiqian",
  "siren",
  "baishe",
  "shabi",
];

function collectWarnings(
  chars: Lexeme[],
  fullPys: string[],
  fullTones: number[],
  missingChars: string[] = [],
): string[] {
  const warnings: string[] = [];
  const joinedPy = fullPys.filter(Boolean).join("");
  if (joinedPy && AWKWARD_SOUNDS.some((s) => joinedPy.includes(s))) {
    warnings.push("连读拼音接近常见谐音词，建议大声多读几遍确认听感。");
  }
  if (fullTones.length >= 2 && new Set(fullTones).size === 1) {
    warnings.push("全名声调相同，连读起伏偏平。");
  }
  let maxThirdRun = 0;
  let run = 0;
  for (const t of fullTones) {
    if (t === 3) {
      run += 1;
      if (run > maxThirdRun) maxThirdRun = run;
    } else {
      run = 0;
    }
  }
  if (maxThirdRun >= 3) {
    warnings.push("连续出现多个上声（三声），快读时容易拗口。");
  }
  const initials = fullPys.map(initialOf).filter(Boolean);
  if (initials.length >= 2 && initials.every((initial) => initial === initials[0])) {
    warnings.push("声母相同，连读略显绕口。");
  }
  if (chars.some((c) => c.st >= 18)) {
    warnings.push("包含康熙笔画偏多的字（18 画以上），日常手写或考试书写耗时稍高。");
  }
  if (chars.some((c) => RARE.has(c.c) || c.gloss.includes("宜慎"))) {
    warnings.push("含偏生僻或需留意语境的字，建议结合日常使用场景复核。");
  }
  if (missingChars.length > 0) {
    warnings.push(`「${missingChars.join("、")}」未收入常用起名字库，相关笔画与五行按常规略过。`);
  }
  return warnings;
}

export type EvaluateRequest = {
  kind: "baby" | "company";
  rawNames: string;
  surname?: string;
  style: StyleId;
  industryId?: string;
  birth?: {
    year: number;
    month: number;
    day: number;
    hour: number | null;
    minute?: number | null;
    longitude?: number | null;
    gender: Gender;
  } | null;
};

export type BabyRequest = {
  surname: string;
  gender: Gender;
  year: number;
  month: number;
  day: number;
  hour: number | null;
  minute?: number | null;
  longitude?: number | null;
  givenLen: 1 | 2;
  style: StyleId;
  generation: string;
  generationPos: "front" | "back";
  avoid: string;
  preferred: El[] | null;
  batch?: number;
};

export type CompanyRequest = {
  industryId: string;
  style: StyleId;
  avoid: string;
  withSuffix: boolean;
  include: string;
  founder: { year: number; month: number; day: number; hour: number | null; minute?: number | null; longitude?: number | null; gender: Gender } | null;
  preferred: El[] | null;
  batch?: number;
};

export type NameResult = {
  ideas: NameIdea[];
  chart: Chart | null;
  error?: string;
  yong: El[];
  note?: string;
  diagnosis?: string;
  page: number;
  pages: number;
};

function avoidSet(raw: string): Set<string> {
  return new Set([...raw.trim()].filter((ch) => /\p{Script=Han}/u.test(ch)));
}

function usableBaby(p: Lexeme, gender: Gender, avoid: Set<string>): boolean {
  if (BAN.has(p.c) || avoid.has(p.c)) return false;
  if (p.gloss.length < 4) return false;
  if (p.use === "号") return false;
  if (p.g !== "n" && p.g !== gender) return false;
  return true;
}

function elFit(el: El, yong: El[], xi: El[]): number {
  if (yong.includes(el)) return 22;
  if (xi.includes(el)) return 12;
  if (yong.some((y) => generates(el, y))) return 14;
  return 3;
}

const RARE = new Set("斓绢萝菀缨缭缮罡骊骠鬓髻帕巾布巫骚吻呵呼叹告骨".split(""));

function styleFit(tags: string[], style: StyleId): number {
  if (style === "不限") return 4;
  return tags.includes(style) ? 14 : 0;
}

function toneFit(tones: number[]): number {
  const p = patternOf(tones);
  const good3 = new Set(["平仄平", "仄平仄", "平平仄", "仄仄平"]);
  const good2 = new Set(["平仄", "仄平"]);
  if (new Set(tones).size === 1) return 0;
  if (tones.length >= 3 && good3.has(p)) return 16;
  if (tones.length === 2 && good2.has(p)) return 16;
  if (tones.length >= 3 && (p === "平仄仄" || p === "仄平平")) return 10;
  return 7;
}

function badPhonetics(pys: string[]): boolean {
  const joined = pys.join("");
  return BAD_SOUND.some((s) => joined.includes(s));
}

function naturalFit(chars: Lexeme[], style: StyleId): number {
  let score = 0;
  score -= chars.reduce((s, c) => s + (RARE.has(c.c) ? 14 : 0), 0);
  score -= chars.reduce((s, c) => s + (c.gloss.includes("宜慎") || c.gloss.includes("稍") ? 8 : 0), 0);
  if (chars.length >= 2) {
    const shared = chars[0]?.tags.filter((t) => chars[1]?.tags.includes(t)) ?? [];
    if (shared.length) score += 8;
    if (style !== "不限" && chars.every((c) => c.tags.includes(style))) score += 6;
    if (chars.every((c) => c.st >= 18)) score -= 6;
  }
  return score;
}

function clampScore(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function elementWeight(el: El, yong: El[], xi: El[]): number {
  if (yong.includes(el)) return 1;
  if (xi.includes(el)) return 0.72;
  if (yong.some((target) => generates(el, target))) return 0.52;
  return 0.18;
}

function baziScore(chars: Lexeme[], yong: El[], xi: El[], lack: El[]): number {
  const average = chars.reduce((sum, c) => sum + elementWeight(c.el, yong, xi), 0) / chars.length;
  let score = average * 26;
  if (lack.length && chars.some((c) => lack.includes(c.el))) score += 2;
  if (yong.length > 1 && chars.every((c) => yong.includes(c.el) || xi.includes(c.el))) score += 2;
  if (chars.length >= 2 && new Set(chars.map((c) => c.el)).size === 1) score -= 2;
  return clampScore(score, 0, 30);
}

function toneScore(tones: number[], pys: string[]): number {
  const base = toneFit(tones);
  let score = base > 0 ? (base / 16) * 16 : 0;
  if (base > 0 && openEnding(pys[pys.length - 1] ?? "")) score += 2;
  const initials = pys.map(initialOf).filter(Boolean);
  if (initials.length >= 2 && initials.every((initial) => initial === initials[0])) score -= 4;
  return clampScore(score, 0, 18);
}

function meaningScore(chars: Lexeme[]): number {
  let score = 10;
  let clean = true;
  let longGloss = 0;
  for (const char of chars) {
    if (RARE.has(char.c)) { score -= 3; clean = false; }
    if (char.gloss.includes("宜慎") || char.gloss.includes("稍")) { score -= 3; clean = false; }
    if (char.gloss.includes("字库著录")) { score -= 2; clean = false; }
    else if (char.gloss.length >= 8) longGloss += 2;
  }
  score += Math.min(4, longGloss);
  if (chars.length >= 2) {
    const shared = chars[0]?.tags.filter((tag) => chars[1]?.tags.includes(tag)) ?? [];
    if (shared.length) score += 2;
    if (chars.every((char) => char.st >= 18)) { score -= 2; clean = false; }
  }
  if (clean) score += 2;
  return clampScore(score, 0, 18);
}

function styleScore(chars: Lexeme[], style: StyleId): number {
  if (style === "不限") return 8;
  const matched = chars.filter((char) => char.tags.includes(style)).length;
  return clampScore((matched / chars.length) * 12, 0, 12);
}

function numerologyScore(
  wuge: ReturnType<typeof buildWuge>,
  brand: ReturnType<typeof brandNumber>,
): number {
  if (wuge) return clampScore(6 + wugeScore(wuge) * 0.2, 0, 12);
  if (!brand) return 6;
  if (brand.level === "大吉") return 12;
  if (brand.level === "吉") return 9;
  if (brand.level === "平") return 5;
  return 2;
}

function usabilityScore(chars: Lexeme[], kind: "baby" | "company"): number {
  let score = 10;
  for (const char of chars) {
    if (RARE.has(char.c)) score -= 2;
    if (char.st >= 20) score -= 1;
    if (char.gloss.includes("宜慎")) score -= 1;
  }
  if (kind === "company" && chars.length > 4) score -= Math.min(5, (chars.length - 4) * 1.2);
  return clampScore(score, 0, 10);
}

function scoreName(input: {
  chars: Lexeme[];
  yong: El[];
  xi: El[];
  lack: El[];
  tones: number[];
  pys: string[];
  style: StyleId;
  wuge: ReturnType<typeof buildWuge>;
  brand: ReturnType<typeof brandNumber>;
  kind: "baby" | "company";
}): ScoreBreakdown {
  const bazi = baziScore(input.chars, input.yong, input.xi, input.lack);
  const tone = toneScore(input.tones, input.pys);
  const meaning = meaningScore(input.chars);
  const style = styleScore(input.chars, input.style);
  const numerology = numerologyScore(input.wuge, input.brand);
  const usability = usabilityScore(input.chars, input.kind);
  const total = bazi + tone + meaning + style + numerology + usability;
  return { bazi, tone, meaning, style, numerology, usability, total };
}

function takePage(list: Scored[], batch: number | undefined, size = 12): { picked: Scored[]; page: number; pages: number } {
  const wide = diversify(list, 36).sort((a, b) => b.score - a.score);
  const pages = Math.max(1, Math.ceil(wide.length / size));
  const page = ((batch ?? 0) % pages + pages) % pages;
  return { picked: wide.slice(page * size, page * size + size), page, pages };
}

function asLexeme(ch: string): Lexeme | null {
  const named = lookupName(ch);
  if (named) return named;
  const g = lookup(ch);
  if (!g || BAN.has(ch)) return null;
  return { ...g, g: "n", use: "皆", tags: [], gloss: "字库著录其音、部首与康熙笔画" };
}

type Scored = { chars: Lexeme[]; score: number; breakdown: ScoreBreakdown };

function diversify(list: Scored[], n: number): Scored[] {
  const out: Scored[] = [];
  const head = new Map<string, number>();
  const tail = new Map<string, number>();
  const sigs = new Set<string>();
  const push = (item: Scored, loose: boolean) => {
    const a = item.chars[0]?.c ?? "";
    const b = item.chars[item.chars.length - 1]?.c ?? "";
    const sig = item.chars.map((c) => c.c).sort().join("");
    if (sigs.has(sig)) return false;
    if (!loose) {
      if ((head.get(a) ?? 0) >= 1) return false;
      if ((tail.get(b) ?? 0) >= 1) return false;
    }
    out.push(item);
    sigs.add(sig);
    head.set(a, (head.get(a) ?? 0) + 1);
    tail.set(b, (tail.get(b) ?? 0) + 1);
    return true;
  };
  for (const item of list) {
    push(item, false);
    if (out.length >= n) return out;
  }
  for (const item of list) {
    if (out.some((x) => x.chars.map((c) => c.c).join("") === item.chars.map((c) => c.c).join(""))) continue;
    push(item, true);
    if (out.length >= n) break;
  }
  return out;
}

function brief(input: {
  chars: Lexeme[];
  lack: El[];
  yong: El[];
  manual: boolean;
  pattern: string;
  wuge: ReturnType<typeof buildWuge>;
  brandTitle: string | null;
  surname: SurnameInfo | null;
  hourKnown: boolean;
  kind: "baby" | "company";
}): { meaning: string; basis: string[]; note: string; fills: El[]; reasons: string[] } {
  const { chars, lack, manual, pattern, wuge, surname } = input;
  const meaning = chars.map((c) => `${c.c}，${c.gloss}`).join("。") + "。";
  const fills = [...new Set(chars.map((c) => c.el).filter((e) => lack.includes(e)))];
  const own = chars.map((c) => `${c.c}属${c.el}`).join("、");
  const basis: string[] = [];
  if (manual) {
    basis.push(`五行：按手选的${input.yong.join("、")}取字，没有改用命局里的所缺。用字是${own}。`);
  } else if (lack.length) {
    const context = input.kind === "baby" ? "合姓与四柱之后" : "合创办人四柱之后";
    basis.push(
      fills.length
        ? `五行：${context}，所缺是${lack.join("、")}。${own}，补上${fills.join("、")}。`
        : `五行：${context}，所缺是${lack.join("、")}。这一组没能直接补上，只作音义备选。用字是${own}。`,
    );
  } else {
    const context = input.kind === "baby" ? "合姓之后没有明显所缺" : "当前命局没有明显所缺";
    basis.push(`五行：${context}，按喜用${input.yong.join("、")}轻取。用字是${own}。`);
  }
  const tonesOk = pattern === "平仄" || pattern === "仄平" || pattern === "平仄平" || pattern === "仄平仄" || pattern === "平平仄" || pattern === "仄仄平";
  basis.push(`音律：平仄是${pattern}。${tonesOk ? "声调错开，叫起来不粘在一个调上。" : "声调可以接受，没有同音连读。"}`);
  if (wuge) {
    basis.push(
      `笔画：按《康熙字典》繁体口径，人格${wuge.ren.reduced}（${wuge.ren.level}），总格${wuge.zong.reduced}（${wuge.zong.level}）。三才${wuge.sancai}，${wuge.sancaiNote}`,
    );
  } else if (input.brandTitle) {
    basis.push(`笔画：按《康熙字典》繁体口径，字号数理${input.brandTitle}。`);
  }
  if (surname?.els.length) {
    basis.push(`姓氏：${surname.text}属${surname.els.join("、")}，已计入五行，不单看八字。`);
  }
  const note = input.kind === "baby"
    ? `生日按公历换节气排四柱${input.hourKnown ? "" : "，时辰未填，时柱没算"}。缺与弱按干支加权，再加上姓的五行。字义来自取名字库，不是随口凑的。这是对照用的依据，不是命运结论。`
    : `字号先看行业五行${input.hourKnown ? "，并按创办人四柱所缺来补" : ""}。字义与康熙笔画写在上面，方便核对。这是起名参照，不是旺衰承诺。`;
  const reasons = [
    fills.length ? `补${fills.join("、")}。${meaning}` : meaning,
    ...basis,
  ];
  return { meaning, basis, note, fills, reasons };
}

function explainBaby(
  surname: SurnameInfo,
  chars: Lexeme[],
  yong: El[],
  lack: El[],
  manual: boolean,
  hourKnown: boolean,
  style: StyleId,
  wuge: ReturnType<typeof buildWuge>,
): { reasons: string[]; pattern: string; meaning: string; basis: string[]; note: string; fills: El[] } {
  const tones = [...surname.pys.map((p) => p.tone), ...chars.map((c) => c.tone)];
  const pattern = patternOf(tones);
  const explained = brief({
    chars,
    lack,
    yong,
    manual,
    pattern,
    wuge,
    brandTitle: null,
    surname,
    hourKnown,
    kind: "baby",
  });
  if (style !== "不限" && chars.some((c) => c.tags.includes(style))) {
    explained.basis.push(`气质：偏向${style}，字的意象与此相符。`);
  }
  return { ...explained, pattern };
}

export function generateBaby(req: BabyRequest): NameResult {
  const parsed = parseSurname(req.surname);
  if ("error" in parsed) return { ideas: [], chart: null, error: parsed.error, yong: [], page: 0, pages: 0 };
  if (!req.year || !req.month || !req.day) return { ideas: [], chart: null, error: "补上公历生日。", yong: [], page: 0, pages: 0 };
  if (!validDate(req.year, req.month, req.day)) return { ideas: [], chart: null, error: "公历日期不存在，请检查月和日。", yong: [], page: 0, pages: 0 };
  const chart = buildChart({
    year: req.year,
    month: req.month,
    day: req.day,
    hour: req.hour,
    minute: req.minute,
    longitude: req.longitude,
    gender: req.gender,
  });
  const combined = addElements(chart.counts, parsed.els);
  const lack = lackElements(combined);
  const manual = !!(req.preferred && req.preferred.length);
  const yong = manual ? (req.preferred as El[]) : lack.length ? lack : chart.yong;
  const xi = manual ? [] : chart.yong.filter((e) => !yong.includes(e));
  const avoid = avoidSet(req.avoid);
  for (const ch of parsed.chars) avoid.add(ch);
  const fixedRaw = [...req.generation.trim()].find((ch) => /\p{Script=Han}/u.test(ch)) ?? "";
  const fixed = fixedRaw ? asLexeme(fixedRaw) : null;
  if (fixedRaw && !fixed) return { ideas: [], chart, error: `字库没有「${fixedRaw}」，辈分字换一个。`, yong, page: 0, pages: 0 };

  let bag = NAME_POOL.filter((p) => usableBaby(p, req.gender, avoid));
  bag.sort((a, b) => elFit(b.el, yong, xi) + styleFit(b.tags, req.style) - (elFit(a.el, yong, xi) + styleFit(a.tags, req.style)));
  bag = bag.slice(0, 36);
  if (fixed && !bag.some((p) => p.c === fixed.c)) bag = [fixed, ...bag];

  const surnameTones = parsed.pys.map((p) => p.tone);
  const surnamePy = parsed.pys.map((p) => p.py);
  const scored: Scored[] = [];

  const consider = (chars: Lexeme[]) => {
    if (chars.some((c, i) => chars.findIndex((x) => x.c === c.c) !== i)) return;
    if (fixed && !chars.some((c) => c.c === fixed.c)) return;
    if (req.givenLen === 2 && fixed && req.generationPos === "front" && chars[0]?.c !== fixed.c) return;
    if (req.givenLen === 2 && fixed && req.generationPos === "back" && chars[1]?.c !== fixed.c) return;
    const pys = [...surnamePy, ...chars.map((c) => c.py)];
    if (pys.some((p) => !p) || badPhonetics(pys)) return;
    if (new Set(pys).size !== pys.length) return;
    if (!manual && lack.length && !chars.some((c) => lack.includes(c.el))) return;
    const tones = [...surnameTones, ...chars.map((c) => c.tone as number)];
    const w = buildWuge(parsed.strokes, chars.map((c) => c.st));
    const breakdown = scoreName({
      chars,
      yong,
      xi,
      lack: manual ? [] : lack,
      tones,
      pys,
      style: req.style,
      wuge: w,
      brand: null,
      kind: "baby",
    });
    scored.push({ chars, score: breakdown.total, breakdown });
  };

  if (req.givenLen === 1) {
    for (const a of bag) consider([a]);
  } else {
    for (const a of bag) {
      for (const b of bag) {
        if (a.c === b.c) continue;
        consider([a, b]);
      }
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const { picked, page, pages } = takePage(scored, req.batch);
  const sp = surnamePinyin(parsed);
  const ideas: NameIdea[] = picked.map(({ chars, score, breakdown }) => {
    const wuge = buildWuge(parsed.strokes, chars.map((c) => c.st));
    const meta = explainBaby(parsed, chars, yong, lack, manual, chart.hourKnown, req.style, wuge);
    const given = chars.map((c) => c.c).join("");
    const py = `${sp} ${chars.map((c) => toneMark(c.py, c.tone)).join(" ")}`.trim();
    const citations = retrieveClassics({ chars: chars.map((c) => c.c), style: req.style, limit: 2 });
    if (citations[0]) {
      meta.basis.push(`典籍：见于《${citations[0].source}·${citations[0].chapter}》“${citations[0].quote}”`);
    }
    const fullPys = [...surnamePy, ...chars.map((c) => c.py)];
    const fullTones = [...surnameTones, ...chars.map((c) => c.tone as number)];
    const warnings = collectWarnings(chars, fullPys, fullTones);
    return {
      id: `${parsed.text}${given}`,
      full: `${parsed.text}${given}`,
      given,
      pinyin: py,
      score,
      scoreBreakdown: breakdown,
      chars,
      pattern: meta.pattern,
      reasons: meta.reasons,
      meaning: meta.meaning,
      basis: meta.basis,
      note: meta.note,
      fills: meta.fills,
      wuge,
      kind: "baby" as const,
      citations,
      warnings,
    };
  });
  const note = parsed.missing.length
    ? `字库未收${parsed.missing.join("")}的康熙笔画，五格先不计这几个字。`
    : undefined;
  const sur = parsed.els.length ? `姓「${parsed.text}」属${parsed.els.join("、")}，已计入。` : "";
  const baziLack = chart.lack.length ? `四柱偏缺${chart.lack.join("、")}。` : "四柱没有明显所缺。";
  const diagnosis = lack.length
    ? `${baziLack}${sur}合在一起仍宜补${lack.join("、")}，下面的名字优先用这些字。`
    : `${baziLack}${sur}合在一起五行比较齐，名字按喜用轻取。`;
  if (!ideas.length) {
    return { ideas, chart, yong, note, diagnosis, page: 0, pages: 0, error: "这个条件下凑不出名字。放宽气质，或先去掉辈分字。" };
  }
  return { ideas, chart, yong, note, diagnosis, page, pages };
}

export function generateCompany(req: CompanyRequest): NameResult {
  const industry = INDUSTRIES.find((i) => i.id === req.industryId) ?? INDUSTRIES[0];
  if (!industry) return { ideas: [], chart: null, error: "先选行业。", yong: [], page: 0, pages: 0 };
  let chart: Chart | null = null;
  if (req.founder) {
    chart = buildChart({
      year: req.founder.year,
      month: req.founder.month,
      day: req.founder.day,
      hour: req.founder.hour,
      minute: req.founder.minute,
      longitude: req.founder.longitude,
      gender: req.founder.gender,
    });
  }
  const lack = chart ? chart.lack : [];
  const manual = !!(req.preferred && req.preferred.length);
  const yong = manual ? (req.preferred as El[]) : lack.length ? lack : industry.els;
  const xi = manual ? [] : chart ? chart.yong.filter((e) => !yong.includes(e)) : industry.els.filter((e) => !yong.includes(e));
  const avoid = avoidSet(req.avoid);
  const fixedRaw = [...req.include.trim()].find((ch) => /\p{Script=Han}/u.test(ch)) ?? "";
  const fixed = fixedRaw ? asLexeme(fixedRaw) : null;
  if (fixedRaw && !fixed) return { ideas: [], chart, error: `字库没有「${fixedRaw}」。`, yong, page: 0, pages: 0 };

  let bag = NAME_POOL.filter((p) => {
    if (BAN.has(p.c) || avoid.has(p.c)) return false;
    if (p.gloss.length < 4) return false;
    return p.use === "号" || p.use === "皆";
  });
  if (bag.length < 24) {
    bag = NAME_POOL.filter((p) => !BAN.has(p.c) && !avoid.has(p.c) && p.gloss.length >= 4);
  }
  bag.sort(
    (a, b) =>
      elFit(b.el, yong, xi) + styleFit(b.tags, req.style) -
      (elFit(a.el, yong, xi) + styleFit(a.tags, req.style)),
  );
  bag = bag.slice(0, 40);
  if (fixed && !bag.some((p) => p.c === fixed.c)) bag = [fixed, ...bag];

  const scored: Scored[] = [];
  const consider = (chars: Lexeme[]) => {
    if (new Set(chars.map((c) => c.c)).size !== chars.length) return;
    if (fixed && !chars.some((c) => c.c === fixed.c)) return;
    const pys = chars.map((c) => c.py);
    if (badPhonetics(pys) || new Set(pys).size !== pys.length) return;
    if (!manual && lack.length && !chars.some((c) => lack.includes(c.el))) return;
    const tones = chars.map((c) => c.tone as number);
    const brand = brandNumber(chars.map((c) => c.st));
    const breakdown = scoreName({
      chars,
      yong,
      xi,
      lack: manual ? [] : lack,
      tones,
      pys,
      style: req.style,
      wuge: null,
      brand,
      kind: "company",
    });
    scored.push({ chars, score: breakdown.total, breakdown });
  };

  const quickScore = (chars: Lexeme[]) => {
    const tones = chars.map((c) => c.tone as number);
    let score =
      chars.reduce((s, c) => s + elFit(c.el, yong, xi), 0) / chars.length +
      toneFit(tones) +
      chars.reduce((s, c) => s + styleFit(c.tags, req.style), 0) / chars.length +
      naturalFit(chars, req.style);
    for (let i = 1; i < chars.length; i++) {
      const shared = chars[i - 1]?.tags.filter((tag) => chars[i]?.tags.includes(tag)) ?? [];
      if (shared.length) score += 3;
    }
    if (fixed && chars.some((c) => c.c === fixed.c)) score += 30;
    return score;
  };

  const companyLengths = [2, 3, 4, 5, 6, 7, 8];
  const generateForLength = (length: number) => {
    const poolSize = length === 2 ? 40 : length === 3 ? 20 : length === 4 ? 16 : length === 5 ? 14 : length === 6 ? 12 : 10;
    const lengthBag = bag.slice(0, poolSize);
    if (length === 2) {
      for (const a of lengthBag) for (const b of lengthBag) if (a.c !== b.c) consider([a, b]);
      return;
    } else if (length === 3) {
      for (const a of lengthBag) {
        for (const b of lengthBag) {
          if (a.c === b.c) continue;
          for (const c of lengthBag) {
            if (c.c === a.c || c.c === b.c) continue;
            consider([a, b, c]);
          }
        }
      }
      return;
    }

    // Longer company names use beam search instead of a full cartesian product.
    const beamWidth = length === 4 ? 180 : length === 5 ? 150 : length === 6 ? 120 : length === 7 ? 100 : 90;
    let beam: Lexeme[][] = [[]];
    for (let position = 0; position < length; position++) {
      const expanded: Lexeme[][] = [];
      for (const chars of beam) {
        for (const candidate of lengthBag) {
          if (chars.some((c) => c.c === candidate.c || c.py === candidate.py)) continue;
          const next = [...chars, candidate];
          if (badPhonetics(next.map((c) => c.py))) continue;
          expanded.push(next);
        }
      }
      expanded.sort((a, b) => quickScore(b) - quickScore(a));
      const fixedCandidates = fixed ? expanded.filter((chars) => chars.some((c) => c.c === fixed.c)) : [];
      const ordinaryCandidates = fixed ? expanded.filter((chars) => !chars.some((c) => c.c === fixed.c)) : expanded;
      const fixedQuota = fixed ? Math.min(Math.ceil(beamWidth / 3), fixedCandidates.length) : 0;
      beam = [
        ...fixedCandidates.slice(0, fixedQuota),
        ...ordinaryCandidates.slice(0, beamWidth - fixedQuota),
      ];
    }
    for (const chars of beam) consider(chars);
  };

  for (const length of companyLengths) generateForLength(length);

  const byLength = new Map<number, Scored[]>();
  for (const item of scored) {
    const group = byLength.get(item.chars.length) ?? [];
    group.push(item);
    byLength.set(item.chars.length, group);
  }
  for (const group of byLength.values()) group.sort((a, b) => b.score - a.score);
  const ordered: Scored[] = [];
  const availableLengths = [...byLength.keys()].sort((a, b) => a - b);
  for (let index = 0; ordered.length < scored.length; index++) {
    let added = false;
    for (const length of availableLengths) {
      const item = byLength.get(length)?.[index];
      if (item) {
        ordered.push(item);
        added = true;
      }
    }
    if (!added) break;
  }
  const { picked, page, pages } = takePage(ordered, req.batch);
  const suffix = req.withSuffix && industry.suffix ? industry.suffix : "";
  const ideas: NameIdea[] = picked.map(({ chars, score, breakdown }) => {
    const brand = brandNumber(chars.map((c) => c.st));
    const given = chars.map((c) => c.c).join("");
    const full = `${given}${suffix}`;
    const meta = brief({
      chars,
      lack: manual ? [] : lack,
      yong,
      manual,
      pattern: patternOf(chars.map((c) => c.tone)),
      wuge: null,
      brandTitle: brand ? `${brand.reduced} ${brand.level} · ${brand.title}` : null,
      surname: null,
      hourKnown: !!chart,
      kind: "company",
    });
    if (!chart) meta.basis.unshift(`行业：${industry.name}常取${industry.els.join("、")}。${industry.note}`);
    const citations = retrieveClassics({ chars: chars.map((c) => c.c), style: req.style, limit: 2 });
    if (citations[0]) {
      meta.basis.push(`典籍：见于《${citations[0].source}·${citations[0].chapter}》“${citations[0].quote}”`);
    }
    const warnings = collectWarnings(
      chars,
      chars.map((c) => c.py),
      chars.map((c) => c.tone as number),
    );
    return {
      id: full,
      full,
      given,
      pinyin: chars.map((c) => toneMark(c.py, c.tone)).join(" "),
      score,
      scoreBreakdown: breakdown,
      chars,
      pattern: patternOf(chars.map((c) => c.tone)),
      reasons: meta.reasons,
      meaning: meta.meaning,
      basis: meta.basis,
      note: meta.note,
      fills: meta.fills,
      wuge: null,
      kind: "company" as const,
      citations,
      warnings,
    };
  });
  const diagnosis = chart
    ? chart.lack.length
      ? `创办人四柱偏缺${chart.lack.join("、")}，字号优先补这一行。行业${industry.name}作参照。`
      : `创办人四柱没有明显所缺，字号按喜用与${industry.name}来取。`
    : `${industry.name}常取${industry.els.join("、")}。${industry.note}`;
  if (!ideas.length) return { ideas, chart, yong, page: 0, pages: 0, diagnosis, error: "这个行业和限制下没有合适字号。换个气质，或去掉指定字。" };
  return { ideas, chart, yong, page, pages, diagnosis, note: chart ? "已按创办人所缺来补字，行业五行写在依据里。" : industry.note };
}

function evalChar(ch: string, missingChars: string[]): Lexeme {
  const named = lookupName(ch);
  if (named) return named;
  const g = lookup(ch);
  if (g) return { ...g, g: "n", use: "皆", tags: [], gloss: "字库著录其音、部首与康熙笔画" };
  missingChars.push(ch);
  return {
    c: ch,
    py: "",
    tone: 1,
    el: "土",
    st: 0,
    rad: "—",
    trad: ch,
    g: "n",
    use: "皆",
    tags: [],
    gloss: "暂未收录于字库，仅作基础展示",
  };
}

/** 评测并横向对比用户自拟的 1–5 个名字（新生儿或公司字号）。 */
export function evaluateNames(req: EvaluateRequest): NameResult {
  const rawTokens = req.rawNames
    .split(/[\n,，、;；\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && /\p{Script=Han}/u.test(s));
  const uniqueTokens = Array.from(new Set(rawTokens)).slice(0, 5);
  if (uniqueTokens.length === 0) {
    return {
      ideas: [],
      chart: null,
      error: "请输入 1 到 5 个中文名字（可用换行、顿号或空格隔开）。",
      yong: [],
      page: 0,
      pages: 0,
    };
  }

  let chart: Chart | null = null;
  if (req.birth) {
    if (!validDate(req.birth.year, req.birth.month, req.birth.day)) {
      return {
        ideas: [],
        chart: null,
        error: "公历日期不存在，请检查月和日。",
        yong: [],
        page: 0,
        pages: 0,
      };
    }
    chart = buildChart(req.birth);
  }

  const industry = INDUSTRIES.find((i) => i.id === req.industryId) ?? INDUSTRIES[0];
  const explicitSurname = (req.surname ?? "").trim();
  const explicitHan = [...explicitSurname].filter((ch) => /\p{Script=Han}/u.test(ch)).join("");
  const ideas: NameIdea[] = [];
  const baseLack = chart ? chart.lack : [];
  const baseYong = chart
    ? baseLack.length
      ? baseLack
      : chart.yong
    : req.kind === "company"
      ? industry.els
      : [];

  for (const token of uniqueTokens) {
    const han = [...token].filter((ch) => /\p{Script=Han}/u.test(ch));
    if (han.length < 1 || han.length > 8) continue;

    if (req.kind === "baby") {
      let surnameText = explicitHan;
      let givenChars: string[] = han;

      if (surnameText) {
        if (han.join("").startsWith(surnameText) && han.length > surnameText.length) {
          givenChars = han.slice(surnameText.length);
        }
      } else if (han.length >= 2) {
        const tryTwo = han.length >= 3 ? parseSurname(han.slice(0, 2).join("")) : { error: "skip" };
        if (!("error" in tryTwo) && tryTwo.els.length > 0 && han.length >= 3 && ["欧阳", "司马", "上官", "诸葛", "皇甫", "夏侯", "公孙", "慕容", "宇文", "尉迟", "长孙", "端木", "南宫", "东方", "西门", "独孤", "百里"].includes(han.slice(0, 2).join(""))) {
          surnameText = han.slice(0, 2).join("");
          givenChars = han.slice(2);
        } else {
          surnameText = han[0];
          givenChars = han.slice(1);
        }
      } else {
        continue;
      }
      if (givenChars.length === 0) continue;

      const parsed = parseSurname(surnameText);
      const surnameInfo: SurnameInfo =
        "error" in parsed
          ? { text: surnameText, chars: [...surnameText], strokes: [], pys: [], els: [], missing: [...surnameText] }
          : parsed;
      const missingChars: string[] = [];
      const chars = givenChars.map((ch) => evalChar(ch, missingChars));
      const knownStrokes = chars.every((c) => c.st > 0) && surnameInfo.strokes.length > 0;
      const wuge = knownStrokes ? buildWuge(surnameInfo.strokes, chars.map((c) => c.st)) : null;

      const combinedLack = chart ? lackElements(addElements(chart.counts, surnameInfo.els)) : [];
      const yong = chart ? (combinedLack.length ? combinedLack : chart.yong) : [];
      const xi = chart ? chart.yong.filter((e) => !yong.includes(e)) : [];

      const fullPys = [...surnameInfo.pys.map((p) => p.py), ...chars.map((c) => c.py)];
      const fullTones = [
        ...surnameInfo.pys.map((p) => p.tone as number),
        ...chars.map((c) => c.tone as number),
      ];
      const pattern = patternOf(fullTones);
      const breakdown = scoreName({
        chars,
        yong: yong.length ? yong : ["木", "火", "土", "金", "水"],
        xi,
        lack: combinedLack,
        tones: fullTones,
        pys: fullPys,
        style: req.style,
        wuge,
        brand: null,
        kind: "baby",
      });
      // 无生辰时，命局分按中性参照计算并明示，避免误导
      const adjustedBreakdown: ScoreBreakdown = chart
        ? breakdown
        : (() => {
            const bazi = 18;
            const total = bazi + breakdown.tone + breakdown.meaning + breakdown.style + breakdown.numerology + breakdown.usability;
            return { ...breakdown, bazi, total };
          })();
      const meta = brief({
        chars,
        lack: combinedLack,
        yong,
        manual: !chart,
        pattern,
        wuge,
        brandTitle: null,
        surname: surnameInfo,
        hourKnown: !!chart?.hourKnown,
        kind: "baby",
      });
      if (!chart) {
        meta.basis[0] = "五行：未填生辰，命局分按中性参照（18/30）计；补上生日可查看四柱合衡。";
      }
      const citations = retrieveClassics({ chars: chars.map((c) => c.c), style: req.style, limit: 2 });
      if (citations[0]) {
        meta.basis.push(`典籍：见于《${citations[0].source}·${citations[0].chapter}》“${citations[0].quote}”`);
      }
      const warnings = collectWarnings(chars, fullPys, fullTones, missingChars);
      const sp = surnamePinyin(surnameInfo);
      const given = chars.map((c) => c.c).join("");
      const py = `${sp} ${chars.map((c) => (c.py ? toneMark(c.py, c.tone) : c.c)).join(" ")}`.trim();

      ideas.push({
        id: `eval-baby-${surnameText}${given}`,
        full: `${surnameText}${given}`,
        given,
        pinyin: py,
        score: adjustedBreakdown.total,
        scoreBreakdown: adjustedBreakdown,
        chars,
        pattern,
        reasons: meta.reasons,
        meaning: meta.meaning,
        basis: meta.basis,
        note: meta.note,
        fills: meta.fills,
        wuge,
        kind: "baby",
        citations,
        warnings,
      });
    } else {
      const missingChars: string[] = [];
      const chars = han.map((ch) => evalChar(ch, missingChars));
      const pys = chars.map((c) => c.py);
      const tones = chars.map((c) => c.tone as number);
      const brand = chars.every((c) => c.st > 0) ? brandNumber(chars.map((c) => c.st)) : null;
      const lack = chart ? chart.lack : [];
      const yong = chart ? (lack.length ? lack : chart.yong) : industry.els;
      const xi = chart ? chart.yong.filter((e) => !yong.includes(e)) : industry.els.filter((e) => !yong.includes(e));
      const breakdown = scoreName({
        chars,
        yong,
        xi,
        lack,
        tones,
        pys,
        style: req.style,
        wuge: null,
        brand,
        kind: "company",
      });
      const pattern = patternOf(tones);
      const meta = brief({
        chars,
        lack,
        yong,
        manual: false,
        pattern,
        wuge: null,
        brandTitle: brand ? `${brand.reduced} ${brand.level} · ${brand.title}` : null,
        surname: null,
        hourKnown: !!chart,
        kind: "company",
      });
      if (!chart) meta.basis.unshift(`行业：${industry.name}常取${industry.els.join("、")}。${industry.note}`);
      const citations = retrieveClassics({ chars: chars.map((c) => c.c), style: req.style, limit: 2 });
      if (citations[0]) {
        meta.basis.push(`典籍：见于《${citations[0].source}·${citations[0].chapter}》“${citations[0].quote}”`);
      }
      const warnings = collectWarnings(chars, pys, tones, missingChars);
      const given = chars.map((c) => c.c).join("");
      ideas.push({
        id: `eval-company-${given}`,
        full: given,
        given,
        pinyin: chars.map((c) => (c.py ? toneMark(c.py, c.tone) : c.c)).join(" "),
        score: breakdown.total,
        scoreBreakdown: breakdown,
        chars,
        pattern,
        reasons: meta.reasons,
        meaning: meta.meaning,
        basis: meta.basis,
        note: meta.note,
        fills: meta.fills,
        wuge: null,
        kind: "company",
        citations,
        warnings,
      });
    }
  }

  ideas.sort((a, b) => b.score - a.score);
  if (ideas.length === 0) {
    return {
      ideas: [],
      chart,
      error: req.kind === "baby" ? "请填写带姓氏的完整名字（至少 2 个汉字），或在上方单独填写姓氏。" : "请输入有效的中文品牌字号（1–8 个汉字）。",
      yong: baseYong,
      page: 0,
      pages: 0,
    };
  }
  const diagnosis = chart
    ? chart.lack.length
      ? `已结合生辰八字评测（四柱偏缺${chart.lack.join("、")}），按综合衡分由高到低排列。`
      : "已结合生辰八字评测（四柱五行较齐），按综合衡分由高到低排列。"
    : req.kind === "baby"
      ? "未填生辰，命局分按中性参照计；重点比较音律、字义、康熙笔画与典籍出处。"
      : `按${industry.name}常用五行与音律字义横向评测，分数仅作取舍参照。`;
  return { ideas, chart, yong: baseYong, diagnosis, page: 0, pages: 1 };
}
