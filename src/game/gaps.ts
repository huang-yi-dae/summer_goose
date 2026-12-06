import { ACTIVITY_LABELS, ACTIVITY_ORDER, RECIPES, RECIPE_ORDER } from "./recipes";
import { missingWishes } from "./rules";
import type { ActivityType, GameState, RecipeId } from "./types";

export interface RecipeGapItem {
  type: ActivityType;
  count: number;
}

/** 某个配方当前还缺哪些材料、各缺几张。 */
export interface RecipeGap {
  recipeId: RecipeId;
  missing: RecipeGapItem[];
  total: number;
}

function countByType(hand: GameState["hand"]): Record<ActivityType, number> {
  const counts = {} as Record<ActivityType, number>;
  for (const type of ACTIVITY_ORDER) counts[type] = 0;
  for (const card of hand) counts[card.type] += 1;
  return counts;
}

/** 当前手牌离做出某个配方还差多少张。total 为 0 表示材料已齐。 */
export function recipeGap(hand: GameState["hand"], recipeId: RecipeId): RecipeGap {
  const counts = countByType(hand);
  const cost = RECIPES[recipeId].cost;
  const missing: RecipeGapItem[] = [];
  for (const type of ACTIVITY_ORDER) {
    const need = cost[type] ?? 0;
    if (counts[type] < need) missing.push({ type, count: need - counts[type] });
  }
  return {
    recipeId,
    missing,
    total: missing.reduce((sum, item) => sum + item.count, 0),
  };
}

/**
 * 候选卡把玩家带向哪个未点亮展签的配方：在加入这张牌之后，
 * 选择还差材料最少、且确实被这张牌推进了一步的配方。
 */
export function candidateGap(state: GameState, type: ActivityType): RecipeGap | null {
  const missing = missingWishes(state.souvenirs);
  if (missing.length === 0) return null;

  const nextHand: GameState["hand"] = [...state.hand, { id: "probe", type }];
  let best: RecipeGap | null = null;
  let bestImpact = 0;

  for (const recipeId of RECIPE_ORDER) {
    if (!missing.includes(RECIPES[recipeId].wish)) continue;
    const before = recipeGap(state.hand, recipeId);
    const after = recipeGap(nextHand, recipeId);
    if (after.total >= before.total) continue;

    const impact = before.total - after.total;
    if (
      best === null ||
      after.total < best.total ||
      (after.total === best.total && impact > bestImpact)
    ) {
      best = after;
      bestImpact = impact;
    }
    if (best && best.total === 0) break;
  }

  return best;
}

/** 把缺口变成短句，例如「还差 1 张研究」「还差 2 张（研究、捣鼓）」。 */
export function gapLabel(gap: RecipeGap): string {
  if (gap.total === 0) return "材料齐了";
  if (gap.missing.length === 1) {
    return `还差 ${gap.total} 张${ACTIVITY_LABELS[gap.missing[0].type]}`;
  }
  const parts = gap.missing.map((item) =>
    item.count > 1 ? `${ACTIVITY_LABELS[item.type]}×${item.count}` : ACTIVITY_LABELS[item.type],
  );
  return `还差 ${gap.total} 张（${parts.join("、")}）`;
}

/** 候选卡上的一句话：选它之后离哪个配方更近。 */
export function candidateGapLabel(state: GameState, type: ActivityType): string | null {
  const gap = candidateGap(state, type);
  if (!gap) return null;
  const name = RECIPES[gap.recipeId].name;
  if (gap.total === 0) return `选它就能做《${name}》`;
  return `离《${name}》${gapLabel(gap)}`;
}

export interface NearMissRecipe {
  recipeId: RecipeId;
  name: string;
  gap: RecipeGap;
  /** 例如「还差 1 张记录」 */
  label: string;
}

/**
 * 结算页的「本局差一点」：还没做出来、光靠桌上剩下的手牌只差 1–2 张的配方。
 * 纯推导，按缺口从小到大排列，缺口相同时保持配方顺序。
 */
export function nearMissRecipes(state: GameState): NearMissRecipe[] {
  const crafted = new Set(state.souvenirs.map((souvenir) => souvenir.recipeId));
  const result: NearMissRecipe[] = [];
  for (const recipeId of RECIPE_ORDER) {
    if (crafted.has(recipeId)) continue;
    const gap = recipeGap(state.hand, recipeId);
    if (gap.total < 1 || gap.total > 2) continue;
    result.push({ recipeId, name: RECIPES[recipeId].name, gap, label: gapLabel(gap) });
  }
  return result.sort((a, b) => a.gap.total - b.gap.total);
}
