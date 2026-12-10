# Summer 项目协作约定

## 项目身份

本目录是《大鹅的奇怪暑假》的独立 Web 游戏仓库。产品名是「大鹅的奇怪暑假」。Git 仓库名和包名都是 `summer_goose`；新建仓库名用下划线，不用连字符。父目录 AGENTS.md 中 Gradus 的产品身份、认证、数据库与 Eazo 架构描述不适用于此项目；通用编码、服务端 AI 与检查约定继续遵循。

## 当前授权与范围

- 当前阶段（2026-12-06）：M1 闭环 + 营销功能批次 + 成长与传播批次已完成并通过本地验证（Vitest 195、`tsc -b`、ESLint、`vite build`、Playwright 49 条通过 1 跳过；存档 schema v3 带 v1→v2→v3 迁移）。五张展品图与主角卡（assets/delivery/aman-protagonist-card.png）均已接入。
- 2026-12-07 新增抖音小游戏工程 `minigame/`：复用 `src/game` 纯逻辑，Canvas 界面；构建用 `bun run build:minigame`。**2026-12-08 已配置 AppID `ttf5d7836a6ba7859602`；2026-12-10 已接入侧边栏复访（`tt.navigateToScene`）并上传测试版 0.1.0（<https://t.zijieimg.com/i4NgUfR6/>）。正式上架仍需在后台补类目、资质与提审。**
- 2026-12-06 新增：局内成长「小本领」、跨局成长「暑假手账」（localStorage 键 `summer.journal.v1`，独立于对局存档）、结算页纪念卡 PNG 本地导出。实现与验证记录见 docs/implementation-plan.md 与 docs/marketing-features.md。
- 已参加 [TRAE × 抖音小游戏创作小赛](https://forum.trae.cn/t/topic/605402)：2026-12-10 帖子已发布 <https://forum.trae.cn/t/topic/611266>（带「抖音小游戏小赛」标签），提交材料见 docs/submission-2026-12-06.md、可粘贴版见 docs/post-ready-2026-12-10.md。**软著与上架不是参赛门槛**，只影响抖音小游戏正式上线；活动二「vibecoding 小游戏大赏」需另发一条 60 秒抖音试玩视频，尚未做。
- 2026-10-25 14:59 已在 1024 赛事站正式提交游戏赛道作品：序号 464、版本 V1、状态「待审核」。提交材料与话术见 docs/submission-2026-10-25.md。小红书发布稿存于创作平台草稿箱，待人工点发布。
- 2026-10-24 已授权并完成：Vercel 项目 `summer_goose`，生产地址 https://summergoose.vercel.app/ 。这是静态模板站，没有 Edge Function。继续向这个项目部署静态前端不需要再授权。
- 2026-12-10 仓库迁到 <https://github.com/huang-yi-dae/summer_goose>（origin 已切换并推送；旧的 melondy101 仓库保留不动）。`.claude/`、`.agents/`、`skills-lock.json` 已加入 .gitignore。
- 仍需单独授权：新建站点、更换托管平台、创建后端资源、配置运行时密钥。不要覆盖账号里的其他 Vercel 项目，不要手写 Qoder 站点描述文件。
- M2 运行时 AI 依赖合法模型提供方与服务端密钥；未确认前只交付模板玩法，不得宣称真实 AI 已接入。
- 实现依据：docs/mvp-design.md；执行顺序：docs/implementation-plan.md。五件展品图只按仓库根目录 prompt.md 生成。
- 按普通 Web 游戏设计。钱包、区块链与代币不在本次范围内。
- 不依赖 UrhoX、Lua、Maker 引擎、Maker 运行时或项目专属积分。
- 不修改、重绑定或覆盖《若夕的归来》等其他项目。

## 实现规则

- TypeScript + React + Vite 静态前端，Tailwind CSS + shadcn/ui；不引入 Next.js、SSR 或常驻 Node 服务。单文件单组件，组件和模块保持小而清晰；优先使用 Bun。
- 当前公开站点是上面的 Vercel 静态站。运行时函数仍按 Qoder Edge 方案设计，未实现前不新增第二套函数入口。Edge 函数须自包含，不假定平台安装依赖、解析前端路径别名或运行 Node 服务。
- 不手写 Qoder 站点描述文件，不覆盖其他项目绑定。
- 固定规则决定选牌、合成、愿望、结算；AI 仅生成纪念物故事与结尾信。
- AI 只在服务端调用（同源 /functions/v1/app 的 action 分发）；前端不得持有服务密钥。密钥只通过应用 Secrets 配置，不进入 VITE_ 变量、源码、构建产物或工具参数。
- 不读取或上传用户知识库原文、私人日记、其他项目凭据；发给模型的只有本局虚构游戏事实。
- 不将当前 AI 客户端的订阅、Maker 项目积分或其他产品额度视为可公开调用的模型 API。
- AI 失败时保留完整玩法和模板文案；不能用模板冒充真实 AI 验收。
- 合成和选牌必须原子处理，异步旧响应不能写入重开的新局。
- 阿满只用已有的 assets/concepts/aman-c-simple-v1.png，不重画。五件展品按 prompt.md 生成；通过验收的文件名必须是 assets/concepts/ 下的 exhibit-tool.png、exhibit-training.png、exhibit-essay.png、exhibit-demo.png、exhibit-evening.png。色块占位不能进入提交版本。主角卡第三栏必须是游戏运行画面。
- 为手牌上限、重复卡消耗、末回合、存档恢复、AI 降级写有效测试；不为纯文档或装饰性改动编写测试。
- 成长类改动的硬约束：小本领与手账只增加选项、不新增惩罚；手账坏掉一律当空手账，绝不阻断游戏；规则改动只落在 `src/game` 纯 reducer 内，保持种子可复现；存档升级必须带迁移链并保留损坏兜底。
- 平衡结论以 `bun scripts/simulate.ts` 的实际输出为准，不预先宣称「随机平衡已通过」。
- 实现后依次执行：`bun run test`（Vitest）、`bun run lint`、`bun run build`、`bunx playwright test`（真实浏览器）；静态断言不替代试玩。类型检查用 `bunx tsc -b --noEmit`。
- 开发测试种子：URL 加 `?seed=<值>` 可使整局候选可复现，界面会标注「测试模式」。只能用来看特定路径，不能当作随机平衡已通过的证据。

## 1024 超能 Coding 周末｜游戏赛道约束（必须遵守）

本仓库以游戏作品参加 WaytoAGI 1024 超能 Coding 周末游戏赛道（2026-10-24~25）。完整要求见 docs/1024-coding-weekend-game-track.md，以下为不可违反的硬约束：

- 作品必须是浏览器或手机能直接玩的网页小游戏，从开始到重开能完整玩一局（开始、挑战、结算、再来一局）。
- 角色和道具必须用 AI 生成（一句话、草图或照片为起点）；游戏本体用 AI 编程工具实现；工具不限。
- 操作提示必须放进游戏里；交付时另附 1 张主角卡（一句话或草图、生成的角色、游戏里的样子）。
- 评审标准即验收标准：一看就会玩、能完整玩一局、主角有记忆点、玩完还想再来一局。
- 使用开源代码、模板或已有项目时，作品介绍必须注明来源和本次新增内容。
- 关键节点：10/25 15:00 封板停止开发，16:00 作品提交截止；逾期不参与评审。
- 若领取 OpenDev 算力（每人 300 美元，共 900 份），须先锁定游戏赛道并写一句话选题，锁定后不可更换赛道；额度 10/25 19:00 回收。
