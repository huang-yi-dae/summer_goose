// 产出参赛用的真实素材：玩法截图 + 一段真实录屏。
// 用法：node scripts/record_submission.mjs
// 依赖：本机已装 Playwright 浏览器与 ffmpeg（路径见 FFMPEG）。
// 录屏是 Playwright 的 recordVideo 真实屏幕录制，不是动画合成；全程无配音。
import { chromium } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 4199;
const BASE = `http://localhost:${PORT}`;
const VIDEO_DIR = path.join(ROOT, "test-results", "video-submission");
const DELIVERY = path.join(ROOT, "assets", "delivery");
const FFMPEG = "D:\\ProgramFiles\\ffmpeg\\bin\\ffmpeg.exe";
const OUT_VIDEO = path.join(DELIVERY, "demo-2026-12.mp4");

const ACTIVITY_LABELS = {
  research: "研究",
  tinker: "捣鼓",
  flap: "扑腾",
  stroll: "溜达",
  record: "记录",
  share: "分享",
};
const COSTS = {
  tool: { research: 2, tinker: 1 },
  training: { flap: 2, record: 1 },
  essay: { stroll: 1, record: 1, share: 1 },
  demo: { research: 1, tinker: 1, share: 1 },
  evening: { flap: 1, stroll: 1, record: 1 },
};
const WISH_OF = { tool: "create", training: "body", essay: "echo", demo: "create", evening: "echo" };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ensureServer() {
  try {
    const res = await fetch(BASE);
    if (res.ok) return null;
  } catch {
    // 还没起来，下面自己起一个
  }
  const child = spawn("bunx", ["vite", "preview", "--port", String(PORT), "--strictPort"], {
    cwd: ROOT,
    shell: true,
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return child;
    } catch {
      // 继续等
    }
    await sleep(500);
  }
  throw new Error("预览服务没有起来，先手动跑 bunx vite preview --port 4199");
}

const candidates = (page) =>
  page.getByTestId("candidate-row").locator('[data-testid^="activity-"]');

async function litWishes(page) {
  const ids = await page
    .locator('[data-testid^="stamp-"][data-lit="true"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid") ?? ""));
  return new Set(ids.map((id) => id.replace("stamp-", "")));
}

async function openRecipes(page) {
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) return;
  const trigger = page.getByTestId("open-recipes");
  if (await trigger.isVisible().catch(() => false)) {
    await trigger.click();
    await dialog.getByTestId("craft-tool").waitFor();
  }
}

async function closeRecipes(page) {
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  }
}

const handCards = (page) =>
  page.getByTestId("hand-grid").locator('[data-testid^="activity-"]');

async function handCounts(page) {
  const texts = await handCards(page).allTextContents();
  const counts = {};
  for (const text of texts) {
    const type = Object.keys(ACTIVITY_LABELS).find(
      (key) => text.slice(0, 2) === ACTIVITY_LABELS[key],
    );
    if (type) counts[type] = (counts[type] ?? 0) + 1;
  }
  return counts;
}

/** 某个材料对还没点亮的展签是否还有用。 */
function stillNeeded(type, counts, lit) {
  for (const recipe of Object.keys(COSTS)) {
    if (lit.has(WISH_OF[recipe])) continue;
    if ((COSTS[recipe][type] ?? 0) > (counts[type] ?? 0)) return true;
  }
  return false;
}

/** 这张候选牌能推进多少：越接近做完、越能一次做完，分越高。 */
function scoreCandidate(type, counts, lit) {
  let score = 0;
  for (const recipe of Object.keys(COSTS)) {
    if (lit.has(WISH_OF[recipe])) continue;
    const cost = COSTS[recipe];
    let before = 0;
    let after = 0;
    for (const [need, count] of Object.entries(cost)) {
      const have = counts[need] ?? 0;
      before += Math.max(0, count - have);
      after += Math.max(0, count - have - (need === type ? 1 : 0));
    }
    if (after < before) score += 20 - after * 3 + (after === 0 ? 40 : 0);
  }
  return score;
}

/** 优先做还没点亮展签的配方；布袋满了才做已经点亮的来腾位置。 */
async function craftBest(page, lit, handFull) {
  for (const recipe of Object.keys(COSTS)) {
    if (lit.has(WISH_OF[recipe])) continue;
    const button = page.locator(`[data-testid="craft-${recipe}"]:visible`);
    if ((await button.count()) > 0 && !(await button.isDisabled())) {
      await button.click();
      return true;
    }
  }
  if (!handFull) return false;
  const any = page.locator('[data-testid^="craft-"]:not([disabled]):visible');
  if ((await any.count()) > 0) {
    await any.first().click();
    return true;
  }
  return false;
}

/** 选一张最能推进未点亮展签的候选牌。 */
async function pickBest(page, lit) {
  const cards = candidates(page);
  const texts = await cards.allTextContents();
  const counts = await handCounts(page);
  let bestIndex = 0;
  let bestScore = -1;
  texts.forEach((text, index) => {
    const type = Object.keys(ACTIVITY_LABELS).find(
      (key) => text.slice(0, 2) === ACTIVITY_LABELS[key],
    );
    const score = type ? scoreCandidate(type, counts, lit) : 0;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });
  await cards.nth(bestIndex).click();
}

/** 满手换牌：先扔对未点亮展签没用的，再扔重复最多的。 */
async function replaceWorst(page, lit) {
  const texts = await handCards(page).allTextContents();
  const types = texts.map(
    (text) =>
      Object.keys(ACTIVITY_LABELS).find((key) => text.slice(0, 2) === ACTIVITY_LABELS[key]) ?? "",
  );
  const counts = {};
  for (const type of types) counts[type] = (counts[type] ?? 0) + 1;
  let worstIndex = 0;
  let worstScore = -Infinity;
  types.forEach((type, index) => {
    const score = (stillNeeded(type, counts, lit) ? 0 : 100) + (counts[type] ?? 0) * 10;
    if (score > worstScore) {
      worstScore = score;
      worstIndex = index;
    }
  });
  await handCards(page).nth(worstIndex).click();
}

async function choosePerk(page) {
  const panel = page.getByTestId("perk-choice");
  const spare = panel.getByTestId("perk-spare");
  if (await spare.isVisible().catch(() => false)) await spare.click();
  else await panel.locator('[data-testid^="perk-"]').first().click();
  await panel.waitFor({ state: "hidden" });
}

/**
 * 完整玩一局：开始页 → 14 轮选牌与合成 → 开张。
 * pause 为 0 时不等动画（截图用）；录屏时给每一步留出看得清的时间。
 */
async function playRun(page, { pause = 0, startWait = 0, onPerk = null, onGame = null } = {}) {
  // 不带 ?seed：这是一副正常的随机牌，界面上不会出现「测试模式」
  await page.goto(BASE);
  if (startWait) await page.waitForTimeout(startWait);
  await page.getByTestId("start-run").click();
  await page.getByTestId("day-label").waitFor();
  if (pause) await page.waitForTimeout(pause);
  if (onGame) await onGame(page);

  for (let i = 0; i < 18; i += 1) {
    await openRecipes(page);
    const lit = await litWishes(page);
    const full = (await handCards(page).count()) >= 6;
    const crafted = await craftBest(page, lit, full);
    await closeRecipes(page);
    if (crafted && pause) await page.waitForTimeout(900);

    if (await page.getByTestId("perk-choice").isVisible().catch(() => false)) {
      if (onPerk) await onPerk(page);
      await choosePerk(page);
      if (pause) await page.waitForTimeout(1200);
    }

    if ((await candidates(page).count()) === 0) break;
    await pickBest(page, lit);
    if (pause) await page.waitForTimeout(pause);
    const cancel = page.getByTestId("cancel-replace");
    if (await cancel.isVisible().catch(() => false)) {
      await replaceWorst(page, lit);
      if (pause) await page.waitForTimeout(pause);
    }
  }

  await openRecipes(page);
  await craftBest(page, await litWishes(page), true);
  await closeRecipes(page);
  if (await page.getByTestId("perk-choice").isVisible().catch(() => false)) {
    await choosePerk(page);
  }

  await page.getByTestId("finish-run").click();
  await page.getByRole("heading", { level: 1, name: "夏天来过的小证据" }).waitFor();
  await page.waitForTimeout(1200);

  const lit = await litWishes(page);
  const exhibits = await page.locator('[aria-label="展品"] li').count();
  return { lit: lit.size, exhibits };
}

/** 结算页从头到尾看一遍：展品 → 挑战卡 → 纪念卡 → 手账成长 → 图鉴 → 差一点 → 再来一局。 */
async function endingTour(page, { pause = 0, keepsakePath = null } = {}) {
  for (const id of [
    "challenge-section",
    "keepsake-section",
    "journal-gain",
    "collection",
    "ending-near-miss",
  ]) {
    const target = page.getByTestId(id);
    if (!(await target.isVisible().catch(() => false))) continue;
    await target.scrollIntoViewIfNeeded();
    if (pause) await page.waitForTimeout(pause);
  }

  if (keepsakePath) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("keepsake-save").click(),
    ]);
    await download.saveAs(keepsakePath);
    if (pause) await page.waitForTimeout(pause);
  }

  await page.getByTestId("challenge-section").scrollIntoViewIfNeeded();
  await page.getByTestId("challenge-copy").click();
  if (pause) await page.waitForTimeout(pause);

  await page.getByTestId("restart-run").scrollIntoViewIfNeeded();
  if (pause) await page.waitForTimeout(pause);
  await page.getByTestId("restart-run").click();
  await page.getByTestId("day-label").waitFor();
  if (pause) await page.waitForTimeout(pause);
}

async function shoot(browser) {
  await mkdir(DELIVERY, { recursive: true });
  const shot = (name) => path.join(DELIVERY, `shot-${name}.png`);

  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await desktop.newPage();
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("1-start"), fullPage: true });

  let perkShot = false;
  const result = await playRun(page, {
    pause: 0,
    onGame: async (target) => {
      await target.waitForTimeout(400);
      await target.screenshot({ path: shot("2-game"), fullPage: true });
    },
    onPerk: async (target) => {
      if (perkShot) return;
      perkShot = true;
      await target.getByTestId("perk-choice").scrollIntoViewIfNeeded();
      await target.waitForTimeout(300);
      await target.screenshot({ path: shot("3-perk"), fullPage: true });
    },
  });
  console.log(`截图那一局：展签 ${result.lit}/3，展品 ${result.exhibits} 件`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot("4-ending"), fullPage: true });
  await endingTour(page, { pause: 0, keepsakePath: shot("5-keepsake") });
  await desktop.close();

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const phone = await mobile.newPage();
  await phone.goto(BASE);
  await phone.getByTestId("start-run").click();
  await phone.getByTestId("day-label").waitFor();
  await phone.waitForTimeout(400);
  await phone.screenshot({ path: shot("6-mobile-game"), fullPage: true });
  await mobile.close();

  console.log("截图已写入 assets/delivery/shot-*.png");
}

/** 录到三种展签全亮的一局为止；没打出来就重录，最多五次。 */
async function recordVideo(browser) {
  await mkdir(VIDEO_DIR, { recursive: true });
  let good = null;
  for (let attempt = 1; attempt <= 8 && !good; attempt += 1) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: VIDEO_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const result = await playRun(page, { pause: 650, startWait: 2500 });
    await endingTour(page, { pause: 1500 });
    const file = await page.video().path();
    await context.close();
    console.log(`录屏第 ${attempt} 次：展签 ${result.lit}/3，展品 ${result.exhibits} 件`);
    if (result.lit >= 3 && result.exhibits >= 3) good = file;
    else await rm(file, { force: true });
  }
  if (!good) throw new Error("八次都没打出三种展签全亮，录屏需要人工挑一局");
  execFileSync(
    FFMPEG,
    [
      "-y",
      "-i",
      good,
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-an",
      OUT_VIDEO,
    ],
    { stdio: "ignore" },
  );
  console.log(`录屏已转换：${path.relative(ROOT, OUT_VIDEO)}`);
}

const server = await ensureServer();
const browser = await chromium.launch();
try {
  await shoot(browser);
  await recordVideo(browser);
} finally {
  await browser.close();
  if (server) server.kill();
}
const leftovers = (await readdir(VIDEO_DIR).catch(() => [])).filter((f) => f.endsWith(".webm"));
for (const file of leftovers) await rm(path.join(VIDEO_DIR, file), { force: true });
console.log("完成：截图 + 录屏都在 assets/delivery/");
