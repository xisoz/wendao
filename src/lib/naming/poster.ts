import { toneMark } from "./pinyin.ts";
import type { NameIdea } from "./types.ts";

const SERIF = '"Songti SC", "Source Han Serif SC", "Noto Serif SC", "STSong", "SimSun", serif';
const SANS =
  '"PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

const PAPER = "#F3EDE4";
const PAPER_CARD = "#F7F3EC";
const PAPER_TINT = "#EDE5D9";
const LINE = "#DDD4C8";
const INK = "#1C1916";
const INK_SOFT = "#4A433C";
const MUTED = "#696159";
const CINNABAR = "#9C3B2E";

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = [...text];
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === "\n") {
      lines.push(line);
      line = "";
      if (lines.length >= maxLines) return lines;
      continue;
    }
    const next = line + ch;
    if (ctx.measureText(next).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : last;
        return lines;
      }
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderNamePoster(
  idea: NameIdea,
  opts: { customNote?: string; footerTag?: string } = {},
): Promise<Blob> {
  const W = 1080;
  const H = 1620;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");

  // 宣纸外底
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // 极淡宣纸暗纹线
  ctx.strokeStyle = "rgba(28, 25, 22, 0.03)";
  ctx.lineWidth = 1;
  for (let gx = 72; gx < W; gx += 72) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }

  // 主卡片
  const pad = 64;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;
  ctx.fillStyle = PAPER_CARD;
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = cardX + 76;
  const right = cardX + cardW - 76;
  const contentW = right - left;
  let y = cardY + 76;

  // 顶部抬头
  ctx.fillStyle = MUTED;
  ctx.font = `500 26px ${SANS}`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText("问道 · 命名笺", left, y);
  ctx.textAlign = "right";
  ctx.fillText(idea.kind === "baby" ? "新生儿名帖" : "品牌字号笺", right, y);

  y += 50;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();

  // 印章
  y += 64;
  const sealSize = 68;
  ctx.strokeStyle = CINNABAR;
  ctx.lineWidth = 3;
  roundRect(ctx, (W - sealSize) / 2, y, sealSize, sealSize, 10);
  ctx.stroke();
  ctx.fillStyle = CINNABAR;
  ctx.font = `600 36px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("问", W / 2, y + sealSize / 2 + 2);

  // 主名大字
  y += sealSize + 44;
  ctx.textBaseline = "top";
  const nameLen = [...idea.full].length;
  const nameFont = nameLen <= 3 ? 116 : nameLen === 4 ? 96 : nameLen <= 6 ? 76 : 62;
  ctx.fillStyle = INK;
  ctx.font = `600 ${nameFont}px ${SERIF}`;
  ctx.fillText(idea.full, W / 2, y);

  // 拼音
  y += nameFont + 26;
  ctx.fillStyle = MUTED;
  ctx.font = `400 30px ${SANS}`;
  ctx.fillText(idea.pinyin, W / 2, y);

  // 五行与平仄 + 衡分标签
  y += 56;
  const elSummary = idea.chars.map((c) => `${c.c}${c.el}`).join(" · ");
  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 26px ${SANS}`;
  ctx.fillText(`${elSummary}\u3000|\u3000平仄 ${idea.pattern}`, W / 2, y);

  y += 52;
  const pillText = `综合衡分 ${idea.score} / 100`;
  ctx.font = `500 24px ${SANS}`;
  const pillW = ctx.measureText(pillText).width + 48;
  ctx.fillStyle = CINNABAR;
  roundRect(ctx, (W - pillW) / 2, y, pillW, 48, 24);
  ctx.fill();
  ctx.fillStyle = "#F8F1EA";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, W / 2, y + 24);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  y += 96;

  // 典籍出处卡片（RAG 真实文献）
  const cite = idea.citations?.[0];
  if (cite) {
    ctx.font = `500 34px ${SERIF}`;
    const quoteLines = wrapLines(ctx, `“${cite.quote}”`, contentW - 88, 3);
    ctx.font = `400 24px ${SANS}`;
    const meaningLines = wrapLines(ctx, cite.meaning, contentW - 88, 2);
    const boxH = 54 + quoteLines.length * 48 + 42 + meaningLines.length * 36 + 32;

    ctx.fillStyle = PAPER_TINT;
    roundRect(ctx, left, y, contentW, boxH, 16);
    ctx.fill();
    ctx.fillStyle = CINNABAR;
    ctx.fillRect(left, y + 22, 6, boxH - 44);

    let cy = y + 32;
    ctx.fillStyle = CINNABAR;
    ctx.font = `600 22px ${SANS}`;
    ctx.fillText("典籍出处", left + 36, cy);
    cy += 38;

    ctx.fillStyle = INK;
    ctx.font = `500 34px ${SERIF}`;
    for (const line of quoteLines) {
      ctx.fillText(line, left + 36, cy);
      cy += 48;
    }
    ctx.fillStyle = MUTED;
    ctx.font = `400 24px ${SANS}`;
    ctx.fillText(`——《${cite.source} · ${cite.chapter}》`, left + 36, cy + 4);
    cy += 44;

    ctx.fillStyle = INK_SOFT;
    for (const line of meaningLines) {
      ctx.fillText(line, left + 36, cy);
      cy += 36;
    }
    y += boxH + 44;
  } else {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    y += 42;
  }

  // 用字拆解
  ctx.fillStyle = CINNABAR;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText("用字拆解", left, y);
  y += 42;

  for (const ch of idea.chars.slice(0, 4)) {
    ctx.fillStyle = INK;
    ctx.font = `600 42px ${SERIF}`;
    ctx.fillText(ch.c, left, y);

    const meta = `${ch.py ? toneMark(ch.py, ch.tone) : ch.c} · ${ch.el} · ${ch.rad || "—"}部${ch.st > 0 ? ` · 康熙 ${ch.st} 画` : ""}`;
    ctx.fillStyle = MUTED;
    ctx.font = `400 24px ${SANS}`;
    ctx.fillText(meta, left + 68, y + 6);

    ctx.fillStyle = INK_SOFT;
    ctx.font = `400 24px ${SANS}`;
    const glossLines = wrapLines(ctx, ch.gloss, contentW - 68, 2);
    let gy = y + 42;
    for (const gl of glossLines) {
      ctx.fillText(gl, left + 68, gy);
      gy += 34;
    }
    y = Math.max(y + 84, gy + 18);
  }

  // 寄语 / 依据摘要（留足底部安全区）
  const bottomLimit = cardY + cardH - 130;
  const noteText = opts.customNote?.trim();
  if (y + 110 < bottomLimit) {
    y += 14;
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    y += 32;

    if (noteText) {
      ctx.fillStyle = CINNABAR;
      ctx.font = `600 22px ${SANS}`;
      ctx.fillText(idea.kind === "baby" ? "父母寄语" : "品牌注记", left, y);
      y += 40;
      ctx.fillStyle = INK;
      ctx.font = `400 30px ${SERIF}`;
      const lines = wrapLines(ctx, noteText, contentW, 2);
      for (const line of lines) {
        ctx.fillText(line, left, y);
        y += 46;
      }
    } else if (idea.basis.length > 0) {
      ctx.fillStyle = CINNABAR;
      ctx.font = `600 22px ${SANS}`;
      ctx.fillText("判断依据", left, y);
      y += 38;
      ctx.fillStyle = INK_SOFT;
      ctx.font = `400 23px ${SANS}`;
      for (const rawLine of idea.basis.slice(0, 2)) {
        const lines = wrapLines(ctx, rawLine, contentW, 2);
        for (const line of lines) {
          if (y + 34 > bottomLimit) break;
          ctx.fillText(line, left, y);
          y += 34;
        }
        y += 10;
      }
    }
  }

  // 页脚
  const footY = cardY + cardH - 92;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, footY);
  ctx.lineTo(right, footY);
  ctx.stroke();

  ctx.fillStyle = MUTED;
  ctx.font = `400 22px ${SANS}`;
  ctx.textAlign = "left";
  ctx.fillText("问道 · 先听声音，再看字义", left, footY + 26);
  ctx.textAlign = "right";
  ctx.fillText(opts.footerTag || "传统文化参照 · 依据写在纸上", right, footY + 26);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("生成名帖失败"))),
      "image/png",
    );
  });
}
