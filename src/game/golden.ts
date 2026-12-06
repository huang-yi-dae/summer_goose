import { WISH_ORDER, wishOfRecipe } from "./recipes";
import type { Souvenir, WishId } from "./types";

/**
 * 时令窗口：某种展签在哪些回合内做成，会额外盖一枚「时令金章」。
 * 只做展示，不影响主三展签、合成或结算判定。
 */
export const GOLDEN_WINDOWS: Record<WishId, { from: number; to: number }> = {
  create: { from: 0, to: 7 },
  body: { from: 4, to: 11 },
  echo: { from: 8, to: 14 },
};

export function isGoldenTurn(wish: WishId, turn: number): boolean {
  const window = GOLDEN_WINDOWS[wish];
  return turn >= window.from && turn <= window.to;
}

/** 一件展品是否在它的时令窗口内做成。 */
export function isGoldenSouvenir(souvenir: Souvenir): boolean {
  return isGoldenTurn(wishOfRecipe(souvenir.recipeId), souvenir.craftedAtTurn);
}

/** 本局拿到的时令章，按展签顺序、每种至多一枚。 */
export function goldenStamps(souvenirs: Souvenir[]): WishId[] {
  return WISH_ORDER.filter((wish) =>
    souvenirs.some(
      (souvenir) => wishOfRecipe(souvenir.recipeId) === wish && isGoldenSouvenir(souvenir),
    ),
  );
}

/** 当前回合适合哪些展签；第 14 回合（最后整理）仍算日子有回声的时令。 */
export function goldenNow(turn: number): WishId[] {
  return WISH_ORDER.filter((wish) => isGoldenTurn(wish, turn));
}
