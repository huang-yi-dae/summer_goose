/* eslint-disable @typescript-eslint/no-explicit-any */
// 小游戏没有 DOM，所有界面都用 Canvas 画。这里只放最基础的绘制工具。

declare const tt: any;

export type Ctx = any;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const C = {
  ground: "#fbf4e7",
  paper: "#fffaf0",
  card: "#f7f1e0",
  ink: "#3f342c",
  inkSoft: "rgba(63,52,44,0.72)",
  inkDim: "rgba(63,52,44,0.42)",
  outline: "#807050",
  accent: "#e8a060",
  bag: "#a0a078",
  scrim: "rgba(46,38,30,0.55)",
};

const FONT = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';

export function setFont(ctx: Ctx, size: number, weight = 400): void {
  ctx.font = `${weight} ${size}px ${FONT}`;
}

export function roundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function fillRound(ctx: Ctx, r: Rect, radius: number, color: string): void {
  roundRect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

export function strokeRound(
  ctx: Ctx,
  r: Rect,
  radius: number,
  color: string,
  width = 2,
  dash: number[] = [],
): void {
  roundRect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  options: {
    size: number;
    weight?: number;
    color?: string;
    align?: "left" | "center" | "right";
    baseline?: "top" | "middle" | "alphabetic";
  },
): void {
  setFont(ctx, options.size, options.weight ?? 400);
  ctx.fillStyle = options.color ?? C.ink;
  ctx.textAlign = options.align ?? "left";
  ctx.textBaseline = options.baseline ?? "alphabetic";
  ctx.fillText(value, x, y);
}

const NO_LINE_START = "，。、）」》！？：；";

/** 中文按字折行，句末标点不落到行首。 */
export function wrap(ctx: Ctx, value: string, maxWidth: number, size: number): string[] {
  setFont(ctx, size);
  const lines: string[] = [];
  let line = "";
  for (const char of value) {
    if (char === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    const candidate = line + char;
    if (line !== "" && ctx.measureText(candidate).width > maxWidth && !NO_LINE_START.includes(char)) {
      lines.push(line);
      line = char;
    } else {
      line = candidate;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

export function paragraph(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  lineHeight: number,
  color = C.inkSoft,
  maxLines = 3,
): number {
  const lines = wrap(ctx, value, maxWidth, size).slice(0, maxLines);
  lines.forEach((line, index) => {
    text(ctx, line, x, y + index * lineHeight, { size, color });
  });
  return lines.length * lineHeight;
}

export function button(
  ctx: Ctx,
  r: Rect,
  label: string,
  options: { primary?: boolean; disabled?: boolean; size?: number } = {},
): void {
  const radius = Math.min(r.h / 2, 16);
  if (options.disabled) {
    fillRound(ctx, r, radius, "#eee5d2");
    strokeRound(ctx, r, radius, "rgba(128,112,80,0.35)", 1.5);
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
      size: options.size ?? 14,
      weight: 600,
      color: C.inkDim,
      align: "center",
      baseline: "middle",
    });
    return;
  }
  fillRound(ctx, r, radius, options.primary ? C.accent : C.paper);
  strokeRound(ctx, r, radius, C.outline, options.primary ? 2 : 1.5);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
    size: options.size ?? 14,
    weight: 600,
    color: options.primary ? "#fffaf0" : C.ink,
    align: "center",
    baseline: "middle",
  });
}

/** 图片资源：进入小游戏后一次性预载，画的时候直接用。 */
const images: Record<string, any> = {};
let pending = 0;
let onReady: (() => void) | null = null;

export function preload(paths: string[], ready?: () => void): void {
  onReady = ready ?? null;
  for (const path of paths) {
    if (images[path]) continue;
    const image = tt.createImage();
    pending += 1;
    image.onload = () => {
      images[path] = image;
      pending -= 1;
      if (pending === 0 && onReady) onReady();
    };
    image.onerror = () => {
      pending -= 1;
      if (pending === 0 && onReady) onReady();
    };
    image.src = path;
  }
}

export function drawImage(
  ctx: Ctx,
  path: string,
  r: Rect,
  radius = 12,
  mode: "cover" | "contain" = "cover",
): void {
  const image = images[path];
  roundRect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (image) {
    const fit =
      mode === "cover"
        ? Math.max(r.w / image.width, r.h / image.height)
        : Math.min(r.w / image.width, r.h / image.height);
    const w = image.width * fit;
    const h = image.height * fit;
    ctx.drawImage(image, r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
  }
  ctx.restore();
}
