import { goldenStamps } from "./golden";
import { DEFAULT_PERK_POOL, PERK_ORDER } from "./perks";
import { RECIPE_ORDER, WISH_ORDER, wishOfRecipe } from "./recipes";
import type { StorageLike } from "./save";
import type { GameState, PerkId, RecipeId } from "./types";

/** 手账独立于对局存档：坏掉只当空手账，绝不阻断游戏。 */
export const JOURNAL_KEY = "summer.journal.v1";

export interface Journal {
  version: 1;
  /** 开张过的局数 */
  runs: number;
  /** 累计做成的展品件数 */
  exhibits: number;
  /** 五件展品各自累计做成的件数 */
  byRecipe: Record<RecipeId, number>;
  /** 三种展签全亮的局数 */
  allStamps: number;
  /** 至少拿到一枚时令章的局数 */
  goldenRuns: number;
  /** 单局最多展品件数 */
  bestExhibits: number;
  /** 最近一次记进手账的那一局；同一局重复进入结算不会记两次 */
  lastRunKey: string;
}

export interface LevelInfo {
  level: number;
  title: string;
  /** 升到这一级需要的累计展品件数 */
  need: number;
}

/** 等级只看累计展品件数：每局 3–4 件，大约 30 局满级。 */
export const JOURNAL_LEVELS: LevelInfo[] = [
  { level: 1, need: 0, title: "刚放暑假的阿满" },
  { level: 2, need: 5, title: "会捡东西的阿满" },
  { level: 3, need: 12, title: "树荫观察员" },
  { level: 4, need: 21, title: "瓶盖收藏家" },
  { level: 5, need: 32, title: "展览小帮手" },
  { level: 6, need: 45, title: "夏日记录员" },
  { level: 7, need: 60, title: "风的研究员" },
  { level: 8, need: 77, title: "树荫策展人" },
  { level: 9, need: 96, title: "夏天保管员" },
  { level: 10, need: 117, title: "暑假传说" },
];

export const MAX_LEVEL = JOURNAL_LEVELS.length;

/** 各项小本领从第几级开始进入本领池。 */
export const PERK_UNLOCK_LEVEL: Record<PerkId, number> = {
  peek: 1,
  bag: 1,
  spare: 1,
  reroll: 3,
  extra: 5,
};

export function emptyJournal(): Journal {
  const byRecipe = {} as Record<RecipeId, number>;
  for (const recipeId of RECIPE_ORDER) byRecipe[recipeId] = 0;
  return {
    version: 1,
    runs: 0,
    exhibits: 0,
    byRecipe,
    allStamps: 0,
    goldenRuns: 0,
    bestExhibits: 0,
    lastRunKey: "",
  };
}

function toCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/** 任何读不懂的手账都当空手账：手账只是成长记录，不能挡住游戏。 */
export function parseJournal(raw: unknown): Journal {
  const base = emptyJournal();
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return base;
  const value = raw as Record<string, unknown>;
  if (value.version !== 1) return base;

  const byRecipe = { ...base.byRecipe };
  const rawByRecipe = value.byRecipe;
  if (typeof rawByRecipe === "object" && rawByRecipe !== null && !Array.isArray(rawByRecipe)) {
    for (const recipeId of RECIPE_ORDER) {
      byRecipe[recipeId] = toCount((rawByRecipe as Record<string, unknown>)[recipeId]);
    }
  }

  return {
    version: 1,
    runs: toCount(value.runs),
    exhibits: toCount(value.exhibits),
    byRecipe,
    allStamps: toCount(value.allStamps),
    goldenRuns: toCount(value.goldenRuns),
    bestExhibits: toCount(value.bestExhibits),
    lastRunKey: typeof value.lastRunKey === "string" ? value.lastRunKey.slice(0, 96) : "",
  };
}

export function loadJournal(storage: StorageLike | undefined | null): Journal {
  if (!storage) return emptyJournal();
  let raw: string | null;
  try {
    raw = storage.getItem(JOURNAL_KEY);
  } catch {
    return emptyJournal();
  }
  if (!raw) return emptyJournal();
  try {
    return parseJournal(JSON.parse(raw));
  } catch {
    return emptyJournal();
  }
}

export function saveJournal(storage: StorageLike | undefined | null, journal: Journal): void {
  if (!storage) return;
  try {
    storage.setItem(JOURNAL_KEY, JSON.stringify(journal));
  } catch {
    // 存不下就只保留本次页面内的成长
  }
}

export interface JournalLevel {
  level: number;
  maxLevel: number;
  title: string;
  /** 累计展品件数 */
  exhibits: number;
  /** 当前级起点 */
  floor: number;
  /** 下一级需要的累计件数；满级为 null */
  next: number | null;
  /** 距下一级还差几件；满级为 null */
  toNext: number | null;
  /** 当前级内的进度，0–1 */
  ratio: number;
}

export function journalLevel(exhibits: number): JournalLevel {
  const count = Math.max(0, Math.floor(exhibits));
  let index = 0;
  for (let i = 0; i < JOURNAL_LEVELS.length; i += 1) {
    if (count >= JOURNAL_LEVELS[i].need) index = i;
  }
  const current = JOURNAL_LEVELS[index];
  const nextInfo = JOURNAL_LEVELS[index + 1] ?? null;
  const floor = current.need;
  const next = nextInfo ? nextInfo.need : null;
  const ratio =
    next === null ? 1 : Math.min(1, Math.max(0, (count - floor) / Math.max(1, next - floor)));
  return {
    level: current.level,
    maxLevel: MAX_LEVEL,
    title: current.title,
    exhibits: count,
    floor,
    next,
    toNext: next === null ? null : Math.max(0, next - count),
    ratio,
  };
}

/** 某一级的称号；越界时夹到合法范围。 */
export function titleForLevel(level: number): string {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  return JOURNAL_LEVELS[clamped - 1].title;
}

/** 某一级的本领池：等级越高，局内能学会的本领越多。 */
export function perkPoolForLevel(level: number): PerkId[] {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  const pool = PERK_ORDER.filter((perk) => PERK_UNLOCK_LEVEL[perk] <= clamped);
  return pool.length > 0 ? pool : [...DEFAULT_PERK_POOL];
}

/** 升到下一级会新解锁哪些小本领；没有则返回空数组。 */
export function perksUnlockedBetween(fromLevel: number, toLevel: number): PerkId[] {
  return PERK_ORDER.filter(
    (perk) => PERK_UNLOCK_LEVEL[perk] > fromLevel && PERK_UNLOCK_LEVEL[perk] <= toLevel,
  );
}

/** 下一级解锁的小本领；满级或下一级没有新本领时返回 null。 */
export function nextUnlock(level: number): { level: number; perks: PerkId[] } | null {
  const info = JOURNAL_LEVELS.find((item) => item.level === level + 1);
  if (!info) return null;
  const perks = perksUnlockedBetween(level, info.level);
  if (perks.length === 0) return null;
  return { level: info.level, perks };
}

/** 挑战链接里的 ?lv=：只认 1–10 的整数，其余一律忽略。 */
export function readLevelParam(search: string): number | null {
  const value = new URLSearchParams(search).get("lv");
  if (!value) return null;
  const parsed = Number(value.trim());
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LEVEL) return null;
  return parsed;
}

/**
 * 一局开张的唯一键：同一副牌重玩时 runId 相同，所以带上本局的操作与展品数。
 * 刷新结算页不会重复记账；同一副牌换一种打法会被当成新的一局。
 */
export function runKey(state: GameState): string {
  return `${state.runId}:${state.events.length}:${state.souvenirs.length}`;
}

export interface RunRecord {
  journal: Journal;
  /** 这一局是否已经记过；记过就不再写手账 */
  duplicate: boolean;
  /** 本局做成的展品件数 */
  gained: number;
  /** 手账里第一次出现的展品 */
  newRecipes: RecipeId[];
  /** 本局三种展签全亮 */
  allStamps: boolean;
  /** 本局拿到的时令章数 */
  golden: number;
  /** 本局刷新了单局最多展品的纪录 */
  newBest: boolean;
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
  /** 这次升级新进入本领池的小本领 */
  unlockedPerks: PerkId[];
}

/** 把一局开张的结果记进手账；纯函数，同一局重复调用不会重复记账。 */
export function recordRun(journal: Journal, state: GameState): RunRecord {
  const key = runKey(state);
  const duplicate = journal.lastRunKey === key;
  const made = state.souvenirs.length;
  const lit = new Set(state.souvenirs.map((souvenir) => wishOfRecipe(souvenir.recipeId)));
  const allStamps = WISH_ORDER.every((wish) => lit.has(wish));
  const golden = goldenStamps(state.souvenirs).length;
  const levelBefore = journalLevel(journal.exhibits).level;

  let next = journal;
  if (!duplicate) {
    const byRecipe = { ...journal.byRecipe };
    for (const souvenir of state.souvenirs) {
      byRecipe[souvenir.recipeId] = (byRecipe[souvenir.recipeId] ?? 0) + 1;
    }
    next = {
      version: 1,
      runs: journal.runs + 1,
      exhibits: journal.exhibits + made,
      byRecipe,
      allStamps: journal.allStamps + (allStamps ? 1 : 0),
      goldenRuns: journal.goldenRuns + (golden > 0 ? 1 : 0),
      bestExhibits: Math.max(journal.bestExhibits, made),
      lastRunKey: key,
    };
  }

  const levelAfter = journalLevel(next.exhibits).level;
  // 记过的那一局不再报「第一次」：刷新结算页时手账里已经有它了
  const madeThisRun = new Set(state.souvenirs.map((souvenir) => souvenir.recipeId));
  const newRecipes = duplicate
    ? []
    : RECIPE_ORDER.filter(
        (recipeId) => madeThisRun.has(recipeId) && (journal.byRecipe[recipeId] ?? 0) === 0,
      );

  return {
    journal: next,
    duplicate,
    gained: made,
    newRecipes,
    allStamps,
    golden,
    newBest: !duplicate && made > journal.bestExhibits && made > 0,
    levelBefore,
    levelAfter,
    leveledUp: levelAfter > levelBefore,
    unlockedPerks: perksUnlockedBetween(levelBefore, levelAfter),
  };
}
