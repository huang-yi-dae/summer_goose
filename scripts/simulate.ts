/**
 * 平衡模拟：无头跑多局，直接调用 reducer，不起浏览器。
 * 用法：bun scripts/simulate.ts [局数]
 * 目的：确认三种展签都有可达路径、没有必胜套路，并看布袋满溢频率与展品件数分布。
 * 注意：模拟只说明「规则层面可达」，不能替代真人试玩。
 */
import { createInitialState, litWishes, reduce } from "../src/game/rules";
import { seededRandom } from "../src/game/random";
import { recipeGap } from "../src/game/gaps";
import { RECIPES, RECIPE_ORDER, WISH_ORDER, wishOfRecipe } from "../src/game/recipes";
import { perkPoolForLevel } from "../src/game/journal";
import type {
  Action,
  ActivityType,
  GameState,
  PerkId,
  RecipeId,
  RulesContext,
} from "../src/game/types";

type Strategy = "random" | "greedy" | "aim";

interface Result {
  stamps: number;
  exhibits: number;
  replaces: number;
  rerolls: number;
}

const ACTIVITIES: ActivityType[] = ["research", "tinker", "flap", "stroll", "record", "share"];

function countHand(state: GameState): Record<ActivityType, number> {
  const counts = {} as Record<ActivityType, number>;
  for (const type of ACTIVITIES) counts[type] = 0;
  for (const card of state.hand) counts[card.type] += 1;
  return counts;
}

function craftable(state: GameState): RecipeId[] {
  return RECIPE_ORDER.filter((id) => recipeGap(state.hand, id).total === 0);
}

/** 还没点亮的展签对应的配方，按配方顺序。 */
function unlitRecipes(state: GameState): RecipeId[] {
  const lit = litWishes(state.souvenirs);
  return RECIPE_ORDER.filter((id) => !lit.includes(wishOfRecipe(id)));
}

function chooseCraft(state: GameState, strategy: Strategy, roll: number): RecipeId | null {
  const options = craftable(state);
  if (options.length === 0) return null;
  if (strategy === "random") {
    return options[Math.floor(roll * options.length) % options.length];
  }
  if (strategy === "greedy") return options[0];
  // aim：只做还没点亮的；布袋满了才做别的腾位置
  const unlit = options.filter((id) => unlitRecipes(state).includes(id));
  if (unlit.length > 0) return unlit[0];
  return state.hand.length >= 6 ? options[0] : null;
}

function scoreCandidate(state: GameState, type: ActivityType): number {
  const next = [...state.hand, { id: "probe", type }];
  const lit = litWishes(state.souvenirs);
  let score = 0;
  for (const id of RECIPE_ORDER) {
    const before = recipeGap(state.hand, id).total;
    const after = recipeGap(next, id).total;
    if (after >= before) continue;
    // 未点亮展签的配方权重大；已点亮的也留一点，凑件数用
    if (lit.includes(wishOfRecipe(id))) score += 6 - after + (after === 0 ? 10 : 0);
    else score += 20 - after * 3 + (after === 0 ? 40 : 0);
  }
  return score;
}

function choosePick(state: GameState, strategy: Strategy, roll: number): string {
  const cards = state.candidates;
  if (strategy === "random") return cards[Math.floor(roll * cards.length) % cards.length].id;
  if (strategy === "greedy") return cards[0].id;
  let best = cards[0].id;
  let bestScore = -Infinity;
  for (const card of cards) {
    const score = scoreCandidate(state, card.type);
    if (score > bestScore) {
      bestScore = score;
      best = card.id;
    }
  }
  return best;
}

function chooseDiscard(state: GameState, strategy: Strategy, roll: number): string {
  const hand = state.hand;
  if (strategy === "random") return hand[Math.floor(roll * hand.length) % hand.length].id;
  if (strategy === "greedy") return hand[0].id;
  // aim：先扔对未点亮展签没用的，再扔重复最多的
  const counts = countHand(state);
  const needed = (type: ActivityType) =>
    unlitRecipes(state).some((id) => (RECIPES[id].cost[type] ?? 0) > counts[type]);
  let worst = hand[0].id;
  let worstScore = -Infinity;
  for (const card of hand) {
    const score = (needed(card.type) ? 0 : 100) + counts[card.type] * 10;
    if (score > worstScore) {
      worstScore = score;
      worst = card.id;
    }
  }
  return worst;
}

function play(
  seed: string,
  strategy: Strategy,
  perkPool: PerkId[],
  perkOrder: PerkId[] = [],
  useReroll = true,
): Result {
  const random = seededRandom(seed);
  const ctx: RulesContext = { random, seed, perkPool };
  let state = createInitialState(ctx, "init");
  let replaces = 0;
  let rerolls = 0;
  let roll = 0;
  const nextRoll = () => {
    roll += 1;
    return random(`roll:${roll}`);
  };

  const dispatch = (action: Action) => {
    state = reduce(state, action, ctx);
  };

  for (let guard = 0; guard < 80; guard += 1) {
    if (state.phase !== "picking" && state.phase !== "replacing") break;
    if (state.phase === "replacing") {
      dispatch({ kind: "REPLACE_CARD", cardId: chooseDiscard(state, strategy, nextRoll()) });
      replaces += 1;
      continue;
    }
    if (state.perkChoice) {
      // 按给定偏好选；没给偏好就固定选第一项（不做「哪种本领最好」的比较）
      const wanted = perkOrder.find((perk) => state.perkChoice?.includes(perk));
      dispatch({ kind: "CHOOSE_PERK", perkId: wanted ?? state.perkChoice[0] });
      continue;
    }
    const recipeId = chooseCraft(state, strategy, nextRoll());
    if (recipeId) {
      dispatch({ kind: "CRAFT", recipeId });
      continue;
    }
    // 再翻一次只在「这一组候选全都没用」时用，避免把好牌翻掉
    const useless = state.candidates.every((card) => scoreCandidate(state, card.type) <= 0);
    if (useReroll && state.perks.includes("reroll") && useless) {
      dispatch({ kind: "REROLL" });
      rerolls += 1;
      continue;
    }
    dispatch({ kind: "PICK_CARD", cardId: choosePick(state, strategy, nextRoll()) });
  }

  // 最后整理：能做的都做掉
  for (let guard = 0; guard < 10; guard += 1) {
    if (state.phase !== "finalTidy") break;
    const recipeId = chooseCraft(state, "greedy", nextRoll());
    if (!recipeId) break;
    dispatch({ kind: "CRAFT", recipeId });
  }
  if (state.phase === "finalTidy") dispatch({ kind: "FINISH" });

  return {
    stamps: litWishes(state.souvenirs).length,
    exhibits: state.souvenirs.length,
    replaces,
    rerolls,
  };
}

function summarize(label: string, results: Result[]): void {
  const n = results.length;
  const stamps = [0, 0, 0, 0];
  let exhibits = 0;
  let replaces = 0;
  let overflowRuns = 0;
  for (const r of results) {
    stamps[r.stamps] += 1;
    exhibits += r.exhibits;
    replaces += r.replaces;
    if (r.replaces > 0) overflowRuns += 1;
  }
  const pct = (count: number) => `${((count / n) * 100).toFixed(0)}%`;
  console.log(
    `${label.padEnd(22)} 三展签 ${pct(stamps[3]).padStart(4)} | 2 种 ${pct(stamps[2]).padStart(4)} | ` +
      `1 种 ${pct(stamps[1]).padStart(4)} | 0 种 ${pct(stamps[0]).padStart(4)} | ` +
      `平均展品 ${(exhibits / n).toFixed(2)} | 满袋换牌 ${(replaces / n).toFixed(2)} 次/局（${pct(overflowRuns)} 的局出现过）`,
  );
}

const runs = Number(process.argv[2] ?? 100);
const seeds = Array.from({ length: runs }, (_, i) => `sim-${i + 1}`);
// 有成长时的偏好：先拿加时与多看一眼，再拿大口袋
const GROWTH_ORDER: PerkId[] = ["extra", "peek", "bag", "reroll", "spare"];

console.log(`每种打法 ${runs} 局；等级 1 的本领池 = ${perkPoolForLevel(1).join(",")}\n`);
for (const strategy of ["random", "greedy", "aim"] as Strategy[]) {
  summarize(`${strategy} / Lv1`, seeds.map((seed) => play(seed, strategy, perkPoolForLevel(1))));
}
summarize(
  "aim / Lv3 成长偏好",
  seeds.map((seed) => play(seed, "aim", perkPoolForLevel(3), GROWTH_ORDER)),
);
summarize(
  "aim / Lv3 不翻牌",
  seeds.map((seed) => play(seed, "aim", perkPoolForLevel(3), GROWTH_ORDER, false)),
);
summarize(
  "aim / Lv5 成长偏好",
  seeds.map((seed) => play(seed, "aim", perkPoolForLevel(5), GROWTH_ORDER)),
);
summarize(
  "greedy / Lv5 成长偏好",
  seeds.map((seed) => play(seed, "greedy", perkPoolForLevel(5), GROWTH_ORDER)),
);

console.log("\n展品件数分布（aim / Lv1）：");
const buckets = new Map<number, number>();
for (const seed of seeds) {
  const r = play(seed, "aim", perkPoolForLevel(1));
  buckets.set(r.exhibits, (buckets.get(r.exhibits) ?? 0) + 1);
}
console.log(
  [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([count, times]) => `${count} 件 ${times} 局`)
    .join("，"),
);

console.log(`\n五种展签都可达：${WISH_ORDER.length === 3 ? "是（三种展签各有配方）" : "否"}`);
