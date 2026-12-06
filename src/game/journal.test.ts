import { describe, expect, it } from "vitest";
import {
  JOURNAL_KEY,
  MAX_LEVEL,
  emptyJournal,
  journalLevel,
  loadJournal,
  nextUnlock,
  parseJournal,
  perkPoolForLevel,
  perksUnlockedBetween,
  readLevelParam,
  recordRun,
  runKey,
  saveJournal,
} from "./journal";
import { createInitialState, hashRandom } from "./rules";
import type { GameState, RecipeId } from "./types";

function makeStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function settled(recipes: RecipeId[], turns: number[] = []): GameState {
  const base = createInitialState({ random: hashRandom, seed: "journal-seed" }, "init");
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

describe("等级", () => {
  it("等级门槛按累计展品件数递增，满级后不再有下一级", () => {
    expect(journalLevel(0).level).toBe(1);
    expect(journalLevel(4).level).toBe(1);
    expect(journalLevel(5).level).toBe(2);
    expect(journalLevel(117).level).toBe(MAX_LEVEL);
    expect(journalLevel(999).toNext).toBeNull();
    expect(journalLevel(999).ratio).toBe(1);
  });

  it("负数与非整数按 0 件处理", () => {
    expect(journalLevel(-3).level).toBe(1);
    expect(journalLevel(5.9).exhibits).toBe(5);
  });

  it("距下一级的件数与进度正确", () => {
    const level = journalLevel(7);
    expect(level.floor).toBe(5);
    expect(level.next).toBe(12);
    expect(level.toNext).toBe(5);
    expect(level.ratio).toBeCloseTo(2 / 7);
  });

  it("每一级都有称号", () => {
    for (let exhibits = 0; exhibits <= 130; exhibits += 1) {
      expect(journalLevel(exhibits).title.length).toBeGreaterThan(0);
    }
  });
});

describe("本领池", () => {
  it("一级只有默认三项，三级多再翻一次，五级多晚霞加时", () => {
    expect(perkPoolForLevel(1)).toEqual(["peek", "bag", "spare"]);
    expect(perkPoolForLevel(2)).toEqual(["peek", "bag", "spare"]);
    expect(perkPoolForLevel(3)).toEqual(["peek", "bag", "spare", "reroll"]);
    expect(perkPoolForLevel(5)).toEqual(["peek", "bag", "spare", "reroll", "extra"]);
  });

  it("越界等级被夹到合法范围", () => {
    expect(perkPoolForLevel(0)).toEqual(["peek", "bag", "spare"]);
    expect(perkPoolForLevel(99)).toEqual(["peek", "bag", "spare", "reroll", "extra"]);
  });

  it("升级解锁的本领只包含跨过门槛的那几项", () => {
    expect(perksUnlockedBetween(1, 2)).toEqual([]);
    expect(perksUnlockedBetween(2, 3)).toEqual(["reroll"]);
    expect(perksUnlockedBetween(1, 5)).toEqual(["reroll", "extra"]);
    expect(nextUnlock(1)).toBeNull();
    expect(nextUnlock(2)).toEqual({ level: 3, perks: ["reroll"] });
    expect(nextUnlock(MAX_LEVEL)).toBeNull();
  });
});

describe("记一局", () => {
  it("开张后累计件数、局数与各展品件数都加上", () => {
    const record = recordRun(emptyJournal(), settled(["tool", "tool", "essay"]));
    expect(record.duplicate).toBe(false);
    expect(record.gained).toBe(3);
    expect(record.journal.runs).toBe(1);
    expect(record.journal.exhibits).toBe(3);
    expect(record.journal.byRecipe.tool).toBe(2);
    expect(record.journal.byRecipe.essay).toBe(1);
    expect(record.journal.byRecipe.demo).toBe(0);
    expect(record.newRecipes).toEqual(["tool", "essay"]);
    expect(record.newBest).toBe(true);
  });

  it("同一局重复进入结算不会记两次", () => {
    const state = settled(["tool", "essay"]);
    const first = recordRun(emptyJournal(), state);
    const second = recordRun(first.journal, state);
    expect(second.duplicate).toBe(true);
    expect(second.journal).toBe(first.journal);
    expect(second.journal.exhibits).toBe(2);
    expect(second.journal.runs).toBe(1);
    expect(second.newRecipes).toEqual([]);
    expect(second.leveledUp).toBe(false);
  });

  it("同一副牌换一种打法算新的一局", () => {
    const a = settled(["tool"]);
    const b = settled(["tool", "essay"]);
    expect(runKey(a)).not.toBe(runKey(b));
    const first = recordRun(emptyJournal(), a);
    const second = recordRun(first.journal, b);
    expect(second.duplicate).toBe(false);
    expect(second.journal.exhibits).toBe(3);
    expect(second.journal.runs).toBe(2);
  });

  it("零展品也记一局，不惩罚", () => {
    const record = recordRun(emptyJournal(), settled([]));
    expect(record.gained).toBe(0);
    expect(record.journal.runs).toBe(1);
    expect(record.journal.exhibits).toBe(0);
    expect(record.newBest).toBe(false);
  });

  it("三展签全亮与时令章分别计数", () => {
    // tool=create、training=body、essay=echo，三种都有
    const record = recordRun(emptyJournal(), settled(["tool", "training", "essay"], [1, 5, 9]));
    expect(record.allStamps).toBe(true);
    expect(record.journal.allStamps).toBe(1);
    expect(record.golden).toBe(3);
    expect(record.journal.goldenRuns).toBe(1);
  });

  it("跨过等级门槛时报升级与新解锁的本领", () => {
    const journal = { ...emptyJournal(), exhibits: 10 };
    const record = recordRun(journal, settled(["tool", "tool", "essay"]));
    expect(record.levelBefore).toBe(2);
    expect(record.levelAfter).toBe(3);
    expect(record.leveledUp).toBe(true);
    expect(record.unlockedPerks).toEqual(["reroll"]);
  });

  it("单局最多展品只增不减", () => {
    const first = recordRun(emptyJournal(), settled(["tool", "tool", "essay"]));
    const second = recordRun(first.journal, settled(["demo"]));
    expect(second.journal.bestExhibits).toBe(3);
    expect(second.newBest).toBe(false);
  });
});

describe("读写手账", () => {
  it("空手账能存取", () => {
    const storage = makeStorage();
    const journal = recordRun(emptyJournal(), settled(["tool"])).journal;
    saveJournal(storage, journal);
    expect(loadJournal(storage)).toEqual(journal);
    expect(storage.getItem(JOURNAL_KEY)).not.toBeNull();
  });

  it("读不懂的手账一律当空手账，不阻断游戏", () => {
    expect(loadJournal(makeStorage({ [JOURNAL_KEY]: "{ 这不是 JSON" }))).toEqual(emptyJournal());
    expect(loadJournal(makeStorage({ [JOURNAL_KEY]: "[]" }))).toEqual(emptyJournal());
    expect(loadJournal(makeStorage({ [JOURNAL_KEY]: '{"version":2}' }))).toEqual(emptyJournal());
    expect(loadJournal(null)).toEqual(emptyJournal());
  });

  it("字段坏掉时只丢坏字段", () => {
    const journal = parseJournal({
      version: 1,
      runs: "很多",
      exhibits: -4,
      byRecipe: { tool: 2, essay: "x" },
      allStamps: 1,
      goldenRuns: 0,
      bestExhibits: 3,
      lastRunKey: 42,
    });
    expect(journal.runs).toBe(0);
    expect(journal.exhibits).toBe(0);
    expect(journal.byRecipe.tool).toBe(2);
    expect(journal.byRecipe.essay).toBe(0);
    expect(journal.bestExhibits).toBe(3);
    expect(journal.lastRunKey).toBe("");
  });

  it("存不下时静默降级", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {},
    };
    expect(() => saveJournal(storage, emptyJournal())).not.toThrow();
  });
});

describe("挑战链接的等级参数", () => {
  it("只认 1 到最高级的整数", () => {
    expect(readLevelParam("?lv=3")).toBe(3);
    expect(readLevelParam("?seed=a&lv=10")).toBe(10);
    expect(readLevelParam("?lv=0")).toBeNull();
    expect(readLevelParam("?lv=11")).toBeNull();
    expect(readLevelParam("?lv=2.5")).toBeNull();
    expect(readLevelParam("?lv=abc")).toBeNull();
    expect(readLevelParam("?lv=")).toBeNull();
    expect(readLevelParam("")).toBeNull();
  });
});
