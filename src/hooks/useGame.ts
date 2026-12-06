import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { createInitialState, reduce } from "@/game/rules";
import {
  browserStorage,
  clearSave,
  hasCorruptSave,
  isResumable,
  loadSave,
  saveState,
} from "@/game/save";
import { readSeed, seededRandom } from "@/game/random";
import { newRunSeed } from "@/game/challenge";
import {
  journalLevel,
  loadJournal,
  perkPoolForLevel,
  readLevelParam,
  recordRun,
  saveJournal,
  type Journal,
  type RunRecord,
} from "@/game/journal";
import { hashRandom } from "@/game/rules";
import type { Action, GameState, KeyedRandom, RulesContext } from "@/game/types";

interface BootSession {
  random: KeyedRandom;
  /** 本局种子；带种子的链接进来就是那一副牌，空串表示旧存档续玩 */
  runSeed: string;
  urlSeed: string | null;
  /** 手账；坏掉时是空手账 */
  journal: Journal;
  /** 挑战链接给的等级；没有时按本机手账算 */
  urlLevel: number | null;
}

function bootSession(): BootSession & {
  storage: ReturnType<typeof browserStorage>;
  loaded: GameState | null;
  resumed: boolean;
  corruptSave: boolean;
} {
  const storage = browserStorage();
  let loaded = loadSave(storage);
  const urlSeed = typeof window === "undefined" ? null : readSeed(window.location.search);
  const urlLevel = typeof window === "undefined" ? null : readLevelParam(window.location.search);
  // 挑战链接优先：带着别人的种子进来，就开同一副牌；旧进度让位给这一局
  if (urlSeed && loaded?.runSeed !== urlSeed) {
    clearSave(storage);
    loaded = null;
  }
  const runSeed = loaded ? loaded.runSeed : (urlSeed ?? newRunSeed());
  const random = runSeed ? seededRandom(runSeed) : hashRandom;
  return {
    storage,
    loaded,
    resumed: isResumable(loaded),
    corruptSave: loaded === null && hasCorruptSave(storage),
    urlSeed,
    runSeed,
    random,
    journal: loadJournal(storage),
    urlLevel,
  };
}

/** 对局与手账一起推进：开张那一刻就把这一局记进手账，纯函数、不靠副作用。 */
interface Session {
  state: GameState;
  journal: Journal;
  /** 本局开张记进手账的结果；没开张时为 null */
  record: RunRecord | null;
  /** 挑战链接给的等级；整局以它为准，不受本机手账升级影响 */
  urlLevel: number | null;
}

function sessionLevel(session: Session): number {
  return session.urlLevel ?? journalLevel(session.journal.exhibits).level;
}

function settle(session: Session, state: GameState): Session {
  if (state.phase !== "settled") return { ...session, state, record: null };
  const result = recordRun(session.journal, state);
  return { ...session, state, journal: result.journal, record: result };
}

function sessionReduce(session: Session, action: Action, base: RulesContext): Session {
  // 重开用的本领池跟着当前等级走：升级后的下一局就能学会新本领
  const context: RulesContext = { ...base, perkPool: perkPoolForLevel(sessionLevel(session)) };
  const next = reduce(session.state, action, context);
  if (next === session.state) return session;
  return settle(session, next);
}

export interface GameController {
  state: GameState;
  dispatch: (action: Action) => void;
  /** 存档是否可用；不可用时降级为本次页面内游玩 */
  storageReady: boolean;
  /** 进入时是否带回了可继续的进度 */
  resumed: boolean;
  /** 开发测试种子，非空时整局候选可复现 */
  seed: string | null;
  /** 本局种子；非空时结算页可以生成「同一副牌挑战」链接 */
  runSeed: string;
  /** 有原始存档但无法通过校验，需要提示开启新局 */
  corruptSave: boolean;
  /** 手账：跨局的成长记录 */
  journal: Journal;
  /** 本局开张记进手账的结果；没开张时为 null */
  record: RunRecord | null;
  /** 本局适用的成长等级 */
  level: number;
  /** 直接用挂载时建好的新局开始，不重掷随机源 */
  beginFresh: () => void;
  restart: () => void;
  /** 同一副牌再开一局；没有种子时不动作 */
  restartSameSeed: () => void;
}

export function useGame(): GameController {
  const [boot] = useState(bootSession);
  const [corruptSave, setCorruptSave] = useState(boot.corruptSave);

  const baseContext = useMemo(
    () =>
      ({
        random: boot.random,
        seed: boot.runSeed || undefined,
      }) as RulesContext,
    [boot.random, boot.runSeed],
  );

  const boundReduce = useCallback(
    (session: Session, action: Action) => sessionReduce(session, action, baseContext),
    [baseContext],
  );

  const [session, dispatch] = useReducer(boundReduce, boot, (booted) => {
    const level = booted.urlLevel ?? journalLevel(booted.journal.exhibits).level;
    const session: Session = {
      state: booted.loaded ?? createInitialState({ ...baseContext, perkPool: perkPoolForLevel(level) }),
      journal: booted.journal,
      record: null,
      urlLevel: booted.urlLevel,
    };
    // 刷新后回到已开张的结算页：手账已经记过这一局，这里只是把结果重新算出来
    return settle(session, session.state);
  });

  const level = sessionLevel(session);

  useEffect(() => {
    saveState(boot.storage, session.state);
  }, [boot.storage, session.state]);

  useEffect(() => {
    saveJournal(boot.storage, session.journal);
  }, [boot.storage, session.journal]);

  const beginFresh = useCallback(() => {
    clearSave(boot.storage);
    setCorruptSave(false);
  }, [boot.storage]);

  const restart = useCallback(() => {
    clearSave(boot.storage);
    setCorruptSave(false);
    dispatch({ kind: "RESTART" });
  }, [boot.storage]);

  const restartSameSeed = useCallback(() => {
    // 不清存档：reducer 无种子时会原样返回，清掉反而丢进度
    dispatch({ kind: "RESTART_SAME_SEED" });
  }, []);

  return {
    state: session.state,
    dispatch,
    storageReady: Boolean(boot.storage),
    resumed: boot.resumed,
    seed: boot.urlSeed,
    runSeed: boot.runSeed,
    corruptSave,
    journal: session.journal,
    record: session.record,
    level,
    beginFresh,
    restart,
    restartSameSeed,
  };
}

/** 开始页是否需要「继续」按钮。 */
export function useHasSave(): boolean {
  const [hasSave] = useState(() => isResumable(loadSave(browserStorage())));
  return hasSave;
}
