import { describe, expect, it } from "vitest";
import {
  TOTAL_PICKS,
  candidateCount,
  createInitialState,
  handLimit,
  hashRandom,
  reduce,
  rerollsLeft,
  sparesLeft,
  totalPicks,
  type Action,
  type ActivityType,
  type GameState,
  type PerkId,
  type RulesContext,
} from "./rules";
import { DEFAULT_PERK_POOL, PERK_ORDER, REROLL_CHARGES, SPARE_CHARGES } from "./perks";

function ctx(): RulesContext {
  return { random: hashRandom };
}

function fresh(seed = "perk-seed"): GameState {
  return createInitialState({ random: hashRandom, seed }, "init");
}

function withHand(state: GameState, types: ActivityType[]): GameState {
  return { ...state, hand: types.map((type, index) => ({ id: `h${index}-${type}`, type })) };
}

function withPerks(state: GameState, perks: PerkId[]): GameState {
  return { ...state, perks: [...perks] };
}

function apply(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce((acc, action) => reduce(acc, action, ctx()), state);
}

/** 做出第一件展品并选掉小本领，返回选完后的状态。 */
function craftAndChoose(state: GameState, perkId: PerkId): GameState {
  const offered = apply(state, { kind: "CRAFT", recipeId: "tool" });
  return apply(offered, { kind: "CHOOSE_PERK", perkId });
}

describe("学会小本领的时机", () => {
  it("首次点亮展签后给出待选小本领，未选前不能选牌也不能合成", () => {
    const base = withHand(fresh(), ["research", "research", "tinker", "flap", "flap", "record"]);
    const state = apply(base, { kind: "CRAFT", recipeId: "tool" });
    expect(state.perkChoice).toEqual(DEFAULT_PERK_POOL);
    expect(state.souvenirs).toHaveLength(1);

    const afterPick = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
    expect(afterPick).toBe(state);
    const afterCraft = apply(state, { kind: "CRAFT", recipeId: "training" });
    expect(afterCraft).toBe(state);
  });

  it("同一展签重复合成不再给本领", () => {
    let state = withHand(fresh(), ["research", "research", "tinker"]);
    state = craftAndChoose(state, "peek");
    state = withHand(state, ["research", "tinker", "share"]);
    state = apply(state, { kind: "CRAFT", recipeId: "demo" });
    expect(state.perkChoice).toBeNull();
    expect(state.perks).toEqual(["peek"]);
  });

  it("点亮第二种展签时只给还没学会的选项", () => {
    let state = withHand(fresh(), ["research", "research", "tinker"]);
    state = craftAndChoose(state, "peek");
    state = withHand(state, ["flap", "flap", "record"]);
    state = apply(state, { kind: "CRAFT", recipeId: "training" });
    expect(state.perkChoice).toEqual(["bag", "spare"]);
  });

  it("最后整理阶段合成不再给本领", () => {
    const base: GameState = {
      ...withHand(fresh(), ["research", "research", "tinker"]),
      phase: "finalTidy",
      turn: TOTAL_PICKS,
      candidates: [],
    };
    const state = apply(base, { kind: "CRAFT", recipeId: "tool" });
    expect(state.perkChoice).toBeNull();
    expect(state.souvenirs).toHaveLength(1);
  });

  it("不在选项里的本领不会被学会", () => {
    const state = apply(withHand(fresh(), ["research", "research", "tinker"]), {
      kind: "CRAFT",
      recipeId: "tool",
    });
    const after = apply(state, { kind: "CHOOSE_PERK", perkId: "extra" });
    expect(after).toBe(state);
  });

  it("没有待选本领时选择动作不改变状态", () => {
    const state = fresh();
    expect(apply(state, { kind: "CHOOSE_PERK", perkId: "peek" })).toBe(state);
  });
});

describe("多看一眼", () => {
  it("学会后当前候选立刻变四张，前三张不变", () => {
    const base = withHand(fresh(), ["research", "research", "tinker"]);
    const before = base.candidates;
    const state = craftAndChoose(base, "peek");
    expect(state.candidates).toHaveLength(4);
    expect(state.candidates.slice(0, 3)).toEqual(before);
    expect(new Set(state.candidates.map((card) => card.type)).size).toBe(4);
    expect(state.speech).toEqual({ kind: "perkLearned", perkId: "peek" });
    expect(candidateCount(state)).toBe(4);
  });

  it("之后每一轮都是四张", () => {
    let state = craftAndChoose(withHand(fresh(), ["research", "research", "tinker"]), "peek");
    for (let i = 0; i < 4; i += 1) {
      state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
      if (state.phase === "replacing") {
        state = apply(state, { kind: "REPLACE_CARD", cardId: state.hand[0].id });
      }
      expect(state.candidates).toHaveLength(4);
    }
  });
});

describe("大口袋", () => {
  it("布袋能装 7 张，第 8 次选牌才进入替换", () => {
    let state = craftAndChoose(withHand(fresh(), ["research", "research", "tinker"]), "bag");
    expect(handLimit(state)).toBe(7);
    for (let i = 0; i < 7; i += 1) {
      state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
      expect(state.phase).toBe("picking");
    }
    expect(state.hand).toHaveLength(7);
    state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
    expect(state.phase).toBe("replacing");
  });
});

describe("备用口袋", () => {
  function fullHandWithSpare(): GameState {
    const base = withHand(fresh(), ["research", "research", "tinker", "flap", "stroll", "record"]);
    return withPerks(base, ["spare"]);
  }

  it("满手替换不花时间，并换一组新候选", () => {
    let state = fullHandWithSpare();
    expect(sparesLeft(state)).toBe(SPARE_CHARGES);
    state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
    expect(state.phase).toBe("replacing");
    const before = state.candidates;
    state = apply(state, { kind: "REPLACE_CARD", cardId: state.hand[0].id, spare: true });
    expect(state.phase).toBe("picking");
    expect(state.turn).toBe(0);
    expect(state.hand).toHaveLength(6);
    expect(state.candidates).toHaveLength(3);
    expect(state.candidates).not.toEqual(before);
    expect(sparesLeft(state)).toBe(SPARE_CHARGES - 1);
  });

  it("次数用完后备用替换不再生效", () => {
    let state = fullHandWithSpare();
    for (let i = 0; i < SPARE_CHARGES; i += 1) {
      state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
      state = apply(state, { kind: "REPLACE_CARD", cardId: state.hand[0].id, spare: true });
    }
    expect(sparesLeft(state)).toBe(0);
    state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
    const pending = state;
    const after = apply(pending, { kind: "REPLACE_CARD", cardId: pending.hand[0].id, spare: true });
    expect(after).toBe(pending);
    // 普通替换照常推进
    const normal = apply(pending, { kind: "REPLACE_CARD", cardId: pending.hand[0].id });
    expect(normal.turn).toBe(1);
  });

  it("没学会时带 spare 标记的替换不生效，普通替换照常推进", () => {
    const base = withHand(fresh(), ["research", "research", "tinker", "flap", "stroll", "record"]);
    const pending = apply(base, { kind: "PICK_CARD", cardId: base.candidates[0].id });
    expect(apply(pending, { kind: "REPLACE_CARD", cardId: pending.hand[0].id, spare: true })).toBe(
      pending,
    );
    const normal = apply(pending, { kind: "REPLACE_CARD", cardId: pending.hand[0].id });
    expect(normal.turn).toBe(1);
  });
});

describe("再翻一次", () => {
  it("重新发一组候选并扣一次次数", () => {
    const state = withPerks(fresh(), ["reroll"]);
    expect(rerollsLeft(state)).toBe(REROLL_CHARGES);
    const before = state.candidates;
    const next = apply(state, { kind: "REROLL" });
    expect(next.candidates).toHaveLength(3);
    expect(next.candidates).not.toEqual(before);
    expect(next.turn).toBe(state.turn);
    expect(rerollsLeft(next)).toBe(REROLL_CHARGES - 1);
  });

  it("次数用完或没学会时重翻不改变状态", () => {
    const plain = fresh();
    expect(apply(plain, { kind: "REROLL" })).toBe(plain);
    let state = withPerks(fresh(), ["reroll"]);
    for (let i = 0; i < REROLL_CHARGES; i += 1) state = apply(state, { kind: "REROLL" });
    expect(apply(state, { kind: "REROLL" })).toBe(state);
  });

  it("待选小本领时不能重翻", () => {
    const state = apply(withHand(fresh(), ["research", "research", "tinker"]), {
      kind: "CRAFT",
      recipeId: "tool",
    });
    const withReroll = withPerks(state, ["reroll"]);
    expect(apply(withReroll, { kind: "REROLL" })).toBe(withReroll);
  });
});

describe("晚霞加时", () => {
  it("总选牌次数变成 16，第 16 次选牌后进入最后整理", () => {
    let state = withPerks(fresh(), ["extra"]);
    expect(totalPicks(state)).toBe(TOTAL_PICKS + 2);
    for (let i = 0; i < 16; i += 1) {
      state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
      if (state.phase === "replacing") {
        state = apply(state, { kind: "REPLACE_CARD", cardId: state.hand[0].id });
      }
    }
    expect(state.turn).toBe(16);
    expect(state.phase).toBe("finalTidy");
    expect(state.candidates).toEqual([]);
  });

  it("只有池里有晚霞加时才能学会", () => {
    const base = withHand(fresh(), ["research", "research", "tinker"]);
    const offered = apply(base, { kind: "CRAFT", recipeId: "tool" });
    expect(offered.perkChoice).not.toContain("extra");
    const pool = createInitialState(
      { random: hashRandom, seed: "perk-seed", perkPool: ["extra", "peek"] },
      "init",
    );
    const withPool = apply(withHand(pool, ["research", "research", "tinker"]), {
      kind: "CRAFT",
      recipeId: "tool",
    });
    expect(withPool.perkChoice).toEqual(["extra", "peek"]);
  });
});

describe("重开与可复现", () => {
  it("重开会清空已学本领并保留本领池", () => {
    let state = craftAndChoose(withHand(fresh(), ["research", "research", "tinker"]), "peek");
    state = apply(state, { kind: "RESTART" });
    expect(state.perks).toEqual([]);
    expect(state.perkChoice).toBeNull();
    expect(state.perkPool).toEqual(DEFAULT_PERK_POOL);
  });

  it("同一副牌重开保留种子，本领池不变", () => {
    let state = createInitialState(
      { random: hashRandom, seed: "pool-seed", perkPool: ["reroll", "extra"] },
      "init",
    );
    state = apply(state, { kind: "RESTART_SAME_SEED" });
    expect(state.runSeed).toBe("pool-seed");
    expect(state.perkPool).toEqual(["reroll", "extra"]);
  });

  it("同种子同操作下，多看一眼、备用口袋与重翻的候选都可复现", () => {
    function run(): string[] {
      let state = craftAndChoose(withHand(fresh("repro"), ["research", "research", "tinker"]), "peek");
      const trace: string[] = [state.candidates.map((card) => card.type).join(",")];
      state = withPerks(state, ["spare", "reroll"]);
      state = apply(state, { kind: "REROLL" });
      trace.push(state.candidates.map((card) => card.type).join(","));
      for (let i = 0; i < 7; i += 1) {
        state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
      }
      state = apply(state, { kind: "PICK_CARD", cardId: state.candidates[0].id });
      state = apply(state, { kind: "REPLACE_CARD", cardId: state.hand[0].id, spare: true });
      trace.push(state.candidates.map((card) => card.type).join(","));
      return trace;
    }
    expect(run()).toEqual(run());
  });

  it("本领顺序固定", () => {
    expect(PERK_ORDER).toEqual(["peek", "bag", "spare", "reroll", "extra"]);
  });

  it("上下文给了新等级的本领池时，重开用新池子", () => {
    const state = fresh();
    const next = reduce(state, { kind: "RESTART" }, {
      random: hashRandom,
      perkPool: ["peek", "bag", "spare", "reroll"],
    });
    expect(next.perkPool).toEqual(["peek", "bag", "spare", "reroll"]);
    expect(next.perks).toEqual([]);
  });
});
