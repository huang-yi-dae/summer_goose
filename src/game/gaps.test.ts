import { describe, expect, it } from "vitest";
import {
  candidateGap,
  candidateGapLabel,
  gapLabel,
  nearMissRecipes,
  recipeGap,
} from "./gaps";
import { createInitialState } from "./rules";
import { hashRandom } from "./random";
import type { ActivityType, GameState, Souvenir } from "./types";

function makeState(hand: ActivityType[], souvenirs: Souvenir[] = []): GameState {
  const base = createInitialState({ random: hashRandom });
  return {
    ...base,
    hand: hand.map((type, index) => ({ id: `h${index}-${type}`, type })),
    souvenirs,
  };
}

const toolSouvenir: Souvenir = { id: "s-tool", recipeId: "tool", craftedAtTurn: 0 };
const trainingSouvenir: Souvenir = { id: "s-training", recipeId: "training", craftedAtTurn: 0 };
const essaySouvenir: Souvenir = { id: "s-essay", recipeId: "essay", craftedAtTurn: 0 };

describe("recipeGap", () => {
  it("空手牌做小布口袋，缺研究 2 张、捣鼓 1 张", () => {
    const gap = recipeGap([], "tool");
    expect(gap.missing).toEqual([
      { type: "research", count: 2 },
      { type: "tinker", count: 1 },
    ]);
    expect(gap.total).toBe(3);
    expect(gapLabel(gap)).toBe("还差 3 张（研究×2、捣鼓）");
  });

  it("只缺一种材料时写成短句", () => {
    const hand = makeState(["research", "tinker"]).hand;
    const gap = recipeGap(hand, "tool");
    expect(gap.total).toBe(1);
    expect(gapLabel(gap)).toBe("还差 1 张研究");
  });

  it("材料齐了时 total 为 0", () => {
    const hand = makeState(["research", "research", "tinker"]).hand;
    const gap = recipeGap(hand, "tool");
    expect(gap.total).toBe(0);
    expect(gap.missing).toEqual([]);
    expect(gapLabel(gap)).toBe("材料齐了");
  });
});

describe("candidateGap", () => {
  it("空手牌选研究会指向还差 2 张的小布口袋", () => {
    const state = makeState([]);
    const gap = candidateGap(state, "research");
    expect(gap?.recipeId).toBe("tool");
    expect(gap?.total).toBe(2);
    expect(candidateGapLabel(state, "research")).toBe("离《一颗石头的单间》还差 2 张（研究、捣鼓）");
  });

  it("选下最后一张材料时会提示选它就能做", () => {
    const state = makeState(["research", "tinker"]);
    expect(candidateGapLabel(state, "research")).toBe("选它就能做《一颗石头的单间》");
  });

  it("优先选择加入后马上能做的配方", () => {
    const state = makeState(["flap", "stroll"]);
    const gap = candidateGap(state, "record");
    expect(gap?.recipeId).toBe("evening");
    expect(gap?.total).toBe(0);
    expect(candidateGapLabel(state, "record")).toBe("选它就能做《风的迟到记录》");
  });

  it("不会把已经点亮的展签算进缺口提示", () => {
    // 已经做出小布口袋，创造展签已亮；研究不再帮助身体或日子。
    const state = makeState(["research", "research", "tinker"], [toolSouvenir]);
    expect(candidateGap(state, "research")).toBeNull();
    expect(candidateGapLabel(state, "research")).toBeNull();
  });

  it("三种展签都亮后不再提示", () => {
    const state = makeState(["research"], [toolSouvenir, trainingSouvenir, essaySouvenir]);
    expect(candidateGap(state, "research")).toBeNull();
  });

  it("只提示被这张牌推进了一步的配方", () => {
    // 训练还差 1 张记录，但选扑腾不会推进它；扑腾只推进训练和风的迟到记录。
    const state = makeState(["flap"], [toolSouvenir]);
    expect(candidateGap(state, "flap")?.recipeId).toBe("training");
    expect(candidateGap(state, "stroll")?.recipeId).toBe("evening");
  });
});

describe("nearMissRecipes", () => {
  it("只列出还差 1–2 张的未制作配方", () => {
    // 研究 ×2 + 捣鼓：小布口袋材料已齐（0 张，不算差一点），瓶盖碰碰棋只差分享。
    const state = makeState(["research", "research", "tinker"]);
    const nearMiss = nearMissRecipes(state);
    expect(nearMiss.map((item) => item.recipeId)).toEqual(["demo"]);
    expect(nearMiss[0].label).toBe("还差 1 张分享");
  });

  it("缺口小的排在前面", () => {
    const state = makeState(["flap", "stroll"]);
    const nearMiss = nearMissRecipes(state);
    expect(nearMiss.map((item) => item.recipeId)).toEqual(["evening", "training", "essay"]);
    expect(nearMiss.map((item) => item.gap.total)).toEqual([1, 2, 2]);
  });

  it("已经做过的配方不再算差一点", () => {
    const state = makeState(["research", "tinker"], [toolSouvenir]);
    expect(nearMissRecipes(state).map((item) => item.recipeId)).toEqual(["demo"]);
  });

  it("空手牌没有差一点", () => {
    expect(nearMissRecipes(makeState([]))).toEqual([]);
  });
});
