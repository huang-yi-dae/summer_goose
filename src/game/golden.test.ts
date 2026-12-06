import { describe, expect, it } from "vitest";
import { goldenNow, goldenStamps, isGoldenSouvenir, isGoldenTurn } from "./golden";
import type { RecipeId, Souvenir } from "./types";

function souvenir(recipeId: RecipeId, craftedAtTurn: number): Souvenir {
  return { id: `s-${recipeId}-${craftedAtTurn}`, recipeId, craftedAtTurn };
}

describe("时令窗口", () => {
  it("小小创造在 0–7 回合，身体出过门在 4–11，日子有回声在 8–14", () => {
    expect(isGoldenTurn("create", 0)).toBe(true);
    expect(isGoldenTurn("create", 7)).toBe(true);
    expect(isGoldenTurn("create", 8)).toBe(false);

    expect(isGoldenTurn("body", 3)).toBe(false);
    expect(isGoldenTurn("body", 4)).toBe(true);
    expect(isGoldenTurn("body", 11)).toBe(true);
    expect(isGoldenTurn("body", 12)).toBe(false);

    expect(isGoldenTurn("echo", 7)).toBe(false);
    expect(isGoldenTurn("echo", 8)).toBe(true);
    expect(isGoldenTurn("echo", 14)).toBe(true);
    expect(isGoldenTurn("echo", 15)).toBe(false);
  });

  it("当前回合最多同时适合两种展签", () => {
    expect(goldenNow(0)).toEqual(["create"]);
    expect(goldenNow(5)).toEqual(["create", "body"]);
    expect(goldenNow(9)).toEqual(["body", "echo"]);
    expect(goldenNow(14)).toEqual(["echo"]);
  });
});

describe("时令金章", () => {
  it("窗口内做成的展品算时令", () => {
    expect(isGoldenSouvenir(souvenir("tool", 7))).toBe(true);
    expect(isGoldenSouvenir(souvenir("tool", 8))).toBe(false);
    expect(isGoldenSouvenir(souvenir("training", 4))).toBe(true);
    expect(isGoldenSouvenir(souvenir("essay", 14))).toBe(true);
  });

  it("每种展签至多一枚时令章", () => {
    const stamps = goldenStamps([
      souvenir("tool", 1),
      souvenir("demo", 2),
      souvenir("training", 5),
    ]);
    expect(stamps).toEqual(["create", "body"]);
  });

  it("窗口外的重复作品不补时令章", () => {
    const stamps = goldenStamps([souvenir("tool", 9), souvenir("evening", 7)]);
    expect(stamps).toEqual([]);
  });

  it("没有展品时没有时令章", () => {
    expect(goldenStamps([])).toEqual([]);
  });
});
