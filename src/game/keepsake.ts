import { AMAN_IMAGE, EXHIBIT_IMAGES } from "./artwork";
import { goldenStamps } from "./golden";
import { RECIPES, RECIPE_ORDER, WISH_LABELS, WISH_ORDER } from "./recipes";
import { litWishes } from "./rules";
import { speechLine } from "./speech";
import type { GameState, RecipeId, WishId } from "./types";

/** 纪念卡尺寸：4:5 竖版，正好是社交平台常用的图片比例。 */
export const KEEPSAKE_WIDTH = 1080;
export const KEEPSAKE_HEIGHT = 1350;

const COLORS = {
  ground: "#fbf4e7",
  paper: "#f7f1e0",
  outline: "#807050",
  bag: "#a0a078",
  accent: "#e8a060",
  ink: "#3f342c",
};

const FONT = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif';

export interface KeepsakeInfo {
  /** 本局种子；空串时不画挑战码 */
  runSeed: string;
  /** 手账等级与称号 */
  level: number;
  title: string;
}

export interface KeepsakeStamp {
  wish: WishId;
  label: string;
  lit: boolean;
}

export interface KeepsakeExhibit {
  recipeId: RecipeId;
  name: string;
  count: number;
}

/** 纪念卡上要画的全部文字与格子：纯推导，方便单测。 */
export interface KeepsakeSummary {
  heading: string;
  subline: string;
  stamps: KeepsakeStamp[];
  exhibits: KeepsakeExhibit[];
  /** 阿满开张时说的那句话 */
  quote: string | null;
  levelLine: string;
  seedLine: string | null;
}

export function keepsakeSummary(state: GameState, info: KeepsakeInfo): KeepsakeSummary {
  const lit = litWishes(state.souvenirs);
  const golden = goldenStamps(state.souvenirs);
  const counts = new Map<RecipeId, number>();
  for (const souvenir of state.souvenirs) {
    counts.set(souvenir.recipeId, (counts.get(souvenir.recipeId) ?? 0) + 1);
  }
  return {
    heading: "夏天来过的小证据",
    subline: `本局展品 ${state.souvenirs.length} 件 · 展签 ${lit.length}/3 · 时令章 ${golden.length}/3`,
    stamps: WISH_ORDER.map((wish) => ({
      wish,
      label: WISH_LABELS[wish],
      lit: lit.includes(wish),
    })),
    exhibits: RECIPE_ORDER.filter((recipeId) => (counts.get(recipeId) ?? 0) > 0).map((recipeId) => ({
      recipeId,
      name: RECIPES[recipeId].name,
      count: counts.get(recipeId) ?? 0,
    })),
    quote: speechLine(state),
    levelLine: `Lv.${info.level} ${info.title}`,
    seedLine: info.runSeed ? `同一副牌挑战码 ${info.runSeed}` : null,
  };
}

export function keepsakeFileName(runSeed: string): string {
  const suffix = runSeed ? `-${runSeed}` : "";
  return `大鹅的奇怪暑假-纪念卡${suffix}.png`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** 画一张图：等比缩放后居中放进方框里。图片读不到时只画底色，不让整张卡失败。 */
function drawImageInBox(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  radius: number,
): void {
  ctx.save();
  roundRect(ctx, x, y, size, size, radius);
  ctx.clip();
  if (image) {
    const scale = Math.min(size / image.width, size / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, x + (size - width) / 2, y + (size - height) / 2, width, height);
  }
  ctx.restore();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: { size: number; weight?: number; color?: string; align?: CanvasTextAlign },
): void {
  ctx.font = `${options.weight ?? 400} ${options.size}px ${FONT}`;
  ctx.fillStyle = options.color ?? COLORS.ink;
  ctx.textAlign = options.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

const NO_LINE_START = "，。、）」》！？：；";

/** 按宽度折行；中文逐字折，句末标点不落到行首。 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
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

/**
 * 把这一局画成一张纪念卡 PNG。所有绘制都在本地完成，不上传任何东西。
 * 只在浏览器里调用；画布不可用时抛错，由调用方提示「这台设备画不出来」。
 */
export async function renderKeepsake(state: GameState, info: KeepsakeInfo): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = KEEPSAKE_WIDTH;
  canvas.height = KEEPSAKE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");

  const summary = keepsakeSummary(state, info);
  const [aman, ...exhibitImages] = await Promise.all([
    loadImage(AMAN_IMAGE),
    ...summary.exhibits.map((item) => loadImage(EXHIBIT_IMAGES[item.recipeId])),
  ]);

  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, 0, KEEPSAKE_WIDTH, KEEPSAKE_HEIGHT);

  // 纸面
  roundRect(ctx, 40, 40, KEEPSAKE_WIDTH - 80, KEEPSAKE_HEIGHT - 80, 40);
  ctx.fillStyle = COLORS.paper;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLORS.outline;
  ctx.stroke();

  // 抬头：阿满 + 展览名
  roundRect(ctx, 100, 100, 180, 180, 28);
  ctx.fillStyle = COLORS.ground;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.outline;
  ctx.stroke();
  drawImageInBox(ctx, aman, 108, 108, 164, 22);

  drawText(ctx, "大鹅的奇怪暑假", 310, 150, { size: 30, color: COLORS.outline });
  drawText(ctx, summary.heading, 310, 215, { size: 54, weight: 700 });
  drawText(ctx, summary.subline, 310, 268, { size: 26, color: COLORS.ink });

  // 三种展签
  const stampWidth = 280;
  const stampGap = 20;
  summary.stamps.forEach((stamp, index) => {
    const x = 100 + index * (stampWidth + stampGap);
    roundRect(ctx, x, 330, stampWidth, 76, 24);
    if (stamp.lit) {
      ctx.fillStyle = COLORS.bag;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.outline;
      ctx.stroke();
      drawText(ctx, stamp.label, x + stampWidth / 2, 380, {
        size: 30,
        weight: 600,
        color: COLORS.ground,
        align: "center",
      });
    } else {
      ctx.fillStyle = COLORS.ground;
      ctx.fill();
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.outline;
      ctx.stroke();
      ctx.setLineDash([]);
      drawText(ctx, `${stamp.label}（未点亮）`, x + stampWidth / 2, 380, {
        size: 26,
        color: COLORS.outline,
        align: "center",
      });
    }
  });

  // 桌上的展品
  drawText(ctx, "桌上的展品", 100, 472, { size: 30, weight: 700 });
  const rows = Math.max(1, Math.ceil(summary.exhibits.length / 3));
  if (summary.exhibits.length === 0) {
    roundRect(ctx, 100, 500, 880, 300, 28);
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.outline;
    ctx.stroke();
    ctx.setLineDash([]);
    drawText(ctx, "今天先晒晒桌子", 540, 665, {
      size: 40,
      color: COLORS.outline,
      align: "center",
    });
  } else {
    summary.exhibits.forEach((item, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      const x = 100 + column * (stampWidth + stampGap);
      const y = 500 + row * 320;
      roundRect(ctx, x, y, stampWidth, 300, 28);
      ctx.fillStyle = COLORS.ground;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLORS.outline;
      ctx.stroke();
      drawImageInBox(ctx, exhibitImages[index] ?? null, x + 50, y + 20, 180, 20);
      drawText(ctx, item.name, x + stampWidth / 2, y + 236, {
        size: 24,
        weight: 600,
        align: "center",
      });
      drawText(ctx, item.count > 1 ? `做了 ${item.count} 件` : "做了 1 件", x + stampWidth / 2, y + 272, {
        size: 22,
        color: COLORS.outline,
        align: "center",
      });
    });
  }

  // 阿满的一句话：填在展品下面空出来的地方，展品多到放不下就不画
  const quoteTop = 500 + rows * 320 + 20;
  const quoteBottom = 1130;
  if (summary.quote && quoteBottom - quoteTop >= 150) {
    const boxHeight = quoteBottom - quoteTop;
    roundRect(ctx, 100, quoteTop, 880, boxHeight, 28);
    ctx.fillStyle = COLORS.ground;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.outline;
    ctx.stroke();

    const fontSize = 36;
    const lineHeight = 56;
    ctx.font = `500 ${fontSize}px ${FONT}`;
    const lines = wrapText(ctx, `「${summary.quote}」`, 780);
    const blockHeight = lines.length * lineHeight;
    const startY = quoteTop + (boxHeight - blockHeight) / 2 + fontSize;
    lines.forEach((line, index) => {
      drawText(ctx, line, 140, startY + index * lineHeight, { size: fontSize, weight: 500 });
    });
    drawText(ctx, "—— 阿满", 940, quoteBottom - 36, {
      size: 26,
      color: COLORS.outline,
      align: "right",
    });
  }

  // 页脚：手账等级 + 挑战码
  drawText(ctx, summary.levelLine, 100, 1200, { size: 34, weight: 700 });
  if (summary.seedLine) {
    drawText(ctx, summary.seedLine, 980, 1200, { size: 26, color: COLORS.outline, align: "right" });
  }
  drawText(ctx, "同一副牌，换你来捡", 100, 1250, { size: 24, color: COLORS.outline });

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("toBlob failed"));
    }, "image/png");
  });
}
