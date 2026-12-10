// 小游戏版界面：复用网页版 src/game 的纯规则层，这里只负责画和点。
import {
  canCraft,
  createInitialState,
  handLimit,
  litWishes,
  reduce,
  rerollsLeft,
  sparesLeft,
  totalPicks,
} from "../../src/game/rules";
import {
  ACTIVITY_LABELS,
  RECIPES,
  RECIPE_ORDER,
  WISH_LABELS,
  WISH_ORDER,
} from "../../src/game/recipes";
import { PERKS } from "../../src/game/perks";
import { dayLabel } from "../../src/game/day";
import { goldenStamps, goldenNow } from "../../src/game/golden";
import { candidateGapLabel, gapLabel, nearMissRecipes, recipeGap } from "../../src/game/gaps";
import { speechLine } from "../../src/game/speech";
import { seededRandom } from "../../src/game/random";
import {
  journalLevel,
  loadJournal,
  perkPoolForLevel,
  recordRun,
  saveJournal,
  type Journal,
  type RunRecord,
} from "../../src/game/journal";
import type {
  ActivityType,
  GameState,
  PerkId,
  RecipeId,
  RulesContext,
} from "../../src/game/types";
import {
  C,
  button,
  drawImage,
  fillRound,
  paragraph,
  preload,
  strokeRound,
  text,
  wrap,
  type Ctx,
  type Rect,
} from "./draw";

const IMG = {
  aman: "assets/aman-small.png",
  tool: "assets/exhibit-tool.jpg",
  training: "assets/exhibit-training.jpg",
  essay: "assets/exhibit-essay.jpg",
  demo: "assets/exhibit-demo.jpg",
  evening: "assets/exhibit-evening.jpg",
} as const;

const PAD = 16;
const GAP = 8;

interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  fn: () => void;
}

export interface AppStateSnapshot {
  screen: "start" | "play" | "ending";
  overlay: "recipes" | "perk" | null;
  phase: GameState["phase"];
  turn: number;
  hand: ActivityType[];
  candidates: ActivityType[];
  exhibits: RecipeId[];
  stamps: string[];
  perks: PerkId[];
  level: number;
  journalRuns: number;
}

export interface App {
  render: () => void;
  touch: (x: number, y: number) => void;
  isDirty: () => boolean;
  getState: () => AppStateSnapshot;
  /** 宿主是否支持跳转抖音首页侧边栏 */
  setSidebarSupported: (supported: boolean) => void;
  /** 小游戏被切回前台时调用，参数是 tt.onShow 的返回值 */
  onShow: (options: { scene?: string; launch_from?: string; location?: string } | null) => void;
}

function newSeed(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function storageAdapter() {
  return {
    getItem(key: string): string | null {
      try {
        const value = tt.getStorageSync(key);
        return typeof value === "string" && value !== "" ? value : null;
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      try {
        tt.setStorageSync(key, value);
      } catch {
        // 存不下就只保留本次运行内的成长
      }
    },
    removeItem(key: string): void {
      try {
        tt.removeStorageSync(key);
      } catch {
        // 忽略
      }
    },
  };
}

export function createApp(ctx: Ctx, W: number, H: number, safeTop: number, safeBottom: number): App {
  const storage = storageAdapter();
  let journal: Journal = loadJournal(storage);
  let seed = newSeed();
  let game: GameState = createInitialState(
    { random: seededRandom(seed), seed, perkPool: perkPoolForLevel(levelOf(journal)) },
    "init",
  );
  let screen: "start" | "play" | "ending" = "start";
  let overlay: "recipes" | "perk" | null = null;
  let replacingSpare = false;
  let record: RunRecord | null = null;
  let toast: { text: string; until: number } | null = null;
  let hits: Hit[] = [];
  let dirty = true;
  /** 刚点完的短时间内不再响应，避免一次点击被重复派发。 */
  let lockedUntil = 0;
  /** 当前宿主是否支持跳转首页侧边栏 */
  let sidebarSupported = false;
  /** 是不是刚从侧边栏进来 */
  let fromSidebar = false;

  function markDirty(): void {
    dirty = true;
  }

  function levelOf(value: Journal): number {
    return journalLevel(value.exhibits).level;
  }

  function context(): RulesContext {
    return {
      random: seededRandom(seed),
      seed,
      perkPool: perkPoolForLevel(levelOf(journal)),
    };
  }

  function showToast(value: string): void {
    toast = { text: value, until: Date.now() + 2200 };
    markDirty();
    setTimeout(() => {
      toast = null;
      markDirty();
    }, 2300);
  }

  function logState(tag: string): void {
    try {
      console.log(
        `[SG] ${tag} ${JSON.stringify({
          screen,
          phase: game.phase,
          turn: game.turn,
          hand: game.hand.length,
          candidates: game.candidates.length,
          exhibits: game.souvenirs.length,
          stamps: litWishes(game.souvenirs).length,
          perks: game.perks,
          overlay,
        })}`,
      );
    } catch {
      // 日志失败不影响游戏
    }
  }

  function act(action: Parameters<typeof reduce>[1]): void {
    const before = game;
    const next = reduce(before, action, context());
    if (next === before) return;
    game = next;
    if (next.phase === "settled") {
      const result = recordRun(journal, next);
      journal = result.journal;
      record = result;
      saveJournal(storage, journal);
      screen = "ending";
      overlay = null;
    }
    if (next.perkChoice) overlay = "perk";
    if (next.phase !== "replacing") replacingSpare = false;
    if (action.kind === "PICK_CARD" && next.phase === "replacing") {
      showToast("布袋满了：点一张手牌换掉它");
    }
    if (action.kind === "CRAFT") showToast("做成了，摆到桌上");
    logState(action.kind);
  }

  function restart(sameSeed: boolean): void {
    if (sameSeed) {
      game = reduce(game, { kind: "RESTART_SAME_SEED" }, context());
    } else {
      seed = newSeed();
      game = createInitialState(
        { random: seededRandom(seed), seed, perkPool: perkPoolForLevel(levelOf(journal)) },
        "init",
      );
    }
    screen = "play";
    overlay = null;
    replacingSpare = false;
    record = null;
    logState("RESTART");
  }

  function addHit(r: Rect, fn: () => void): void {
    hits.push({ ...r, fn });
  }

  // ---------- 开始页 ----------

  function renderStart(): void {
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, 0, W, H);
    let y = safeTop + 24;
    drawImage(ctx, IMG.aman, { x: W / 2 - 52, y, w: 104, h: 104 }, 18);
    y += 120;
    text(ctx, "大鹅的奇怪暑假", W / 2, y, { size: 25, weight: 700, align: "center" });
    y += 22;
    text(ctx, "夏天来过的小证据", W / 2, y, { size: 12, color: C.inkSoft, align: "center" });
    y += 26;
    y += paragraph(
      ctx,
      "帮一只把小破烂当宝贝的大鹅，在七天暑假里选牌、凑材料、做展品，办一场小展览。",
      PAD + 8,
      y,
      W - PAD * 2 - 16,
      12,
      18,
      C.inkSoft,
      3,
    );

    // 手账
    const level = journalLevel(journal.exhibits);
    const card: Rect = { x: PAD, y: y + 8, w: W - PAD * 2, h: 88 };
    fillRound(ctx, card, 14, C.paper);
    strokeRound(ctx, card, 14, C.outline, 1.5);
    text(ctx, `暑假手账 · Lv.${level.level} ${level.title}`, card.x + 14, card.y + 24, {
      size: 13,
      weight: 600,
    });
    text(
      ctx,
      `累计 ${level.exhibits} 件展品 · 开张 ${journal.runs} 次`,
      card.x + card.w - 14,
      card.y + 24,
      { size: 10.5, color: C.inkSoft, align: "right" },
    );
    const bar: Rect = { x: card.x + 14, y: card.y + 38, w: card.w - 28, h: 7 };
    fillRound(ctx, bar, 4, "#e9e0cb");
    fillRound(ctx, { ...bar, w: Math.max(4, bar.w * level.ratio) }, 4, C.accent);
    text(ctx, level.toNext === null ? "已经是最高等级" : `再做 ${level.toNext} 件升到 Lv.${level.level + 1}`, card.x + 14, card.y + 66, { size: 10.5, color: C.inkSoft });
    text(
      ctx,
      `这个等级能学会：${perkPoolForLevel(level.level)
        .map((perk) => PERKS[perk].name)
        .join("、")}`,
      card.x + 14,
      card.y + 82,
      { size: 10, color: C.inkDim },
    );
    y = card.y + card.h + 16;

    const rules = [
      "每次从候选里选一张，凑齐三张材料就能做展品。",
      "七天后小展览开张，没集齐也能开张。",
      "点亮新展签会学会小本领，展品会记进手账。",
    ];
    rules.forEach((rule, index) => {
      text(ctx, `${index + 1}. ${rule}`, PAD + 8, y + index * 17, { size: 10.5, color: C.inkSoft });
    });

    // 抖音首页侧边栏：平台必接的复访入口，只在支持的宿主里显示
    if (sidebarSupported && !fromSidebar) {
      const side: Rect = { x: PAD, y: H - safeBottom - 116, w: W - PAD * 2, h: 40 };
      button(ctx, side, "把游戏放进抖音首页侧边栏", { size: 13 });
      addHit(side, () => {
        if (typeof tt.navigateToScene !== "function") {
          showToast("这台设备暂时不支持，可直接从侧边栏打开");
          return;
        }
        tt.navigateToScene({
          scene: "sidebar",
          fail: () => showToast("没跳过去，也可以从首页侧边栏手动打开"),
        });
      });
    }
    if (fromSidebar) {
      text(ctx, "欢迎从侧边栏回来，今天的风刚好。", W / 2, H - safeBottom - 96, {
        size: 11,
        color: C.inkSoft,
        align: "center",
      });
    }

    const btn: Rect = { x: PAD, y: H - safeBottom - 62, w: W - PAD * 2, h: 46 };
    button(ctx, btn, "开始暑假", { primary: true, size: 16 });
    addHit(btn, () => {
      screen = "play";
      logState("START");
    });
  }

  // ---------- 对局页 ----------

  function chip(r: Rect, label: string, lit: boolean): void {
    if (lit) {
      fillRound(ctx, r, r.h / 2, C.bag);
      text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
        size: 10.5,
        weight: 600,
        color: "#fffaf0",
        align: "center",
        baseline: "middle",
      });
    } else {
      fillRound(ctx, r, r.h / 2, C.paper);
      strokeRound(ctx, r, r.h / 2, "rgba(128,112,80,0.45)", 1, [3, 3]);
      text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
        size: 10.5,
        color: C.inkDim,
        align: "center",
        baseline: "middle",
      });
    }
  }

  function renderPlay(): void {
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, 0, W, H);

    let y = safeTop + 10;
    text(ctx, dayLabel(game.turn, totalPicks(game)), PAD, y + 12, { size: 14, weight: 700 });
    text(ctx, `布袋 ${game.hand.length}/${handLimit(game)}`, W - PAD, y + 12, {
      size: 11,
      color: C.inkSoft,
      align: "right",
    });
    y += 22;

    const lit = litWishes(game.souvenirs);
    const chipW = (W - PAD * 2 - GAP * 2) / 3;
    WISH_ORDER.forEach((wish, index) => {
      chip(
        { x: PAD + index * (chipW + GAP), y, w: chipW, h: 22 },
        WISH_LABELS[wish],
        lit.includes(wish),
      );
    });
    y += 30;

    const golden = goldenNow(game.turn);
    if (golden.length > 0) {
      text(ctx, `时令：适合 ${golden.map((wish) => WISH_LABELS[wish]).join("、")}`, PAD, y + 9, {
        size: 10,
        color: C.inkDim,
      });
      y += 16;
    }

    const line = speechLine(game);
    if (line) {
      y += paragraph(ctx, line, PAD, y + 10, W - PAD * 2, 11, 15, C.inkSoft, 2) + 2;
    }

    // 候选
    const candidates = game.candidates;
    text(ctx, `候选 · 点一张放进布袋`, PAD, y + 14, { size: 11, color: C.inkSoft });
    y += 22;
    const cols = 2;
    const cardW = (W - PAD * 2 - GAP) / cols;
    const cardH = 72;
    candidates.forEach((card, index) => {
      const r: Rect = {
        x: PAD + (index % cols) * (cardW + GAP),
        y: y + Math.floor(index / cols) * (cardH + GAP),
        w: cardW,
        h: cardH,
      };
      fillRound(ctx, r, 12, C.card);
      strokeRound(ctx, r, 12, C.outline, 1.5);
      text(ctx, ACTIVITY_LABELS[card.type], r.x + 12, r.y + 24, { size: 16, weight: 700 });
      const hint = candidateGapLabel(game, card.type);
      if (hint) {
        const lines = wrap(ctx, hint, r.w - 24, 10.5).slice(0, 2);
        lines.forEach((item, i) => {
          text(ctx, item, r.x + 12, r.y + 44 + i * 13, { size: 10.5, color: C.inkSoft });
        });
      }
      addHit(r, () => act({ kind: "PICK_CARD", cardId: card.id }));
    });
    y += Math.ceil(candidates.length / cols) * (cardH + GAP) + 4;

    // 布袋
    text(
      ctx,
      `布袋 ${game.hand.length}/${handLimit(game)}${replacingSpare ? " · 备用口袋模式" : ""}`,
      PAD,
      y + 14,
      { size: 11, color: C.inkSoft },
    );
    y += 20;
    const handCols = 4;
    const handW = (W - PAD * 2 - (handCols - 1) * 6) / handCols;
    const handH = 44;
    game.hand.forEach((card, index) => {
      const r: Rect = {
        x: PAD + (index % handCols) * (handW + 6),
        y: y + Math.floor(index / handCols) * (handH + 6),
        w: handW,
        h: handH,
      };
      fillRound(ctx, r, 10, "#fff7e6");
      strokeRound(ctx, r, 10, "rgba(128,112,80,0.5)", 1.2);
      text(ctx, ACTIVITY_LABELS[card.type], r.x + r.w / 2, r.y + r.h / 2 + 1, {
        size: 13,
        weight: 600,
        align: "center",
        baseline: "middle",
      });
      if (game.phase === "replacing") {
        addHit(r, () => act({ kind: "REPLACE_CARD", cardId: card.id, spare: replacingSpare }));
      }
    });
    if (game.hand.length === 0) {
      text(ctx, "布袋还是空的", PAD + 4, y + 26, { size: 10.5, color: C.inkDim });
    }

    // 底部操作栏
    const barY = H - safeBottom - 56;
    const btnH = 40;
    if (game.phase === "replacing") {
      text(ctx, "点一张手牌换掉它", PAD, barY - 8, { size: 10.5, color: C.inkSoft });
      const spare = sparesLeft(game);
      const cancelW = 72;
      const spareW = spare > 0 ? W - PAD * 2 - cancelW - GAP : 0;
      if (spare > 0) {
        const r: Rect = { x: PAD, y: barY, w: spareW, h: btnH };
        button(ctx, r, `${replacingSpare ? "取消备用口袋" : `用备用口袋 剩${spare}`}`, {
          primary: replacingSpare,
        });
        addHit(r, () => {
          replacingSpare = !replacingSpare;
        });
      }
      const cancel: Rect = { x: W - PAD - cancelW, y: barY, w: cancelW, h: btnH };
      button(ctx, cancel, "取消");
      addHit(cancel, () => act({ kind: "CANCEL_REPLACE" }));
    } else if (game.phase === "finalTidy") {
      const half = (W - PAD * 2 - GAP) / 2;
      const recipeBtn: Rect = { x: PAD, y: barY, w: half, h: btnH };
      button(ctx, recipeBtn, "配方 / 合成");
      addHit(recipeBtn, () => {
        overlay = "recipes";
      });
      const finishBtn: Rect = { x: PAD + half + GAP, y: barY, w: half, h: btnH };
      button(ctx, finishBtn, "开张", { primary: true });
      addHit(finishBtn, () => act({ kind: "FINISH" }));
    } else {
      const reroll = rerollsLeft(game);
      const recipeW = reroll > 0 ? (W - PAD * 2 - GAP) / 2 : W - PAD * 2;
      const recipeBtn: Rect = { x: PAD, y: barY, w: recipeW, h: btnH };
      button(ctx, recipeBtn, "配方 / 合成", { primary: true });
      addHit(recipeBtn, () => {
        overlay = "recipes";
      });
      if (reroll > 0) {
        const r: Rect = { x: PAD + recipeW + GAP, y: barY, w: recipeW, h: btnH };
        button(ctx, r, `再翻一次 ${reroll}`);
        addHit(r, () => act({ kind: "REROLL" }));
      }
    }

    if (toast) {
      const r: Rect = { x: W / 2 - 110, y: barY - 46, w: 220, h: 32 };
      fillRound(ctx, r, 16, "rgba(63,52,44,0.85)");
      text(ctx, toast.text, W / 2, r.y + 17, {
        size: 11,
        color: "#fffaf0",
        align: "center",
        baseline: "middle",
      });
    }
  }

  // ---------- 配方弹层 ----------

  function renderRecipes(): void {
    ctx.fillStyle = C.scrim;
    ctx.fillRect(0, 0, W, H);
    const panel: Rect = { x: PAD, y: safeTop + 28, w: W - PAD * 2, h: H - safeTop - safeBottom - 72 };
    fillRound(ctx, panel, 18, C.paper);
    strokeRound(ctx, panel, 18, C.outline, 2);
    text(ctx, "配方 · 凑齐材料就能做", panel.x + 16, panel.y + 30, { size: 15, weight: 700 });
    text(ctx, "点一行就做", panel.x + panel.w - 16, panel.y + 30, {
      size: 10.5,
      color: C.inkDim,
      align: "right",
    });
    const top = panel.y + 44;
    const rowH = (panel.h - 60) / RECIPE_ORDER.length;
    RECIPE_ORDER.forEach((recipeId, index) => {
      const r: Rect = { x: panel.x + 8, y: top + index * rowH, w: panel.w - 16, h: rowH - 4 };
      const recipe = RECIPES[recipeId];
      const ok = canCraft(game.hand, recipeId);
      const done = game.souvenirs.some((item) => item.recipeId === recipeId);
      fillRound(ctx, r, 10, ok ? "#fbefd8" : "#f2ead8");
      if (ok) strokeRound(ctx, r, 10, C.accent, 1.5);
      text(ctx, `《${recipe.name}》`, r.x + 12, r.y + 22, { size: 13, weight: 600 });
      if (done) {
        text(ctx, "已做过", r.x + r.w - 12, r.y + 22, {
          size: 10,
          color: C.inkDim,
          align: "right",
        });
      }
      const cost = Object.entries(recipe.cost)
        .map(([type, count]) => `${ACTIVITY_LABELS[type as ActivityType]}×${count}`)
        .join("  ");
      text(ctx, cost, r.x + 12, r.y + 40, { size: 10.5, color: C.inkSoft });
      const gap = recipeGap(game.hand, recipeId);
      text(ctx, ok ? "材料齐了，点这里做" : gapLabel(gap), r.x + 12, r.y + 56, {
        size: 10.5,
        color: ok ? C.outline : C.inkDim,
      });
      addHit(r, () => {
        if (!ok) {
          showToast(gapLabel(gap));
          return;
        }
        act({ kind: "CRAFT", recipeId });
        if (!game.perkChoice) overlay = null;
      });
    });

    const close: Rect = { x: W / 2 - 60, y: panel.y + panel.h + 12, w: 120, h: 36 };
    button(ctx, close, "收起配方", { primary: true, size: 13 });
    addHit(close, () => {
      overlay = null;
    });
  }

  // ---------- 小本领弹层 ----------

  function renderPerk(): void {
    ctx.fillStyle = C.scrim;
    ctx.fillRect(0, 0, W, H);
    const options = game.perkChoice ?? [];
    const rowH = 86;
    const panelH = 64 + options.length * (rowH + 8);
    const panel: Rect = { x: PAD, y: (H - panelH) / 2, w: W - PAD * 2, h: panelH };
    fillRound(ctx, panel, 18, C.paper);
    strokeRound(ctx, panel, 18, C.outline, 2);
    text(ctx, "点亮了新展签", panel.x + 18, panel.y + 30, { size: 15, weight: 700 });
    text(ctx, "挑一项小本领，这一局就能用", panel.x + 18, panel.y + 48, {
      size: 10.5,
      color: C.inkSoft,
    });
    options.forEach((perk: PerkId, index) => {
      const r: Rect = {
        x: panel.x + 12,
        y: panel.y + 60 + index * (rowH + 8),
        w: panel.w - 24,
        h: rowH,
      };
      fillRound(ctx, r, 12, "#fbefd8");
      strokeRound(ctx, r, 12, "rgba(128,112,80,0.5)", 1.2);
      text(ctx, `「${PERKS[perk].name}」`, r.x + 14, r.y + 28, { size: 15, weight: 700 });
      paragraph(ctx, PERKS[perk].line, r.x + 14, r.y + 50, r.w - 28, 11, 15, C.inkSoft, 2);
      addHit(r, () => {
        act({ kind: "CHOOSE_PERK", perkId: perk });
        if (!game.perkChoice) overlay = null;
      });
    });
  }

  // ---------- 结算 ----------

  function renderEnding(): void {
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, 0, W, H);
    let y = safeTop + 16;
    text(ctx, "夏天来过的小证据", W / 2, y + 18, { size: 21, weight: 700, align: "center" });
    y += 30;
    const lit = litWishes(game.souvenirs);
    const golden = goldenStamps(game.souvenirs);
    text(ctx, `展品 ${game.souvenirs.length} 件 · 展签 ${lit.length}/3 · 时令章 ${golden.length}/3`, W / 2, y + 14, {
      size: 11,
      color: C.inkSoft,
      align: "center",
    });
    y += 26;
    const chipW = (W - PAD * 2 - GAP * 2) / 3;
    WISH_ORDER.forEach((wish, index) => {
      chip({ x: PAD + index * (chipW + GAP), y, w: chipW, h: 24 }, WISH_LABELS[wish], lit.includes(wish));
    });
    y += 36;

    const line = speechLine(game);
    if (line) {
      y += paragraph(ctx, line, PAD, y + 12, W - PAD * 2, 11.5, 16, C.inkSoft, 2) + 4;
    }

    if (game.souvenirs.length > 0) {
      const cols = 3;
      const w = (W - PAD * 2 - GAP * 2) / cols;
      const seen = new Set<RecipeId>();
      const unique = RECIPE_ORDER.filter((recipeId) => {
        if (!game.souvenirs.some((item) => item.recipeId === recipeId)) return false;
        seen.add(recipeId);
        return true;
      });
      unique.forEach((recipeId, index) => {
        const r: Rect = {
          x: PAD + (index % cols) * (w + GAP),
          y: y + Math.floor(index / cols) * (w + 30),
          w,
          h: w,
        };
        drawImage(ctx, IMG[recipeId], r, 12, "cover");
        text(ctx, RECIPES[recipeId].name, r.x + w / 2, r.y + w + 14, {
          size: 9.5,
          color: C.inkSoft,
          align: "center",
        });
      });
      y += Math.ceil(unique.length / cols) * (w + 30) + 4;
    } else {
      text(ctx, "桌上还空着，布袋里的东西都还在。", W / 2, y + 30, {
        size: 12,
        color: C.inkSoft,
        align: "center",
      });
      y += 60;
    }

    // 本局成长
    const level = journalLevel(journal.exhibits);
    const card: Rect = { x: PAD, y, w: W - PAD * 2, h: 78 };
    fillRound(ctx, card, 14, C.paper);
    strokeRound(ctx, card, 14, C.outline, 1.5);
    text(ctx, "本局成长", card.x + 14, card.y + 22, { size: 12, weight: 700 });
    text(ctx, `Lv.${level.level} ${level.title}`, card.x + card.w - 14, card.y + 22, {
      size: 10.5,
      color: C.inkSoft,
      align: "right",
    });
    text(
      ctx,
      record && record.gained > 0 ? `手账添了 ${record.gained} 件展品。` : "这一局手账也照样翻过一页。",
      card.x + 14,
      card.y + 42,
      { size: 10.5, color: C.inkSoft },
    );
    const bar: Rect = { x: card.x + 14, y: card.y + 52, w: card.w - 28, h: 6 };
    fillRound(ctx, bar, 3, "#e9e0cb");
    fillRound(ctx, { ...bar, w: Math.max(3, bar.w * level.ratio) }, 3, C.accent);
    text(
      ctx,
      level.toNext === null ? "已经是最高等级" : `再做 ${level.toNext} 件升到 Lv.${level.level + 1}`,
      card.x + 14,
      card.y + 72,
      { size: 10, color: C.inkDim },
    );
    y = card.y + card.h + 10;

    const near = nearMissRecipes(game).slice(0, 2);
    if (near.length > 0) {
      const line = `差一点：${near.map((item) => `《${item.name}》${item.label}`).join("；")}`;
      y += paragraph(ctx, line, PAD, y + 12, W - PAD * 2, 10, 14, C.inkSoft, 2);
      y += 4;
    }

    const btnH = 42;
    const sameW = seed ? (W - PAD * 2 - GAP) / 2 : W - PAD * 2;
    const again: Rect = { x: PAD, y: H - safeBottom - 58, w: sameW, h: btnH };
    button(ctx, again, "再来一局", { primary: true, size: 14 });
    addHit(again, () => restart(false));
    if (seed) {
      const same: Rect = { x: PAD + sameW + GAP, y: H - safeBottom - 58, w: sameW, h: btnH };
      button(ctx, same, "同一副牌重开", { size: 13 });
      addHit(same, () => restart(true));
    }
  }

  // ---------- 入口 ----------

  function render(): void {
    dirty = false;
    hits = [];
    if (screen === "start") renderStart();
    else if (screen === "ending") renderEnding();
    else renderPlay();
    if (overlay === "recipes") renderRecipes();
    if (overlay === "perk") renderPerk();
  }

  function touch(x: number, y: number): void {
    if (Date.now() < lockedUntil) return;
    for (let i = hits.length - 1; i >= 0; i -= 1) {
      const hit = hits[i];
      if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
        lockedUntil = Date.now() + 260;
        hit.fn();
        markDirty();
        return;
      }
    }
  }

  preload(Object.values(IMG), markDirty);

  function getState(): AppStateSnapshot {
    return {
      screen,
      overlay,
      phase: game.phase,
      turn: game.turn,
      hand: game.hand.map((card) => card.type),
      candidates: game.candidates.map((card) => card.type),
      exhibits: game.souvenirs.map((item) => item.recipeId),
      stamps: litWishes(game.souvenirs),
      perks: game.perks,
      level: levelOf(journal),
      journalRuns: journal.runs,
    };
  }

  return {
    render,
    touch,
    isDirty: () => dirty,
    getState,
    setSidebarSupported: (supported: boolean) => {
      sidebarSupported = supported;
      markDirty();
    },
    onShow: (options) => {
      const fromScene =
        options?.scene === "021036" ||
        options?.location === "sidebar_card" ||
        (options?.launch_from === "homepage" && options?.location === "sidebar_card");
      if (fromScene && !fromSidebar) {
        fromSidebar = true;
        showToast("欢迎从侧边栏回来");
      }
      markDirty();
    },
  };
}
