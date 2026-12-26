import { Link } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AiInsightPanel } from "@/components/naming/ai-insight";
import { PosterModal } from "@/components/naming/poster-modal";
import type { AiExplainRequest } from "@/lib/ai/types";
import {
  addElements,
  buildChart,
  elementState,
  HOURS,
  lackElements,
  validDate,
} from "@/lib/naming/bazi";
import { INDUSTRIES, STYLES, type StyleId } from "@/lib/naming/catalog";
import { evaluateNames, generateBaby, generateCompany, type NameResult } from "@/lib/naming/generate";
import { lookupName, searchGlyphs } from "@/lib/naming/lexicon";
import { toneMark } from "@/lib/naming/pinyin";
import { canSpeak, speakName, stopSpeech } from "@/lib/naming/speech";
import { loadSaved, writeSaved, type SavedName } from "@/lib/naming/storage";
import { parseSurname } from "@/lib/naming/surnames";
import type { Chart, El, Gender, NameIdea, Wuge } from "@/lib/naming/types";
import { COMMERCIAL } from "@/lib/site/commercial";
import { cn } from "@/lib/utils";
import { SiteNav } from "@/components/site/chrome";

export type Tab = "name" | "eval" | "chart" | "lex" | "saved";
type Mode = "baby" | "company";

const TABS: readonly (readonly [Tab, string])[] = [
  ["name", "取名"],
  ["eval", "测名"],
  ["chart", "八字"],
  ["lex", "字库"],
  ["saved", "名册"],
];

const ELS: El[] = ["木", "火", "土", "金", "水"];
const EL_TEXT: Record<El, string> = {
  木: "text-wood",
  火: "text-fire",
  土: "text-earth",
  金: "text-metal",
  水: "text-water",
};

function Field({
  label,
  help,
  error,
  children,
}: {
  label: string;
  help?: string;
  error?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink-soft">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="mt-1.5 text-xs text-cinnabar" role="alert">
          {error}
        </p>
      ) : null}
      {help ? <p className="mt-2 text-xs leading-relaxed text-muted">{help}</p> : null}
    </div>
  );
}

const control = "h-11 w-full rounded-sm border border-line bg-paper-3 px-3 text-base text-ink";

function parseClock(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** 填了精确时刻就按时刻排盘；否则按所选时辰（取中点），未知则不排时柱。 */
function birthTime(hour: string, clock: string): { hour: number | null; minute: number | null } {
  const exact = parseClock(clock);
  if (exact) return exact;
  return { hour: hour === "" ? null : Number(hour), minute: null };
}

/** 钟点 → 时辰按钮 id：早子 0、晚子 23，其余按偶数整点（丑 01–03 → "2"）。 */
function hourIdOf(hour: number): string {
  if (hour === 0 || hour === 23) return String(hour);
  return String(hour % 2 === 1 ? hour + 1 : hour);
}

function parseLongitude(value: string): number | null {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= -180 && number <= 180 ? number : null;
}

function Chip({
  on,
  disabled = false,
  children,
  onClick,
}: {
  on: boolean;
  disabled?: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full border px-3 text-sm transition-opacity duration-150 disabled:cursor-not-allowed disabled:opacity-45",
        on ? "border-ink bg-ink text-paper-3" : "border-line bg-paper-3 text-ink",
      )}
    >
      {children}
    </button>
  );
}

function ElText({ el }: { el: string }) {
  return <span className={cn("font-medium", EL_TEXT[el as El] ?? "text-ink")}>{el}</span>;
}

function Pillars({ chart }: { chart: Chart }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {chart.pillars.map((p) => (
        <div key={p.label} className="rounded-md border border-line bg-paper px-1 py-3 text-center">
          <div className="text-xs text-muted">{p.label}柱</div>
          {p.known ? (
            <>
              <div className="mt-2 font-serif text-2xl leading-none">{p.gan}</div>
              <div className="mt-1 text-xs">
                <ElText el={p.ganEl} /> · {p.shiGan}
              </div>
              <div className="mt-1 text-[10px] text-muted sm:text-[11px]">
                旬 {p.xun} · 空 {p.xunKong}
              </div>
              <div className="mt-3 font-serif text-2xl leading-none">{p.zhi}</div>
              <div className="mt-1 text-xs">
                <ElText el={p.zhiEl} />
              </div>
              <div className="mt-2 text-xs leading-snug text-muted">{p.hide.join(" ")}</div>
              <div className="mt-1 text-[10px] leading-snug text-muted sm:text-[11px]">{p.shiZhi.join(" · ")}</div>
              <div className="mt-1 text-[10px] text-muted sm:text-[11px]">长生：{p.dishi}</div>
              <div className="mt-2 text-xs text-ink-soft">{p.nayin}</div>
            </>
          ) : (
            <div className="mt-8 text-sm text-muted">未定</div>
          )}
        </div>
      ))}
    </div>
  );
}

function Bars({ chart }: { chart: Chart }) {
  const max = Math.max(...ELS.map((e) => chart.counts[e]), 0.1);
  return (
    <div className="space-y-2">
      {ELS.map((el) => (
        <div key={el} className="grid grid-cols-[2rem_1fr_4.75rem] items-center gap-2 text-sm">
          <ElText el={el} />
          <div className="h-1.5 overflow-hidden rounded-full bg-paper-2">
            <div
              className={cn("h-full", {
                "bg-wood": el === "木",
                "bg-fire": el === "火",
                "bg-earth": el === "土",
                "bg-metal": el === "金",
                "bg-water": el === "水",
              })}
              style={{ width: `${Math.round((chart.counts[el] / max) * 100)}%` }}
            />
          </div>
          <span className="text-right text-xs tabular-nums">
            <span
              className={
                elementState(chart.counts[el]) === "缺" ? "text-cinnabar" : "text-ink-soft"
              }
            >
              {elementState(chart.counts[el])}
            </span>
            <span className="ml-1 text-muted">{chart.counts[el].toFixed(1)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function ChartAux({ chart }: { chart: Chart }) {
  const cards = [
    ["胎元", chart.taiYuan, chart.taiYuanNaYin],
    ["胎息", chart.taiXi, chart.taiXiNaYin],
    ["命宫", chart.mingGong ?? "待定", chart.mingGongNaYin ?? "需要时辰"],
    ["身宫", chart.shenGong ?? "待定", chart.shenGongNaYin ?? "需要时辰"],
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {cards.map(([label, value, note]) => (
        <div key={label} className="rounded-md border border-line bg-paper px-3 py-3">
          <div className="text-xs text-muted">{label}</div>
          <div className="mt-1 font-serif text-lg">{value}</div>
          <div className="mt-1 text-xs leading-relaxed text-ink-soft">{note}</div>
        </div>
      ))}
    </div>
  );
}

function ShenShaRead({ chart }: { chart: Chart }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-serif text-lg">常用神煞</h3>
        <span className="text-xs text-muted">按常用规则推导</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {chart.shenSha.map((item) => (
          <div key={item.name} className="rounded-md border border-line bg-paper px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium text-ink">{item.name}</span>
              <span className={cn("text-xs", item.hits.length ? "text-cinnabar" : "text-muted")}>
                {item.hits.length ? item.hits.join("、") : "未见"}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{item.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function LiuNianRead({ chart }: { chart: Chart }) {
  if (!chart.liuNian.length) return null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-serif text-lg">近年流年</h3>
        <span className="text-xs text-muted">当前年标红</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {chart.liuNian.map((year) => (
          <div
            key={year.year}
            className={cn(
              "rounded-md border bg-paper px-2 py-2",
              year.current ? "border-cinnabar" : "border-line",
            )}
          >
            <div className="text-xs tabular-nums text-muted">{year.year}</div>
            <div className="mt-1 font-serif text-lg">{year.ganZhi}</div>
            <div className="text-xs text-ink-soft">
              {year.yun} · {year.el}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LiuYueRead({ chart }: { chart: Chart }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-serif text-lg">今年流月</h3>
        <span className="text-xs text-muted">按节气换月</span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {chart.liuYue.map((month) => (
          <div
            key={month.month}
            className={cn(
              "rounded-md border bg-paper px-2 py-2",
              month.current ? "border-cinnabar" : "border-line",
            )}
          >
            <div className="text-xs text-muted">{month.month}月</div>
            <div className="mt-1 font-serif text-lg">{month.ganZhi}</div>
            <div className="text-xs text-ink-soft">{month.el}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChartBasis({ chart }: { chart: Chart }) {
  return (
    <details className="rounded-lg border border-line bg-paper px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium text-ink">排盘依据与说明</summary>
      <ul className="mt-3 space-y-2 leading-relaxed text-ink-soft">
        {chart.basis.map((line, index) => (
          <li key={`${index}-${line}`}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

function WugeTable({ wuge }: { wuge: Wuge }) {
  const cells = [wuge.tian, wuge.ren, wuge.di, wuge.wai, wuge.zong];
  return (
    <div>
      <div className="grid grid-cols-5 gap-1 text-center">
        {cells.map((c) => (
          <div key={c.key} className="rounded-sm bg-paper px-1 py-2">
            <div className="text-xs text-muted">{c.key}</div>
            <div className="mt-1 font-serif text-lg tabular-nums">{c.reduced}</div>
            <div className="text-xs text-ink-soft">{c.level}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-soft">
        三才 {wuge.sancai} · {wuge.sancaiNote}
      </p>
    </div>
  );
}

function HighlightedQuote({ quote, matched }: { quote: string; matched: string[] }) {
  const hitSet = new Set(matched);
  return (
    <>
      {[...quote].map((ch, i) =>
        hitSet.has(ch) ? (
          <strong key={i} className="font-semibold text-cinnabar">
            {ch}
          </strong>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </>
  );
}

function ServiceCard({
  onSwitchEval,
  showEvalLink,
}: {
  onSwitchEval: () => void;
  showEvalLink: boolean;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );
  const copy = async (key: string, val: string) => {
    try {
      await navigator.clipboard?.writeText(val);
      setCopiedKey(key);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };
  const hasContact = Boolean(COMMERCIAL.wechat || COMMERCIAL.xiaohongshu);

  return (
    <aside className="rounded-xl border border-line bg-paper-2/60 p-5">
      {hasContact ? (
        <>
          <h3 className="font-serif text-lg">{COMMERCIAL.serviceTitle}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{COMMERCIAL.serviceDesc}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {COMMERCIAL.wechat ? (
              <button
                type="button"
                className="min-h-11 rounded-sm border border-line bg-paper-3 px-4 text-sm text-ink"
                aria-live="polite"
                onClick={() => void copy("wx", COMMERCIAL.wechat)}
              >
                {copiedKey === "wx" ? "微信号已复制" : `复制微信：${COMMERCIAL.wechat}`}
              </button>
            ) : null}
            {COMMERCIAL.xiaohongshu ? (
              <button
                type="button"
                className="min-h-11 rounded-sm border border-line bg-paper-3 px-4 text-sm text-ink"
                aria-live="polite"
                onClick={() => void copy("xhs", COMMERCIAL.xiaohongshu)}
              >
                {copiedKey === "xhs" ? "小红书号已复制" : `复制小红书：${COMMERCIAL.xiaohongshu}`}
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg">想和家人或合伙人一起商量？</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              展开任意候选名即可一键生成宣纸名帖保存发群；心里已有备选名也可以并排评测对比。
            </p>
          </div>
          {showEvalLink ? (
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-sm border border-ink bg-paper-3 px-4 text-sm text-ink"
              onClick={onSwitchEval}
            >
              去测名 PK 台 →
            </button>
          ) : null}
        </div>
      )}
    </aside>
  );
}

function NameCard({
  idea,
  open,
  saved,
  onOpen,
  onToggleSave,
  onPoster,
  badge,
}: {
  idea: NameIdea;
  open: boolean;
  saved: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
  onPoster: () => void;
  badge?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState<"call" | "intro" | null>(null);
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const copyTimer = useRef<number | null>(null);
  useEffect(() => {
    setSpeechAvailable(canSpeak());
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      stopSpeech();
    };
  }, []);
  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(idea.full);
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // 剪贴板权限不可用时静默忽略
    }
  };
  const handleSpeak = (scenario: "call" | "intro") => {
    if (speaking === scenario) {
      stopSpeech();
      setSpeaking(null);
      return;
    }
    setSpeaking(scenario);
    const ok = speakName(idea.full, scenario, idea.kind, () => setSpeaking(null));
    if (!ok) setSpeaking(null);
  };
  const scoreItems = [
    [idea.kind === "baby" ? "命局" : "行业", idea.scoreBreakdown.bazi, 30],
    ["音律", idea.scoreBreakdown.tone, 18],
    ["字义", idea.scoreBreakdown.meaning, 18],
    ["气质", idea.scoreBreakdown.style, 12],
    ["数理", idea.scoreBreakdown.numerology, 12],
    ["易用", idea.scoreBreakdown.usability, 10],
  ] as const;
  const firstCite = idea.citations?.[0];
  return (
    <article className="rounded-xl border border-line bg-paper-3 p-5">
      <button type="button" aria-expanded={open} onClick={onOpen} className="w-full text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-3xl tracking-wide">{idea.full}</h3>
              {badge ? (
                <span className="rounded-full bg-cinnabar/10 px-2.5 py-0.5 text-xs font-medium text-cinnabar">
                  {badge}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted">{idea.pinyin}</p>
          </div>
          <div className="text-right">
            <div className="flex items-baseline justify-end gap-1">
              <div className="font-serif text-2xl tabular-nums text-cinnabar">{idea.score}</div>
              <span className="text-xs text-muted">/100</span>
            </div>
            <div className="text-xs text-muted">综合衡分</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {idea.chars.map((c, i) => (
            <span key={`${c.c}-${i}`} className="text-ink-soft">
              {c.c} <ElText el={c.el} />
            </span>
          ))}
          <span className="text-muted">{idea.pattern}</span>
          {firstCite ? (
            <span className="rounded-full border border-cinnabar/30 bg-paper px-2 py-0.5 text-[11px] text-cinnabar">
              典籍 · 《{firstCite.source}》
            </span>
          ) : null}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-1.5 border-t border-line pt-3">
          {scoreItems.map(([label, value, max]) => (
            <div key={label} className="rounded-md bg-paper px-2 py-1.5">
              <div className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="text-muted">{label}</span>
                <span className="tabular-nums text-ink-soft">
                  {value}
                  <span className="text-muted">/{max}</span>
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-cinnabar"
                  style={{ width: `${Math.round((value / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink">{idea.meaning}</p>
        <p className="mt-2 text-xs text-ink-soft">
          {idea.fills.length ? `补${idea.fills.join("、")}` : "五行作参照"}
          <span className="text-muted"> · {open ? "收起完整依据" : "展开典籍出处与操作"}</span>
        </p>
      </button>
      {open ? (
        <div className="rise mt-4 space-y-4 border-t border-line pt-4 text-sm">
          {idea.citations && idea.citations.length > 0 ? (
            <div className="rounded-lg border border-line bg-paper p-4">
              <div className="text-xs font-medium tracking-wide text-cinnabar">典籍出处（真实文献检索）</div>
              <div className="mt-2 space-y-3">
                {idea.citations.map((cite) => (
                  <div key={`${cite.source}-${cite.chapter}`} className="border-l-2 border-cinnabar/60 pl-3">
                    <p className="font-serif text-base leading-relaxed text-ink">
                      “<HighlightedQuote quote={cite.quote} matched={cite.matchedChars} />”
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      ——《{cite.source} · {cite.chapter}》
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{cite.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {idea.warnings && idea.warnings.length > 0 ? (
            <div className="rounded-lg border border-cinnabar/30 bg-cinnabar/5 p-3">
              <div className="text-xs font-medium text-cinnabar">留意与避坑</div>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-ink-soft">
                {idea.warnings.map((w, i) => (
                  <li key={`${i}-${w}`}>· {w}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <div className="text-xs tracking-wide text-muted">判断依据</div>
            <ul className="mt-1 space-y-1.5 leading-relaxed text-ink-soft">
              {idea.basis.map((line, index) => (
                <li key={`${index}-${line}`}>{line}</li>
              ))}
            </ul>
          </div>
          <p className="leading-relaxed text-ink-soft">
            <span className="text-muted">备注 </span>
            {idea.note}
          </p>
          <ul className="space-y-2">
            {idea.chars.map((c, i) => (
              <li key={`${c.c}-${i}`}>
                <span className="font-serif text-lg">{c.c}</span>
                <span className="ml-2 text-muted">{c.py ? toneMark(c.py, c.tone) : c.c}</span>
                <span className="ml-2">
                  <ElText el={c.el} />
                </span>
                <span className="ml-2 text-muted">
                  {c.rad}部{c.st > 0 ? ` · 康熙 ${c.st} 画` : ""}{c.trad !== c.c ? ` · 繁体 ${c.trad}` : ""}
                </span>
                <span className="mt-0.5 block text-ink-soft">{c.gloss}</span>
              </li>
            ))}
          </ul>
          {idea.wuge ? <WugeTable wuge={idea.wuge} /> : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              className="min-h-11 rounded-sm border border-line bg-paper px-2 text-ink"
              onClick={onToggleSave}
            >
              {saved ? "移出名册" : "收下"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-sm border border-line bg-paper px-2 text-ink"
              aria-live="polite"
              onClick={() => void handleCopy()}
            >
              {copied ? "已复制" : "复制"}
            </button>
            {speechAvailable ? (
              <button
                type="button"
                className="min-h-11 rounded-sm border border-line bg-paper px-2 text-ink"
                onClick={() => handleSpeak(speaking === "call" ? "intro" : "call")}
              >
                {speaking === "call" ? "读介绍" : speaking === "intro" ? "停止" : "听读"}
              </button>
            ) : null}
            <button
              type="button"
              className="min-h-11 rounded-sm bg-cinnabar px-2 font-medium text-cinnabar-ink"
              onClick={onPoster}
            >
              生成名帖
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function BirthFields({
  years,
  year,
  month,
  day,
  hour,
  clock,
  gender,
  longitude,
  setYear,
  setMonth,
  setDay,
  setHour,
  setClock,
  setGender,
  setLongitude,
}: {
  years: number[];
  year: string;
  month: string;
  day: string;
  hour: string;
  clock: string;
  gender: Gender;
  longitude: string;
  setClock: (v: string) => void;
  setYear: (v: string) => void;
  setMonth: (v: string) => void;
  setDay: (v: string) => void;
  setHour: (v: string) => void;
  setGender: (v: Gender) => void;
  setLongitude: (v: string) => void;
}) {
  const maxDays =
    year && month
      ? new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()
      : 31;
  const clampDay = (nextYear: string, nextMonth: string) => {
    if (!day || !nextYear || !nextMonth) return;
    const limit = new Date(Date.UTC(Number(nextYear), Number(nextMonth), 0)).getUTCDate();
    if (Number(day) > limit) setDay(String(limit));
  };
  const longitudeInvalid = longitude.trim() !== "" && parseLongitude(longitude) === null;
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-soft">性别</legend>
        <div className="flex gap-2">
          <Chip on={gender === "m"} onClick={() => setGender("m")}>
            男
          </Chip>
          <Chip on={gender === "f"} onClick={() => setGender("f")}>
            女
          </Chip>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-soft">公历出生日期</legend>
        <div className="grid grid-cols-3 gap-2">
          <select
            className={control}
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              clampDay(e.target.value, month);
            }}
            aria-label="年"
          >
            <option value="">年</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            className={control}
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              clampDay(year, e.target.value);
            }}
            aria-label="月"
          >
            <option value="">月</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {m} 月
              </option>
            ))}
          </select>
          <select
            className={control}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            aria-label="日"
          >
            <option value="">日</option>
            {Array.from({ length: maxDays }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d} 日
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      <div>
        <div className="mb-2 text-sm font-medium text-ink-soft">时辰</div>
        <div className="grid grid-cols-4 gap-2">
          {HOURS.map((h) => (
            <button
              key={h.id}
              type="button"
              aria-pressed={hour === h.id}
              onClick={() => {
                setHour(h.id);
                setClock("");
              }}
              className={cn(
                "min-h-11 rounded-sm border px-1 text-sm",
                hour === h.id
                  ? "border-ink bg-ink text-paper-3"
                  : "border-line bg-paper-3 text-ink",
              )}
            >
              <span className="block font-serif">{h.name}</span>
              <span className="block text-xs opacity-80">{h.range}</span>
            </button>
          ))}
          <button
            type="button"
            aria-pressed={hour === ""}
            onClick={() => {
              setHour("");
              setClock("");
            }}
            className={cn(
              "min-h-11 rounded-sm border px-1 text-sm",
              hour === "" ? "border-ink bg-ink text-paper-3" : "border-line bg-paper-3 text-ink",
            )}
          >
            未知
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          不确定时辰就选“未知”，时柱不计入，只按年、月、日三柱排。夜里 23 点到 24
          点选“晚子”，日期仍填当天。排盘以节气换年月，不以正月初一。
        </p>
      </div>
      <Field
        label="精确出生时刻，可空"
        help="填了时刻（时:分）就按它排盘，优先于上面的时辰，立春等节气交接精确到分钟；不填则取所选时辰的中点。"
      >
        {(id) => (
          <input
            id={id}
            className={control}
            type="time"
            step="60"
            value={clock}
            onChange={(e) => {
              setClock(e.target.value);
              const exact = parseClock(e.target.value);
              if (exact) setHour(hourIdOf(exact.hour));
            }}
          />
        )}
      </Field>
      <Field
        label="出生地经度，可空"
        help="用于校正真太阳时。东经填正数，西经填负数；不填则按标准时间排盘。"
        error={longitudeInvalid ? "经度请填写 -180 到 180 之间的数字" : undefined}
      >
        {(id) => (
          <input
            id={id}
            className={control}
            type="number"
            inputMode="decimal"
            min="-180"
            max="180"
            step="0.01"
            value={longitude}
            placeholder="例如 121.5"
            aria-invalid={longitudeInvalid || undefined}
            onChange={(e) => setLongitude(e.target.value)}
          />
        )}
      </Field>
    </div>
  );
}

function ElPicker({ value, onChange }: { value: El[] | null; onChange: (v: El[] | null) => void }) {
  const selected = value ?? [];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-ink-soft">指定五行</span>
        <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm text-cinnabar" onClick={() => onChange(null)}>
          按喜用
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {ELS.map((el) => (
          <Chip
            key={el}
            on={selected.includes(el)}
            onClick={() => {
              const has = selected.includes(el);
              const next = has ? selected.filter((x) => x !== el) : [...selected, el];
              onChange(next.length ? next : null);
            }}
          >
            {el}
          </Chip>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {value ? "已改用手选五行，不再按所缺来补。" : "不选则补四柱和姓里偏缺的五行。"}
      </p>
    </div>
  );
}

function ChartRead({ chart }: { chart: Chart }) {
  return (
    <div className="space-y-4">
      <Pillars chart={chart} />
      <p className="text-sm text-muted">
        农历 {chart.lunar} · 生肖 {chart.zodiac} · {chart.dayGan}
        {chart.dayEl} · {chart.strength}（简化估算）
      </p>
      <p className="text-xs leading-relaxed text-muted">
        标准时间 {chart.solarTime} · 真太阳时 {chart.trueSolarTime}
        {!chart.hourKnown
          ? "（时辰未知）"
          : chart.longitude === null
            ? "（未校正）"
            : `（已校正 ${chart.trueSolarOffset >= 0 ? "+" : ""}${chart.trueSolarOffset} 分钟）`}
      </p>
      <Bars chart={chart} />
      <p className="text-sm leading-relaxed text-ink-soft">{chart.summary}</p>
      <p className="text-sm leading-relaxed text-ink-soft">{chart.yongText}</p>
      <ChartAux chart={chart} />
      <ShenShaRead chart={chart} />
      <div>
        <h3 className="font-serif text-lg">运势</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{chart.startText}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{chart.yearText}</p>
      </div>
      {chart.daYun.length ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {chart.daYun.map((d) => {
            const on =
              chart.currentYun?.ganZhi === d.ganZhi && chart.currentYun.startYear === d.startYear;
            return (
              <div
                key={`${d.ganZhi}-${d.startYear}`}
                className={cn(
                  "min-w-24 shrink-0 rounded-md border px-3 py-2 text-sm",
                  on ? "border-cinnabar bg-paper" : "border-line bg-paper",
                )}
              >
                <div className="font-serif text-lg">{d.ganZhi}</div>
                <div className="text-xs tabular-nums text-muted">
                  {d.startYear}–{d.endYear}
                </div>
                <div className="text-xs text-muted">{d.startAge} 岁起</div>
              </div>
            );
          })}
        </div>
      ) : null}
      <LiuNianRead chart={chart} />
      <LiuYueRead chart={chart} />
      <ChartBasis chart={chart} />
    </div>
  );
}

export function Studio({
  initialTab = "name",
  onTabChange,
}: {
  initialTab?: Tab;
  onTabChange?: (tab: Tab) => void;
} = {}) {
  const [tab, setTabState] = useState<Tab>(initialTab);
  // 站点导航「八字」→ /name?tab=chart；URL 与分栏双向同步
  useEffect(() => {
    setTabState(initialTab);
  }, [initialTab]);
  const selectTab = (next: Tab) => {
    setTabState(next);
    onTabChange?.(next);
  };
  const years = useMemo(() => {
    const maxYear = new Date().getUTCFullYear() + 1;
    const arr: number[] = [];
    for (let y = maxYear; y >= 1940; y--) arr.push(y);
    return arr;
  }, []);
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const [savedCopiedId, setSavedCopiedId] = useState<string | null>(null);
  const savedCopyTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (savedCopyTimer.current !== null) window.clearTimeout(savedCopyTimer.current);
    },
    [],
  );
  const [mode, setMode] = useState<Mode>("baby");
  const [surname, setSurname] = useState("");
  const [gender, setGender] = useState<Gender>("f");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [hour, setHour] = useState("");
  const [clock, setClock] = useState("");
  const [longitude, setLongitude] = useState("");
  const [givenLen, setGivenLen] = useState<1 | 2>(2);
  const [style, setStyle] = useState<StyleId>("清雅");
  const [generation, setGeneration] = useState("");
  const [generationPos, setGenerationPos] = useState<"front" | "back">("front");
  const [avoid, setAvoid] = useState("");
  const [preferred, setPreferred] = useState<El[] | null>(null);
  const [babyOut, setBabyOut] = useState<NameResult | null>(null);

  const [industryId, setIndustryId] = useState("tech");
  const [brandStyle, setBrandStyle] = useState<StyleId>("大气");
  const [brandAvoid, setBrandAvoid] = useState("");
  const [include, setInclude] = useState("");
  const [withSuffix, setWithSuffix] = useState(false);
  const [useFounder, setUseFounder] = useState(false);
  const [fYear, setFYear] = useState("");
  const [fMonth, setFMonth] = useState("");
  const [fDay, setFDay] = useState("");
  const [fHour, setFHour] = useState("");
  const [fClock, setFClock] = useState("");
  const [fLongitude, setFLongitude] = useState("");
  const [fGender, setFGender] = useState<Gender>("m");
  const [brandPref, setBrandPref] = useState<El[] | null>(null);
  const [brandOut, setBrandOut] = useState<NameResult | null>(null);

  const [evalMode, setEvalMode] = useState<Mode>("baby");
  const [evalInput, setEvalInput] = useState("");
  const [evalSurname, setEvalSurname] = useState("");
  const [evalStyle, setEvalStyle] = useState<StyleId>("不限");
  const [evalIndustryId, setEvalIndustryId] = useState("tech");
  const [evalUseBirth, setEvalUseBirth] = useState(false);
  const [evalOut, setEvalOut] = useState<NameResult | null>(null);
  const [evalOpenId, setEvalOpenId] = useState<string | null>(null);
  const [posterIdea, setPosterIdea] = useState<NameIdea | null>(null);

  const [openId, setOpenId] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedName[]>([]);
  const [query, setQuery] = useState("");
  const [lexEl, setLexEl] = useState<El | "全部">("全部");
  const listRef = useRef<HTMLDivElement>(null);
  const evalListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSaved(loadSaved());
  }, []);

  useEffect(() => {
    if (!babyOut?.ideas.length && !brandOut?.ideas.length) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    listRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [babyOut, brandOut]);

  const surnameInfo = useMemo(() => {
    const parsed = parseSurname(surname);
    return "error" in parsed ? null : parsed;
  }, [surname]);

  const birthReady = validDate(Number(year), Number(month), Number(day));
  const liveChart = useMemo(() => {
    if (!birthReady) return null;
    return buildChart({
      year: Number(year),
      month: Number(month),
      day: Number(day),
      ...birthTime(hour, clock),
      longitude: parseLongitude(longitude),
      gender,
    });
  }, [birthReady, year, month, day, hour, clock, longitude, gender]);
  const combinedLack = useMemo(() => {
    if (!liveChart) return [] as El[];
    if (!surnameInfo) return liveChart.lack;
    return lackElements(addElements(liveChart.counts, surnameInfo.els));
  }, [liveChart, surnameInfo]);

  function toggleSaved(idea: NameIdea) {
    setSaved((prev) => {
      const exists = prev.some((s) => s.full === idea.full && s.kind === idea.kind);
      const next: SavedName[] = exists
        ? prev.filter((s) => !(s.full === idea.full && s.kind === idea.kind))
        : [
            {
              id: `${idea.kind}-${idea.full}`,
              full: idea.full,
              pinyin: idea.pinyin,
              score: idea.score,
              kind: idea.kind,
              note: idea.reasons[0] ?? "",
              at: Date.now(),
            },
            ...prev,
          ].slice(0, 40);
      writeSaved(next);
      return next;
    });
  }

  async function copySaved(id: string, text: string) {
    try {
      await navigator.clipboard?.writeText(text);
      setSavedCopiedId(id);
      if (savedCopyTimer.current !== null) window.clearTimeout(savedCopyTimer.current);
      savedCopyTimer.current = window.setTimeout(() => setSavedCopiedId(null), 1500);
    } catch {
      // 剪贴板权限不可用时静默忽略
    }
  }

  function forget(id: string) {
    setSaved((prev) => {
      const next = prev.filter((s) => s.id !== id);
      writeSaved(next);
      return next;
    });
  }

  function runBaby(batch = 0) {
    if (longitude.trim() !== "" && parseLongitude(longitude) === null) {
      setBabyOut({ ideas: [], chart: null, error: "经度请填写 -180 到 180 之间的数字。", yong: [], page: 0, pages: 0 });
      return;
    }
    const out = generateBaby({
      surname,
      gender,
      year: Number(year),
      month: Number(month),
      day: Number(day),
      ...birthTime(hour, clock),
      longitude: parseLongitude(longitude),
      givenLen,
      style,
      generation,
      generationPos,
      avoid,
      preferred,
      batch,
    });
    setBabyOut(out);
    setOpenId(out.ideas[0]?.id ?? null);
  }

  function runCompany(batch = 0) {
    if (useFounder && !validDate(Number(fYear), Number(fMonth), Number(fDay))) {
      setBrandOut({
        ideas: [],
        chart: null,
        error: "已开启按创办人生辰，请补全出生年月日。",
        yong: [],
        page: 0,
        pages: 0,
      });
      return;
    }
    if (useFounder && fLongitude.trim() !== "" && parseLongitude(fLongitude) === null) {
      setBrandOut({
        ideas: [],
        chart: null,
        error: "经度请填写 -180 到 180 之间的数字。",
        yong: [],
        page: 0,
        pages: 0,
      });
      return;
    }
    const founderReady = useFounder && validDate(Number(fYear), Number(fMonth), Number(fDay));
    const currentIndustry = INDUSTRIES.find((i) => i.id === industryId);
    const out = generateCompany({
      industryId,
      style: brandStyle,
      avoid: brandAvoid,
      withSuffix: Boolean(currentIndustry?.suffix) && withSuffix,
      include,
      preferred: brandPref,
      batch,
      founder: founderReady
        ? {
            year: Number(fYear),
            month: Number(fMonth),
            day: Number(fDay),
            ...birthTime(fHour, fClock),
            longitude: parseLongitude(fLongitude),
            gender: fGender,
          }
        : null,
    });
    setBrandOut(out);
    setOpenId(out.ideas[0]?.id ?? null);
  }

  function fillSample() {
    setMode("baby");
    setSurname("林");
    setGender("f");
    setYear("2024");
    setMonth("4");
    setDay("12");
    setHour("10");
    setClock("");
    setLongitude("");
    setGivenLen(2);
    setStyle("清雅");
    setGeneration("");
    setGenerationPos("front");
    setAvoid("");
    setPreferred(null);
  }

  useEffect(() => {
    if (!evalOut?.ideas.length) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    evalListRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [evalOut]);

  function runEval() {
    if (evalUseBirth) {
      if (!validDate(Number(year), Number(month), Number(day))) {
        setEvalOut({
          ideas: [],
          chart: null,
          error: "已开启结合生辰评测，请先补全公历出生年月日。",
          yong: [],
          page: 0,
          pages: 0,
        });
        return;
      }
      if (longitude.trim() !== "" && parseLongitude(longitude) === null) {
        setEvalOut({
          ideas: [],
          chart: null,
          error: "经度请填写 -180 到 180 之间的数字。",
          yong: [],
          page: 0,
          pages: 0,
        });
        return;
      }
    }
    const out = evaluateNames({
      kind: evalMode,
      rawNames: evalInput,
      surname: evalMode === "baby" ? evalSurname : undefined,
      style: evalStyle,
      industryId: evalIndustryId,
      birth: evalUseBirth
        ? {
            year: Number(year),
            month: Number(month),
            day: Number(day),
            ...birthTime(hour, clock),
            longitude: parseLongitude(longitude),
            gender,
          }
        : null,
    });
    setEvalOut(out);
    setEvalOpenId(out.ideas[0]?.id ?? null);
  }

  function fillEvalSample() {
    if (evalMode === "baby") {
      setEvalSurname("");
      setEvalInput("林清和\n林知衡\n林书白");
      setEvalStyle("清雅");
    } else {
      setEvalInput("见川\n长物集\n青禾");
      setEvalStyle("大气");
    }
  }

  function buildAiPayload(
    output: NameResult | null,
    targetKind: Mode,
    targetStyle: StyleId,
    targetIndustryId: string,
  ): AiExplainRequest | null {
    if (!output?.ideas.length) return null;
    const chart = output.chart;
    return {
      kind: targetKind,
      context: {
        style: targetStyle,
        ...(targetKind === "company"
          ? {
              industry:
                INDUSTRIES.find((industry) => industry.id === targetIndustryId)?.name ?? "未分类行业",
            }
          : {}),
        ...(output.diagnosis ? { diagnosis: output.diagnosis } : {}),
        ...(chart
          ? {
              chart: {
                dayElement: chart.dayEl,
                strength: chart.strength,
                usefulElements: chart.yong,
                favorableElements: chart.xi,
                lackingElements: chart.lack,
                hourKnown: chart.hourKnown,
              },
            }
          : {}),
      },
      candidates: output.ideas.slice(0, 3).map((idea) => ({
        full: idea.full,
        pinyin: idea.pinyin,
        score: idea.score,
        scoreBreakdown: idea.scoreBreakdown,
        meaning: idea.meaning,
        reasons: idea.reasons.slice(0, 5),
        basis: idea.basis.slice(0, 6),
        characters: idea.chars.map((char) => ({
          char: char.c,
          element: char.el,
          gloss: char.gloss,
        })),
        ...(idea.citations?.length
          ? {
              citations: idea.citations.slice(0, 2).map((c) => ({
                source: c.source,
                chapter: c.chapter,
                quote: c.quote,
              })),
            }
          : {}),
        ...(idea.warnings?.length ? { warnings: idea.warnings.slice(0, 5) } : {}),
      })),
    };
  }

  const ideas = mode === "baby" ? (babyOut?.ideas ?? []) : (brandOut?.ideas ?? []);
  const activeOut = mode === "baby" ? babyOut : brandOut;
  const aiRequest = useMemo(
    () => buildAiPayload(activeOut, mode, mode === "baby" ? style : brandStyle, industryId),
    [activeOut, brandStyle, industryId, mode, style],
  );
  const evalAiRequest = useMemo(
    () => buildAiPayload(evalOut, evalMode, evalStyle, evalIndustryId),
    [evalIndustryId, evalMode, evalOut, evalStyle],
  );
  const lex = useMemo(() => searchGlyphs(query, lexEl), [query, lexEl]);
  const currentIndustry = useMemo(
    () => INDUSTRIES.find((i) => i.id === industryId),
    [industryId],
  );
  const headingTitle =
    tab === "eval"
      ? "自拟名评测与对比"
      : tab === "chart"
        ? "八字排盘"
        : tab === "lex"
          ? "字库查询"
          : tab === "saved"
            ? "本地名册"
            : "取名工作台";

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-16 pt-4 sm:px-6">
      <header className="landing-header flex items-center justify-between gap-4">
        <Link to="/" className="landing-brand inline-flex items-center gap-3" aria-label="返回问道首页">
          <span className="landing-mark" aria-hidden="true">问</span>
          <span className="landing-brand-name block font-serif text-xl leading-none">问道</span>
        </Link>
        <SiteNav
          active={tab === "chart" ? "八字" : "取名"}
          className="hidden sm:flex"
        />
      </header>
      <SiteNav
        active={tab === "chart" ? "八字" : "取名"}
        className="mt-3 sm:hidden"
      />
      <main>
      <h1 className="mt-5 font-serif text-2xl sm:text-3xl">{headingTitle}</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
        先看四柱，再衡字。喜用、音律、字义与《康熙字典》笔画放在同一张纸上。这是传统取名的参照，不是命运的结论。
      </p>

      <div
        role="tablist"
        className="mt-5 grid grid-cols-5 gap-1 rounded-lg bg-paper-2 p-1"
        aria-label="分栏"
      >
        {TABS.map(([id, label], index) => (
          <button
            key={id}
            ref={(el) => {
              tabRefs.current[id] = el;
            }}
            role="tab"
            type="button"
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => selectTab(id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const dir = e.key === "ArrowRight" ? 1 : -1;
              const nextId = TABS[(index + dir + TABS.length) % TABS.length][0];
              selectTab(nextId);
              tabRefs.current[nextId]?.focus();
            }}
            className={cn(
              "min-h-11 rounded-md text-sm",
              tab === id ? "bg-paper-3 text-ink" : "text-ink-soft",
            )}
          >
            {label}
            {id === "saved" && saved.length ? (
              <span className="ml-1 tabular-nums text-muted">{saved.length}</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "name" ? (
        <section className="mt-5 space-y-4">
          <div className="flex gap-2">
            <Chip on={mode === "baby"} onClick={() => setMode("baby")}>
              新生儿
            </Chip>
            <Chip on={mode === "company"} onClick={() => setMode("company")}>
              公司
            </Chip>
            <button type="button" className="min-h-11 px-2 text-sm text-muted" onClick={fillSample}>
              填一个例子
            </button>
          </div>

          {mode === "baby" ? (
            <form
              className="space-y-5 rounded-xl border border-line bg-paper-3 p-5"
              onSubmit={(e) => {
                e.preventDefault();
                runBaby();
              }}
            >
              <Field label="姓">
                {(id) => (
                  <input
                    id={id}
                    className={control}
                    value={surname}
                    maxLength={2}
                    placeholder="林，或欧阳"
                    onChange={(e) => setSurname(e.target.value)}
                  />
                )}
              </Field>
              <BirthFields
                years={years}
                year={year}
                month={month}
                day={day}
                hour={hour}
                clock={clock}
                gender={gender}
                longitude={longitude}
                setYear={setYear}
                setMonth={setMonth}
                setDay={setDay}
                setHour={setHour}
                setClock={setClock}
                setGender={setGender}
                setLongitude={setLongitude}
              />
              {liveChart ? (
                <p className="text-sm leading-relaxed text-ink-soft">
                  {liveChart.pillars
                    .filter((p) => p.known)
                    .map((p) => `${p.gan}${p.zhi}`)
                    .join(" ")}{" "}
                  · {liveChart.strength}（简化估算）
                  {" · "}
                  四柱{liveChart.lack.length ? `缺${liveChart.lack.join("、")}` : "无明显所缺"}
                  {surnameInfo ? ` · 姓属${surnameInfo.els.join("、") || "未入字库"}` : ""}
                  {surnameInfo
                    ? combinedLack.length
                      ? ` · 合起来宜补${combinedLack.join("、")}`
                      : " · 合起来五行比较齐"
                    : ""}
                </p>
              ) : null}
              <div>
                <div className="mb-2 text-sm font-medium text-ink-soft">名字字数</div>
                <div className="flex gap-2">
                  <Chip on={givenLen === 2} onClick={() => setGivenLen(2)}>
                    双字
                  </Chip>
                  <Chip on={givenLen === 1} onClick={() => setGivenLen(1)}>
                    单字
                  </Chip>
                </div>
              </div>
              <div>
                <div className="mb-2 text-sm font-medium text-ink-soft">气质</div>
                <div className="flex flex-wrap gap-2">
                  {STYLES.map((s) => (
                    <Chip key={s} on={style === s} onClick={() => setStyle(s)}>
                      {s}
                    </Chip>
                  ))}
                </div>
              </div>
              <ElPicker value={preferred} onChange={setPreferred} />
              {givenLen === 2 ? (
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Field label="辈分字，可空">
                    {(id) => (
                      <input
                        id={id}
                        className={control}
                        value={generation}
                        maxLength={1}
                        onChange={(e) => setGeneration(e.target.value)}
                      />
                    )}
                  </Field>
                  <div>
                    <div className="mb-2 text-sm font-medium text-ink-soft">位置</div>
                    <div className="flex gap-2">
                      <Chip
                        on={generationPos === "front"}
                        onClick={() => setGenerationPos("front")}
                      >
                        前
                      </Chip>
                      <Chip on={generationPos === "back"} onClick={() => setGenerationPos("back")}>
                        后
                      </Chip>
                    </div>
                  </div>
                </div>
              ) : null}
              <Field label="避开的字">
                {(id) => (
                  <input
                    id={id}
                    className={control}
                    value={avoid}
                    placeholder="不必多，写要躲开的"
                    onChange={(e) => setAvoid(e.target.value)}
                  />
                )}
              </Field>
              <button
                type="submit"
                className="h-12 w-full rounded-sm bg-cinnabar text-base font-medium text-cinnabar-ink shadow-sm"
              >
                衡名
              </button>
            </form>
          ) : (
            <form
              className="space-y-5 rounded-xl border border-line bg-paper-3 p-5"
              onSubmit={(e) => {
                e.preventDefault();
                runCompany();
              }}
            >
              <Field label="行业" help={currentIndustry?.note}>
                {(id) => (
                  <select
                    id={id}
                    className={control}
                    value={industryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setIndustryId(nextId);
                      if (!INDUSTRIES.find((i) => i.id === nextId)?.suffix) setWithSuffix(false);
                    }}
                  >
                    {INDUSTRIES.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <div>
                <div className="mb-2 text-sm font-medium text-ink-soft">气质</div>
                <div className="flex flex-wrap gap-2">
                  {STYLES.map((s) => (
                    <Chip key={s} on={brandStyle === s} onClick={() => setBrandStyle(s)}>
                      {s}
                    </Chip>
                  ))}
                </div>
              </div>
              <ElPicker value={brandPref} onChange={setBrandPref} />
              <Field label="想用的一个字，可空">
                {(id) => (
                  <input
                    id={id}
                    className={control}
                    value={include}
                    maxLength={1}
                    onChange={(e) => setInclude(e.target.value)}
                  />
                )}
              </Field>
              <Field label="避开的字">
                {(id) => (
                  <input
                    id={id}
                    className={control}
                    value={brandAvoid}
                    onChange={(e) => setBrandAvoid(e.target.value)}
                  />
                )}
              </Field>
              <div>
                <div className="flex flex-wrap gap-2">
                  <Chip
                    on={Boolean(currentIndustry?.suffix) && withSuffix}
                    disabled={!currentIndustry?.suffix}
                    onClick={() => setWithSuffix((v) => !v)}
                  >
                    附行业词
                  </Chip>
                  <Chip on={useFounder} onClick={() => setUseFounder((v) => !v)}>
                    按创办人生辰
                  </Chip>
                </div>
                {!currentIndustry?.suffix ? (
                  <p className="mt-2 text-xs text-muted">该行业无固定后缀，暂不支持附行业词。</p>
                ) : null}
              </div>
              {useFounder ? (
                <BirthFields
                  years={years}
                  year={fYear}
                  month={fMonth}
                  day={fDay}
                  hour={fHour}
                  clock={fClock}
                  gender={fGender}
                  longitude={fLongitude}
                  setYear={setFYear}
                  setMonth={setFMonth}
                  setDay={setFDay}
                  setHour={setFHour}
                  setClock={setFClock}
                  setGender={setFGender}
                  setLongitude={setFLongitude}
                />
              ) : null}
              <button
                type="submit"
                className="h-12 w-full rounded-sm bg-cinnabar text-base font-medium text-cinnabar-ink shadow-sm"
              >
                衡字号
              </button>
            </form>
          )}

          {activeOut?.error ? <p className="text-sm text-cinnabar" role="alert">{activeOut.error}</p> : null}
          {activeOut?.diagnosis ? (
            <div className="rounded-xl border border-line bg-paper-3 p-5">
              <h2 className="font-serif text-xl">五行所缺</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{activeOut.diagnosis}</p>
            </div>
          ) : null}
          {activeOut?.note ? <p className="text-sm text-muted">{activeOut.note}</p> : null}
          <div ref={listRef} className="space-y-3">
            {ideas.length ? (
              <aside className="rounded-lg border border-line bg-paper px-4 py-3 text-xs leading-relaxed text-ink-soft">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-ink">评分口径</span>
                  <span className="text-muted">不是吉凶判定</span>
                </div>
                <p className="mt-1">
                  命局/行业 30 · 音律 18 · 字义 18 · 气质 12 · 数理 12 · 易用 10
                </p>
              </aside>
            ) : null}
            {ideas.slice(0, 3).map((idea) => (
              <NameCard
                key={idea.id}
                idea={idea}
                open={openId === idea.id}
                saved={saved.some((s) => s.full === idea.full && s.kind === idea.kind)}
                onOpen={() => setOpenId((id) => (id === idea.id ? null : idea.id))}
                onToggleSave={() => toggleSaved(idea)}
                onPoster={() => setPosterIdea(idea)}
              />
            ))}
            {aiRequest ? (
              <AiInsightPanel
                key={`${mode}|${mode === "baby" ? style : brandStyle}|${activeOut?.diagnosis ?? ""}|${aiRequest.candidates.map((candidate) => candidate.full).join("|")}`}
                request={aiRequest}
              />
            ) : null}
            {ideas.length > 3 ? (
              <div className="px-1 pt-2">
                <h2 className="font-serif text-xl">更多候选</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  分数接近时，优先比较字义、读音和真实使用场景。
                </p>
              </div>
            ) : null}
            {ideas.slice(3).map((idea) => (
              <NameCard
                key={idea.id}
                idea={idea}
                open={openId === idea.id}
                saved={saved.some((s) => s.full === idea.full && s.kind === idea.kind)}
                onOpen={() => setOpenId((id) => (id === idea.id ? null : idea.id))}
                onToggleSave={() => toggleSaved(idea)}
                onPoster={() => setPosterIdea(idea)}
              />
            ))}
            {ideas.length > 0 ? (
              <ServiceCard onSwitchEval={() => selectTab("eval")} showEvalLink />
            ) : null}
          </div>
          {activeOut && activeOut.pages > 1 ? (
            <button
              type="button"
              className="h-12 w-full rounded-sm border border-line bg-paper-3 text-ink"
              onClick={() =>
                mode === "baby" ? runBaby(activeOut.page + 1) : runCompany(activeOut.page + 1)
              }
            >
              再衡一批
              <span className="ml-2 tabular-nums text-muted">
                {activeOut.page + 1}/{activeOut.pages}
              </span>
            </button>
          ) : null}
          {activeOut?.chart && mode === "baby" ? (
            <div className="rounded-xl border border-line bg-paper-3 p-5">
              <h2 className="font-serif text-xl">这张盘</h2>
              <div className="mt-3">
                <ChartRead chart={activeOut.chart} />
              </div>
            </div>
          ) : null}
          {activeOut?.chart && mode === "company" ? (
            <div className="rounded-xl border border-line bg-paper-3 p-5">
              <h2 className="font-serif text-xl">创办人</h2>
              <div className="mt-3">
                <ChartRead chart={activeOut.chart} />
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "eval" ? (
        <section className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip on={evalMode === "baby"} onClick={() => setEvalMode("baby")}>
              新生儿
            </Chip>
            <Chip on={evalMode === "company"} onClick={() => setEvalMode("company")}>
              公司
            </Chip>
            <button type="button" className="min-h-11 px-2 text-sm text-muted" onClick={fillEvalSample}>
              填一组示例对比
            </button>
          </div>

          <form
            className="space-y-5 rounded-xl border border-line bg-paper-3 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              runEval();
            }}
          >
            <Field
              label={evalMode === "baby" ? "输入备选名字（1–5 个）" : "输入备选字号（1–5 个）"}
              help="每行一个，或用顿号、逗号、空格隔开。程序会按音律、字义、康熙笔画、典籍出处与常见谐音横向对比。"
            >
              {(id) => (
                <textarea
                  id={id}
                  rows={4}
                  value={evalInput}
                  onChange={(e) => setEvalInput(e.target.value)}
                  placeholder={evalMode === "baby" ? "例如：\n林清和\n林知衡\n林书白" : "例如：\n见川\n长物集\n青禾"}
                  className="w-full rounded-sm border border-line bg-paper px-3 py-2.5 text-base leading-7 text-ink"
                />
              )}
            </Field>

            {evalMode === "baby" ? (
              <Field label="姓氏（选填，若上方已写全名可留空）">
                {(id) => (
                  <input
                    id={id}
                    className={control}
                    value={evalSurname}
                    maxLength={2}
                    placeholder="林，或欧阳"
                    onChange={(e) => setEvalSurname(e.target.value)}
                  />
                )}
              </Field>
            ) : (
              <Field
                label="所属行业"
                help={INDUSTRIES.find((i) => i.id === evalIndustryId)?.note}
              >
                {(id) => (
                  <select
                    id={id}
                    className={control}
                    value={evalIndustryId}
                    onChange={(e) => setEvalIndustryId(e.target.value)}
                  >
                    {INDUSTRIES.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            )}

            <div>
              <div className="mb-2 text-sm font-medium text-ink-soft">参考气质</div>
              <div className="flex flex-wrap gap-2">
                {STYLES.map((s) => (
                  <Chip key={s} on={evalStyle === s} onClick={() => setEvalStyle(s)}>
                    {s}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <Chip on={evalUseBirth} onClick={() => setEvalUseBirth((v) => !v)}>
                结合生辰八字一起测（可选）
              </Chip>
            </div>
            {evalUseBirth ? (
              <BirthFields
                years={years}
                year={year}
                month={month}
                day={day}
                hour={hour}
                clock={clock}
                gender={gender}
                longitude={longitude}
                setYear={setYear}
                setMonth={setMonth}
                setDay={setDay}
                setHour={setHour}
                setClock={setClock}
                setGender={setGender}
                setLongitude={setLongitude}
              />
            ) : null}

            <button
              type="submit"
              className="h-12 w-full rounded-sm bg-cinnabar text-base font-medium text-cinnabar-ink shadow-sm"
            >
              开始评测对比
            </button>
          </form>

          {evalOut?.error ? (
            <p className="text-sm text-cinnabar" role="alert">
              {evalOut.error}
            </p>
          ) : null}
          {evalOut?.diagnosis ? (
            <div className="rounded-xl border border-line bg-paper-3 p-4 text-sm leading-relaxed text-ink-soft">
              {evalOut.diagnosis}
            </div>
          ) : null}

          <div ref={evalListRef} className="space-y-3">
            {evalOut && evalOut.ideas.length >= 2 ? (
              <div className="overflow-x-auto rounded-xl border border-line bg-paper-3 p-4">
                <h2 className="font-serif text-lg">横向对比表</h2>
                <table className="mt-3 w-full min-w-[34rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">名字</th>
                      <th className="px-2 py-2 font-medium">综合分</th>
                      <th className="px-2 py-2 font-medium">{evalMode === "baby" ? "命局" : "行业"}</th>
                      <th className="px-2 py-2 font-medium">音律</th>
                      <th className="px-2 py-2 font-medium">字义</th>
                      <th className="px-2 py-2 font-medium">典籍出处</th>
                      <th className="pl-2 py-2 font-medium">留意项</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {evalOut.ideas.map((idea, idx) => (
                      <tr key={idea.id}>
                        <td className="py-2.5 pr-3 font-serif text-base">
                          {idea.full}
                          {idx === 0 ? (
                            <span className="ml-1.5 rounded-full bg-cinnabar/10 px-2 py-0.5 font-sans text-[11px] text-cinnabar">
                              综合最稳
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-2.5 tabular-nums font-medium text-cinnabar">{idea.score}</td>
                        <td className="px-2 py-2.5 tabular-nums text-ink-soft">{idea.scoreBreakdown.bazi}</td>
                        <td className="px-2 py-2.5 tabular-nums text-ink-soft">{idea.scoreBreakdown.tone}</td>
                        <td className="px-2 py-2.5 tabular-nums text-ink-soft">{idea.scoreBreakdown.meaning}</td>
                        <td className="px-2 py-2.5 text-xs text-ink-soft">
                          {idea.citations?.[0] ? `《${idea.citations[0].source}》` : "—"}
                        </td>
                        <td className="pl-2 py-2.5 text-xs text-muted">
                          {idea.warnings?.length ? `${idea.warnings.length} 项提醒` : "无明显隐患"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {evalOut?.ideas.map((idea, idx) => (
              <NameCard
                key={idea.id}
                idea={idea}
                badge={evalOut.ideas.length >= 2 && idx === 0 ? "综合最稳" : undefined}
                open={evalOpenId === idea.id}
                saved={saved.some((s) => s.full === idea.full && s.kind === idea.kind)}
                onOpen={() => setEvalOpenId((id) => (id === idea.id ? null : idea.id))}
                onToggleSave={() => toggleSaved(idea)}
                onPoster={() => setPosterIdea(idea)}
              />
            ))}

            {evalAiRequest ? (
              <AiInsightPanel
                key={`eval|${evalMode}|${evalStyle}|${evalAiRequest.candidates.map((c) => c.full).join("|")}`}
                request={evalAiRequest}
              />
            ) : null}

            {evalOut?.ideas.length ? (
              <ServiceCard onSwitchEval={() => selectTab("eval")} showEvalLink={false} />
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === "chart" ? (
        <section className="mt-5 space-y-4 rounded-xl border border-line bg-paper-3 p-5">
          <h2 className="font-serif text-xl">看八字</h2>
          <BirthFields
            years={years}
            year={year}
            month={month}
            day={day}
            hour={hour}
            clock={clock}
            gender={gender}
            longitude={longitude}
            setYear={setYear}
            setMonth={setMonth}
            setDay={setDay}
            setHour={setHour}
            setClock={setClock}
            setGender={setGender}
            setLongitude={setLongitude}
          />
          {liveChart ? (
            <ChartRead chart={liveChart} />
          ) : (
            <p className="text-sm text-muted">选好年月日，四柱会在这里排开。</p>
          )}
          <button
            type="button"
            className="h-12 w-full rounded-sm bg-cinnabar font-medium text-cinnabar-ink"
            onClick={() => {
              setMode("baby");
              selectTab("name");
            }}
          >
            用这张盘取名
          </button>
        </section>
      ) : null}

      {tab === "lex" ? (
        <section className="mt-5 space-y-4">
          <Field label="查字">
            {(id) => (
              <input
                id={id}
                className={control}
                value={query}
                placeholder="一个字，或无声调拼音（如 lin）"
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Chip on={lexEl === "全部"} onClick={() => setLexEl("全部")}>
              全部
            </Chip>
            {ELS.map((el) => (
              <Chip key={el} on={lexEl === el} onClick={() => setLexEl(el)}>
                {el}
              </Chip>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-muted">
            笔画按《康熙字典》繁体口径，氵作水、艹作艸，所以常和简体手写笔画不同。五行是取名用的传统归类，不是字义本身。
          </p>
          {!query && lexEl === "全部" ? (
            <p className="text-sm text-muted">
              先输入要查的字。不输入时，只露出这一行五行里的前一批。
            </p>
          ) : null}
          {lex.length === 0 ? (
            <p className="rounded-xl border border-line bg-paper-3 p-5 text-sm text-muted">
              未找到匹配的字，可输入单个汉字或无声调拼音（如 lin）。
            </p>
          ) : (
            <ul className="space-y-2">
              {lex.map((g) => {
                const named = lookupName(g.c);
                return (
                  <li key={g.c} className="rounded-lg border border-line bg-paper-3 px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-serif text-2xl">{g.c}</span>
                      <span className="text-sm text-muted">{toneMark(g.py, g.tone)}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-soft">
                      <ElText el={g.el} /> · {g.rad || "—"}部 · 康熙 {g.st} 画
                      {g.trad !== g.c ? ` · 繁体 ${g.trad}` : ""}
                    </p>
                    {named ? <p className="mt-1 text-sm text-ink-soft">{named.gloss}</p> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "saved" ? (
        <section className="mt-5 space-y-3">
          {saved.length === 0 ? (
            <p className="rounded-xl border border-line bg-paper-3 p-5 text-sm text-ink-soft">
              名册还空着。在名字上点「收下」，记在这台设备里，不上传。
            </p>
          ) : (
            saved.map((s) => (
              <article
                key={s.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-line bg-paper-3 p-5"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <h2 className="font-serif text-2xl">{s.full}</h2>
                    <span className="text-xs tabular-nums text-cinnabar">{s.score} 分</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{s.pinyin}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {s.kind === "baby" ? "人名" : "字号"} · {s.note}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    className="min-h-11 px-2 text-sm text-ink-soft"
                    aria-live="polite"
                    onClick={() => void copySaved(s.id, s.full)}
                  >
                    {savedCopiedId === s.id ? "已复制" : "复制"}
                  </button>
                  <button
                    type="button"
                    className="min-h-11 px-2 text-sm text-muted"
                    onClick={() => forget(s.id)}
                  >
                    移除
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      ) : null}
      </main>

      <footer className="mt-10 border-t border-line pt-5 text-xs leading-relaxed text-muted">
        问道用节气排八字，用喜用神定五行，用平仄看音律，用康熙笔画算五格，并检索真实古典文献原句作参照。五格数理是姓名学传统，和八字不是同一套学问，两列对照即可，不必强行合成一个分数。
      </footer>
      {posterIdea ? <PosterModal idea={posterIdea} onClose={() => setPosterIdea(null)} /> : null}
    </div>
  );
}
