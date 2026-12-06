import type { PerkId } from "./types";

/** 小本领的固定顺序：也是存档校验与手账解锁的顺序。 */
export const PERK_ORDER: PerkId[] = ["peek", "bag", "spare", "reroll", "extra"];

/** 没有任何成长时的默认本领池。 */
export const DEFAULT_PERK_POOL: PerkId[] = ["peek", "bag", "spare"];

/** 每次点亮新展签后，最多从池里给出几个选项。 */
export const PERK_CHOICE_SIZE = 3;

/** 备用口袋每局可用次数。 */
export const SPARE_CHARGES = 2;

/** 再翻一次每局可用次数。 */
export const REROLL_CHARGES = 2;

/** 晚霞加时多出来的选牌次数。 */
export const EXTRA_PICKS = 2;

export interface PerkInfo {
  id: PerkId;
  name: string;
  line: string;
}

export const PERKS: Record<PerkId, PerkInfo> = {
  peek: { id: "peek", name: "多看一眼", line: "每次候选多一张，从三选一变成四选一。" },
  bag: { id: "bag", name: "大口袋", line: "布袋多装一张，能装 7 张。" },
  spare: {
    id: "spare",
    name: "备用口袋",
    line: `满手换牌时不花时间，每局 ${SPARE_CHARGES} 次。`,
  },
  reroll: {
    id: "reroll",
    name: "再翻一次",
    line: `当前候选重新发一组，每局 ${REROLL_CHARGES} 次。`,
  },
  extra: {
    id: "extra",
    name: "晚霞加时",
    line: `这个暑假多出 ${EXTRA_PICKS} 次选牌。`,
  },
};

export function isPerkId(value: unknown): value is PerkId {
  return typeof value === "string" && PERK_ORDER.includes(value as PerkId);
}

/** 把任意输入整理成合法、去重且保持固定顺序的本领列表。 */
export function sanitizePerks(value: unknown): PerkId[] {
  if (!Array.isArray(value)) return [];
  const set = new Set(value.filter(isPerkId));
  return PERK_ORDER.filter((id) => set.has(id));
}
