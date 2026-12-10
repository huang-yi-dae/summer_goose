# 营销功能说明（2026-10-25 新增）

本次在 M1 可玩闭环之上，按 1024 游戏赛道四个评审维度（一看就会玩 / 能完整玩一局 / 主角有记忆点 / 玩完还想再来一局）补了一批「看得见、可传播」的功能。全部为纯前端实现，无新增运行时依赖、无后端。

## 功能清单

### 1. 音效与阿满的「嘎」（主角有记忆点）
- `src/game/sfx.ts`：Web Audio 即时合成 10 种音效（选牌、合成、盖章、满袋、弃牌、末日下午、出场嘎、低落嘎、通关铃、柔和铃），零音频文件。
- 阿满的签名「嘎」在四个节点复现：开始暑假、重开新局、集齐三种展签、零展品结算。
- 右上角常驻静音开关（`sound-toggle`），偏好存 `summer.sound.v1`，默认开启；首次点按后出声（浏览器自动播放策略）。
- 触发逻辑在纯函数 `planSfx(prev, next)` 中，配 16 条单元测试。

### 2. 同一副牌挑战（玩完还想再来一局 + 传播）
- 每局自动生成 8 位种子（`GameState.runSeed`），候选牌只由 `(runSeed, runId, turn)` 决定，与玩家选择无关——同一链接所有人拿到的 14 轮候选完全一致。
- 结算页「同一副牌，换你来捡」卡片：展示种子码 + 一键复制挑战链接（`?seed=<种子>`）。
- 好友打开链接即进入同一副牌（链接种子优先于本地存档）；「再过一个暑假」会派生全新种子换一副新牌，且两位同起点的玩家重开后仍拿同一副。
- 存档 schema v1→v2 迁移链（`save.ts` 的 `MIGRATIONS`）：旧存档自动升级，补空种子表示「可续玩、不可分享」。

### 3. 展品图鉴（玩完还想再来一局）
- 结算页新增五件展品的收集进度（`本局展品 X 件`），未做过的灰显，重复合成计件数。
- 附「下一局可以试试《…》」预告句（只差一件时点名那件），作为再开一局的钩子。
- 2026-12-06 起文案只谈本局与下一局，不再承诺跨局的「下个暑假」收集。

### 4. PWA「把大鹅装进口袋」（完成度 + 传播）
- `assets/manifest.webmanifest` + `assets/sw.js`：可添加到主屏幕，桌面出现大鹅图标；断网可完整玩一局。
- 图标由 `scripts/gen_icons.mjs` 从 `aman-c-simple-v1.png` 纯缩放生成（192/512/maskable/180），不重画形象。
- Service Worker 策略：页面网络优先（部署后不读旧版），带哈希的构建产物缓存优先。

### 5. 开始页主角卡与结算演出（主角有记忆点）
- 开始页顶部直接亮出阿满原图与「主角：阿满」说明（`hero-goose`）。
- 结算页展品逐个入场动画（60ms 错开，`prefers-reduced-motion` 时自动关闭）。
- 手牌/候选牌 hover 抬升、按下回弹的轻量手感。

### 6. 移动端与兜底（完成度与可用性）
- `viewport-fit=cover` + `env(safe-area-inset-*)` + `touch-action: manipulation`：刘海屏不被遮、无双击缩放延迟。
- 全局 `ErrorBoundary`：任何渲染异常落到「阿满摔了一跤」，点「拍拍土，继续」带存档刷新恢复。

### 7. 玩法可读性：配方缺口前置（2026-12-06）

- 新增 `src/game/gaps.ts` 纯函数：`recipeGap`、`candidateGap`、`gapLabel`、`candidateGapLabel`。只做展示计算，不改变 reducer、候选、合成、展签或存档。
- 候选卡显示「离《基础名》还差 N 张材料」或「选它就能做《基础名》」；配方行显示展签标签和「还差 N 张」。
- 开始页只保留三步玩法，材料冲突例子折叠到「进阶技巧：材料会打架」，默认收起。
- 验证：Vitest 123（新增 9 条 gaps 单测）、`tsc -b`、ESLint 0 错误（1 条既有 button.tsx 警告）、`vite build`、Playwright 34（新增 1 条可读性用例 × 2 端）；存档 schema v2 不变，无迁移。
- 评审依据：[TRAE × 抖音小游戏创作小赛](https://forum.trae.cn/t/topic/605402) 的「玩法体验 / 完成度」维度。本批次只改善可读性，不改变治愈基调与规则；抖音小游戏移植已在 2026-12-07 完成，见 docs/submission-2026-12-06.md 第八节。

### 8. 重玩钩子：差一点与同一副牌再试（2026-12-06）

- 新增 `nearMissRecipes(state)`（`src/game/gaps.ts`）：结算时列出本局未制作、靠剩余手牌只差 1–2 张的配方，按缺口排序，显示为「本局差一点：还差 N 张…」。纯推导，不改变任何判定。
- 新增 reducer 动作 `RESTART_SAME_SEED`：保留 runSeed 与 runId，重置整局并重抽第 1 轮候选；空种子的旧存档为 no-op。结算页在种子非空时显示「同一副牌，再试一次」。
- 图鉴口径由「展品图鉴 X/5」「下个暑假」改为「本局展品 X 件」「下一局可以试试《…》」，只承诺下一局，不做跨局收集承诺。
- 验证：Vitest 129（新增 4 条 nearMiss、2 条同种子重开）、`tsc -b`、ESLint 0 错误（1 条既有警告）、`vite build`、Playwright 35（新增同种子重开与「差一点」断言 × 2 端）；存档 schema v2 不变，无迁移。
- 来源同上；规则改动只落在 `src/game` 纯 reducer，种子可复现，无新增惩罚或经营系统。

### 9. 时令金章：给节奏加一层轻钩子（2026-12-06）

- 新增 `src/game/golden.ts`：`GOLDEN_WINDOWS`、`isGoldenTurn`、`isGoldenSouvenir`、`goldenStamps`、`goldenNow`。纯推导，不写入 reducer 状态，不改主三展签与结算。
- 时令窗口：小小创造第 0–7 次选牌、身体出过门第 4–11、日子有回声第 8–14（含最后整理）。游戏内显示「时令：今天适合…」，展签行显示「时令章 X/3」，结算页在窗口内做成的展品上标「时令」小徽章。
- 设计边界：没有惩罚、没有额外奖励或资源，只把「什么时候做哪件」变成可见信息；主三展签仍是唯一胜负口径。
- 验证：Vitest 135（新增 6 条 golden 单测）、`tsc -b`、ESLint 0 错误（1 条既有警告）、`vite build`、Playwright 36（新增游戏内「时令」行与结算时令章断言）；存档 schema v2 不变。
- 来源同上。

### 10. 小本领：局内成长（2026-12-06）

- 新增 `src/game/perks.ts` 与 `src/game/perks.test.ts`；`GameState` 增 `perks`、`perkPool`、`perkChoice`；新增 `CHOOSE_PERK`、`REROLL` 动作，`REPLACE_CARD` 增 `spare` 选项。
- 点亮新展签时从本局本领池给最多 3 个未学会的选项，必须先选才能继续选牌或合成；最后整理阶段不再给。
- 五项本领：多看一眼（候选 3→4）、大口袋（布袋 6→7）、备用口袋（满手换牌不花时间，每局 2 次）、再翻一次（候选重发，每局 2 次）、晚霞加时（选牌 14→16）。只增加选项，不新增惩罚。
- 存档 schema 升 v3，带 v2→v3 迁移；小本领字段坏掉按「没学会」处理，不判存档损坏。
- 验证：Vitest 164、`tsc -b`、ESLint 0 错误、`vite build`、Playwright 41 通过 1 跳过（新增 3 条小本领用例 × 2 端）。
- 来源：[TRAE × 抖音小游戏创作小赛](https://forum.trae.cn/t/topic/605402) 的玩法体验维度；规则改动只落在 `src/game` 纯 reducer，种子可复现。

### 11. 暑假手账：跨局成长（2026-12-06）

- 新增 `src/game/journal.ts` 与 19 条单测；localStorage 键 `summer.journal.v1`，独立于对局存档，读不懂一律当空手账，绝不阻断游戏。
- 记什么：开张局数、累计展品件数、五件展品各自件数、三展签全亮局数、时令章局数、单局最多展品、最近记下的那一局；进入结算时按本局唯一键幂等记一次，刷新结算页不会记两次。
- 等级只看累计展品件数，10 级 10 个称号；Lv.3 解锁「再翻一次」，Lv.5 解锁「晚霞加时」。重开时本领池跟着当前等级走。
- 界面：开始页「暑假手账」卡（等级、称号、进度条、五件展品、这个等级能学会什么）；结算页「本局成长」（本局添了几件、第一次做出的展品、升级与新解锁提示）。
- 挑战链接新增 `lv` 参数（`buildChallengeUrl`），朋友打开同一副牌时本领池也相同；`?lv=` 只认 1–10 的整数。
- 验证：Vitest 186、`tsc -b`、ESLint 0 错误、`vite build`、Playwright 44 通过 1 跳过（新增 3 条手账用例 × 2 端）。（这是本批次当时的数字；当前全量为 Vitest 195、Playwright 49。）
- 来源：同上。

### 12. 纪念卡：结算页一键导出（2026-12-06）

- 新增 `src/game/keepsake.ts`（纯推导 `keepsakeSummary` + Canvas 绘制 `renderKeepsake`）与 `src/components/game/KeepsakeCard.tsx`；9 条单测覆盖文案与版式数据。
- 1080×1350 竖版 PNG：阿满、展览名、件数与展签、三种展签、桌上的展品（去重计数）、阿满开张那句话、手账等级与挑战码。展品占满两行时不再画台词块。
- 全部本地绘制，不上传、不调用模型；画布不可用时只给一句提示，不影响继续玩。
- 验证：e2e 断言真实下载文件的 PNG 文件头与 IHDR 宽高（1080×1350）。
- 来源：同上；导出逻辑不依赖运行时 AI，与第 5.3 节「本地绘制、不上传」一致。

## 对应提交 / 作品介绍的注明文案（模板）

> 本作玩法、代码与美术均为本次创作：角色与展品图由 AI 按仓库内 prompt.md 生成（见 assets/concepts/ 的 *.prompt.txt）；未引入第三方游戏模板或开源代码，运行时依赖仅 React/Vite/Tailwind/Radix/lucide 等基础库。PWA 图标由主角原图脚本缩放生成。

## 验证

- 单元测试：`bun run test`（含音效触发、图鉴、挑战链接、种子复现、存档迁移、小本领、手账、纪念卡）。
- 端到端：`bunx playwright test`（e2e/marketing.spec.ts：挑战链接好友复现、图鉴计数、纪念卡导出、音效开关持久化、manifest/SW/图标可达性、viewport 声明；e2e/game.spec.ts：完整一局、小本领、暑假手账、损坏存档、可读性、布局）。
- 平衡模拟：`bun scripts/simulate.ts 300`（三种打法 × 300 局，见 docs/implementation-plan.md 的 2026-12-06 记录）。
- 参赛素材：`node scripts/record_submission.mjs` 产出 `assets/delivery/shot-*.png` 与 `assets/delivery/demo-2026-12.mp4`。
- 图标再生成：`bun scripts/gen_icons.mjs`；图标校验：`bun scripts/verify_icons.mjs assets/icons/*.png`。
