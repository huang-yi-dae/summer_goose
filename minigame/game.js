(() => {
  // src/game/recipes.ts
  var ACTIVITY_ORDER = [
    "research",
    "tinker",
    "flap",
    "stroll",
    "record",
    "share"
  ];
  var ACTIVITY_LABELS = {
    research: "研究",
    tinker: "捣鼓",
    flap: "扑腾",
    stroll: "溜达",
    record: "记录",
    share: "分享"
  };
  var RECIPE_ORDER = ["tool", "training", "essay", "demo", "evening"];
  var RECIPES = {
    tool: {
      id: "tool",
      name: "一颗石头的单间",
      wish: "create",
      cost: { research: 2, tinker: 1 },
      shape: "一个只装得下一颗圆石头的小布口袋",
      template: "容量很小，但那颗石头住得很舒服。",
      recraftLine: "口袋很小，石头住进去刚好。"
    },
    training: {
      id: "training",
      name: "绕树远征纪念章",
      wish: "body",
      cost: { flap: 2, record: 1 },
      shape: "树叶形小纸章，画着一圈歪歪的路线",
      template: "最远去到树的另一边，也值得盖个章。",
      recraftLine: "最远到树的另一边，章可以再盖一枚。"
    },
    essay: {
      id: "essay",
      name: "树荫体验报告",
      wish: "echo",
      cost: { stroll: 1, record: 1, share: 1 },
      shape: "叶片压着的一张简短观察纸",
      template: "结论只有一句：「下午这边比较凉。」",
      recraftLine: "下午这边比较凉，又记了一张。"
    },
    demo: {
      id: "demo",
      name: "瓶盖碰碰棋",
      wish: "create",
      cost: { research: 1, tinker: 1, share: 1 },
      shape: "几枚瓶盖摆在手画的棋盘上",
      template: "规则还没讲完，阿满已经很想再摆一盘。",
      recraftLine: "规则还是可以以后再讲。"
    },
    evening: {
      id: "evening",
      name: "风的迟到记录",
      wish: "echo",
      cost: { flap: 1, stroll: 1, record: 1 },
      shape: "一张被风掀起边角的记录纸",
      template: "等了半天，风来的时候把记录吹跑了。",
      recraftLine: "风又来晚了，记录还在。"
    }
  };
  var WISH_ORDER = ["create", "body", "echo"];
  var WISH_LABELS = {
    create: "小小创造",
    body: "身体出过门",
    echo: "日子有回声"
  };
  function wishOfRecipe(recipeId) {
    return RECIPES[recipeId].wish;
  }

  // src/game/random.ts
  function hashRandom(key) {
    let h = 2166136261 >>> 0;
    for (let i = 0;i < key.length; i += 1) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    let t = h + 1831565813 >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1) >>> 0;
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function seededRandom(seed) {
    return (key) => hashRandom(`${seed}::${key}`);
  }

  // src/game/perks.ts
  var PERK_ORDER = ["peek", "bag", "spare", "reroll", "extra"];
  var DEFAULT_PERK_POOL = ["peek", "bag", "spare"];
  var PERK_CHOICE_SIZE = 3;
  var SPARE_CHARGES = 2;
  var REROLL_CHARGES = 2;
  var EXTRA_PICKS = 2;
  var PERKS = {
    peek: { id: "peek", name: "多看一眼", line: "每次候选多一张，从三选一变成四选一。" },
    bag: { id: "bag", name: "大口袋", line: "布袋多装一张，能装 7 张。" },
    spare: {
      id: "spare",
      name: "备用口袋",
      line: `满手换牌时不花时间，每局 ${SPARE_CHARGES} 次。`
    },
    reroll: {
      id: "reroll",
      name: "再翻一次",
      line: `当前候选重新发一组，每局 ${REROLL_CHARGES} 次。`
    },
    extra: {
      id: "extra",
      name: "晚霞加时",
      line: `这个暑假多出 ${EXTRA_PICKS} 次选牌。`
    }
  };

  // src/game/rules.ts
  var SAVE_SCHEMA_VERSION = 3;
  var HAND_LIMIT = 6;
  var TOTAL_PICKS = 14;
  function handLimit(state) {
    return HAND_LIMIT + (state.perks.includes("bag") ? 1 : 0);
  }
  function candidateCount(state) {
    return 3 + (state.perks.includes("peek") ? 1 : 0);
  }
  function totalPicks(state) {
    return TOTAL_PICKS + (state.perks.includes("extra") ? EXTRA_PICKS : 0);
  }
  function usedSpares(state) {
    return state.events.filter((event) => event.kind === "discard" && event.free).length;
  }
  function usedRerolls(state) {
    return state.events.filter((event) => event.kind === "reroll").length;
  }
  function sparesLeft(state) {
    if (!state.perks.includes("spare"))
      return 0;
    return Math.max(0, SPARE_CHARGES - usedSpares(state));
  }
  function rerollsLeft(state) {
    if (!state.perks.includes("reroll"))
      return 0;
    return Math.max(0, REROLL_CHARGES - usedRerolls(state));
  }
  function makeRunId(random, key) {
    const a = Math.floor(random(`${key}:a`) * 4294967295);
    const b = Math.floor(random(`${key}:b`) * 4294967295);
    return `r${a.toString(36)}${b.toString(36)}`;
  }
  function makeRunSeed(random, key) {
    const a = Math.floor(random(`${key}:a`) * 4294967295);
    const b = Math.floor(random(`${key}:b`) * 4294967295);
    return `${a.toString(36)}${b.toString(36)}`.slice(0, 12);
  }
  function randomOf(state, ctx) {
    return state.runSeed ? seededRandom(state.runSeed) : ctx.random;
  }
  function drawCandidates(runId, turn, random, count, tag = "cand") {
    const pool = [...ACTIVITY_ORDER];
    const picked = [];
    for (let i = 0;i < count; i += 1) {
      const index = Math.floor(random(`${runId}:t${turn}:${tag}:${i}`) * pool.length);
      picked.push(pool.splice(Math.min(index, pool.length - 1), 1)[0]);
    }
    return picked.map((type, i) => ({ id: `${runId}-t${turn}-${tag}${i}`, type }));
  }
  function countByType(hand) {
    const counts = {};
    for (const type of ACTIVITY_ORDER)
      counts[type] = 0;
    for (const card of hand)
      counts[card.type] += 1;
    return counts;
  }
  function canCraft(hand, recipeId) {
    const counts = countByType(hand);
    const cost = RECIPES[recipeId].cost;
    return ACTIVITY_ORDER.every((type) => counts[type] >= (cost[type] ?? 0));
  }
  function consume(hand, recipeId) {
    const rest = [...hand];
    const consumed = [];
    const cost = RECIPES[recipeId].cost;
    for (const type of ACTIVITY_ORDER) {
      const need = cost[type] ?? 0;
      for (let i = 0;i < need; i += 1) {
        const index = rest.findIndex((card) => card.type === type);
        if (index >= 0)
          consumed.push(rest.splice(index, 1)[0]);
      }
    }
    return { hand: rest, consumed };
  }
  function litWishes(souvenirs) {
    const lit = new Set;
    for (const souvenir of souvenirs)
      lit.add(wishOfRecipe(souvenir.recipeId));
    return WISH_ORDER.filter((wish) => lit.has(wish));
  }
  function missingWishes(souvenirs) {
    const lit = litWishes(souvenirs);
    return WISH_ORDER.filter((wish) => !lit.includes(wish));
  }
  function findFork(state) {
    const lit = litWishes(state.souvenirs);
    for (const craftId of RECIPE_ORDER) {
      if (!canCraft(state.hand, craftId))
        continue;
      const counts = countByType(state.hand);
      const cost = RECIPES[craftId].cost;
      const remaining = {};
      for (const type of ACTIVITY_ORDER) {
        remaining[type] = counts[type] - (cost[type] ?? 0);
      }
      for (const otherId of RECIPE_ORDER) {
        if (otherId === craftId)
          continue;
        const other = RECIPES[otherId];
        if (other.wish === RECIPES[craftId].wish)
          continue;
        if (lit.includes(other.wish))
          continue;
        const materials = ACTIVITY_ORDER.filter((type) => (cost[type] ?? 0) > 0 && remaining[type] < (other.cost[type] ?? 0));
        if (materials.length > 0) {
          return { craftRecipeId: craftId, otherRecipeId: otherId, materials };
        }
      }
    }
    return null;
  }
  function createInitialState(ctx, seedKey = "init") {
    const source = ctx.seed ? seededRandom(ctx.seed) : ctx.random;
    const runId = makeRunId(source, seedKey);
    return {
      schemaVersion: SAVE_SCHEMA_VERSION,
      runSeed: ctx.seed ?? "",
      runId,
      turn: 0,
      phase: "picking",
      candidates: drawCandidates(runId, 0, source, 3),
      hand: [],
      pendingCard: null,
      souvenirs: [],
      events: [],
      ending: null,
      speech: { kind: "opening" },
      bagFullAnnounced: false,
      notedFork: null,
      perks: [],
      perkPool: ctx.perkPool && ctx.perkPool.length > 0 ? [...ctx.perkPool] : [...DEFAULT_PERK_POOL],
      perkChoice: null
    };
  }
  function afterPick(state, turn, ctx) {
    const lastTurn = turn >= totalPicks(state);
    const next = {
      ...state,
      turn,
      phase: lastTurn ? "finalTidy" : "picking",
      candidates: lastTurn ? [] : drawCandidates(state.runId, turn, randomOf(state, ctx), candidateCount(state)),
      pendingCard: null
    };
    return { ...next, notedFork: next.notedFork ?? findFork(next) };
  }
  function pickCard(state, cardId, ctx) {
    if (state.phase !== "picking")
      return state;
    if (state.perkChoice)
      return state;
    const card = state.candidates.find((item) => item.id === cardId);
    if (!card)
      return state;
    const limit = handLimit(state);
    if (state.hand.length >= limit) {
      return {
        ...state,
        phase: "replacing",
        pendingCard: card,
        speech: null
      };
    }
    const hand = [...state.hand, card];
    const turn = state.turn + 1;
    const bagJustFilled = state.hand.length < limit && hand.length === limit;
    const lastTurn = turn >= totalPicks(state);
    const events = [...state.events, { turn: state.turn, kind: "pick", type: card.type }];
    let speech = null;
    if (lastTurn)
      speech = { kind: "lastTidy" };
    else if (bagJustFilled && !state.bagFullAnnounced)
      speech = { kind: "bagFull" };
    const committed = {
      ...state,
      turn,
      hand,
      events,
      speech,
      bagFullAnnounced: state.bagFullAnnounced || bagJustFilled
    };
    return afterPick(committed, turn, ctx);
  }
  function replaceCard(state, cardId, ctx, useSpare) {
    if (state.phase !== "replacing" || !state.pendingCard)
      return state;
    const old = state.hand.find((card) => card.id === cardId);
    if (!old)
      return state;
    const pending = state.pendingCard;
    const hand = state.hand.filter((card) => card.id !== cardId);
    hand.push(pending);
    if (useSpare) {
      if (sparesLeft(state) <= 0)
        return state;
      const events2 = [
        ...state.events,
        { turn: state.turn, kind: "pick", type: pending.type },
        { turn: state.turn, kind: "discard", type: old.type, free: true }
      ];
      const next = {
        ...state,
        phase: "picking",
        pendingCard: null,
        hand,
        events: events2,
        speech: { kind: "discard" },
        candidates: drawCandidates(state.runId, state.turn, randomOf(state, ctx), candidateCount(state), `spare${usedSpares(state)}`)
      };
      return { ...next, notedFork: next.notedFork ?? findFork(next) };
    }
    const turn = state.turn + 1;
    const lastTurn = turn >= totalPicks(state);
    const events = [
      ...state.events,
      { turn: state.turn, kind: "pick", type: pending.type },
      { turn: state.turn, kind: "discard", type: old.type }
    ];
    const speech = lastTurn ? { kind: "lastTidy" } : { kind: "discard" };
    const committed = { ...state, turn, hand, events, speech };
    return afterPick(committed, turn, ctx);
  }
  function cancelReplace(state) {
    if (state.phase !== "replacing")
      return state;
    return { ...state, phase: "picking", pendingCard: null };
  }
  function craft(state, recipeId) {
    if (state.phase !== "picking" && state.phase !== "finalTidy")
      return state;
    if (state.perkChoice)
      return state;
    if (!RECIPES[recipeId])
      return state;
    if (!canCraft(state.hand, recipeId))
      return state;
    const wish = wishOfRecipe(recipeId);
    const firstSouvenir = state.souvenirs.length === 0;
    const lightsNew = !litWishes(state.souvenirs).includes(wish);
    let speech;
    if (firstSouvenir)
      speech = { kind: "firstSouvenir", recipeId };
    else if (lightsNew)
      speech = { kind: "newStamp", recipeId };
    else
      speech = { kind: "recraft", recipeId };
    const { hand } = consume(state.hand, recipeId);
    const events = [
      ...state.events,
      { turn: state.turn, kind: "craft", recipeId }
    ];
    const next = {
      ...state,
      hand,
      souvenirs: [...state.souvenirs, souvenirOf(state, recipeId)],
      events,
      speech
    };
    if (lightsNew && state.phase === "picking") {
      const options = state.perkPool.filter((perk) => !state.perks.includes(perk)).slice(0, PERK_CHOICE_SIZE);
      if (options.length > 0)
        return { ...next, perkChoice: options };
    }
    return next;
  }
  function choosePerk(state, perkId, ctx) {
    if (!state.perkChoice || !state.perkChoice.includes(perkId))
      return state;
    const perks = [...state.perks, perkId];
    const next = {
      ...state,
      perks,
      perkChoice: null,
      speech: { kind: "perkLearned", perkId }
    };
    if (perkId === "peek" && state.phase === "picking") {
      return {
        ...next,
        candidates: drawCandidates(state.runId, state.turn, randomOf(state, ctx), candidateCount(next))
      };
    }
    return next;
  }
  function reroll(state, ctx) {
    if (state.phase !== "picking")
      return state;
    if (state.perkChoice)
      return state;
    if (rerollsLeft(state) <= 0)
      return state;
    return {
      ...state,
      candidates: drawCandidates(state.runId, state.turn, randomOf(state, ctx), candidateCount(state), `reroll${usedRerolls(state)}`),
      events: [...state.events, { turn: state.turn, kind: "reroll" }],
      speech: null
    };
  }
  function souvenirOf(state, recipeId) {
    return {
      id: `${state.runId}-s${state.souvenirs.length}`,
      recipeId,
      craftedAtTurn: state.turn
    };
  }
  function finish(state) {
    if (state.phase !== "finalTidy")
      return state;
    if (state.perkChoice)
      return state;
    const missing = missingWishes(state.souvenirs);
    const kind = missing.length === 0 ? "all" : missing.length === WISH_ORDER.length ? "empty" : "partial";
    const speech = kind === "all" ? { kind: "endingAll" } : kind === "empty" ? { kind: "endingEmpty" } : { kind: "endingPartial" };
    return { ...state, phase: "settled", ending: { kind, missingWishes: missing }, speech };
  }
  function reduce(state, action, ctx) {
    const pool = ctx.perkPool && ctx.perkPool.length > 0 ? ctx.perkPool : state.perkPool;
    switch (action.kind) {
      case "PICK_CARD":
        return pickCard(state, action.cardId, ctx);
      case "REPLACE_CARD":
        return replaceCard(state, action.cardId, ctx, action.spare === true);
      case "CANCEL_REPLACE":
        return cancelReplace(state);
      case "CRAFT":
        return craft(state, action.recipeId);
      case "CHOOSE_PERK":
        return choosePerk(state, action.perkId, ctx);
      case "REROLL":
        return reroll(state, ctx);
      case "FINISH":
        return finish(state);
      case "RESTART": {
        const nextSeed = makeRunSeed(ctx.random, `next:${state.runSeed}:${state.runId}:${state.turn}`);
        return createInitialState({ random: ctx.random, seed: nextSeed, perkPool: pool }, "init");
      }
      case "RESTART_SAME_SEED": {
        if (!state.runSeed)
          return state;
        return createInitialState({ random: ctx.random, seed: state.runSeed, perkPool: pool }, "init");
      }
      default:
        return state;
    }
  }

  // src/game/day.ts
  function dayLabel(turn, total = TOTAL_PICKS) {
    const index = Math.min(turn, total - 1);
    const day = Math.min(Math.floor(index / 2) + 1, 7);
    const period = index % 2 === 0 ? "上午" : "下午";
    return `第 ${day} 天 · ${period}`;
  }

  // src/game/golden.ts
  var GOLDEN_WINDOWS = {
    create: { from: 0, to: 7 },
    body: { from: 4, to: 11 },
    echo: { from: 8, to: 14 }
  };
  function isGoldenTurn(wish, turn) {
    const window = GOLDEN_WINDOWS[wish];
    return turn >= window.from && turn <= window.to;
  }
  function isGoldenSouvenir(souvenir) {
    return isGoldenTurn(wishOfRecipe(souvenir.recipeId), souvenir.craftedAtTurn);
  }
  function goldenStamps(souvenirs) {
    return WISH_ORDER.filter((wish) => souvenirs.some((souvenir) => wishOfRecipe(souvenir.recipeId) === wish && isGoldenSouvenir(souvenir)));
  }
  function goldenNow(turn) {
    return WISH_ORDER.filter((wish) => isGoldenTurn(wish, turn));
  }

  // src/game/gaps.ts
  function countByType2(hand) {
    const counts = {};
    for (const type of ACTIVITY_ORDER)
      counts[type] = 0;
    for (const card of hand)
      counts[card.type] += 1;
    return counts;
  }
  function recipeGap(hand, recipeId) {
    const counts = countByType2(hand);
    const cost = RECIPES[recipeId].cost;
    const missing = [];
    for (const type of ACTIVITY_ORDER) {
      const need = cost[type] ?? 0;
      if (counts[type] < need)
        missing.push({ type, count: need - counts[type] });
    }
    return {
      recipeId,
      missing,
      total: missing.reduce((sum, item) => sum + item.count, 0)
    };
  }
  function candidateGap(state, type) {
    const missing = missingWishes(state.souvenirs);
    if (missing.length === 0)
      return null;
    const nextHand = [...state.hand, { id: "probe", type }];
    let best = null;
    let bestImpact = 0;
    for (const recipeId of RECIPE_ORDER) {
      if (!missing.includes(RECIPES[recipeId].wish))
        continue;
      const before = recipeGap(state.hand, recipeId);
      const after = recipeGap(nextHand, recipeId);
      if (after.total >= before.total)
        continue;
      const impact = before.total - after.total;
      if (best === null || after.total < best.total || after.total === best.total && impact > bestImpact) {
        best = after;
        bestImpact = impact;
      }
      if (best && best.total === 0)
        break;
    }
    return best;
  }
  function gapLabel(gap) {
    if (gap.total === 0)
      return "材料齐了";
    if (gap.missing.length === 1) {
      return `还差 ${gap.total} 张${ACTIVITY_LABELS[gap.missing[0].type]}`;
    }
    const parts = gap.missing.map((item) => item.count > 1 ? `${ACTIVITY_LABELS[item.type]}×${item.count}` : ACTIVITY_LABELS[item.type]);
    return `还差 ${gap.total} 张（${parts.join("、")}）`;
  }
  function candidateGapLabel(state, type) {
    const gap = candidateGap(state, type);
    if (!gap)
      return null;
    const name = RECIPES[gap.recipeId].name;
    if (gap.total === 0)
      return `选它就能做《${name}》`;
    return `离《${name}》${gapLabel(gap)}`;
  }
  function nearMissRecipes(state) {
    const crafted = new Set(state.souvenirs.map((souvenir) => souvenir.recipeId));
    const result = [];
    for (const recipeId of RECIPE_ORDER) {
      if (crafted.has(recipeId))
        continue;
      const gap = recipeGap(state.hand, recipeId);
      if (gap.total < 1 || gap.total > 2)
        continue;
      result.push({ recipeId, name: RECIPES[recipeId].name, gap, label: gapLabel(gap) });
    }
    return result.sort((a, b) => a.gap.total - b.gap.total);
  }

  // src/game/speech.ts
  function book(name) {
    return `《${name}》`;
  }
  function joinLabels(labels) {
    if (labels.length <= 1)
      return labels[0] ?? "";
    return `${labels.slice(0, -1).join("、")}和${labels[labels.length - 1]}`;
  }
  function speechLine(state) {
    const speech = state.speech;
    if (!speech)
      return null;
    switch (speech.kind) {
      case "opening":
        return "空桌子也是桌子，先去捡。";
      case "firstSouvenir":
        return `${book(RECIPES[speech.recipeId].name)}，这可是好东西。`;
      case "newStamp":
        return `${book(RECIPES[speech.recipeId].name)}摆上来了，展签名盖上了。`;
      case "recraft":
        return RECIPES[speech.recipeId].recraftLine;
      case "perkLearned":
        return `学会了「${PERKS[speech.perkId].name}」。`;
      case "bagFull":
        return "布袋满了，可以先做一件，也可以换掉一张旧的。";
      case "discard":
        return "先留在这里，下次路过再看看。";
      case "lastTidy":
        return "到最后一下午了，桌上和布袋里就是这次的暑假。";
      case "endingAll":
        return "三种展签都在，夏天来过这里。";
      case "endingPartial": {
        const names = missingStampLabels(state);
        return `还差${joinLabels(names)}，桌上这些先摆着。`;
      }
      case "endingEmpty":
        return "布袋还是鼓的，这些都是好东西，今天先不摆。";
      default:
        return null;
    }
  }
  function missingStampLabels(state) {
    const missing = state.ending?.missingWishes ?? [];
    return WISH_ORDER.filter((wish) => missing.includes(wish)).map((wish) => WISH_LABELS[wish]);
  }

  // src/game/journal.ts
  var JOURNAL_KEY = "summer.journal.v1";
  var JOURNAL_LEVELS = [
    { level: 1, need: 0, title: "刚放暑假的阿满" },
    { level: 2, need: 5, title: "会捡东西的阿满" },
    { level: 3, need: 12, title: "树荫观察员" },
    { level: 4, need: 21, title: "瓶盖收藏家" },
    { level: 5, need: 32, title: "展览小帮手" },
    { level: 6, need: 45, title: "夏日记录员" },
    { level: 7, need: 60, title: "风的研究员" },
    { level: 8, need: 77, title: "树荫策展人" },
    { level: 9, need: 96, title: "夏天保管员" },
    { level: 10, need: 117, title: "暑假传说" }
  ];
  var MAX_LEVEL = JOURNAL_LEVELS.length;
  var PERK_UNLOCK_LEVEL = {
    peek: 1,
    bag: 1,
    spare: 1,
    reroll: 3,
    extra: 5
  };
  function emptyJournal() {
    const byRecipe = {};
    for (const recipeId of RECIPE_ORDER)
      byRecipe[recipeId] = 0;
    return {
      version: 1,
      runs: 0,
      exhibits: 0,
      byRecipe,
      allStamps: 0,
      goldenRuns: 0,
      bestExhibits: 0,
      lastRunKey: ""
    };
  }
  function toCount(value) {
    if (typeof value !== "number" || !Number.isFinite(value))
      return 0;
    return Math.max(0, Math.floor(value));
  }
  function parseJournal(raw) {
    const base = emptyJournal();
    if (typeof raw !== "object" || raw === null || Array.isArray(raw))
      return base;
    const value = raw;
    if (value.version !== 1)
      return base;
    const byRecipe = { ...base.byRecipe };
    const rawByRecipe = value.byRecipe;
    if (typeof rawByRecipe === "object" && rawByRecipe !== null && !Array.isArray(rawByRecipe)) {
      for (const recipeId of RECIPE_ORDER) {
        byRecipe[recipeId] = toCount(rawByRecipe[recipeId]);
      }
    }
    return {
      version: 1,
      runs: toCount(value.runs),
      exhibits: toCount(value.exhibits),
      byRecipe,
      allStamps: toCount(value.allStamps),
      goldenRuns: toCount(value.goldenRuns),
      bestExhibits: toCount(value.bestExhibits),
      lastRunKey: typeof value.lastRunKey === "string" ? value.lastRunKey.slice(0, 96) : ""
    };
  }
  function loadJournal(storage) {
    if (!storage)
      return emptyJournal();
    let raw;
    try {
      raw = storage.getItem(JOURNAL_KEY);
    } catch {
      return emptyJournal();
    }
    if (!raw)
      return emptyJournal();
    try {
      return parseJournal(JSON.parse(raw));
    } catch {
      return emptyJournal();
    }
  }
  function saveJournal(storage, journal) {
    if (!storage)
      return;
    try {
      storage.setItem(JOURNAL_KEY, JSON.stringify(journal));
    } catch {}
  }
  function journalLevel(exhibits) {
    const count = Math.max(0, Math.floor(exhibits));
    let index = 0;
    for (let i = 0;i < JOURNAL_LEVELS.length; i += 1) {
      if (count >= JOURNAL_LEVELS[i].need)
        index = i;
    }
    const current = JOURNAL_LEVELS[index];
    const nextInfo = JOURNAL_LEVELS[index + 1] ?? null;
    const floor = current.need;
    const next = nextInfo ? nextInfo.need : null;
    const ratio = next === null ? 1 : Math.min(1, Math.max(0, (count - floor) / Math.max(1, next - floor)));
    return {
      level: current.level,
      maxLevel: MAX_LEVEL,
      title: current.title,
      exhibits: count,
      floor,
      next,
      toNext: next === null ? null : Math.max(0, next - count),
      ratio
    };
  }
  function perkPoolForLevel(level) {
    const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
    const pool = PERK_ORDER.filter((perk) => PERK_UNLOCK_LEVEL[perk] <= clamped);
    return pool.length > 0 ? pool : [...DEFAULT_PERK_POOL];
  }
  function perksUnlockedBetween(fromLevel, toLevel) {
    return PERK_ORDER.filter((perk) => PERK_UNLOCK_LEVEL[perk] > fromLevel && PERK_UNLOCK_LEVEL[perk] <= toLevel);
  }
  function runKey(state) {
    return `${state.runId}:${state.events.length}:${state.souvenirs.length}`;
  }
  function recordRun(journal, state) {
    const key = runKey(state);
    const duplicate = journal.lastRunKey === key;
    const made = state.souvenirs.length;
    const lit = new Set(state.souvenirs.map((souvenir) => wishOfRecipe(souvenir.recipeId)));
    const allStamps = WISH_ORDER.every((wish) => lit.has(wish));
    const golden = goldenStamps(state.souvenirs).length;
    const levelBefore = journalLevel(journal.exhibits).level;
    let next = journal;
    if (!duplicate) {
      const byRecipe = { ...journal.byRecipe };
      for (const souvenir of state.souvenirs) {
        byRecipe[souvenir.recipeId] = (byRecipe[souvenir.recipeId] ?? 0) + 1;
      }
      next = {
        version: 1,
        runs: journal.runs + 1,
        exhibits: journal.exhibits + made,
        byRecipe,
        allStamps: journal.allStamps + (allStamps ? 1 : 0),
        goldenRuns: journal.goldenRuns + (golden > 0 ? 1 : 0),
        bestExhibits: Math.max(journal.bestExhibits, made),
        lastRunKey: key
      };
    }
    const levelAfter = journalLevel(next.exhibits).level;
    const madeThisRun = new Set(state.souvenirs.map((souvenir) => souvenir.recipeId));
    const newRecipes = duplicate ? [] : RECIPE_ORDER.filter((recipeId) => madeThisRun.has(recipeId) && (journal.byRecipe[recipeId] ?? 0) === 0);
    return {
      journal: next,
      duplicate,
      gained: made,
      newRecipes,
      allStamps,
      golden,
      newBest: !duplicate && made > journal.bestExhibits && made > 0,
      levelBefore,
      levelAfter,
      leveledUp: levelAfter > levelBefore,
      unlockedPerks: perksUnlockedBetween(levelBefore, levelAfter)
    };
  }

  // minigame/src/draw.ts
  var C = {
    ground: "#fbf4e7",
    paper: "#fffaf0",
    card: "#f7f1e0",
    ink: "#3f342c",
    inkSoft: "rgba(63,52,44,0.72)",
    inkDim: "rgba(63,52,44,0.42)",
    outline: "#807050",
    accent: "#e8a060",
    bag: "#a0a078",
    scrim: "rgba(46,38,30,0.55)"
  };
  var FONT = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
  function setFont(ctx, size, weight = 400) {
    ctx.font = `${weight} ${size}px ${FONT}`;
  }
  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
  function fillRound(ctx, r, radius, color) {
    roundRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function strokeRound(ctx, r, radius, color, width = 2, dash = []) {
    roundRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function text(ctx, value, x, y, options) {
    setFont(ctx, options.size, options.weight ?? 400);
    ctx.fillStyle = options.color ?? C.ink;
    ctx.textAlign = options.align ?? "left";
    ctx.textBaseline = options.baseline ?? "alphabetic";
    ctx.fillText(value, x, y);
  }
  var NO_LINE_START = "，。、）」》！？：；";
  function wrap(ctx, value, maxWidth, size) {
    setFont(ctx, size);
    const lines = [];
    let line = "";
    for (const char of value) {
      if (char === `
`) {
        lines.push(line);
        line = "";
        continue;
      }
      const candidate = line + char;
      if (line !== "" && ctx.measureText(candidate).width > maxWidth && !NO_LINE_START.includes(char)) {
        lines.push(line);
        line = char;
      } else {
        line = candidate;
      }
    }
    if (line !== "")
      lines.push(line);
    return lines;
  }
  function paragraph(ctx, value, x, y, maxWidth, size, lineHeight, color = C.inkSoft, maxLines = 3) {
    const lines = wrap(ctx, value, maxWidth, size).slice(0, maxLines);
    lines.forEach((line, index) => {
      text(ctx, line, x, y + index * lineHeight, { size, color });
    });
    return lines.length * lineHeight;
  }
  function button(ctx, r, label, options = {}) {
    const radius = Math.min(r.h / 2, 16);
    if (options.disabled) {
      fillRound(ctx, r, radius, "#eee5d2");
      strokeRound(ctx, r, radius, "rgba(128,112,80,0.35)", 1.5);
      text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
        size: options.size ?? 14,
        weight: 600,
        color: C.inkDim,
        align: "center",
        baseline: "middle"
      });
      return;
    }
    fillRound(ctx, r, radius, options.primary ? C.accent : C.paper);
    strokeRound(ctx, r, radius, C.outline, options.primary ? 2 : 1.5);
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
      size: options.size ?? 14,
      weight: 600,
      color: options.primary ? "#fffaf0" : C.ink,
      align: "center",
      baseline: "middle"
    });
  }
  var images = {};
  var pending = 0;
  var onReady = null;
  function preload(paths, ready) {
    onReady = ready ?? null;
    for (const path of paths) {
      if (images[path])
        continue;
      const image = tt.createImage();
      pending += 1;
      image.onload = () => {
        images[path] = image;
        pending -= 1;
        if (pending === 0 && onReady)
          onReady();
      };
      image.onerror = () => {
        pending -= 1;
        if (pending === 0 && onReady)
          onReady();
      };
      image.src = path;
    }
  }
  function drawImage(ctx, path, r, radius = 12, mode = "cover") {
    const image = images[path];
    roundRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (image) {
      const fit = mode === "cover" ? Math.max(r.w / image.width, r.h / image.height) : Math.min(r.w / image.width, r.h / image.height);
      const w = image.width * fit;
      const h = image.height * fit;
      ctx.drawImage(image, r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
    }
    ctx.restore();
  }

  // minigame/src/app.ts
  var IMG = {
    aman: "assets/aman-small.png",
    tool: "assets/exhibit-tool.jpg",
    training: "assets/exhibit-training.jpg",
    essay: "assets/exhibit-essay.jpg",
    demo: "assets/exhibit-demo.jpg",
    evening: "assets/exhibit-evening.jpg"
  };
  var PAD = 16;
  var GAP = 8;
  function newSeed() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
  function storageAdapter() {
    return {
      getItem(key) {
        try {
          const value = tt.getStorageSync(key);
          return typeof value === "string" && value !== "" ? value : null;
        } catch {
          return null;
        }
      },
      setItem(key, value) {
        try {
          tt.setStorageSync(key, value);
        } catch {}
      },
      removeItem(key) {
        try {
          tt.removeStorageSync(key);
        } catch {}
      }
    };
  }
  function createApp(ctx, W, H, safeTop, safeBottom) {
    const storage = storageAdapter();
    let journal = loadJournal(storage);
    let seed = newSeed();
    let game = createInitialState({ random: seededRandom(seed), seed, perkPool: perkPoolForLevel(levelOf(journal)) }, "init");
    let screen = "start";
    let overlay = null;
    let replacingSpare = false;
    let record = null;
    let toast = null;
    let hits = [];
    let dirty = true;
    let lockedUntil = 0;
    let sidebarSupported = false;
    let fromSidebar = false;
    function markDirty() {
      dirty = true;
    }
    function levelOf(value) {
      return journalLevel(value.exhibits).level;
    }
    function context() {
      return {
        random: seededRandom(seed),
        seed,
        perkPool: perkPoolForLevel(levelOf(journal))
      };
    }
    function showToast(value) {
      toast = { text: value, until: Date.now() + 2200 };
      markDirty();
      setTimeout(() => {
        toast = null;
        markDirty();
      }, 2300);
    }
    function logState(tag) {
      try {
        console.log(`[SG] ${tag} ${JSON.stringify({
          screen,
          phase: game.phase,
          turn: game.turn,
          hand: game.hand.length,
          candidates: game.candidates.length,
          exhibits: game.souvenirs.length,
          stamps: litWishes(game.souvenirs).length,
          perks: game.perks,
          overlay
        })}`);
      } catch {}
    }
    function act(action) {
      const before = game;
      const next = reduce(before, action, context());
      if (next === before)
        return;
      game = next;
      if (next.phase === "settled") {
        const result = recordRun(journal, next);
        journal = result.journal;
        record = result;
        saveJournal(storage, journal);
        screen = "ending";
        overlay = null;
      }
      if (next.perkChoice)
        overlay = "perk";
      if (next.phase !== "replacing")
        replacingSpare = false;
      if (action.kind === "PICK_CARD" && next.phase === "replacing") {
        showToast("布袋满了：点一张手牌换掉它");
      }
      if (action.kind === "CRAFT")
        showToast("做成了，摆到桌上");
      logState(action.kind);
    }
    function restart(sameSeed) {
      if (sameSeed) {
        game = reduce(game, { kind: "RESTART_SAME_SEED" }, context());
      } else {
        seed = newSeed();
        game = createInitialState({ random: seededRandom(seed), seed, perkPool: perkPoolForLevel(levelOf(journal)) }, "init");
      }
      screen = "play";
      overlay = null;
      replacingSpare = false;
      record = null;
      logState("RESTART");
    }
    function addHit(r, fn) {
      hits.push({ ...r, fn });
    }
    function renderStart() {
      ctx.fillStyle = C.ground;
      ctx.fillRect(0, 0, W, H);
      let y = safeTop + 24;
      drawImage(ctx, IMG.aman, { x: W / 2 - 52, y, w: 104, h: 104 }, 18);
      y += 120;
      text(ctx, "大鹅的奇怪暑假", W / 2, y, { size: 25, weight: 700, align: "center" });
      y += 22;
      text(ctx, "夏天来过的小证据", W / 2, y, { size: 12, color: C.inkSoft, align: "center" });
      y += 26;
      y += paragraph(ctx, "帮一只把小破烂当宝贝的大鹅，在七天暑假里选牌、凑材料、做展品，办一场小展览。", PAD + 8, y, W - PAD * 2 - 16, 12, 18, C.inkSoft, 3);
      const level = journalLevel(journal.exhibits);
      const card = { x: PAD, y: y + 8, w: W - PAD * 2, h: 88 };
      fillRound(ctx, card, 14, C.paper);
      strokeRound(ctx, card, 14, C.outline, 1.5);
      text(ctx, `暑假手账 · Lv.${level.level} ${level.title}`, card.x + 14, card.y + 24, {
        size: 13,
        weight: 600
      });
      text(ctx, `累计 ${level.exhibits} 件展品 · 开张 ${journal.runs} 次`, card.x + card.w - 14, card.y + 24, { size: 10.5, color: C.inkSoft, align: "right" });
      const bar = { x: card.x + 14, y: card.y + 38, w: card.w - 28, h: 7 };
      fillRound(ctx, bar, 4, "#e9e0cb");
      fillRound(ctx, { ...bar, w: Math.max(4, bar.w * level.ratio) }, 4, C.accent);
      text(ctx, level.toNext === null ? "已经是最高等级" : `再做 ${level.toNext} 件升到 Lv.${level.level + 1}`, card.x + 14, card.y + 66, { size: 10.5, color: C.inkSoft });
      text(ctx, `这个等级能学会：${perkPoolForLevel(level.level).map((perk) => PERKS[perk].name).join("、")}`, card.x + 14, card.y + 82, { size: 10, color: C.inkDim });
      y = card.y + card.h + 16;
      const rules = [
        "每次从候选里选一张，凑齐三张材料就能做展品。",
        "七天后小展览开张，没集齐也能开张。",
        "点亮新展签会学会小本领，展品会记进手账。"
      ];
      rules.forEach((rule, index) => {
        text(ctx, `${index + 1}. ${rule}`, PAD + 8, y + index * 17, { size: 10.5, color: C.inkSoft });
      });
      if (sidebarSupported && !fromSidebar) {
        const side = { x: PAD, y: H - safeBottom - 116, w: W - PAD * 2, h: 40 };
        button(ctx, side, "把游戏放进抖音首页侧边栏", { size: 13 });
        addHit(side, () => {
          if (typeof tt.navigateToScene !== "function") {
            showToast("这台设备暂时不支持，可直接从侧边栏打开");
            return;
          }
          tt.navigateToScene({
            scene: "sidebar",
            fail: () => showToast("没跳过去，也可以从首页侧边栏手动打开")
          });
        });
      }
      if (fromSidebar) {
        text(ctx, "欢迎从侧边栏回来，今天的风刚好。", W / 2, H - safeBottom - 96, {
          size: 11,
          color: C.inkSoft,
          align: "center"
        });
      }
      const btn = { x: PAD, y: H - safeBottom - 62, w: W - PAD * 2, h: 46 };
      button(ctx, btn, "开始暑假", { primary: true, size: 16 });
      addHit(btn, () => {
        screen = "play";
        logState("START");
      });
    }
    function chip(r, label, lit) {
      if (lit) {
        fillRound(ctx, r, r.h / 2, C.bag);
        text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
          size: 10.5,
          weight: 600,
          color: "#fffaf0",
          align: "center",
          baseline: "middle"
        });
      } else {
        fillRound(ctx, r, r.h / 2, C.paper);
        strokeRound(ctx, r, r.h / 2, "rgba(128,112,80,0.45)", 1, [3, 3]);
        text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, {
          size: 10.5,
          color: C.inkDim,
          align: "center",
          baseline: "middle"
        });
      }
    }
    function renderPlay() {
      ctx.fillStyle = C.ground;
      ctx.fillRect(0, 0, W, H);
      let y = safeTop + 10;
      text(ctx, dayLabel(game.turn, totalPicks(game)), PAD, y + 12, { size: 14, weight: 700 });
      text(ctx, `布袋 ${game.hand.length}/${handLimit(game)}`, W - PAD, y + 12, {
        size: 11,
        color: C.inkSoft,
        align: "right"
      });
      y += 22;
      const lit = litWishes(game.souvenirs);
      const chipW = (W - PAD * 2 - GAP * 2) / 3;
      WISH_ORDER.forEach((wish, index) => {
        chip({ x: PAD + index * (chipW + GAP), y, w: chipW, h: 22 }, WISH_LABELS[wish], lit.includes(wish));
      });
      y += 30;
      const golden = goldenNow(game.turn);
      if (golden.length > 0) {
        text(ctx, `时令：适合 ${golden.map((wish) => WISH_LABELS[wish]).join("、")}`, PAD, y + 9, {
          size: 10,
          color: C.inkDim
        });
        y += 16;
      }
      const line = speechLine(game);
      if (line) {
        y += paragraph(ctx, line, PAD, y + 10, W - PAD * 2, 11, 15, C.inkSoft, 2) + 2;
      }
      const candidates = game.candidates;
      text(ctx, `候选 · 点一张放进布袋`, PAD, y + 14, { size: 11, color: C.inkSoft });
      y += 22;
      const cols = 2;
      const cardW = (W - PAD * 2 - GAP) / cols;
      const cardH = 72;
      candidates.forEach((card, index) => {
        const r = {
          x: PAD + index % cols * (cardW + GAP),
          y: y + Math.floor(index / cols) * (cardH + GAP),
          w: cardW,
          h: cardH
        };
        fillRound(ctx, r, 12, C.card);
        strokeRound(ctx, r, 12, C.outline, 1.5);
        text(ctx, ACTIVITY_LABELS[card.type], r.x + 12, r.y + 24, { size: 16, weight: 700 });
        const hint = candidateGapLabel(game, card.type);
        if (hint) {
          const lines = wrap(ctx, hint, r.w - 24, 10.5).slice(0, 2);
          lines.forEach((item, i) => {
            text(ctx, item, r.x + 12, r.y + 44 + i * 13, { size: 10.5, color: C.inkSoft });
          });
        }
        addHit(r, () => act({ kind: "PICK_CARD", cardId: card.id }));
      });
      y += Math.ceil(candidates.length / cols) * (cardH + GAP) + 4;
      text(ctx, `布袋 ${game.hand.length}/${handLimit(game)}${replacingSpare ? " · 备用口袋模式" : ""}`, PAD, y + 14, { size: 11, color: C.inkSoft });
      y += 20;
      const handCols = 4;
      const handW = (W - PAD * 2 - (handCols - 1) * 6) / handCols;
      const handH = 44;
      game.hand.forEach((card, index) => {
        const r = {
          x: PAD + index % handCols * (handW + 6),
          y: y + Math.floor(index / handCols) * (handH + 6),
          w: handW,
          h: handH
        };
        fillRound(ctx, r, 10, "#fff7e6");
        strokeRound(ctx, r, 10, "rgba(128,112,80,0.5)", 1.2);
        text(ctx, ACTIVITY_LABELS[card.type], r.x + r.w / 2, r.y + r.h / 2 + 1, {
          size: 13,
          weight: 600,
          align: "center",
          baseline: "middle"
        });
        if (game.phase === "replacing") {
          addHit(r, () => act({ kind: "REPLACE_CARD", cardId: card.id, spare: replacingSpare }));
        }
      });
      if (game.hand.length === 0) {
        text(ctx, "布袋还是空的", PAD + 4, y + 26, { size: 10.5, color: C.inkDim });
      }
      const barY = H - safeBottom - 56;
      const btnH = 40;
      if (game.phase === "replacing") {
        text(ctx, "点一张手牌换掉它", PAD, barY - 8, { size: 10.5, color: C.inkSoft });
        const spare = sparesLeft(game);
        const cancelW = 72;
        const spareW = spare > 0 ? W - PAD * 2 - cancelW - GAP : 0;
        if (spare > 0) {
          const r = { x: PAD, y: barY, w: spareW, h: btnH };
          button(ctx, r, `${replacingSpare ? "取消备用口袋" : `用备用口袋 剩${spare}`}`, {
            primary: replacingSpare
          });
          addHit(r, () => {
            replacingSpare = !replacingSpare;
          });
        }
        const cancel = { x: W - PAD - cancelW, y: barY, w: cancelW, h: btnH };
        button(ctx, cancel, "取消");
        addHit(cancel, () => act({ kind: "CANCEL_REPLACE" }));
      } else if (game.phase === "finalTidy") {
        const half = (W - PAD * 2 - GAP) / 2;
        const recipeBtn = { x: PAD, y: barY, w: half, h: btnH };
        button(ctx, recipeBtn, "配方 / 合成");
        addHit(recipeBtn, () => {
          overlay = "recipes";
        });
        const finishBtn = { x: PAD + half + GAP, y: barY, w: half, h: btnH };
        button(ctx, finishBtn, "开张", { primary: true });
        addHit(finishBtn, () => act({ kind: "FINISH" }));
      } else {
        const reroll2 = rerollsLeft(game);
        const recipeW = reroll2 > 0 ? (W - PAD * 2 - GAP) / 2 : W - PAD * 2;
        const recipeBtn = { x: PAD, y: barY, w: recipeW, h: btnH };
        button(ctx, recipeBtn, "配方 / 合成", { primary: true });
        addHit(recipeBtn, () => {
          overlay = "recipes";
        });
        if (reroll2 > 0) {
          const r = { x: PAD + recipeW + GAP, y: barY, w: recipeW, h: btnH };
          button(ctx, r, `再翻一次 ${reroll2}`);
          addHit(r, () => act({ kind: "REROLL" }));
        }
      }
      if (toast) {
        const r = { x: W / 2 - 110, y: barY - 46, w: 220, h: 32 };
        fillRound(ctx, r, 16, "rgba(63,52,44,0.85)");
        text(ctx, toast.text, W / 2, r.y + 17, {
          size: 11,
          color: "#fffaf0",
          align: "center",
          baseline: "middle"
        });
      }
    }
    function renderRecipes() {
      ctx.fillStyle = C.scrim;
      ctx.fillRect(0, 0, W, H);
      const panel = { x: PAD, y: safeTop + 28, w: W - PAD * 2, h: H - safeTop - safeBottom - 72 };
      fillRound(ctx, panel, 18, C.paper);
      strokeRound(ctx, panel, 18, C.outline, 2);
      text(ctx, "配方 · 凑齐材料就能做", panel.x + 16, panel.y + 30, { size: 15, weight: 700 });
      text(ctx, "点一行就做", panel.x + panel.w - 16, panel.y + 30, {
        size: 10.5,
        color: C.inkDim,
        align: "right"
      });
      const top = panel.y + 44;
      const rowH = (panel.h - 60) / RECIPE_ORDER.length;
      RECIPE_ORDER.forEach((recipeId, index) => {
        const r = { x: panel.x + 8, y: top + index * rowH, w: panel.w - 16, h: rowH - 4 };
        const recipe = RECIPES[recipeId];
        const ok = canCraft(game.hand, recipeId);
        const done = game.souvenirs.some((item) => item.recipeId === recipeId);
        fillRound(ctx, r, 10, ok ? "#fbefd8" : "#f2ead8");
        if (ok)
          strokeRound(ctx, r, 10, C.accent, 1.5);
        text(ctx, `《${recipe.name}》`, r.x + 12, r.y + 22, { size: 13, weight: 600 });
        if (done) {
          text(ctx, "已做过", r.x + r.w - 12, r.y + 22, {
            size: 10,
            color: C.inkDim,
            align: "right"
          });
        }
        const cost = Object.entries(recipe.cost).map(([type, count]) => `${ACTIVITY_LABELS[type]}×${count}`).join("  ");
        text(ctx, cost, r.x + 12, r.y + 40, { size: 10.5, color: C.inkSoft });
        const gap = recipeGap(game.hand, recipeId);
        text(ctx, ok ? "材料齐了，点这里做" : gapLabel(gap), r.x + 12, r.y + 56, {
          size: 10.5,
          color: ok ? C.outline : C.inkDim
        });
        addHit(r, () => {
          if (!ok) {
            showToast(gapLabel(gap));
            return;
          }
          act({ kind: "CRAFT", recipeId });
          if (!game.perkChoice)
            overlay = null;
        });
      });
      const close = { x: W / 2 - 60, y: panel.y + panel.h + 12, w: 120, h: 36 };
      button(ctx, close, "收起配方", { primary: true, size: 13 });
      addHit(close, () => {
        overlay = null;
      });
    }
    function renderPerk() {
      ctx.fillStyle = C.scrim;
      ctx.fillRect(0, 0, W, H);
      const options = game.perkChoice ?? [];
      const rowH = 86;
      const panelH = 64 + options.length * (rowH + 8);
      const panel = { x: PAD, y: (H - panelH) / 2, w: W - PAD * 2, h: panelH };
      fillRound(ctx, panel, 18, C.paper);
      strokeRound(ctx, panel, 18, C.outline, 2);
      text(ctx, "点亮了新展签", panel.x + 18, panel.y + 30, { size: 15, weight: 700 });
      text(ctx, "挑一项小本领，这一局就能用", panel.x + 18, panel.y + 48, {
        size: 10.5,
        color: C.inkSoft
      });
      options.forEach((perk, index) => {
        const r = {
          x: panel.x + 12,
          y: panel.y + 60 + index * (rowH + 8),
          w: panel.w - 24,
          h: rowH
        };
        fillRound(ctx, r, 12, "#fbefd8");
        strokeRound(ctx, r, 12, "rgba(128,112,80,0.5)", 1.2);
        text(ctx, `「${PERKS[perk].name}」`, r.x + 14, r.y + 28, { size: 15, weight: 700 });
        paragraph(ctx, PERKS[perk].line, r.x + 14, r.y + 50, r.w - 28, 11, 15, C.inkSoft, 2);
        addHit(r, () => {
          act({ kind: "CHOOSE_PERK", perkId: perk });
          if (!game.perkChoice)
            overlay = null;
        });
      });
    }
    function renderEnding() {
      ctx.fillStyle = C.ground;
      ctx.fillRect(0, 0, W, H);
      let y = safeTop + 16;
      text(ctx, "夏天来过的小证据", W / 2, y + 18, { size: 21, weight: 700, align: "center" });
      y += 30;
      const lit = litWishes(game.souvenirs);
      const golden = goldenStamps(game.souvenirs);
      text(ctx, `展品 ${game.souvenirs.length} 件 · 展签 ${lit.length}/3 · 时令章 ${golden.length}/3`, W / 2, y + 14, {
        size: 11,
        color: C.inkSoft,
        align: "center"
      });
      y += 26;
      const chipW = (W - PAD * 2 - GAP * 2) / 3;
      WISH_ORDER.forEach((wish, index) => {
        chip({ x: PAD + index * (chipW + GAP), y, w: chipW, h: 24 }, WISH_LABELS[wish], lit.includes(wish));
      });
      y += 36;
      const line = speechLine(game);
      if (line) {
        y += paragraph(ctx, line, PAD, y + 12, W - PAD * 2, 11.5, 16, C.inkSoft, 2) + 4;
      }
      if (game.souvenirs.length > 0) {
        const cols = 3;
        const w = (W - PAD * 2 - GAP * 2) / cols;
        const seen = new Set;
        const unique = RECIPE_ORDER.filter((recipeId) => {
          if (!game.souvenirs.some((item) => item.recipeId === recipeId))
            return false;
          seen.add(recipeId);
          return true;
        });
        unique.forEach((recipeId, index) => {
          const r = {
            x: PAD + index % cols * (w + GAP),
            y: y + Math.floor(index / cols) * (w + 30),
            w,
            h: w
          };
          drawImage(ctx, IMG[recipeId], r, 12, "cover");
          text(ctx, RECIPES[recipeId].name, r.x + w / 2, r.y + w + 14, {
            size: 9.5,
            color: C.inkSoft,
            align: "center"
          });
        });
        y += Math.ceil(unique.length / cols) * (w + 30) + 4;
      } else {
        text(ctx, "桌上还空着，布袋里的东西都还在。", W / 2, y + 30, {
          size: 12,
          color: C.inkSoft,
          align: "center"
        });
        y += 60;
      }
      const level = journalLevel(journal.exhibits);
      const card = { x: PAD, y, w: W - PAD * 2, h: 78 };
      fillRound(ctx, card, 14, C.paper);
      strokeRound(ctx, card, 14, C.outline, 1.5);
      text(ctx, "本局成长", card.x + 14, card.y + 22, { size: 12, weight: 700 });
      text(ctx, `Lv.${level.level} ${level.title}`, card.x + card.w - 14, card.y + 22, {
        size: 10.5,
        color: C.inkSoft,
        align: "right"
      });
      text(ctx, record && record.gained > 0 ? `手账添了 ${record.gained} 件展品。` : "这一局手账也照样翻过一页。", card.x + 14, card.y + 42, { size: 10.5, color: C.inkSoft });
      const bar = { x: card.x + 14, y: card.y + 52, w: card.w - 28, h: 6 };
      fillRound(ctx, bar, 3, "#e9e0cb");
      fillRound(ctx, { ...bar, w: Math.max(3, bar.w * level.ratio) }, 3, C.accent);
      text(ctx, level.toNext === null ? "已经是最高等级" : `再做 ${level.toNext} 件升到 Lv.${level.level + 1}`, card.x + 14, card.y + 72, { size: 10, color: C.inkDim });
      y = card.y + card.h + 10;
      const near = nearMissRecipes(game).slice(0, 2);
      if (near.length > 0) {
        const line2 = `差一点：${near.map((item) => `《${item.name}》${item.label}`).join("；")}`;
        y += paragraph(ctx, line2, PAD, y + 12, W - PAD * 2, 10, 14, C.inkSoft, 2);
        y += 4;
      }
      const btnH = 42;
      const sameW = seed ? (W - PAD * 2 - GAP) / 2 : W - PAD * 2;
      const again = { x: PAD, y: H - safeBottom - 58, w: sameW, h: btnH };
      button(ctx, again, "再来一局", { primary: true, size: 14 });
      addHit(again, () => restart(false));
      if (seed) {
        const same = { x: PAD + sameW + GAP, y: H - safeBottom - 58, w: sameW, h: btnH };
        button(ctx, same, "同一副牌重开", { size: 13 });
        addHit(same, () => restart(true));
      }
    }
    function render() {
      dirty = false;
      hits = [];
      if (screen === "start")
        renderStart();
      else if (screen === "ending")
        renderEnding();
      else
        renderPlay();
      if (overlay === "recipes")
        renderRecipes();
      if (overlay === "perk")
        renderPerk();
    }
    function touch(x, y) {
      if (Date.now() < lockedUntil)
        return;
      for (let i = hits.length - 1;i >= 0; i -= 1) {
        const hit = hits[i];
        if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
          lockedUntil = Date.now() + 260;
          hit.fn();
          markDirty();
          return;
        }
      }
    }
    preload(Object.values(IMG), markDirty);
    function getState() {
      return {
        screen,
        overlay,
        phase: game.phase,
        turn: game.turn,
        hand: game.hand.map((card) => card.type),
        candidates: game.candidates.map((card) => card.type),
        exhibits: game.souvenirs.map((item) => item.recipeId),
        stamps: litWishes(game.souvenirs),
        perks: game.perks,
        level: levelOf(journal),
        journalRuns: journal.runs
      };
    }
    return {
      render,
      touch,
      isDirty: () => dirty,
      getState,
      setSidebarSupported: (supported) => {
        sidebarSupported = supported;
        markDirty();
      },
      onShow: (options) => {
        const fromScene = options?.scene === "021036" || options?.location === "sidebar_card" || options?.launch_from === "homepage" && options?.location === "sidebar_card";
        if (fromScene && !fromSidebar) {
          fromSidebar = true;
          showToast("欢迎从侧边栏回来");
        }
        markDirty();
      }
    };
  }

  // minigame/src/main.ts
  var sys = tt.getSystemInfoSync();
  var canvas = tt.createCanvas();
  var ctx = canvas.getContext("2d");
  var dpr = sys.pixelRatio || 2;
  canvas.width = sys.screenWidth * dpr;
  canvas.height = sys.screenHeight * dpr;
  ctx.scale(dpr, dpr);
  var safeTop = sys.safeArea ? sys.safeArea.top : 24;
  var safeBottom = sys.safeArea ? Math.max(0, sys.screenHeight - sys.safeArea.bottom) : 0;
  var app = createApp(ctx, sys.screenWidth, sys.screenHeight, safeTop, safeBottom);
  tt.onShow((options) => app.onShow(options));
  if (typeof tt.checkScene === "function") {
    tt.checkScene({
      scene: "sidebar",
      success: (res) => app.setSidebarSupported(Boolean(res && res.isExist)),
      fail: () => app.setSidebarSupported(false)
    });
  }
  function loop() {
    if (app.isDirty())
      app.render();
    requestAnimationFrame(loop);
  }
  tt.onTouchStart((event) => {
    const touch = event.touches && event.touches[0];
    if (!touch)
      return;
    app.touch(touch.clientX, touch.clientY);
  });
  if (tt.showShareMenu)
    tt.showShareMenu({ withShareTicket: false });
  globalThis.__summerGoose = { getState: () => app.getState() };
  loop();
})();
