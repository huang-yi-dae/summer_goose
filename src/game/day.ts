import { TOTAL_PICKS } from "./rules";

/**
 * 天数写成「第 3 天 · 下午」，从第 1 天上午到第 7 天下午。
 * total 是本局总选牌次数；学会「晚霞加时」后多出来的两次仍算在第 7 天。
 */
export function dayLabel(turn: number, total: number = TOTAL_PICKS): string {
  const index = Math.min(turn, total - 1);
  const day = Math.min(Math.floor(index / 2) + 1, 7);
  const period = index % 2 === 0 ? "上午" : "下午";
  return `第 ${day} 天 · ${period}`;
}
