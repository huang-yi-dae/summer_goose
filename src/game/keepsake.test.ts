import { describe, expect, it } from "vitest";
import { KEEPSAKE_HEIGHT, KEEPSAKE_WIDTH, keepsakeFileName, keepsakeSummary } from "./keepsake";
import { createInitialState, hashRandom } from "./rules";
import type { GameState, RecipeId } from "./types";

function settled(recipes: RecipeId[], turns: number[] = []): GameState {
  const base = createInitialState({ random: hashRandom, seed: "keepsake-seed" }, "init");
  return {
    ...base,
    phase: "settled",
    turn: 14,
    candidates: [],
    souvenirs: recipes.map((recipeId, index) => ({
      id: `s${index}`,
      recipeId,
      craftedAtTurn: turns[index] ?? index,
    })),
    events: [],
    ending: { kind: "partial", missingWishes: [] },
  };
}

const info = { runSeed: "abc123", level: 3, title: "树荫观察员" };

describe("纪念卡内容", () => {
  it("尺寸是 4:5 竖版", () => {
    expect(KEEPSAKE_WIDTH).toBe(1080);
    expect(KEEPSAKE_HEIGHT).toBe(1350);
  });

  it("三种展签按固定顺序给出，并标出点亮的", () => {
    const summary = keepsakeSummary(settled(["tool", "essay"]), info);
    expect(summary.stamps.map((stamp) => stamp.wish)).toEqual(["create", "body", "echo"]);
    expect(summary.stamps.map((stamp) => stamp.lit)).toEqual([true, false, true]);
  });

  it("展品按配方顺序去重并计数", () => {
    const summary = keepsakeSummary(settled(["essay", "tool", "tool"]), info);
    expect(summary.exhibits).toEqual([
      { recipeId: "tool", name: "一颗石头的单间", count: 2 },
      { recipeId: "essay", name: "树荫体验报告", count: 1 },
    ]);
  });

  it("副标题带上件数、展签与时令章", () => {
    const summary = keepsakeSummary(settled(["tool", "training", "essay"], [1, 5, 9]), info);
    expect(summary.subline).toBe("本局展品 3 件 · 展签 3/3 · 时令章 3/3");
  });

  it("零展品也能出卡", () => {
    const summary = keepsakeSummary(settled([]), info);
    expect(summary.exhibits).toEqual([]);
    expect(summary.subline).toBe("本局展品 0 件 · 展签 0/3 · 时令章 0/3");
  });

  it("页脚写手账等级与挑战码；没有种子时不写挑战码", () => {
    expect(keepsakeSummary(settled(["tool"]), info).levelLine).toBe("Lv.3 树荫观察员");
    expect(keepsakeSummary(settled(["tool"]), info).seedLine).toBe("同一副牌挑战码 abc123");
    expect(keepsakeSummary(settled(["tool"]), { ...info, runSeed: "" }).seedLine).toBeNull();
  });

  it("带上阿满开张时说的那句话", () => {
    const all = keepsakeSummary(
      { ...settled(["tool", "training", "essay"]), speech: { kind: "endingAll" } },
      info,
    );
    expect(all.quote).toBe("三种展签都在，夏天来过这里。");
    const empty = keepsakeSummary(
      { ...settled([]), speech: { kind: "endingEmpty" } },
      info,
    );
    expect(empty.quote).toContain("今天先不摆");
  });
});

describe("纪念卡文件名", () => {
  it("带种子时把种子写进文件名", () => {
    expect(keepsakeFileName("abc123")).toBe("大鹅的奇怪暑假-纪念卡-abc123.png");
  });

  it("没有种子时只留作品名", () => {
    expect(keepsakeFileName("")).toBe("大鹅的奇怪暑假-纪念卡.png");
  });
});
