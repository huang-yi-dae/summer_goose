export type ActivityType = "research" | "tinker" | "flap" | "stroll" | "record" | "share";

export type WishId = "create" | "body" | "echo";

export type RecipeId = "tool" | "training" | "essay" | "demo" | "evening";

export type Phase = "picking" | "replacing" | "finalTidy" | "settled";

export type EndingKind = "all" | "partial" | "empty";

/** 局内成长：每点亮一种新展签学会一项小本领。 */
export type PerkId = "peek" | "bag" | "spare" | "reroll" | "extra";

export interface HandCard {
  id: string;
  type: ActivityType;
}

export interface Souvenir {
  id: string;
  recipeId: RecipeId;
  craftedAtTurn: number;
}

export type GameEvent =
  | { turn: number; kind: "pick"; type: ActivityType }
  | { turn: number; kind: "discard"; type: ActivityType; free?: boolean }
  | { turn: number; kind: "craft"; recipeId: RecipeId }
  | { turn: number; kind: "reroll" };

export type Speech =
  | { kind: "opening" }
  | { kind: "firstSouvenir"; recipeId: RecipeId }
  | { kind: "newStamp"; recipeId: RecipeId }
  | { kind: "recraft"; recipeId: RecipeId }
  | { kind: "perkLearned"; perkId: PerkId }
  | { kind: "bagFull" }
  | { kind: "discard" }
  | { kind: "lastTidy" }
  | { kind: "endingAll" }
  | { kind: "endingPartial" }
  | { kind: "endingEmpty" };

export interface NotedFork {
  craftRecipeId: RecipeId;
  otherRecipeId: RecipeId;
  materials: ActivityType[];
}

export interface Ending {
  kind: EndingKind;
  missingWishes: WishId[];
}

export interface GameState {
  schemaVersion: number;
  /** 本局随机种子；同一种子整局候选可复现，空串表示旧版本存档续玩的局 */
  runSeed: string;
  runId: string;
  /** 已完成的选牌次数，0–totalPicks(state) */
  turn: number;
  phase: Phase;
  candidates: HandCard[];
  hand: HandCard[];
  pendingCard: HandCard | null;
  souvenirs: Souvenir[];
  events: GameEvent[];
  ending: Ending | null;
  speech: Speech | null;
  bagFullAnnounced: boolean;
  notedFork: NotedFork | null;
  /** 本局已学会的小本领 */
  perks: PerkId[];
  /** 本局可以学会的小本领池；整局不变，由开局等级决定 */
  perkPool: PerkId[];
  /** 待选的小本领；非空时必须先选，才能继续选牌或合成 */
  perkChoice: PerkId[] | null;
}

export type Action =
  | { kind: "PICK_CARD"; cardId: string }
  | { kind: "REPLACE_CARD"; cardId: string; spare?: boolean }
  | { kind: "CANCEL_REPLACE" }
  | { kind: "CRAFT"; recipeId: RecipeId }
  | { kind: "CHOOSE_PERK"; perkId: PerkId }
  | { kind: "REROLL" }
  | { kind: "FINISH" }
  | { kind: "RESTART" }
  | { kind: "RESTART_SAME_SEED" };

/** 以稳定键为种子的随机源，保证同一键永远得到同一张牌。 */
export type KeyedRandom = (key: string) => number;

export interface RulesContext {
  random: KeyedRandom;
  /** 新局的种子；缺省时按无种子源创建（旧测试与旧存档续玩路径） */
  seed?: string;
  /** 新局的小本领池；缺省用默认三项 */
  perkPool?: PerkId[];
}
