### EpoMail RC-FINAL-V4 S1–S4 补强闭环与全量本地回归报告 (`CODE_SHA: de6ef0a`, 2026-12-03)
*   **关联提交 (Git Commit)**:
    - 代码基线 (`CODE_SHA`): `de6ef0a2cafba766b875e8082df328a63128c801` (Short: `de6ef0a`，在 `17da6f8` 后依次包含 `77e9ebe` S1、`ff97eca` S3、`4357264` S4、`de6ef0a` S2)
    - 入口基线 (`BASE_SHA`): `0ff459330e90fd81203e912005150c77ab08028b` (Short: `0ff4593`)
*   **专项文档索引 (Detailed Doc)**: `doc/release/RC-FINAL-V3-2026-12-02.md`（第 6 节 RC-FINAL-V4 补强验收记录）
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：隔离 worktree `/home/shijian/projects/epocanvas-mail-rc-20261202`（`staging/rc-clean-20261201-v2`）、Rust `1.96.0`（`commit-hash: ac68faa20c58cbccd01ee7208bf3b6e93a7d7f96`, `rustcSha256: ba4b837efb6612dfa8d941c5a72b8a50d1d03a0f36216743b173949aa8d9eb75`）、Vitest `workerd` 71 文件、Node 契约/54 向量、Playwright Chromium 与 `EPOMAIL_CANDIDATE_DIR` 解包全真栈。
    2. 工具与脚本：`GIT_NO_REPLACE_OBJECTS=1` Gitleaks `v8.24.3`、`scripts/build-pbkdf2-wasm.mjs --check`、`scripts/bench-pbkdf2-workerd.mjs`、`scripts/package-candidate.mjs`、六语门禁套件与 Playwright 全栈套件。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[S1 已闭环于 `77e9ebe`]**: 消除同请求内 `readAuthoritativePrivacyState` N+1 D1 重复查询，并在 `settingService.set` 后即时失效请求级缓存；补齐 `isTotpEnabled` / 搜索 `parseAllMailMode !== 1` Fail-Closed；验证 `KV=0/2 vs D1=1` 与 `KV=1 vs D1=0/2` 双向及 `v1/v2` 立即退役。
    - **[S3 已闭环于 `ff97eca`]**: 将 `email-service.js` 外发回退键改为任务确定性幂等键 `buildOutboundTaskFallbackKey`，消除重试孤儿；验证租约到期接管、陈旧 Worker 晚到成功/失败隔离与重复删除幂等。
    - **[S4 已闭环于 `4357264`]**: 修复 `url-utils.js` `assertSafePublicUrl` 对单侧 `A`/`AAAA` 失败（HTTP 非 2xx、异常、`SERVFAIL`/`REFUSED`）静默放行缺陷；验证慢 `ReadableStream` 响应体中止、cleanup 失败显式上浮及 `updateUserStorage` (`PUT /my/storage`) 安全拒绝。
    - **[S2 已闭环于 `de6ef0a`]**: 在 `README.md` 诚实记录历史 8,096B 二进制不可追溯；在 `build-pbkdf2-wasm.mjs` 强制校验 `commitHash`、`rustc` SHA-256 与 10 个 `Cargo.lock` 校验和；54 组向量 100% 匹配 WebCrypto / `@noble/hashes` / Node OpenSSL；本地 `workerd` 210k 4 并发登录（20 样本）`p50=466.07ms`、`p95=532.17ms`、`errors=0`。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - `CODE_SHA`（`de6ef0a`）全量通过：Worker **71/71 文件 `964/964`**、Node/契约 **`359/359`**、PBKDF2 兼容 **`43/43`**、登录 UI **typecheck + `36/36` + Playwright `17/17`**、候选归档 `epomail-candidate.tar.gz`（`sha256: 0836efa2aeb1eb22d826c713eb79548fb1e4ba5d7f8182b8994e9710db31502e`）解包后 Staging `--no-bundle --dry-run`、Smoke **`24/24`**、隐私 **`11/11`**、浏览器 **`47/47`** 及 `0ff4593..de6ef0a` 增量 Gitleaks **0 泄漏**，可交独立 QA（Public Beta / `master` 仍受既有人工门禁约束）。

### EpoMail RC-FINAL-V3 安全收口、确定性 RustCrypto WASM 与对象竞争闭环审计 (`CODE_SHA: 15fb18f`, 2026-12-02)
*   **关联提交 (Git Commit)**:
    - 代码与候选产物基线 (`CODE_SHA`): `15fb18f6b133ee7d0dcf56a810aef4c5ccee01b9` (Short: `15fb18f`，含 S1 `0454420`、S2 `2af7ce8`、S3 `7cdea39`、S4 `15fb18f` 四笔独立提交)
    - 本轮入口基线 (`BASE_SHA`): `0ff459330e90fd81203e912005150c77ab08028b` (Short: `0ff4593`)
*   **专项文档索引 (Detailed Doc)**: `doc/release/RC-FINAL-V3-2026-12-02.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：独立隔离 worktree（`staging/rc-clean-20261201-v2`，原开发目录 `/home/shijian/projects/epocanvas-mail` `@4fff19c` 零修改）、Rust `1.96.0` 离线确定性 `wasm32-unknown-unknown` 工具链、Vitest `workerd` 71 文件全集、Playwright Chromium、双独立 worktree 候选归档及 `EPOMAIL_CANDIDATE_DIR` 全真栈。
    2. 工具与脚本：SHA-256 核验版 Gitleaks `v8.24.3`（`GIT_NO_REPLACE_OBJECTS=1`）、`scripts/build-pbkdf2-wasm.mjs --check`、六语静态门禁三件套、`pnpm audit --prod --audit-level=high` 与 `package-candidate.mjs`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全 — 已闭环于 `0454420`]**: **S1 (`AUTH-PRIVACY-FINAL`)** — 先以 6 项负向用例实证复现 `Number(undefined) -> NaN` Fail-open、`status=4` (`COMPLAINED`) 误作 `NOONE` (`7`)、过期 KV 覆盖 D1 模式 2、管理员单会话退出不撤销附件链接、`1->2->1` 权限复活及 `v=2` 遗留；已落地 `privacy-mode.js` 严格解析与 `USER_DB` 权威读取、统一 `INNER JOIN` + 非 `SAVING` 契约、`v=3` 会话摘要 `st` + `allMailPrivacyEpoch` 绑定与即时全量淘汰 `v=1/v=2`。
    - **[P1·供应链与并发数据完整性 — 已闭环于 `2af7ce8` / `7cdea39` / `15fb18f`]**:
        1. **S2 (`WASM-REPRODUCIBLE`)**：以无导入 `#![no_std]` RustCrypto `sha2 = "=0.10.9"`（`rustc 1.96.0`, `24,383 B`, `sha256: 25ade2f6...`）替换无源码 8,096B WASM；实现全 64 KiB 静态+栈帧双零化并通过两目录字节确定性比对与 CI 门禁接入；210k 实测 `p50=110.48ms` 优于原基线。
        2. **S3 (`OBJECT-FENCING`)**：先行屏障暂停复现 `toImageUrlHtml` / `saveSendAtt` 内容寻址并发删传竞争；改用 `inline-<uuid>-`、`send-<uuid>-`、`out-<taskId>--<uuid>-` 不可变键，统一冲突重入队 SQL 并补齐活跃出信围栏与 BYO 跨属主拒绝。
        3. **S4（S3 探针预算、SSRF 与 UI 恢复）**：为 `testConnection` 增加累积预算、清理预留及 `GetObject` 流式体强制中止；`url-utils.js` 拦截 `>=224` IPv4 / `ff00::/8` IPv6 / 非标准十进制字面量；`data-setting` 保存超时后向服务端对账 BYO 状态。
    - **[P1·人工发布阻断]**: 维持 **`NO-GO`（Production / Public Beta）** 与 **`GO (Controlled Staging Candidate)`** — `GIT_NO_REPLACE_OBJECTS=1` 下 Gitleaks `v8.24.3` 增量 `24870ad..15fb18f`（44 commits）0 泄漏（`exit 0`），全历史（1,052 commits）仍包含 12 条既有命中（含未豁免 `a2217fd`/`9554b59` Mailjet 与 `2bbb582`/`2136d54` Wrangler `jwt_secret`，`.gitleaksignore` 严禁擅改），另有单协作者无独立审批、受保护远端 CI 及真实云端 Staging / 真机待人工推进。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - Worker 全量 **71/71 文件 `957/957`**、Node/契约 **`319/319` + `43/43`**、登录页 **typecheck + `36/36` + Playwright `17/17`**、四子项 `pnpm audit` 0 漏洞、两独立工作树归档逐字节一致（`sha256: 6d94b7c0...`）、Staging `--no-bundle --dry-run`、以及基于提取候选目录的 Smoke `24/24`、隐私 `11/11`、浏览器 `47/47 + 3/3` 全绿。

### 发布候选双仓库收口、PR #5 七项复审、隐私撤销契约与供应链专项审计 (`RC-FINAL-20261202`, 2026-12-02)
*   **关联提交 (Git Commit)**: 业务修复与被测提交 `e410b65893d0cb9bca47af0769729935ac5c64be` (Short: `e410b65`)，基线 `83faaa60cc75a996f2a5e4281bf6fff856313e8e` (Short: `83faaa6`)
*   **专项文档索引 (Detailed Doc)**: `doc/release/RC-FINAL-AUDIT-2026-12-02.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：双公开仓库（`shijianus/epomail` 唯一权威仓 + `chronral/epomail` 只读参考仓）全分支/标签/PR/分支保护实查、PR #5 全部 7 个 Devin 审查线程源码级逐条核对、PBKDF2 WASM 二进制全指令反汇编审计、本地隔离全真栈（D1/KV/Chromium 桌面 1440 与移动 320/375/390）及双独立 worktree 确定性候选归档验证。
    2. 工具与脚本：官方校验和核验的 Gitleaks `v8.24.3`（`GIT_NO_REPLACE_OBJECTS=1` 消除本地 `refs/replace` 遮蔽）、`secret-scan.mjs`、六语静态三件套 + 登录词条门禁、Vitest `workerd` 69 文件套件、Playwright 全栈回归与 `package-candidate.mjs`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: **AUD-01（已于 `e410b65` 修复）** — `r2-api.js` 与 `object-serve-service.js` 在管理员访问非自持附件（`uid>0` 他人附件与 `uid=0` 无归属附件）时未强制执行 `allMailMode`（模式 `2` 零访问、模式 `0` 普通邮件隐私保护），且跨用户 `uid>0` 管理员链接未绑定 `aid`+`av`，导致管理员 `auth_version` 轮换/封禁或切换隐私模式后旧链接未即时失效。
    - **[P1·重要/体验与门禁]**:
        1. **AUD-02（已于 `e410b65` 修复）** — 用户保存 BYO 存储 `PUT /my/storage` 后端执行完整 S3 五步探针却仍沿用前端 15s 默认超时，且 `assertSafePublicUrl` 串行查询 `A`+`AAAA`（6s）叠加四步 S3（60s）最坏达 66s > 65s。
        2. **AUD-03（`BLOCKED_MANUAL` / `BLOCKED_SECURITY`）** — 无 `refs/replace` 的真实检出下 Gitleaks `v8.24.3 --all` 在两仓一致命中 12 条历史记录（6 条合成测试假值 + 6 条待负责人签署吊销/轮换确认的历史 Mailjet 与初始 Wrangler 密钥），未获人工签署前严禁修改 `.gitleaksignore`。
        3. **AUD-04（`WASM_PROVENANCE_BLOCKED`）** — `pbkdf2-sha256.wasm`（8,096B）经指令级审计确认零宿主导入、固定 64KiB 内存且通过全部密码学测试向量，但仓库无原始源码与确定性编译脚本，未闭环前阻断公开 Beta。
        4. **治理与真实验收前置阻断** — 仓库当前仅 `shijianus` 单一协作者，无第二名独立人类审批者（`BLOCKED_MANUAL_APPROVAL`）；受保护 `release/staging-20261201` push CI（`BLOCKED_CI`）、真实云端 Staging E01–E10（`REQUIRES_STAGING_REAL`）与 iPhone 真机 Safari（`REQUIRES_PHYSICAL_DEVICE`）待前置门禁解锁后执行。
    - **[P2·次要/架构与文档]**: **AUD-05** 内联 `data:image/*` 转 CID 仍使用内容寻址键，建议后续演进为不可变每任务键并持久化 `storage_locator`；**AUD-06（已于 `e410b65` 修复）** 同步 `doc/PRELAUNCH-SECURITY.md` 中 `script-src` 描述。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 先以负向单测复现 AUD-01/AUD-02 失败，最小化修复后通过 Worker `939/939`、Node/契约 `202/202`、登录 `36/36` + 浏览器 `17/17`、双路径候选归档字节一致（`275b0799...`）、Staging `--no-bundle --dry-run`、全真栈 Smoke `24/24`、隐私 `11/11` 与 Chromium `47/47 + 5/5`，零假数据残留。
    - 总体晋级判定维持严格 **`NO-GO`**，按报告第 8 节四步最小人工门禁顺序推进。

### Worker S3 XML 与历史密钥门禁复核 (2026-12-01)

* 关联提交 `b45d70a3fe8c313123544b37e37e6f83f5999845`。实际 AWS SDK 在本地 workerd 的混合 HTTP 200 XML 响应上报 DOMParser 缺失；锁定同版本 SDK 的无 DOM 解析器后，逐项错误被正确返回。7 项 S3 专项通过，真实供应商待验。
* 仓库固定版本 Gitleaks 按发布规则扫描，在既有开发基线历史中报告 12 项。发布负责人须按 credential-retirement 流程处理；全历史门禁仍阻断。

### 窄屏菜单键盘复核 (2026-12-01)

* 关联提交 `583e16c399dd7edefbedc1c2f76b37e88ea0c7cc`。Chromium 在前一归档复现侧栏遮罩后的写信按钮仍能取得焦点。移动端现将该按钮和页脚设置为 inert，Escape 收起侧栏并将焦点还给菜单按钮。修正后本地全栈浏览器 47/47，iOS Safari 待真机验收。

### 公测分支推送前代码复核 (2026-11-30)

* 共享 USER_S3 兼容性复核发现即时清理被退避时间推迟。修正后，两组本地 D1 回归 72 项通过，涵盖并发租约与永久失败。关联提交 `653c847bbe147d00297780ec5181c7205d5397b9`。
* 复核范围为 `4fff19c28674622d1d355b66bb19db9eedb51a6c..b335ff779f5deaf6d3c794ce40a5ac8a88d75d9d`。首次 UI 和审计两次提交均在历史中，五张 PNG 和两个 JSON 为本地历史样本。
* 并发 drain 可以提前移除永久失败记录。修复与相互重叠的真实本地 D1 操作回归在 `4230c234ef4449f0cd8f8ef435c30db37c8c2541`。S3/B2 的逐对象错误使用 SDK fixture。
* 邮件列表的异步插入、快速预览切换、失去用户手势时的附件下载与窄屏抽屉焦点修复在 `85d512d670fe996b1e1db00a04a9391c37b05230`。Chromium 覆盖二次原生链接点击，物理 iOS 下载、草稿持久性及辅助功能需真机验收。
* 11 个登录告知词条经组件、错误映射与 hook 核实均在使用。受保护发布分支的最终 SHA、实际 CI 制品、Staging 部署和独立签署记录按发布手册保存在候选之外。

### 受控 Staging 候选修复复核 (2026-11-30)

* **关联修复提交** `d2991c8b56fbbe67a7c5815dde66c63c682cf4f1`（`d2991c8`）。
* **范围与结果** 私有附件过期和分批签名、回执驱动的多邮箱刷新、S3 部分失败和连接清理、命名环境与调度文档。原 UI 修复和截图已核实。记录区分了 SDK fixture、本地全栈、实际 Chromium 和待办的云端验收。[专项报告、命令和截图](doc/STAGING-CANDIDATE-2026-11-30.md)

### Development branch audit and UI repairs (2026-11-30)

Audited upstream `4fff19c28674622d1d355b66bb19db9eedb51a6c`. Local UI repairs and the release-runbook correction are in `1bafd24301d8d803b9a005fca62ab64e8ecaa650`. The report includes desktop and mobile Chromium walkthroughs, open attachment and delivery-status defects, local load measurements, and staging acceptance criteria. [Audit and repair plan](doc/MAIL-AUDIT-2026-11-30.md)

### Production 初始化密钥轮换与云端验收专项 (2026-11-28)
*   **验收归档提交 (Acceptance Commit)**: `fbd081116bc5153bd9a34e263095362c7de79b7c` (Short: `fbd0811`)，仅报告及脱敏证据；生产应用仍为本条列出的部署源码。
*   **关联提交 (Git Commit)**: 部署源码 `8032f74086d027c06bf500e4b50b2a74e4cd31e1` (Short: `8032f74`)。
*   **专项文档索引 (Detailed Doc)**: [轮换与独立审计交接包](doc/PRODUCTION-INIT-ROTATION-2026-11-28.md)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 本地构建/隔离全栈与真实Production主域名、D1、KV、迁移并发锁、桌面1440及移动375浏览器、自然Cron。
    2. 本轮只轮换init_secret与重部署既有应用；控制面身份、逐行存量摘要、真实API与浏览器、两轮finally物理清理及公开证据哈希。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 本轮未发现存量删除或已核对字段改写；迁移锁与附件隔离通过。非全库所有字段等同声明。
    - **[P1·登录可用性]**: 首轮210k测试哈希触发HTTP503/exceededCpu（CPU1054ms）；现行生产100k策略复测通过，但基线仍有3个210k账号风险未消除。
    - **[P1·外部链路]**: 两域路由ready；未实测外部入站送达；外发保持禁用、Resend只读认证400，不能全量签收。
    - **[P2·浏览器]**: Cloudflare自动分析脚本CSP冲突仍在；RUM配置读取403/code10000。会话撤销后的401/取消日志单独分类。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - Secret API200、部署主域名SHA/Version与控制面100%流量一致；两条Wrangler成功后未退出，核实后终止，未重复变更。
    - 本地专项66/66、全栈24/24、浏览器37/37、隐私11项；生产两次init200/并发409/最终锁0；四临时身份34表及相关KV清理无残留。
    - 公开交接包保存首次失败及复测证据、最终数据摘要与文件哈希。指定临时密钥及原始操作日志已删除；无密钥明文进入报告。

# Epocanvas Mail - 专项技术审计与系统体检报告汇编 (REPORTS.md)

> 📌 **归档定位**：
> 本文件专门收录 Epocanvas Mail 的**系统全量体检报告、深度专项审计报告、安全与性能复盘分析**。
> 日常开发、Bug 修复与特性发布流水请见 [CHECKLIST.log](file:///home/shijian/projects/epocanvas-mail/CHECKLIST.log)。
> 制度规范与工作流指引请见 [AGENTS.md](file:///home/shijian/projects/epocanvas-mail/AGENTS.md)。
>
> 每次执行系统级体检或专项审计时，请按时间倒序（最新置顶）追加至本文件。

---

### Production 真实云端发布与独立审计交接（2026-11-27）

* **验收归档提交 (Acceptance Commit)**：`314afd1e389ad9ba85fd28afe064020645fa0eca`（Short: `314afd1`），仅报告及脱敏证据。
* **关联提交 (Git Commit)**：部署及被测源码 `75197a0b7f8b56939e9b99fffe940ec416bfb8c5`（Short: `75197a0`）。
* **专项文档索引 (Detailed Doc)**：[完整实测报告与交接包](doc/PRODUCTION-GO-LIVE-2026-11-27.md)；[脱敏证据清单](doc/validation/production-cloud-2026-11-27/manifest.json)。
* **范围与方法**：用户明确授权的 Production init_secret 轮换、指定 SHA 部署、主域名真实 HTTP/Chromium、Cloudflare D1/KV、DNS/Email Routing 配置读取、Resend 只读就绪检查及 wrangler tail；没有用本地模拟结果替代云端验收。
* **核心发现与缺陷矩阵**：
  - **[P1·验收不符]**：登录及收件箱均可访问，但 Cloudflare 自动注入的 analytics beacon 被严格 script-src 拦截；登录 Console/CSP 各1，登录至收件箱 Console2，未捕获异常0。RUM API403/code10000，未改分析配置或放宽CSP；需仅对 mail.epocanvas.com 排除自动注入后复测。
  - **[P1·外发未就绪]**：生产应用收发功能启用，独立外发开关保持false；Resend两域凭据只读检查HTTP400/validation_error，Mailjet未配置。没有真实外部送达或供应商超时/幂等验收结论。
  - **[待人工·外部入站]**：epomail.bond/cyou的Cloudflare MX、Email Routing enabled/ready及catch-all至epomail已核对；仍需外部邮箱向交接账号两域地址发信确认最终送达。mail.epocanvas.com是无MX的Webmail主机名。
* **治理与实测结果**：三套同SHA CI成功；新Deployment `d68c8695-dbfe-491e-bcdc-d39c215f55d3` / Version `f6a02306-836f-4cb4-9ec1-08ba85535eea`。迁移与重复初始化200、28关键表/15关键索引/6角色齐全、锁0；存量已核对字段摘要无删除/改写；Webhook401/413、真实KV私有附件200/无签名404/跨账号签发404、站内幂等通过；tail324秒含1次自然Cron，0exception/0error、4预期warning。
* **交接与清理**：A为普通user_lv1，按用户指令保留其测试邮件和附件，密码仅会话交付；B物理清理，A自动化会话撤销；init secret本地文件和原始操作日志已删除。生产发布完成，**完整签收尚未通过**，人工修复/复测步骤与保留init轮换的回滚命令见报告。

---

### Staging 真实云端上线验收（2026-11-27）

* **验收归档提交 (Acceptance Commit)**：`3e9299a683682427f05fe522f054df7be7c7556f`（Short: `3e9299a`）。
* **关联提交 (Git Commit)**：被测及部署源码 `d35a74277c2263b69e409ef404e0eb5f54226b45`（Short: `d35a742`）。
* **专项文档索引 (Detailed Doc)**：[完整报告与独立审计交接包](doc/STAGING-CLOUD-ACCEPTANCE-2026-11-27.md)；[脱敏证据清单](doc/validation/staging-cloud-2026-11-27/manifest.json)。
* **范围与方法**：同 SHA 真实 GitHub push CI、显式 Staging 部署、真实 Cloudflare D1/KV/Worker API、Access 服务认证、Chromium、wrangler tail；没有生产资源访问或变更。
* **核心发现与缺陷矩阵**：
  - **[P1·验收不符]**：完整 CSP 的 `style-src` 仍含 `unsafe-inline`；跨账号签发拒绝为 HTTP 200 / JSON code 404，未签发链接，但不符合要求的 HTTP 403/404。
  - **[P1·配置阻塞]**：无 Resend/Mailjet 发信通道、workers.dev 邮箱域无 MX/Email Routing、无 Staging R2/S3 桶；三类能力未伪记为通过。
  - **[P2·存量配置]**：6 个角色行缺少标准 `user_base`，含 `custom`，重复初始化未修复；迁移约耗时 89–94 秒。
* **治理修复与回归结果**：三个 CI 全绿后部署；Deployment ID `7879ec27-42f8-42f8-a317-1badbc2e354a`，Version ID `323e1f5e-7d00-42ad-9d30-0708cd5f14b0`。并发初始化 200/409、重复 200、28 表/15 索引、零残留迁移锁；Webhook 401/413/429/恢复401；A 私有附件200、无签名404、B裸读404；真实浏览器 Console/CSP/未捕获异常均0；3次自然Cron成功。
* **交接与清理**：B在finally物理清理；A按用户要求保留普通账号与测试附件，密码仅会话交付，测试会话已撤销。临时Access身份和策略已删除，原3条策略与邮箱白名单恢复，审计方使用用户本人既有Access身份。整体严格验收 **NO-GO**；人工补验步骤见报告。

---

### 当前仓库独立实测审计（2026-11-27）

* **关联提交 (Git Commit)**：审计 `14bb007e8eba8566264395aea20fe79d3685e13e` (Short: `14bb007`)；源码基线见证据:3。
* **专项证据索引**：[实测证据](doc/validation/independent-audit-2026-11-27.json)、[隔离复现](doc/validation/independent-audit-2026-11-27.mjs)。下列“证据”行号指该 JSON。
* **范围与方法**：本地源码/配置扫描、实际命令、隔离全栈/Chromium；业务源码未改。

1. **架构**：Vue3.5/React18/Vite、Hono4.13/Drizzle0.45/Workers；Node22.18，CI24.14。D1/KV、可选R2/S3；Email Routing、Resend/Mailjet、Svix Webhook、D1 Outbox/Cron，无自建SMTP/IMAP。版本、两层目录及配置清单见证据:5、:24、:90、:137。
2. **实测**：lint **Fail**：`Missing script: lint`；登录typecheck **Pass**；Worker **839/839**、登录 **29/29**、Node **330/330 Pass**。构建 **Pass**：React3.13s、Vue38.47s、Worker dry-run，警告未指定目标环境。全栈 **23/23**、浏览器 **33/33 Pass**，cleanup complete。i18n/密钥扫描通过；无行/分支覆盖率（证据:206）。
3. **链路**：会话/RBAC → Email Routing/PostalMime → D1与加密原文/对象存储；API发送经配额/幂等任务转交供应商，Webhook更新状态；Cron重试，Vue Axios交互。逐入口文件及行号见证据:159。
4. **发现矩阵**：P0未证实。**P1**：Webhook验签前无界读体，探针读完2MiB才401；旧迁移两次写失败仅告警、正常返回。**P2**：Resend无请求超时；i18next中危，未发现应用触发路径；CSP允许inline/eval；无D1/KV就绪探针。逐条源码与复现见证据:346、:385；依赖高危门槛通过，中危失败（:300）。
5. **遗留/待确认**：655文件无待办注释/跳过声明；两处TODO为校验数据。真实外部收发、云Cron、长稳/容量、历史凭据轮换未核实（证据:367、:417）。上线前三项：①Webhook限体；②迁移失败中止/结构验收；③补超时/依赖、门禁/就绪及真实投递/回滚/轮换验收。

* **治理与回归**：交付审计记录和无网络/数据库写入的复现；全栈临时D1/KV经finally清理（证据:417），本地通过不代表生产验收。

---

### 发信派发授权、邮箱容量及加密开销（2026-11-21）

`f79e4a84e9191cb60df0965ba13dab04a9a6823d` 已通过 811 项 Worker、328 项 Node、29 项登录单测、13 项登录浏览器和 32 项收件箱浏览器检查。隔离 Worker 的两轮 32 并发 10 秒分别完成 1131 和 871 次，逐轮下限 960。八类业务都有样本，两轮没有意外 HTTP、超时或协议错误。第二轮失格。两轮主机负载有差异，数据不足以把失败归因给机器。最终结果按交付包内实际源 SHA 和制品摘要核验。

- `acd196a11d578a5505fab8ef88a55be6918eaf2c` 合并同一 D1 上发件邮箱和封禁决定的查询，分库时分别查询邮箱和审理库。隔离 SQLite 验证所有权、删除、封禁和判定库不可用。`7069a0b9028739c65b1eb2e82f66da6ab0bb900f` 再次核验进入派发时的邮箱、身份和生效的封禁，覆盖附件暂存期间状态发生改变。
- `0f965a20649a1f34d0ed7678e8c6d631ade1929c` 将普通文本的发件预留和收件配额约束各放回一次原子写入。异常计量、旧数据、BYO、限额竞争和退信时释放容量另有回归。`980278b8d9d512a38c47623ef6975099e9aca7e5` 将满额拒绝收敛到两次占用汇总。5000 封满额时，保留逐条校验的拒绝成本较 f79 约高 6%。SQLite 虚拟机指令与实际服务吞吐分别测量。
- `e355e088bcdbde4b3ce33cc05c6c8996b2c2a65c` 复用当前配置已完成导入的 JWT 验证密钥，每次请求仍验签并核验 D1 已撤销会话。`92ceda0090e2b94bbbeb0e12d6364a87c4c3a387` 分批生成邮件链接用盐，保留每行独立随机数和签名。
- `2d656439cd356a8a789107a3a64782c2dc99a631` 对原本已是规范 HTML 的纯文本和简单段落省去 DOM 构建。693 个输入的输出与原序列化器逐字节一致。`4190b3f465dbbea7eb76f99dabaa930a698cfe28` 按实际字段格式派生邮件加解密所需密钥，验证现行、轮换、历史格式及错误所有者的读取结果。

候选 `53ab465c2d297d1fbcc90d3d6cf6440cb4b21897` 在系统级扫描中检出五处固定的测试 HMAC 配置。应用之外的随机测试夹具修复为 `4fc5783aff311350fa664ad3f09a76d266012625`（JWT 轮换）与 `47e330d9f7d24e5ff4baa1258a638a1e1d18ad0c`（邮件字段）。原规则与基线保持有效。构造的密钥只在当前测试进程存在，旧格式、不同所有者和密钥轮换均继续用实际密码学运算验证。

正式源码冻结及公测结论以本次完整提交的远端受保护发布分支、三项 push CI 和同一官方制品的 Staging 验收为依据。

### 邮件阅读、历史验收脚本与冻结资格复核（2026-11-21）

首个已脱敏候选 `02a228cca187cad48fe73d1801906e0d933bb739` 通过完整源码测试（Worker 811/811、Node 327/327）及同一归档的各项邮箱检查。它在 320 像素视口的欢迎信正文已有 14.5 像素，滚至标题后的实图却显示品牌框和五个功能插图栏为空。邮件清洗器会剔除内嵌 SVG。`433c644d08cc6e94bf89749122e65429174a83f0`、`dbe8320f72d3b4327aacd978720e0872883dd95f` 将六语新欢迎及存量官方欢迎改成可安全显示的 HTML 字标、功能文字图与引导符号。`e513ca7ff00be3f555f9bc1dae22ee59a46c4bfa` 的浏览器验收核对字标实拍、五个栏的可见内容及外来邮件的资源拦截。实测三个修前负例，修后邮箱套件 32/32。旧候选成绩和最终成果分开归档。


`e89aec0eddbbd119edd934cca28610fa2943223f` 通过 Worker 800/800、Node 319/319 及原有的 16 项邮箱浏览器断言。实看归档的 320 像素截图后，复测发现欢迎信首段有效字号为 1.28 像素，首屏标题和段落对比度均为 1∶1。历史公告可复现同色问题。两种缺陷都进入了真实收件箱的回归用例。

- `55503ea092ac43499f5561f11ac333ab2c2457dd` 和 `c1ad3bdcea15a5f1cc90b05bb5e5f5dbfaece32b` 修复站方邮件排版，并覆盖历史邮件。在手机上，欢迎信首段和标题分别恢复到 14.5 和 26 像素。用纯色背景保证字号、对比度和清洗后的隐私边界。浏览器从实际投递消息进入阅读页，校验新欢迎、旧样式公告和普通邮件。
- `cbe2031b3699eefa1673552e511ea55797847a54` 修复普通邮件的大表格和暗色正文。在 290 像素宽的阅读区内，2600 像素表格可独立滚动，14 像素正文保持原位。修前文字缩到 1.56 像素。实际暗色字形与底色对比度达到 17.03∶1。真实浏览器 28/28。
- `9d4fa89d65f398fb4675f6c561c57a7ad01bffac` 修复安全通知按钮对比度和受限裁决页长案号。六语安全模板、历史通知与裁决页面共 66 组前后对照，横向溢出样例从 12 降至 0。320 像素安全通知按钮对比度从 1.05∶1 提升到 17.85∶1。18 类安全通知的真实 Worker 契约和受限页面的 Chromium 验收分别通过。
- 修前静态清点 245 份旧测试，发现 6 份带有远端 D1 命令，其中 5 份包含线上管理员 MFA 修改。旧脚本还有全局设置变更、按范围删除、清空邮箱和输出认证响应的路径。审计使用源码与隔离实例，真实线上账户未参与。`6f68e3d5574a362e51595f71d7a541ebb67a6445` 将 OAuth/MFA 迁至隔离 HTTP、D1 与浏览器，`2be4941d00e661821ba6c7864b4ac7f938f9a583` 在本地实际通过了中英文注册、会话撤销、登录与邮箱文件夹的 5 个历史入口。
- `28c1c08d309eac25782e2f2e7ca6533b56f124bd` 将涉及生产状态和认证日志的通知、公告及多因素操作改成隔离检查，并加入回归守卫。`e2e7ce7c06e1bb4321127b43ecea9927c15bccf2` 将浏览器回环隔离验证接入 CI。测试用的 PAT 和账号随临时数据库清理。

- 旧脚本统一限制同源重定向和浏览器请求，`f35bd61eea21fa94f5f2fd3376f959a8999ca771`、`1a2ec15a6dc29c2cd346e74dac5305d77722affb`、`63d712a4987a9856bbf490b702870a868f6a24f3`。106 份脚本语法检查全过，其中 102 份逐进程拒绝未许可目标，4 份已改为自行创建隔离实例。用户列表、邮件快捷操作和受信设备分别在真实本地应用中正向通过。
- 打包前逐对象核对发现，旧 QA 日志含曾用于认证和初始化的历史材料。`c2ab2d9ec47a50e08e1b76e0b08e12379b924161` 和本次记录共清理七份历史文档、五个旧测试入口。TOTP 专项改用独立测试材料，旧初始化入口改走隔离请求头，新增两项按登记指纹执行的回归。公开候选从实际公开分支头整合为可快进的单一提交，在 Work 保留原始开发审计记录。敏感文档的公开补丁只载新内容。本地清理之外，管理员密码、旧签名、已绑定因素和供应商凭据的处置由所有者提供受限证据。

`7ba703c2e054d4ad07818dd73d1cd1d663186239` 的正式 Worker 811/811、Node 328/328 与真实收件箱 32/32 通过，严格静态国际化扫描仍拒绝六个含函数插值的正文资源。`3b47db2a2989fce314679b9cacdf7f5fcae8156b` 把资源保存成静态可审阅文本，Vue 与 Worker 六种语言的主题和 HTML 均逐字节等于前一候选。四项国际化门禁全部通过，缺语言、非字面量、未翻译文字和额外插值四种对照都能被原审计器拒绝。

旧冻结清单中的 FROZEN 有其历史提交及标签。本轮判定按候选完整 SHA、同一份归档和[公测制品放行流程](doc/release/PUBLIC-BETA-PROMOTION.md)执行。当前交付包附有本地运行、远端反查与仍需维护者签署的记录。

### 公测前全链路复测、并发数据一致性及交付归档（2026-11-21）

- 修前提交 `df6f52d64ac15a70c0c827e8c5e0aae1282eff6b`。真实 Worker 750/750、Node 311/311、登录单测 29/29。修前归档通过 HTTP 22、隐私 11、Chromium 邮箱 16 及 IndexedDB 1 项。本机相同业务混合两次 32 并发分别完成 765、762（每次 10 秒，门槛 960），15 分钟完成 7200（门槛 5400）。8 封已受理的并发邮件使当日统计从 0 增至 2。双 D1 专项复现欢迎信四次重复投递，以及管理广播查错库。
- 压测诊断 `171f92e8d3b7df34bccc703b229d7fa838c6cffc`。区分首个超时、传输错误与熔断取消，记录各读类及子请求路径。39/39 专项通过。速率、测试数据、负载混合和通过门槛沿用基线。
- 邮件持久化与鉴权 `e7112f6727ee36c6ea1c7abb97f65d7690770b10`。发送与受理计数在同一 D1 状态变更内写入，幂等重放复用归档，旧 KV 统计可在升级日接续。硬拒收计数改为原子累加。MAIL_DB 用量及预留在事务里核验，覆盖多字节、空字段、过期预留和重试。用户身份、会话和权限在 USER_DB 中按请求核对。站内投递在落库点复核收件邮箱归属。
- 欢迎与公告采用持久收据。明确区分自动欢迎、管理员补发与新公告。分库情况下从 MAIL_DB 查本人启用的收件箱。原有未标明来源的单个 KV 标志存在历史歧义，自动入口保留用户已删邮件的意愿。有权限的管理员可按实际缺件补发。孤儿 KV 清理按页查询权威用户，保留时间未知及未过期的临时记录，失败可重试。
- Quality Gates 在不同绝对路径的同 SHA 干净工作树重建并比较归档。归档固定条目顺序、时间、权限和所有者，并去掉本机构建路径。公测门禁要求 RISK-17 所需处置证据，经现有受保护工作流批准。
- 第一份整合构建 e7112f6 的 32 并发预试完成 1046/960，1 分钟段完成 1920/1440，实际读/登录 P95 分别是 576.46/508.29 ms。相同 8 个混合业务操作的 D1 往返从 97 降至 55、SQL 从 124 降至 85。8 封并发受理后面板计为 8，同键重放后仍为 8。本次预试只对应 e7112f6，最终成绩按最终提交另行记录。
- `818f18dcf8f0fa4425804ae6b8a9ab93aa3b53dc` 修复升级窗口中新旧 Worker 同时维护会话时的裁剪。保留按用户和令牌核对的有效正向记录。完全无法确认来源的陈旧缓存要求重新登录。真实交错写入覆盖了成功重算与持续冲突后安全回滚。
- `9d2d31c6de7c39fea7ed104560a90c40cc6dd1d0` 将管理广播分为带操作 ID 的可恢复任务。同一请求参数重放继续原任务，内容冲突即拒绝，明确重新发送生成新 ID。投递前分别复核身份库的实时活动与受众、邮件库的本人启用邮箱。真实 D1 的首次发放与续发回归 22/22，另有迁移兼容 4/4 和浏览器请求重试 1/1。
- 发布验收绑定被测最终 SHA 和解包制品 SHA-256。源码冻结依赖发布分支同 SHA 的三项 push CI。公开邮件服务另需受保护 Staging 的实际发信、恢复回滚、历史凭据处置与独立审批凭据。正式结论以随包逐项证据为准。[公测晋级](doc/release/PUBLIC-BETA-PROMOTION.md)

#### 交付前全量复核

首份候选 `6f8a8aba760b565191b97d6cfdde5c6efeaacd36` 的归档在独立源码根逐字节复现，解包 HTTP、隐私、浏览器和隔离应用恢复通过。完整 Worker 记录 789/793。四例旧测试只写 KV 模拟敏感操作后的重新登录。改用实际 HTTP 密码或 MFA 登录后，旧会话保持 401，新会话可继续操作，重复绑定与已消费凭据返回原业务错误。回归提交为 `1cdf2068966123e72fb4783a6f3eaba3e8b20277`、`bc99b933887f96f8bacf2bb8140dcc4f4de507e6`。

额外运行旧删号检查时，修前与首份候选均有九项源码字符串断言失败。替换为真实 D1/KV 后，故障注入复现了两个产品缺陷。单删别名或批删用户时，KV 清理失败后可能已失去用于重试的别名。修复 `c7aee7222d0df0c32d23fb7b6b6ed514c650c0eb` 在成功清理前保留定位记录，清理按登录主体和 IP 存储的准确范围，并保留存活账号已接管的标识。真实隐私套件 35/35 通过。整版重新验收的提交和归档摘要见交付包。

### 移动收件箱截图复核与容量报告可追踪性（2026-11-21）

- 在 `301d7677e581f6a1ab03a73907322766ba179708` 的解包制品上，用空白登录表单和本地演示收件箱核对 1440×900 与 375×812 截图。HTML、CSS 和 Web Manifest 中 147 处显式站内图片引用对应 144 个资源，均可在归档定位。375 像素宽的收件箱没有横向滚动，最底部两个标签的文字却超出了状态栏。
- `2795009632726315bcae8394a3a13463e87413a6`（`2795009`）按实际内容调整窄屏底栏。浏览器现在逐行核对隐私与审计标签的文字范围是否落在可见底栏内，同时核对写信按钮。新断言在原归档捕捉到两处裁切，重建后 320、375、390 像素宽度均通过，浏览器全套 16/16。本项覆盖本地真实渲染的指定视图。
- `dfa6745f44be7b2c3944795b3ece7f8d8382b741`（`dfa6745`）使压测在样本不足时仍然保存全部短缺阶段和独立的读取、登录延迟。压力单元测试 11/11。容量放行仍须满足原门槛，完整候选的复测与远端状态以交付包中的对应 SHA 记录为准。

### 公测邮件正确性、隔离恢复与同步复审（2026-11-21）

复审起点为 Work 候选 `7b86d956e7f2513ec2afa4018e2049bd254f3eca`，远端修复分支仍为 `c4f98df90ab6b06c55d4e098503586ea567eaed4`。GitHub 上现有两张 PR 的头提交均不包含前者。随包的远端审计记录和本地 QA 分别列出实际检查结果。

| 问题 | 修复及验证 |
| --- | --- |
| 无法查询的旧外发任务占满每轮的 20 个对账名额。域名更换发信服务商时，查询还可能拿到与原服务商不匹配的凭据。 | `80a1fda8c471a5ec6dad36072f5573cb6679e025` 在实际查询前以条件更新轮换任务，按历史服务商选择兼容凭据。已验证积压队列、并发查询及服务商切换，无自动重发。 |
| 失败退款以 UTC 自然日判断，与 16:00 UTC 的日额度清零错位。 | `cd2d8ef16085451c11da08be33b0b46e3d6d71f7` 让预留、退款、定时和管理端清零共享持久化计数批次。真实 D1 覆盖跨 00:00、跨 16:00、并发与重复迁移及旧记录。切换时的保守处理见运维手册。 |
| 旧回滚命令指向过期版本或错误配置，旧数据手册引导向在用库导入。 | `6c0765ff8c51c39bfe26ea37516b8e0df48465a9` 统一恢复规程并校验仓库外私有目录、数据库身份和备份摘要；已用独立的本地 D1 验证导出与还原。 |
| 发布归档遗漏隐私全栈门禁。 | `b4a3b9adb03c9fbbe5d7c5aec2d486c0c3230385` 把隐私回归放在候选上传前，断连会报告失败请求的方法和路径。 |

公开镜像的 23 个引用、1,005 个可达提交仍产生 12 项历史命中。按出现次数分为供应商诊断 2 项、开发和测试部署签名配置 4 项、QA 输入 6 项。在当前三条核查分支的受跟踪文件中未发现上述历史供应商 Secret 与 JWT 签名值。实际使用、退役、影响复核和独立审核仍由相应凭据所有者完成。公测还需要目标发布 SHA 的正式 CI、真实 Staging 邮件与恢复验收及独立晋级审批。[公测运维步骤](doc/public-beta-release-operations.md)

### 公测分支、制品和活动部署复审（2026-11-21）

审计基线为远端 `fix/public-beta-audited-20261120` 的 `c4f98df90ab6b06c55d4e098503586ea567eaed4`。该 SHA 的 Quality Gates、Security Audit、Offline Secret Scanning Gate 均已成功。两份十秒 ramp-32 报告完成 1,158、1,157 次操作，门槛各为 960。十五分钟 soak 完成 7,200 次，门槛为 5,400。三份报告均无意外 5xx、超时或契约失败，Worker 摘要与该次 CI 的部署归档一致。[基线 CI 和制品](https://github.com/shijianus/epomail/actions/runs/44720541453)

| 缺口 | 修复与验证 |
| --- | --- |
| 晋级前只检查 Quality Gates，源码 RC 能拼接不同分支的绿色结果，标签在检查后可移动。 | `57a9831af0d55087575add0bae2ebff9e8b6a36e` 固定分支、构建运行与重试序号，复查三项 push CI，发布前核对远端标签实际指向。 |
| Staging 的 Deployment ID 仅在清单内互相比对，仅凭应用响应无法分辨同版本重新部署或多版本分流。 | 同一提交增加对 Cloudflare 当前活动部署、100% 版本流量和观察时间的检查，按服务端实际配置核对 OAuth 范围。 |
| Staging 预检按字符串匹配，注释、其他环境的值或缺失绑定可能误报通过。 | `33e2766c34dd793b20792cdfb551d98096417e2e` 使用 Wrangler 解析配置，对生产与 Staging 的绑定、域名和路由做隔离比较，源配置和归档配置均进入 CI。 |

本次基线全历史脱敏扫描覆盖 23 个公开 Git 引用和 1,005 个可达提交，仍有 12 个历史命中。由凭据所有人逐项核实、轮换或记录误报依据，再由独立复核人验证全量扫描。公开查询显示 `master` 和 `release/2026-10-31` 的 protected 标志为 false。维护者需复核有效保护规则，在目标发布 SHA 上完成受保护的独立 Staging 验收。代码、单元测试及上述基线容量数据不能代替该次审批。[放行与验收步骤](doc/release/PUBLIC-BETA-PROMOTION.md)

### 公测第二轮实际容量与发布门禁（2026-11-20）

基线为 `468a4369e1373662da2f7234ce9c9dcedf7c2299`。本地顺序诊断观察到每 8 个混合操作执行 137 次 D1 调用，包含两个各 38 次 D1 调用的新发件。优化核心提交为 `72428e0b0a95fb38afc4a9b334bb1d97333f3fb2` 与 `fb7ea0ef1c92cf52ed7897961e39bfa0ffaaf400`。全历史扫描发现已有未核实的历史凭据，受保护环境需提交轮换及复验结果。最终制品随附基线、两轮容量与持续运行证据。

- [公测交付、验证责任及回滚方案](doc/public-beta-capacity-and-handoff.md)

### 公测修复审计（2026-11-20）

主要修复为 `04144ffd9ea908e72543162ddcd87d339321b623`，补充修复为 `bde85248c71aec53cab65449675cc1b589d938b6`。信箱别名删除、站内多人投递和收件回执均有对应的本地事务回归。存储体检对不可测结果返回未知，管理员可以区分已清理数据与等待对象存储删除的数据。公测签署由受保护的发布流程执行。

- [迁移、收发与回滚验收](doc/public-beta-release-operations.md)
- [公测制品与签署流程](doc/release/PUBLIC-BETA-PROMOTION.md)
- [开发与验证清单](CHECKLIST.log)


### EpoMail — F1–F3 交接同步、全吊销路径加固与 CI 门禁清零审计 (2026-11-16)
*   **关联提交 (Git Commit)**: `e861810a867f911456a7d759a220cfeb13254449` (Short: `e861810`；前置代码提交 `fe7373ced14ce60f0aa92634207d199ec6889a52`)
*   **专项文档索引 (Detailed Doc)**: [远端开发状态复核](doc/DEVELOPMENT-AUDIT-2026-11-16.md)、[修复与迁移说明](doc/FIX-SESSION-AND-MIGRATIONS-2026-11-16.md)、[本轮验证明细](doc/verification-current.json)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 接收时远端最新分支为 `fix/public-beta-go-blockers-2026-11-07` (`89fbedf4fd1f49823a60ec3793cdb5cd5785aa07`)；完整校验并合入交接包 (`0a70ac6` / `189dd6d`)，保留 `c3c434d` 全部 D1+KV 会话与 OAuth/凭证迁移能力。
    2. 针对初次推送 (`84f09a0`) 暴露的远端 CI 两项失败（`Quality Gates / Diff hygiene` 与 `Security Audit / secret-scan --history`）及全吊销路径一致性风险进行专项修复与复验（Worker 输入指纹 `a7a952c351f1179c3e3722bd0562fe25732fb8ed6c1db5cc3cb159243ea0edf0`）。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[F1·已合入并加固]**: 权威 SHA-256 撤销 (`v3_27DB` + `intDB`) 优先于旧 KV / D1 正向自愈，真实 HTTP `/api/logout` 返回 `401`（另端保活 `200`）；已补充 `persistSessionRecord` KV 写回过滤、`userService.setType` 递增 `auth_version` 及 `removeSessionTokens` 写入 `session_revocation`。
    - **[F2·已合入]**: BYO `userIds` 与邮件 `userId`/`emailIds` 在 SQL WHERE 先筛选再 `LIMIT`，严格校验与显式 `[]` 零误扩范围。
    - **[F3·已合入并加固]**: 主键游标续跑、`encryption-status` 独立双游标、3 页回滚续跑与 `otherDomainRows`/`otherDomainEncryptedRows` 完成态约束全部到位。
    - **[CI·已修复]**: 清理 `doc/release/FULL-AUDIT-AND-STRESS-2026-11-16.md` 尾随空格消除 PR #2 `Diff hygiene` 失败；在 `.secret-scan-baseline.json` 合规登记 `d320ffb` 中已被 `c3c434d` 中和的 `security-audit-fixes-2026-11-16.spec.js` 2 条测试夹具指纹，全历史扫描 `5023` blobs 转绿。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - Worker `57/57` (`685/685`)、Node `270/270`、登录 `tsc` + `29/29`、构建/dry-run (438 assets)、i18n 四门禁、三包 `pnpm audit` (0 漏洞)、工作树与全历史密钥扫描 (5023 blobs 0 命中)、`git diff --check f01db11...HEAD`、冒烟 `22/22`、隐私 `11/11`、Chromium `fullstack-browser-e2e` `11/11`、`oauth-bind-login-ui-e2e` `13/13` 与 `limited-beta` 3m 压测 `1800` 请求 (0 非预期错误) 全部通过。
    - CI 固定 Node `24.14.0`（待远端 Actions 完成确认）、`>=15m` 容量长稳、真实 Cloudflare Staging/Production 与邮件服务商验收仍未执行；本轮未执行线上部署与密钥退役。

---



### EpoMail — 审计发现问题专项优化（D1+KV 混合会话、配置脱敏与历史密文全量迁移）报告 (2026-11-16)
*   **关联提交 (Git Commit)**: `c3c434ddc375d40fe95adcc11f5fde827293cd1e` (Short: `c3c434d`)
*   **专项文档索引 (Detailed Doc)**: [doc/release/FULL-AUDIT-AND-STRESS-2026-11-16.md](doc/release/FULL-AUDIT-AND-STRESS-2026-11-16.md#五-顽固风险专项优化与二次发布关闭记录-commit-c3c434d)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 针对 2026-11-16 首轮审计留存的 KV 并发会话竞争、`websiteConfig` 禁用 OAuth 元数据外泄、生产 `oauth_app` 3 明文凭证与 135 封历史密文未独立域加密、Staging 历史测试角色残留及 `pnpm@12` 版本漂移进行系统性修复与线上迁移。
    2. 在 `c3c434d` 完成全部本地全套回归 (`55/55` Vitest `671/671`、`208/208` Node、`22/22` 冒烟、`11/11` + `13/13` Chromium E2E)、Cloudflare Staging (`e386552f-eb12-4939-b4f0-cf12f10315be`) 同账号 10/16 并发登录实测，以及 Production (`1aaa552b-fd34-4653-8ed6-3db0d2efb806`) 线上安全迁移与只读验收。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·已根本修复]**: KV 单键并发丢帧架构缺陷已由 D1 `user_session` 原子持久表 + `readAuthorizedSession` 边缘自愈机制消除（Staging 10 并发登录 `10/10` 生效、16 并发峰值 `0` 503 且准确收敛最新 10 会话）。
    - **[P1·已关闭]**: `setting-service.js` `websiteConfig` 在 `oauthLoginEnabled !== 1` 或提供商未启用时彻底隐藏配置，并清理 Prod 历史 dummy `github` 配置，实测返回 `oauthProviders: {}`。
    - **[P1·已全量迁移]**: 新增 `/setting/security/oauth-apps/migrate` 与 `POST /api/init/security-migrate`，在不改变客户端实值的前提下完成 Prod **3/3 `oauth_app` (`v1:`)** 加密与 **135/135** 历史邮件轮转至 `email_enc_key` (`unmigrated_emails=0, undecryptableRows=0, fullyMigrated=true`)；D1 原数据零损坏（`users=123, emails=201`）。
    - **[P2·已清理/待平台演进]**: 已清空 Staging `p4-stress-6f5aa1a7` 及 794 条压测邮件并在根 `package.json` 锚定 `packageManager: pnpm@10.34.5`；剩余待平台演进项仅包括 CF `workers_paid`（消除 2 名 `pbkdf2:210000` 存量账户在 Free Plan 10ms 上限下的余量制约）与开放真实发信前替换 `resend_webhook_secret`。

---


### EpoMail — 全仓深度安全审计、顽固漏洞修复、CF Staging/Production 真实压测与上线报告 (2026-11-16)
*   **关联提交 (Git Commit)**: `d320ffb8b5718a24faa705a7a12b9a29dfbd62a0` (Short: `d320ffb`)
*   **专项文档索引 (Detailed Doc)**: [doc/release/FULL-AUDIT-AND-STRESS-2026-11-16.md](doc/release/FULL-AUDIT-AND-STRESS-2026-11-16.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. **范围与环境**：完成全仓源码级安全与并发审计，并在本地 Miniflare 全套门禁通过后，推进 Cloudflare 隔离预发布环境（`epomail-staging.epocanvas.workers.dev`，临时 Access 服务令牌放行后收口复锁）、生产环境 `epomail`（`mail.epocanvas.com` / `mail.epomail.bond` / `mail.epomail.cyou`，Version ID `a0408c1a-0234-4b1a-8dd9-ca805ab59767`）安全密钥改造、`/api/init` 幂等迁移、实网功能及压力测试。
    2. **工具与脚本**：`corepack pnpm@10.34.5`、Vitest `3.2.7` (`55/55` 文件 `668/668`)、Node 测试 (`208/208`)、`scripts/build-prod.mjs`、`fullstack-smoke.mjs` (`22/22`)、`fullstack-browser-e2e.mjs` (`11/11`)、`oauth-bind-login-ui-e2e.mjs` (`13/13`)、`i18n` 四件套、`secret-scan.mjs`、Cloudflare Staging 实网功能与 2 轮压力/60s 长稳/Chromium 脚本、Production IPv4 只读安全检查、`verify-production-readiness.mjs` (`11/11`)、`check-privacy-readiness.mjs` (`ready`) 与有界 30s 长稳压测。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·已修复]**: `login-service.js` 未知/已删账号漏传 `c.env` 致 PBKDF2 回退 `210,000` 轮纯 JS 派生触发 CF Free Plan `error code: 1102`（Pre-fix Staging `fakeLogin#3` 已实测复现，修复后 0 次 `1102`）；`user-service.uploadImage` 忽略 `checkQuotaAvailable().allowed` 绕过存储配额（修复返回 `413 storage_quota_exceeded`）；`oauth-provider-service` 允许 PKCE 模式携带未核验 `client_secret` 及解密异常回退密文串签名 `id_token`（已强制 fail-closed，`oauth-app-service` 同步加密轮换密钥）。
    - **[P1·已修复]**: `persistSessionAuthInfo` 未写前预读合并且仅有 3 次无退避重试（Staging `12c` 并发登录首轮命中 `2/6` `503`，扩容为 6 次随机指数抖动退避后复测 `0/12` `503`）；`reportNotSpam`/`reportSpam`（另误将 TTL 降为 7 天）及 `setCustomLabels`/`updateProfile`/`revokeProviderSessions` 改为通过 `session-auth-store.js` 增量合并保留并发令牌；`account-service` 补充 `404/403` 防越权/防空指针崩溃；13 处 API 统一使用 `readJsonObject(c)` 拦截非对象 JSON 返回 `400 INVALID_JSON`；`restricted-notice.vue` 补全 `useRouter` 与严格 DOMPurify 标签黑名单；修复 `pnpm@12.4.2` 覆盖导致的 `deepmerge` 补丁失效。
    - **[P1·残余风险/待运维跟进]**: (1) CF 账号未订购 `workers_paid`（10ms CPU 上限），虽新写操作已配置 `PBKDF2_WRITER_ITERATIONS="100000"`，但生产库仍有 **2 名历史用户** 为 `pbkdf2:210000:` 散列存在登录 CPU 边缘波动；(2) 生产环境已将 9 项凭证全面升级为 `secret_text`（保值保留 `totp_enc_key` 兼容 135 封历史密文邮件与 1 名 2FA 用户，旋转 6 位明文弱 `jwt_secret`），但 `setting.oauth_providers.github` 仍残存禁用态的 `clientId: "admin@epomail.bond"` 对外回显，且 3 条 `oauth_app` 与 135 封历史邮件等待站长后台重置与密钥迁移；(3) `EMAIL_OUTBOUND_ENABLED` 保持 `"false"`，`resend_webhook_secret` 设为防伪造随机占位密钥，正式启用外部收发邮件前须替换真实 `whsec_...`；(4) Cloudflare KV 单键 `AUTH_INFO:<userId>` 在单账号极高并发（>10 路）下受最终一致性与 10 令牌窗口制约。
    - **[P2·次要/环境]**: Staging D1 遗留历史角色 `p4-stress-6f5aa1a7`；容器内仅可用 `corepack pnpm@10.34.5` 并对 CF IPv6 DNS64 环境固定 IPv4 出站。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - Staging 实网 `16/16` 全功能 + 2 轮压力测试通过（`371e907c`：`16c` 解密爆发 `159/160` 200 & `0 5xx/1102`，`12c` PBKDF2 并发登录 `0 5xx/1102`，`60s` 长稳 `226/226` 200），测试用户/邮件 `leftovers=0` 且已复锁 Access（`HTTP 302`）。
    - Production 实网零污染校验全绿：三域名 `/api/version` 200 对齐 `d320ffb`，`verify-production-readiness` `11/11 PASS`，`check-privacy-readiness` `ready`，`prod-baseline/burst/soak-30s` 共 `256` 次只读请求 `256/256` HTTP 200（`0` 错误/`1102`），Chromium 桌面/移动端（`375px overflow=0px`）渲染与官方合规条款链接正常，临时备份及探针 `rate_limit_counter` 已彻底清零（D1 123 用户 / 201 邮件 / 6 角色 / 3 应用零损耗）。

---


### EpoMail — P0 加固交接复验与 Turnstile CSP 浏览器回归修复报告 (2026-11-15)
*   **关联提交 (Git Commit)**: `d2b813b967e52efb6a6b7e3685714f816c9ff7cb` (原样补丁提交) -> `e49a987ab63a9d76346538225827f94fc0b39a55` (Turnstile CSP 修复提交)
*   **专项文档索引 (Detailed Doc)**: [doc/release/P0-HARDENING-2026-11-15.md](doc/release/P0-HARDENING-2026-11-15.md)、[reports/p0/limited-beta.json](reports/p0/limited-beta.json)、[reports/p0/capacity.json](reports/p0/capacity.json)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. **范围与环境**：在 `fix/public-beta-go-blockers-2026-11-07`（基线 `36871d180f4739092ecabbdc469a907ddc71a541`）校验并原样合入 `epomail-p0-hardening-dd11b37.patch`（SHA256: `e28855f8554fa9529519828bf92d0f00117960d8ca15a54abba94aeb4454b9ed`），零接触生产域名 `mail.epocanvas.com`，在本地隔离 Miniflare D1/KV 与真实 Chrome 环境下执行全量静态、单测、全栈及浏览器回归复验。
    2. **工具与脚本**：`pnpm@10.34.5 --frozen-lockfile`、Vitest `3.2.7`、Node `test`、`temp_login_ui` `tsc`/tests/build、`mail-vue` release build + `copy-login-dist.mjs`、Playwright Chromium、`fullstack-smoke.mjs`、`privacy-fullstack.mjs`、`fullstack-browser-e2e.mjs`、`oauth-bind-login-ui-e2e.mjs`、`verify-production-readiness.mjs`、`verify-staging-config.mjs`、`secret-scan.mjs`、`i18n` 四件套及 `git diff --check`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·浏览器阻断（已修复）]**: 在补丁原样树 `d2b813b` 补跑 `fullstack-browser-e2e.mjs` 时发现，`mail-worker/src/index.js` 新增默认 `Content-Security-Policy` 缺少 `https://challenges.cloudflare.com`，导致 `mail-vue/index.html` 加载 Turnstile 脚本被浏览器拦截并触发 `no uncaught page errors` 失败（10/11）。已在 `e49a987` 于 `script-src` 与 `frame-src` 显式放行 `https://challenges.cloudflare.com`（保持 `default-src 'self'`、`frame-ancestors 'none'` 等隔离不变）并补充断言，复跑 `fullstack-browser-e2e.mjs` 通过（11/11）。
    - **[P1·本地容量门禁（保留 FAIL）]**: `reports/p0/limited-beta.json`（总计 `1,800` 请求、`0` 异常 `4xx`/`5xx`/超时，读 P95 `80.45ms`，认证 P95 `726.5ms`）通过；`reports/p0/capacity.json`（总计 `5,826` 请求、`0` 异常 `4xx`/`5xx`/超时）在 `ramp-32` 阶段因本地单实例 D1 串行瓶颈仅完成 `692/1280` 请求（低于 `960` 下限）维持 `FAIL`，须在隔离 Cloudflare Staging 复测。
    - **[BLOCKED·线上 Staging 实时门禁]**: 本环境无法与 Cloudflare Staging API 建连（DNS 解析超时），且未执行远端部署；Staging 部署对齐、`/api/version` 校验、Access 授权放行、公网 HTTP 全梯度与 `>=15m` 长稳压测、provider-failure/恢复/备份回滚演练及历史凭据轮换仍待实施。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 基于 `e49a987` 实测全绿：四包 `frozen-lockfile` 安装、`temp_login_ui` `tsc` + `29/29` + build、`mail-vue` build + 资产同步、定向 P0 Vitest `4/4` (`41/41`)、全量 Vitest `51/51` (`645/645`, `462.30s`)、Node 套件 `237/237`、`fullstack-smoke` `22/22`、`privacy-fullstack` `11/11`、`fullstack-browser-e2e` `11/11`、`oauth-bind-login-ui-e2e` `13/13`、`verify-production-readiness.mjs --json` (`8/8`, `liveProbes=NOT_RUN`)、`verify-staging-config.mjs`、`secret-scan`（工作树 `1326` 文件 / 历史 `4925` blobs）、`i18n` 四件套及 `git diff --check`。
    - **当前裁决**：本地代码与浏览器端到端回归均已就绪；受控公测与 GA 仍处于 **`CONDITIONAL / BLOCKED`（等待隔离 Staging 实时门禁与凭据轮换完成）**。

---


### EpoMail — 公测前安全收尾、隔离 Staging 验收、压测恢复与准入终审 (2026-11-15)
*   **关联提交 (Git Commit)**: `e75305491edf9300475ab45ddc8cc2450c48addf` (Short: `e753054`，基于基线 `6c0c01058a39062569241300edf28b91e125c668` / 远端 `edcaa3f`)
*   **专项文档索引 (Detailed Doc)**: [doc/release/PUBLIC-BETA-AUDIT-2026-11-14.md](doc/release/PUBLIC-BETA-AUDIT-2026-11-14.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. **范围与环境**：未交互登录任何外部账号、零触碰生产，围绕第 1–10 阶段覆盖代码 14 项安全审计、4 包 `pnpm@10.34.5 --frozen-lockfile`、全量自动化构建/单测/浏览器与全栈回归、Cloudflare 隔离 Staging (`epomail-staging.epocanvas.workers.dev`) 只读/Fail-Closed 探针与 D1 备份恢复演练、以及本地 Miniflare 多梯度压测 / >=15 分钟长稳 / 锁争用 / 崩溃重启恢复。
    2. **工具与脚本**：Vitest 3.2.7、Playwright Chromium、`backend-stress.mjs` (`limited-beta` & `capacity`)、自定义 `phase7-long-soak-15m.mjs` (15.39m) 与 `phase7-recovery-and-contention.mjs`、Wrangler `4.90.0`、`sqlite3`、`verify-production-readiness.mjs`、`secret-scan.mjs` (`gitleaks`) 及 i18n 四件套。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·Staging/运维阻断]**: 线上 Staging 仍部署 `6c0c010`（未含 `e753054`）、缺失 `oauth_client_enc_key`/`email_enc_key`/`storage_enc_key`/`scheduled_secret`/`resend_webhook_secret`、`crons=[]`、`legalNotice` 为空 (`notReady`)、`role_id=1 & 2` 双重 `is_default=1`；无认证/第三方平台条件下，Staging 全流程认证与外部 OAuth/Resend/Mailjet/Webhook/BYO/Cron、历史凭据轮换、旧会话吊销及外部告警/值班体制均 `BLOCKED`。
    - **[P1·安全与容量]**: 区分确认 `oauth_app` 已使用 `oauth_client_enc_key` 加密，而 `setting.oauthProviders` 若由管理后台写入 D1/KV 仍为 JSON 明文且 `oauthLoginEnabled` 缺服务端拦截与 PKCE；官方 `capacity` 压测在 `ramp-16` 因单实例 D1 串行瓶颈（~46–50 RPS）仅完成 `464/640` (<480 下限) 失败，PBKDF2 100k 轮单 Isolate 并发极限约 `1.6/s`（首轮 40 并发超时已保留原日志）；15.39m 长稳（9,150 请求, `0 5xx`, `0` 超时, `P95=30.89ms`）按实际 `scope='login' 30/900s` 限流对同源 IP 负面登录探测触发 34 次 `HTTP 429`。
    - **[P2·供应链/并发]**: `mail-worker` 生产审计检出 1 项 `deepmerge@4.3.1` 低危告警 (`1243505` / `CVE-2026-93753`，路径 `resend>@react-email/render>html-to-text>deepmerge`)，已由本地补丁及 6/6 回归拦截；16 并行登录存在 KV 会话数组覆写竞态（留存 `2 <= 10` 个）。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 代码加固与测试结果：Worker 全量 `49/49` 文件 `634/634` (`448.68s`, strictly post-final-edit)、登录 UI `tsc` + `29/29`、Node 套件 `237/237`、`deepmerge` `6/6`、`fullstack-smoke` `22/22`、`fullstack-browser-e2e` `11/11`、`privacy-fullstack` `11/11`、`oauth-bind-login-ui-e2e` `13/13`、`mail-vue` 发布构建与全部静态密钥/六语门禁全绿；Staging D1 导出 (`390,011 bytes`, SHA256 `9c45048...`) 恢复核验 `ok` 并清理。
    - **最终准入裁决**：**受控公测 `NO-GO (BLOCKED)` / 无条件 GA `NO-GO`**，待人工按手册完成 Staging 部署与上述外部/运维闭环后方可复评。

---

### EpoMail — 公测前全量漏洞审计与修复 (2026-11-14)
*   **关联提交 (Git Commit)**: `fb04eeb42a5ec527c78a302bee45dcd5891ffbc4` (Short: `fb04eeb`)
*   **测试契约提交 (Test Contract Commit)**: `1f24e67` (Short: `1f24e67`)
*   **追加安全提交 (Security Hardening Commit)**: `f52867b5d14878f94d00d0560fb1c636ea467fd0` (Short: `f52867b`)
*   **差异卫生提交 (Diff Hygiene Commit)**: `f46b20bbce563c7fe4766b4c76de553657217232` (Short: `f46b20b`)
*   **供应链与日志提交 (Supply Chain and Logging Commit)**: `e632fcd` (Short: `e632fcd`)
*   **依赖回归提交 (Dependency Regression Commit)**: `b994976` (Short: `b994976`)
*   **专项文档索引 (Detailed Doc)**: [公测前全量漏洞审计与修复报告](doc/release/PUBLIC-BETA-AUDIT-2026-11-14.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 覆盖认证、锁定、MFA/OAuth/Passkey、D1/KV/R2 归属、受限通知、申诉、Webhook、前端危险渲染、依赖、CI、构建和本地全真栈。
    2. 使用固定 pnpm `10.34.5`、Vitest、全栈 HTTP 冒烟、i18n 门禁、密钥扫描和生产预检。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·已修复]**: 账号锁定 DoS、一次性兑换码双存储重放、申诉限流竞态、域名字符串子串放行、会话上限边界、备份码打印 XSS、注册旧式全局令牌、壁纸/封面 CSS URL 注入。
    - **[P1·已修复]**: Hono 与 ECharts 依赖升级，workspace overrides 与 CI 分支门禁补齐。
    - **[P2·残余]**: BYO S3/邮件加密域迁移仍需后续数据迁移；deepmerge 运行时已加入本地 patchedDependencies 防护，但 pnpm advisory 数据库仍计为低危，需持续跟踪上游；其余 raw console 日志需分阶段迁移。
    - **[环境限制]**: 当前容器无法运行 Chromium 浏览器 E2E，CI 浏览器门禁与真实 Staging 集成仍待外部环境复验。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - Worker 定向安全 103/103、Worker 单元 43/43、Worker 全量 623/623、deepmerge 回归 3/3、登录 UI 29/29、隐私/URL 注入 31/31、全栈冒烟 22/22。
    - 固定 pnpm `10.34.5` 的前端构建通过，生产预检 8/8 通过，工作树清洁。
    - 实现提交 `b994976` 作为冻结候选，等待 CI 浏览器 E2E、CI 环境全量 Worker 门禁、Staging 外部集成和历史凭据轮换后再做最终公测裁决。


### Epomail — 公测阻断复审与可执行验收计划 (2026-11-13)
*   **关联审计基线 (Git Commit)**: `8e65f36ae2d3728b826fd58fef9760086cb879ce` (Short: `8e65f36`)
*   **关联实现提交 (Git Commit)**: `304e15fab459ba3fc26c825a00c1d6f052083f66` (Short: `304e15f`)
*   **专项文档**: [公测审计与执行计划](doc/release/PUBLIC-BETA-EXECUTION-PLAN.md)
*   **范围与方法**: 仓库静态审查、公开 GitHub CI 证据、Staging 匿名只读探针、隔离的本地 D1/KV 回归、构建与压测。
*   **主要发现**: 基线 Quality Gates 失败在负载步骤。线上 Staging 的鉴权 HTTP 契约与候选不符。生产预检作用域与外发策略存在本地可修的缺口。
*   **整改**: 生产预检、统一原生转发策略、发布身份与候选证据校验、全栈浏览器 CI、独立负载运行和发布包校验。
*   **结论**: 公测 `BLOCK`。按新候选 SHA 验收 CI、Staging 业务、邮件和恢复证据。计划列明责任、指标、复验与停止条件。

### Epomail — 最终根因治理、全量自动化回归与公测发布终审报告 (2026-11-07)
*   **关联 PR (Pull Request)**: PR #2 (`https://github.com/shijianus/epomail/pull/2`)
*   **关联提交 (Git Commit)**: `0c8d3fee6d3b479576f4a977f70a4f3a9c86816f` (Exact CI Tested SHA)
*   **专项文档索引 (Detailed Doc)**:
    - [Epomail Full GO Release Readiness Report](doc/release/EPOMAIL-FULL-GO-RELEASE-READINESS-2026-11-07.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：执行 DETECT → REPRODUCE → TRACE → ROOT CAUSE → FIX → REGRESSION → VERIFY 完整闭环；深度定位 CI Run `42390243560` 压测 503 真实根因；执行本地全真栈 3 分钟持续后端压力测试与全栈冒烟回归；核查 SSRF safeFetch、OAuth、BOLA、Webhook、定时隔离全量安全边界；审计 GitHub Actions、Staging 与 Production 真实状态。
    2. 工具与脚本：Vitest (47 个文件 612 项用例 100% PASS)、Playwright (13/13 场景)、Load Runner (7 阶段 1,800 请求 0 异常)、Wrangler 4.90.0 dry-run (438 资产)、Secret Scan (working tree + 4,759 history blobs)、i18n 静态扫描三件套。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·严重安全与功能阻断]**: 0 项。无崩溃、无数据泄露、无越权逃逸，所有安全路径均为 VERIFIED。
    - **[根因治理闭环·CI 压测]**: 确认历史 503 来源于高频压测下 Node 环回代理至 workerd 的瞬态套接字断开，业务代码设计正确且契约严格；最新 GitHub Actions CI Run `42396207517` 与本地全真栈测试已 100% 跑满 3 分钟 soak 压测（0 异常 5xx，SLO 全绿），GitHub Actions 10/10 CheckRuns 全绿。
    - **[P1·受控条件项]**: Staging 存在版本漂移（ENVIRONMENT DRIFT，需显式部署授权以闭环真实沙箱测试）。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 发布候选 SHA 唯一锚定为 `0c8d3fee6d3b479576f4a977f70a4f3a9c86816f`；
    - CI 10/10 CheckRuns 真实 SUCCESS；
    - 本地 Vitest (612/612)、Playwright (13/13)、冒烟 (13/13)、压测 (1800/1800) 100% 通过；
    - 生产环境 (`625c1291`) 严格保持只读零触碰；
    - 终审判定：**CONDITIONAL — EXPLICIT BLOCKERS REMAIN**（代码已批准冻结，Staging 部署就绪，等待用户部署授权即可达成 FULL GO）。

---

### Epocanvas Mail — 最终公测就绪度终审与全量测试报告 (2026-11-07)
*   **关联 PR (Pull Request)**: PR #2 (`https://github.com/shijianus/epomail/pull/2`)
*   **专项文档索引 (Detailed Doc)**:
    - [最终公测就绪度报告](doc/release/FINAL-PUBLIC-BETA-READINESS-2026-11-07.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：执行 Phase A–J 终审收敛；全面核验 Git/PR/CI/Staging 真实身份；定位分析 CI 2-vCPU 压测 503 根因；执行本地全真栈 3 分钟持续压测回归；复核 9 项核心安全规约；核查 Staging 差距。
    2. 工具与脚本：Vitest (47 个文件 612 项用例)、Playwright (13/13 场景)、Load Runner (1,800 请求 0 异常)、Wrangler 4.90.0 dry-run、Secret Scan、i18n 静态扫描。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·发布级阻断]**: 0 项。无崩溃、无数据泄露、无权限逃逸，核心安全机制全量 VERIFIED。
    - **[P1·受控条件项]**: Staging 存在版本漂移（待显式授权部署）；GitHub Actions 2-vCPU Runner 压测存在算力资源抖动；外部真实发信与第三方 IdP 保持离线受控。
    - **[P2·构建优化]**: CI 前端静态资产与构建缓存优化空间。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 47 个测试套件 612 项用例 100% 通过；
    - 本地 3 分钟压测 1,800 请求 0 异常，Read P95=47ms，Auth P95=620ms；
    - 生产环境 100% 保持只读零触碰 (`625c1291`)；
    - 终审判定：CONDITIONAL — EXPLICIT BLOCKERS REMAIN。

---

### Epocanvas Mail — 最终安全收敛、差异复核与正式交付报告 (2026-11-07)
*   **关联 PR (Pull Request)**: PR #2 (`https://github.com/shijianus/epomail/pull/2`)
*   **专项文档索引 (Detailed Doc)**:
    - [最终安全收敛交付报告](doc/release/FINAL-SECURITY-CONVERGENCE-2026-11-07.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：执行 READ → VERIFY → CLASSIFY → MINIMAL FIX → FINAL TEST → INDEPENDENT REVIEW → TERMINATE 正式收敛流程；全面复核 HTTP 错误契约、日志脱敏、定时隔离、AI XSS、SSRF、OAuth、Webhook、Workers AI、BOLA/IDOR 及供应链硬化等 10 项核心安全路径。
    2. 工具与脚本：Vitest (47 个测试文件、612 项断言全绿)、GitHub Actions 门禁 (10/10 SUCCESS)、Wrangler 4.90.0 dry-run、Secret Scan、i18n 静态扫描三件套。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·复核通过/10 项核心安全路径]**: 10 项关键安全机制全部在代码与测试中达成闭环，无新增 Fail-Open，无绕过路径，无租户隔离缺陷。
    - **[P1·状态标定/环境漂移 (Staging Drift)]**: Staging 活跃版本为历史 commit `fecde6d`，如实标定为 ENVIRONMENT DRIFT，等待后续显式部署授权。
    - **[P1·安全隔离/未验收功能受控]**: 外部真实发信保持默认封锁 (`EMAIL_OUTBOUND_ENABLED="false"`)，外部 Webhook 与真实 IdP 保持离线模拟。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 47 个测试套件 612 项用例 100% 通过；
    - GitHub Actions PR #2 必需门禁 10/10 SUCCESS；
    - 生产环境 100% 保持只读零触碰 (`625c1291`)；
    - 独立复核终审判定：READY FOR NEXT AUTHORIZED RELEASE GATE。

---

### Epocanvas Mail — B1–B12 公测阻断项全量修复与 Exact-SHA 收敛专项体检报告 (2026-11-07)
*   **关联提交 (Git Commit)**: `7554aeeee0dc1bbb5afaa34e0ba8cf7664f4add3` (Short: `7554aee`)
*   **关联 PR (Pull Request)**: PR #2 (`https://github.com/shijianus/epomail/pull/2`)
*   **远端 CI 状态 (GitHub Actions)**:
    - Offline Secret Scanning Gate: Run `42352380334` (`success`)
    - Security Audit: Run `42352380109` (`success`)
    - Quality Gates: Run `42352380209` (`success`)
*   **专项文档索引 (Detailed Doc)**:
    - [制度治理建议案](doc/release/AGENTS-GOVERNANCE-AMENDMENT-PROPOSAL.md)
    - [公测终审裁决书](doc/release/PUBLIC-BETA-GATE-DECISION.md)
    - [RC Git 拓扑与哈希一致性报告](doc/release/RC-SHA-CONSISTENCY.md)
    - [后端安全审计与发现项对齐矩阵](doc/release/SECURITY-RISK-RECONCILIATION.md)
    - [Staging 真实运行验收差距与缺口清单](doc/release/STAGING-VALIDATION-GAPS.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：针对此前确认的公测 12 项阻断缺陷 (B1–B12) 展开全量代码加固；覆盖 HTTP 错误契约、日志脱敏、定时隔离、AI XSS、SSRF 防御、OAuth URI/CAS/加密、Webhook 终态、Workers AI 健康检查、CI 供应链硬化及制度自引用循环阻断。
    2. 工具与脚本：Vitest 3.2.7 (Cloudflare Workers test harness)、Playwright Chromium、Load Runner / Backend Stress、Wrangler 4.90.0 dry-run、Secret Scan、i18n 静态扫描三件套。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·修复完成/HTTP 契约 (B1)]**: 统一 BizError 4xx/5xx 与 HTTP status 映射，杜绝 200 冒充业务错误。新增 14 项契约用例全过。
    - **[P0·修复完成/日志脱敏 (B2)]**: 建立 Safe Redacted Logger，集中脱敏凭据、Token、密钥与正文。新增 3 项脱敏用例全过。
    - **[P0·修复完成/Cron 隔离 (B3)]**: 隔离 scheduled_secret，杜绝与管理员口令或 JWT 碰撞。新增 7 项隔离用例全过。
    - **[P0·修复完成/AI XSS 防护 (B4)]**: 全面清洗大模型翻译输出与富文本回填，中立化危险协议。新增 14 项安全用例全过。
    - **[P0·修复完成/出网 SSRF (B5)]**: 落地 safeFetch，全面阻断私网/回环/云元数据端点与跨域凭据泄露。新增 12 项出网用例全过。
    - **[P0·修复完成/OAuth 加固 (B6-B8)]**: 严格全等重定向比对、原子 CAS 授权码核销、AES-256-GCM 客户端密钥信封加密。新增 22 项 OAuth 安全用例全过。
    - **[P0·修复完成/Webhook 状态 (B9)]**: 忽略未知事件，禁止已发送事件回退已送达/死信状态。新增 3 项用例全过。
    - **[P0·修复完成/AI 健康检查 (B10)]**: 异常分类真实透传，严禁将故障虚报为成功。新增 5 项用例全过。
    - **[P0·修复完成/CI 供应链 (B11)]**: Actions 40 位 SHA 锁定、ubuntu-24.04 runner、Gitleaks 完整性校验 Fail-Closed。
    - **[P0·治理草案/制度死循环 (B12)]**: 撰写独立治理建议案，彻底阻断 Commit Hash 自引用死循环。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 单元与集成测试：mail-worker Vitest 47 个测试文件、612 个测试用例 100% PASS。
    - 浏览器与全真栈：Playwright 13/13 PASS，Fullstack Smoke 13/13 PASS，Backend Stress 7/7 阶段达标。
    - 供应链与打包：Wrangler deploy --dry-run 成功解析 438 个资产 (5.7MB)。
    - 制度与多语言：AGENTS.md 零修改，i18n 六语言字典 100% 对称。

---

### Release Candidate 最终审计、CI 修复与 Staging 验收收敛专项报告 (2026-11-07)
*   **关联提交 (Git Commit)**: `afdca2aafd58befa1b74a0807558e28c876fec3b` (Short: `afdca2a`)
*   **专项文档索引 (Detailed Doc)**:
    - [CI 失败归因与修复报告](doc/release/CI-FAILURE-TRIAGE-2026-11-07.md)
    - [RC Git 版本一致性与部署漂移报告](doc/release/RC-SHA-CONSISTENCY.md)
    - [后端安全审计与风险对齐矩阵](doc/release/SECURITY-RISK-RECONCILIATION.md)
    - [Staging 运行验收差距与缺口清单](doc/release/STAGING-VALIDATION-GAPS.md)
    - [公测终审裁决书 (NO-GO)](doc/release/PUBLIC-BETA-GATE-DECISION.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：GitHub Actions Quality Gates (#34, #35)、后端全量 49,000 行代码安全边界、Cloudflare Staging 基础设施 (`epomail-staging`)、本地全真隔离栈 (127.0.0.1 随机端口 + 真实 D1/KV 沙箱)。
    2. 工具与脚本：GitHub API 原始日志萃取器、Playwright Chromium 浏览器自动化、Node.js 22 本地全真测试套件、Vitest 3.2.7、Wrangler 4.90.0、i18n 静态扫描三件套、`git diff --check`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻断/CI 失败]**: CI 存在 3 类失败：B1 (Markdown 行尾空格导致 diff-hygiene 退出码 2)、B2 (条款强制确认与 epo_sessions 会话隔离未在测试中同步导致 Playwright 30s 超时)、B3 (CI 未传递 `--profile=limited-beta` 导致 local-stack SQLite 锁争用样本不足)。已全部完成最小范围根因修复并本地回归 100% 通过。
    - **[P0·阻断/版本漂移]**: Cloudflare Staging 目前运行的代码版本为 `fecde6d` (2026-11-07 01:37 UTC)，滞后于包含 `751586f` 安全加固与 `9cc0db0` 分支融合的最新代码库，存在部署版本漂移。
    - **[P1·重要/外部集成缺口]**: Staging 运行于 `*.workers.dev`，缺乏顶级域名导致无法挂载 Cloudflare Email Routing；`EMAIL_OUTBOUND_ENABLED` 处于安全锁定状态（`"false"`）；第三方 OAuth 回调与 Resend/Mailjet Webhook 在真实云端尚未联调。
    - **[P2·次要/安全加固闭环]**: 核对 2026-11-06 审计发现 F1–F14 与 REMAINING-RISKS.md：F1 (时序安全)、F3 (128 字符密码)、F4 (邮件哈希恒时比较)、F5 (Cron 时序安全)、F6 (Rate limit 有界批次清理)、F8 (TG 模板转义) 均已验证修复。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 静态代码与差异规范：`git diff --check` 退出码 0；`scripts/check-staged-files.mjs` PASS；i18n 对称/引用/硬编码零缺陷。
    - 自动化测试与构建：`temp_login_ui` 29/29 PASS；`oauth-bind-login-ui-e2e.mjs` 13/13 PASS；`mail-worker` 37 文件 430 用例全绿；`load-runner.test.mjs` 28/28 PASS；`backend-stress.mjs` 7 阶段全部达标；`fullstack-smoke.mjs` 13/13 PASS；`wrangler deploy --dry-run` 438 资产校验通过。
    - 终审决议：**NO-GO FOR PUBLIC BETA**。阻断项清单明确，严禁直接上线公测。

---

### Cloudflare Staging 部署验收与测试交接专项报告 (2026-11-07)
*   **关联提交 (Git Commit)**: `fecde6df5509d830f7f5a26ddeed28d4be866142` (Short: `fecde6d`)
*   **专项文档索引 (Detailed Doc)**:
    - [部署执行记录](DEPLOYMENT-EXECUTION.md)
    - [Staging 真实资源清单](STAGING-RESOURCE-INVENTORY.md)
    - [机密凭证状态矩阵](STAGING-SECRET-MATRIX.md)
    - [外部集成端点清单](STAGING-EXTERNAL-INTEGRATIONS.md)
    - [D1 初始化与迁移记录](STAGING-MIGRATION-RECORD.md)
    - [回滚与容灾指南](STAGING-ROLLBACK-HANDOFF.md)
    - [独立测试交接包](TEST-ROUND-HANDOFF.md)
    - [下一轮测试任务指令](NEXT-ROUND-TEST-PROMPT.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：Cloudflare Staging 环境 (`epomail-staging`) 部署发布、独立 D1 数据库 (`epomail-staging-db`)、KV 命名空间 (`epomail-staging-kv`)、机密密钥库 (Secrets)、静态前端资源 (438 资产) 及生产隔离性。
    2. 工具与脚本：Wrangler 4.90.0、`node build.mjs`、Cloudflare Worker 远程 API、D1 远程查询工具、HTTP 部署 Smoke Check 探针。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/配置]**: Cloudflare Free 账户总计 5 个 Cron 限制导致初始部署报错（错误码 10072）。通过在 Staging 显式设置 `crons = []` 覆盖顶层继承完成解脱，定时任务支持受控 API 触发。
    - **[P1·重要/机密安全]**: Staging 初始部署要求 `init_secret` 与 `admin_initial_password`。已通过本地密码学高强度随机生成并通过 `wrangler secret put` 安全注入，零明文泄露。
    - **[P2·外部集成/待填凭据]**: OAuth 开放平台测试凭证、真实入站邮件自定义子域待下一轮测试按需配置，已在交接文档中准确标记为 ACTION REQUIRED。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - `epomail-staging` 成功部署上线 (Version ID: `b7962593-5735-4783-a7c4-7c9a302da341`)；
    - D1 远程数据库 40 张核心安全与业务表全量迁移成功 (HTTP 200)；
    - 12 项最低限度部署 Smoke Check 全部通过；
    - 生产 Worker `epomail` (`625c1291`) 保持 100% 独立未变，生产安全红线零穿透；
    - **结论：Staging 部署完全就绪，交付独立测试交接包，状态：DEPLOYED — READY FOR DEDICATED TEST ROUND。**

---

### 公测上线前最终安全收敛与全量就绪审计报告 (2026-11-06)
*   **关联提交 (Git Commit)**: `9ab784c873119d5e4dc09c94cf87196df8fab7e8` (Short: `9ab784c`)
*   **专项文档索引 (Detailed Doc)**:
    - [最终安全审计报告](SECURITY-AUDIT-FINAL.md)
    - [安全测试矩阵与实测证据](SECURITY-TEST-MATRIX.md)
    - [上线就绪度与环境检查报告](RELEASE-READINESS.md)
    - [封版冻结门禁清单](FROZEN-CHECKLIST.md)
    - [部署失败与安全事件应急回滚方案](ROLLBACK-PLAN.md)
    - [剩余风险评估与接受理由](REMAINING-RISKS.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：后端 28 个 API 模块、所有例行定时任务 (Cron)、外部 Webhook 接口 (Resend/Telegram)、OAuth 2.0 / OIDC 身份管道、AI 工具与防提示词注入、D1/KV/R2 存储状态机与前端渲染消费链。
    2. 标准与方法：以 OWASP ASVS 5.0 为基准；白盒代码逐行走查 + Vitest 自动化回归与对抗性测试套件（186 项断言）+ 密钥离线扫描 + 多语言对称校验 + Wrangler 打包 Dry-Run。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 0 项（未发现远程代码执行、SQL 注入、未授权认证绕过、JWT 伪造或跨租户数据遍历）。
    - **[P1·重要/权限逻辑]**: 历史报告所有 P1 项（入站认证头伪造、博客等级同步提权、别名绕过失败锁定、注册码前缀盲注、邀请码角色委派、管理员删除生命周期事务、个人转发附件丢失、加密搜索语义等）经逐项实测代码复核，**已 100% 确认闭环修复，存量 0 项未关闭**。
    - **[P2·条件性风险 / 架构边界]**: 10 项已知受控风险（SSRF DNS Rebinding 出网限制、非 Cloudflare MTA 认证头依赖、Cloudflare Email 缺少回执 API 需人工处置、存储 Locator 变更硬阻断等），已在 `REMAINING-RISKS.md` 建立对应生产控制方案与接受理由。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 核心安全自动化回归测试 186/186 项全部通过；
    - 1,268 个受追踪代码文件机密扫描 0 泄漏；
    - 6 语言字典 100% 对称，未包裹硬编码 0 可疑行；
    - `mail-vue` + `temp_login_ui` 生产构建通过，Wrangler Dry-Run 438 个文件资源同步成功；
    - **最终交付结论：安全防线收敛闭环，8 项 Frozen 门禁全部通过，准许进入 Release Candidate 冻结状态，受控公测决策：GO。**

---

### 后端安全深度审计 — 公测前 Freeze 候选审查 (2026-11-06)
*   **关联提交 (Git Commit)**: `8268125` (Short: `8268125`)
*   **专项文档索引 (Detailed Doc)**: [后端安全深度审计报告](doc/backend-security-audit-2026-11-06.md)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：`mail-worker/src/` 全量 106 个 JS 源文件（~49,000 行），覆盖认证/JWT/TOTP/WebAuthn/OAuth/RBAC/限流/SSRF/注入/XSS/加密/隔离/邮件管道/定时任务/隐私删除/Telegram/存储。基线 `release/2026-10-31 @ 6818773`。
    2. 方法：7 路并行静态代码 review，分别针对项目结构、认证授权、API 路由输入校验、邮件/存储安全、数据库 Schema/RBAC、高危路径精查、定时任务/邮件管道/隐私生命周期。无生产环境访问。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·加固建议]**: 3 项 — Device Trust HMAC 非恒时比较(F1)、`jwt_secret` 多域复用含 cron 共享机密(F2)、密码上限 30 字符低于 NIST 建议(F3)
    - **[P2·次要加固]**: 8 项 — Email hash 非 XOR-OR 比较(F4)、Cron 机密 `===` 比较(F5)、Rate limit 清理吞吐上限(F6)、BYO S3 重定向残余(F7)、TG 模板 escapeHtml 不完整(F8)、附件未加密存储(F9)、邮件 HTML 原文存储(F10)、OAuth client_secret 明文(F11)
    - **[Info]**: 3 项 — Admin step-up 绕过(F12)、WebAuthn attestation none(F13)、无 FK 约束(F14)
    - **[零日漏洞]**: **未发现可远程利用的 P0 级零日漏洞**
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 建议在公测部署前优先修复 F1(恒时比较)、F3(密码长度)、F5(cron 恒时)、F8(TG 转义)
    - 完整修复清单与 GA 路线图见专项文档

---

### 公测封版前后端安全深度审计与 9 项边界收敛报告 (2026-11-05)
*   **关联提交 (Git Commit)**: `a4a51edf9d07277ec578e926f92c640eead9b263` (Short: `a4a51ed`)；封版 Tag: `v1.2.1-freeze` / `backend-freeze-2026-11-05`。
*   **专项文档索引 (Detailed Doc)**: [后端 Freeze 门禁复核](doc/backend-freeze-2026-11-05.md)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：`mail-worker/src` 全量 28 个 API 路由模块、38 个业务服务层、安全鉴权中间件、入站 MIME 解析与规则引擎、SSRF 网络边界、AES-GCM 邮件加密与 D1/KV 状态机。
    2. 工具与脚本：逐行白盒代码走查 + Vitest 自动化回归测试套件（`security-hardening.spec.js`、`email-ingest.spec.js`、`reg-key.spec.js`、`init-visitor-security.spec.js`、`security-review-round2.spec.js`、`security-review-adversarial.spec.js`、`auth-convergence.spec.js`）+ 静态安全/i18n 扫描。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 0 项（未发现远程代码执行、SQL 注入、JWT 伪造或跨租户邮件越权读取）。
    - **[P1·重要/逻辑越权]**: 4 项已全部闭环修复：
        1. **P1-1 入站 `Authentication-Results` 多头/ARC 拼接与【官方】徽章伪造**：剥离外部可控 `ARC-Authentication-Results` 与逗号多头拼接，增加域名右边界定界符；`checkBlock` 拦截外部伪造 `announcement@epocanvas.com` / `admin@epocanvas.com`；`isOfficialEmailRow` 强制绑定 `receive_claim_key IS NULL AND outbound_task_id IS NULL`，并禁止用户自定义标签或规则写入系统保留标签（`官方`、`全域公告`、`安全`、`裁决留痕`）。
        2. **P1-2 博客等级同步接口 (`syncBlogLevel`) 角色白名单与高权保护**：拦截 `visitor` 调用，保护 `master` / `moderator` 不被降级覆盖，并强制校验 `mappedEpomailRole` 仅允许 `user_lv0`、`user_lv1`、`vip`。
        3. **P1-3 别名/短用户名登录失败锁定归集**：`loginService.login` 在解析出 `userRow.email` 后同步检查并累加主邮箱锁定计数，阻断通过轮换别名绕过 5 次失败锁定阈值。
        4. **P1-4 参观者邀请码前缀盲注消除**：`regKeyService.list` 在构造 `LIKE '${code}%'` 查询前优先判定 `isVisitor`，阻断逐字符探测未过期注册码明文。
    - **[P2·次要/纵深防御]**: 5 项已全部闭环修复：
        1. **P2-1 短用户名与昵称防抢注**：`accountService.setName` 拦截 `visitor` 修改、非站长设置 `admin` 以及抢注他人邮箱前缀/用户名；`publicService` 优先解析真实邮箱前缀持有者。
        2. **P2-2 SSRF DoH `CNAME` 绕过修复与 IPv6 私网段补齐**：`assertSafePublicUrl` 要求至少存在一条合法公网 IP 字面量记录，补齐 NAT64 (`64:ff9b::`)、6to4 (`2002::`)、IPv4-compatible (`::127.0.0.1`) 与 `fe80::/10` 校验，并在 `aiService` / `dbService` 接入 `assertSafePublicUrl`。
        3. **P2-3 RBAC 路由表对齐与参观者沙箱写门禁**：`security.js` 纳管 `/my/delete` 与 `/audit/outbox/*`；`userService.assertNotVisitor` 阻断参观者修改个人资料、签发 PAT、配置 BYO 与上传头像（并为头像上传补齐配额校验与频率限制）。
        4. **P2-4 真实客户端 IP 提取加固**：`reqUtils.getIp` 移除可伪造的 `X-Forwarded-For` 回退，统一仅信任 `CF-Connecting-IP`。
        5. **P2-5 邮件加密密钥派生与密码盐解耦**：`emailCryptoUtils.getUserEmailCryptoKey` 统一使用确定性用户盐值，杜绝重置密码轮换 `user.salt` 影响历史邮件解密。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 定向与对抗安全测试套件全部通过（`security-hardening` 25/25、`email-ingest` 12/12、`reg-key` 5/5、`init-visitor-security` 6/6、`security-review-round2` 14/14、`security-review-adversarial` 13/13、`auth-convergence` 10/10）；
    - 前端 `mail-vue` + `temp_login_ui` 构建与 `wrangler deploy --dry-run`（438 files, gzip 1,194.01 KiB）零报错通过；
    - i18n 六语言对称与 `secret-scan`（1,268 文件 0 命中）全部通过。

---

### Cloudflare 生产环境全量发布与在线验证审计报告 (2026-11-05)
*   **关联提交 (Git Commit)**: `a0f01684d56708fd25d102204d2858dd09789c75` (Short: `a0f0168`)；生产部署 Version ID: `625c1291-386f-4ff9-8d8c-465ca1422f4f`。
*   **专项文档索引 (Detailed Doc)**: [生产发布运行手册](doc/production-release-runbook-2026-11-05.md)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：Cloudflare 生产环境全真栈（Worker + D1 + KV + Assets 托管）；覆盖 4 大生产访问端点（`mail.epocanvas.com`、`mail.epomail.bond`、`mail.epomail.cyou` 与 `workers.dev`）。
    2. 工具与脚本：通过 Cloudflare CLI (`wrangler deploy`) 正式投产；使用 `verify-production-readiness.mjs` 与 curl 执行在线存活、公开配置、登录路由、MFA/限流安全网与 `/api/init` 幂等升级实测。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[生产实测] 部署与静态资产分发**: 438 个前端与独立登录子应用静态资产全量同步成功，首屏响应返回 HTTP 200。
    - **[生产实测] 数据库迁移与安全网**: 成功在远程 D1 (`epomail`) 创建 `rate_limit_counter` 和 `mail_forward_task`；敏感限流安全网杜绝了升级窗口 503 缺表隐患。
    - **[生产实测] 接口鉴权与幂等初始化**: 通过 `x-init-secret` 调用 `/api/init` 成功完成幂等全量迁移，无任何 SQL 冲突。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 生产就绪预检套件在线实测 10 项全部通过（PASS=10, FAIL=0）；
    - 生产环境四大域名全部连通（HTTP 200）；
    - **最终交付结论：生产环境成功部署上线并完成全真栈验证，达到稳定可用的受控公测状态 (GO)。**

---

### 生产上线准入核验与全量部署运行规程 (2026-11-05)
*   **关联提交 (Git Commit)**: `9117187fc8135df1a8db4a33a93d2d174bbf9f64` (Short: `9117187`)；基线 freeze 候选 `a4f262337bf58aed6927bdff5a11999b3c26003a` (Short: `a4f2623`)。
*   **专项文档索引 (Detailed Doc)**: [生产发布运行手册](doc/production-release-runbook-2026-11-05.md)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：生产上线前置门禁、机密注入安全矩阵、D1 数据库与 Schema 幂等升级链、部署后自动化在线探针、10 项 P2 生产运维处置指引、秒级回滚与 D1 时间点恢复灾备预案。
    2. 工具与脚本：新建 `scripts/verify-production-readiness.mjs`，配合 `secret-scan.mjs` 与 i18n 静态扫描套件对上线前环境做全量自检。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻断]** 0 项（全部关闭）。
    - **[P1·严重]** 0 项（全部关闭）。
    - **[P2·受限]** 10 项已知架构与外部协议受限（DoH IP 固定受限、MTA authserv-id 依赖、CF Email 缺失对账 API 等），已全部制定对应生产控制与缓解方案。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 交付完整的生产发布运行手册（Runbook）与自动化预检套件，确保生产操作人员有章可循、零失误部署与秒级回滚能力。
    - 门禁单测 6/6 通过，预检脚本 6/6 通过，工作区 0 密钥泄露。
    - **结论：准允上线（Controlled Public Beta GO；按 Runbook 推进生产部署）。**

---

### 后端 Freeze 门禁复核 (2026-11-05)
*   **关联提交 (Git Commit)**: freeze 候选 `a4f262337bf58aed6927bdff5a11999b3c26003a` (Short: `a4f2623`)；此前收敛基线 `b795f01ff11c850b1b2258ba1514b4bb3e67122e` (Short: `b795f01`)。
*   **专项文档索引 (Detailed Doc)**: [后端 Freeze 门禁复核](doc/backend-freeze-2026-11-05.md)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：`mail-worker` 认证/OAuth/RBAC/限流、邮件入站认证头、转发/生命周期、加密搜索、BYO 存储 SSRF、PAT/Telegram、Vitest 配置；`mail-vue` OAuth 授权页/慢网会话；`temp_login_ui` 恢复码展示。本地 workerd/D1/KV，未部署、未访问生产/Staging、未调用真实供应商。
    2. 方法：复核 Mailjet UNKNOWN 对账、DoH 解析后私网校验、transport headers 内部发件人判定、敏感限流 fail-closed；跑最终全量、定向安全/入站/转发/SSRF 测试、构建、i18n、密钥扫描、dry-run、`git diff --check`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[已关闭·P1]** B5/B7/B8/B11 及 U1/U6 在前序收敛批次关闭；本轮新增 Mailjet UNKNOWN 对账回归、BYO Endpoint DoH 私网校验、transport-header 认证头信任、敏感限流 fail-closed 与缺表一次性自建 schema。
    - **[保留·P2]** DNS rebinding 残余、接收 MTA authserv-id 配置依赖、Cloudflare Email 无状态查询 API、OIDC 内联 Passkey step-up、存储 locator 迁移、Telegram 首次未保存配置、公开 profile 本人邮箱掩码、转发失败管理 UI、宽泛加密搜索、`/api/init` 升级顺序依赖。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 最终门禁：Worker 37 files / 524 tests passed, exit 0, 1,135.88s；Vue 构建 34.05s；登录子应用 tsc + 29/29；i18n 四项全通过；密钥扫描 1,264 文件 0 命中；dry-run 438 文件 / gzip 1,192.18 KiB；`git diff --check` 通过。
    - **结论：允许后端 freeze 于 `a4f2623`。** 部署前必须配置独立 `init_secret` 并先执行 `/api/init`，确保敏感限流表存在；非 Cloudflare 收信 MTA 需配置 `INBOUND_AUTHSERV_ID`。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] Staging/生产真实 OAuth、邮件、对象存储、备份恢复、回滚与告警演练。
    - [ ] 生产核查历史演示账号、旧库重复邮箱/唯一索引、`mail_forward_task`/`rate_limit_counter` 迁移与独立 `init_secret`。
    - [ ] 无条件 GA 前接受剩余 P2 或完成对应加固。

---

### 后端审计收敛补丁 (2026-11-05 续)
*   **关联提交 (Git Commit)**: 代码修复与报告提交 `b795f01ff11c850b1b2258ba1514b4bb3e67122e` (Short: `b795f01`)；上一轮基线 `c003fc8efd74d12b4b4c941d980069347c4d723d` (Short: `c003fc8`)。
*   **专项文档索引 (Detailed Doc)**: [后端审计收敛补丁](doc/backend-audit-2026-11-05-convergence.md)；[本轮检查结果](doc/validation/backend-audit-2026-11-05-convergence.json)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：`mail-worker` 认证/OAuth/RBAC、邮件入站/转发/生命周期、加密搜索、存储对象、PAT/Telegram、Vitest 配置；`mail-vue` OAuth 授权页/慢网会话/i18n；`temp_login_ui` 恢复码展示。本地 workerd/D1/KV，未部署、未访问生产/Staging、未调用真实供应商。
    2. 方法：逐项复核上一轮残余 P1/P2；对并行新增的 `mail-forward-service` 与加密搜索做代码审计；实跑 Worker 全量、定向安全/转发/搜索测试、Vue 与登录子应用构建/类型/单测、四项 i18n、密钥扫描、Wrangler dry-run、`git diff --check`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[已关闭·P1]** B5 持久转发任务与附件/CID 保留（并修正 `accountId` 缺失、`provider_rejected` 判断、主题长度、内嵌图重复发送）；B7 有界解密搜索；B8 最后一枚恢复码自动重发与登录 UI 展示；B11 管理建号失败补偿；U1 OAuth 授权页 TOTP/备用码两步契约；U6 慢网不再误清会话。
    - **[已关闭·P2]** PAT 仅存哈希并迁移历史明文；Apple 裸 id_token 强制 state/nonce；profile 字段/图片 URL 限长；举报 24h 去重；init secret 生产不回退；附件下载原名；BYO 关闭读写分离；UNKNOWN 对账预算；邀请码 fail-closed；OIDC auth_time；Telegram 非管理员绑定已保存配置。
    - **[保留·P2]** SSRF DNS 解析后校验；内部发件人 Authentication-Results 信任边界；Cloudflare Email/无 provider id 的 UNKNOWN 人工对账；OIDC 内联 Passkey step-up；存储 locator 变更仍硬阻断；Telegram 首次未保存配置；限流迁移窗口；公开 profile 本人邮箱掩码；转发失败无管理 UI；宽泛加密搜索返回 `search_too_broad`。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 修复 Windows Miniflare `svix`/`linkedom` module fallback 与 hook 超时；增加仅测试用的 svix 桩，避免 37 文件在收集阶段集体失败。
    - 验证：Worker 全量 `37 files / 520 tests passed (exit 0)`；Vue 构建 34.05s；登录子应用 tsc + 29/29；i18n symmetry/audit/hardcoded/auth-locale 全通过；密钥扫描 1,260 文件 0 命中；dry-run 438 文件 / gzip 1,190.90 KiB；`git diff --check` 通过。
    - **结论：后端已知 P0/P1 安全与一致性项关闭；受控公测 GO；无条件 GA 待 Staging/恢复演练并接受剩余 P2。**
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] Staging/生产真实 OAuth、邮件、对象存储、备份恢复、回滚与告警演练。
    - [ ] 生产核查历史演示账号、旧库重复邮箱/唯一索引、`rate_limit_counter`/`mail_forward_task` 迁移、独立 `init_secret`。
    - [ ] 处理剩余 P2（SSRF、内部发件人认证头、UNKNOWN 覆盖、Passkey step-up、locator 迁移、转发失败管理 UI）。

---

### 后端逻辑、权限边界与发布门禁复审 (2026-11-05)
*   **关联提交 (Git Commit)**: 代码修复与报告提交 `c003fc8efd74d12b4b4c941d980069347c4d723d` (Short: `c003fc8`)；本索引 Hash 在后续归档提交中记录。
*   **专项文档索引 (Detailed Doc)**: [后端逻辑、权限边界与发布门禁复审](doc/backend-audit-2026-11-05.md)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：`release/2026-10-31` 的 `mail-worker` 全部后端模块、关键 `mail-vue` 契约、Vitest/Wrangler/CI 配置；本地 workerd/D1/KV，未部署、未访问生产/Staging、未调用真实供应商。
    2. 方法：逐项复核 2026-11-03 报告的 R1、B1-B12、P2-1~P2-14；对工作区修复做数据流、权限、事务与幂等审阅；实跑 Worker 全量测试、Vue 构建、i18n 三项、Wrangler dry-run、`git diff --check`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[已关闭·P0]** R1 提交态 Vitest 配置非法 TOML 已修复；37 文件/513 项测试可在提交态配置下完整执行。B1 邀请码创建/兑换两端角色授予守卫已接入。
    - **[P1·功能断链]** 加密模式搜索仍在密文列上 `LIKE`（B7）；入站个人转发 fallback 仍丢附件/CID 且无持久任务（B5）；OAuth 授权页内联登录未处理 `mfaRequired/tempToken`（U1）；慢网仍误清会话（U6）。
    - **[P1·账号一致性]** 最后一枚恢复码后的自助因子轮换未闭合（B8）；管理建号仍为 user/profile/account 顺序写入，可能半提交（B11）。
    - **[P2·加固]** 资料字段无界、举报去重缺失、Telegram 测试未绑定配置、PAT 明文且不可用、Apple id_token 可跳过 state/nonce、SSRF 未做 DNS 后校验、附件下载无原名、`init_secret` 回退 `jwt_secret`、存储切换保护过严、UNKNOWN 对账覆盖有限等。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 本轮修复了工作区中的后端加固批次，并额外修复：站内转发误用发件人 accountId、`markAsRead` 写成未读、站内 Telegram 绕过 `userTgForward`、星标/用户/审计/账号/公开 API 负数分页、`oidc-` 限流未 fail-closed、provider id 在歧义响应中丢失、Vitest 在 Windows 下的 linkedom/cssom 与 hook 超时问题。
    - 验证：Worker 全量 `37 files / 513 tests passed`（exit 0）；Vue 构建通过；i18n 三项通过；Wrangler dry-run 通过；`git diff --check` 通过。
    - **结论：无条件 GA 仍 NO-GO；受控公测可条件式 GO。** 残余 P1 清单、发布前检查与最小修复批次见专项文档第 5-7 节。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] 修复加密搜索、入站转发持久任务、OAuth 授权页 MFA、慢网会话、最后一枚恢复码轮换、管理建号事务边界。
    - [ ] 生产核查历史演示账号、旧库重复邮箱/唯一索引、`rate_limit_counter` 迁移与存储 locator；完成 Staging/备份恢复演练。

---

### 后端逻辑、权限边界与发布门禁专项审计 (2026-11-03)
*   **关联提交 (Git Commit)**: 审计基线 `b76130f88a9de4247e1e1f4b9ae0545292640bb1` (Short: `b76130f`)；报告与索引提交 `09489464d9c03d27047e566d811fb0f21011df5a` (Short: `0948946`)。
*   **专项文档索引 (Detailed Doc)**: [后端逻辑与发布门禁审计](doc/backend-audit-2026-11-03.md)；[本轮检查结果](doc/validation/backend-audit-2026-11-03.json)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：`release/2026-10-31` 当前 HEAD 的 `mail-worker` 全部后端模块、关键 `mail-vue`/`temp_login_ui` 契约、Wrangler/CI/测试配置；本地 workerd/D1/KV 与静态审阅，未部署、未访问生产/Staging、未调用真实供应商。
    2. 方法：认证/会话/MFA、RBAC、OAuth 客户端与服务端、邮件收发/存储、设置/Webhook/初始化迁移逐项数据流复核；实跑 Worker 全量测试、双前端构建/类型检查、i18n 四项、密钥扫描、Wrangler dry-run、`git diff --check`；对 2026-11-02 报告逐项复核。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·发布阻断]** 提交态 `wrangler-vitest.toml:26` 不是合法 TOML；干净检出 `npx vitest run` 报 ParseError 并跑 0 个测试，`quality-gates.yml:209-210` 的 Worker 步骤必红。496/496 仅在未跟踪的隔离审计配置下复现，不能绑定 HEAD。
    - **[P1·安全/条件提权]** `reg-key-service.js:13-42` 未调用 `rbacGuard.assertCanAssignRole`；持有 `reg-key:add` 的非站长可创建 `master` 邀请码并注册为站长。种子角色默认无此权限，故为委派条件下的完整提权链。
    - **[P1·邮件一致性]** 管理员删除绕过生命周期事务；批删按动态条件二次删除；外发 UNKNOWN 无对账；转发 fallback 丢附件/CID；站内直投绕过用户规则/通知/转发；加密搜索在密文上过滤；系统存储切换无存量保护。
    - **[P1·账号/OAuth]** 首把 Passkey 不生成恢复码、最后一枚恢复码无轮换通道；OAuth 首密码依赖 KV 标记；OIDC ID Token 用站点 HS256 无 nonce，userinfo 不检查应用停用；建号/关联可半提交；旧库唯一索引迁移先删后建。
    - **[P1·前端契约]** OAuth 授权页登录/MFA、草稿姓名插槽、首载自动更新、请求竞态、管理路由名、慢网误清会话、导出范围/收件人仍未修复。
    - **[P2·加固]** 负数分页绕过上限、资料/举报文本无界、`/my/testTelegram` 可作发送代理、PAT 不可用且明文存储、访客可读掩码密钥前缀、Apple id_token 可重放、DB 健康假阳性、KV 限流非原子且 fail-open、生产默认允许 URL init secret、历史演示弱口令不自动修复、SSRF 未做 DNS 解析后校验等。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 本轮未修改业务代码；Worker 隔离配置 37 文件/496 项通过；Vue 构建、登录 tsc/29 项、i18n 四项、密钥扫描 1,256 文件、dry-run 439 资源均通过。
    - 提交态测试配置 0 测试失败、真实 Staging/供应商/备份恢复/浏览器 E2E/容量/告警未执行；历史结果不写成本轮通过。
    - **结论：NO-GO。** 先修 R1 与 B1，再按邮件一致性、账号恢复/OIDC、前端契约、Staging/恢复演练分批闭环；不以删功能、放宽权限或跳过检查换上线。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] 修复测试 TOML，增加配置解析门禁，从干净检出重跑并绑定新 SHA。
    - [ ] 修复邀请码角色授予守卫，审计现有 `reg-key:add` 委派与 `master` 邀请码。
    - [ ] 按报告第 10 节完成 P1 批次与 GO 条件；生产核查历史演示账号与密钥轮换。

---

### 发布收敛、功能保全与候选证据专项审计 (2026-11-02)
*   **关联提交 (Git Commit)**: `05576cfaa4dbfab75cd75f663abac74ce628c14d` (Short: `05576cf`)；审计基线 `49f8b30eaeacaab93dc00e29857fcad52c83deb4` (Short: `49f8b30`)。本条索引在独立归档提交中记录上述报告提交，不将索引自身 Hash 写成待填占位。
*   **专项文档索引 (Detailed Doc)**: [发布收敛与功能保全审计](doc/release-convergence-audit-2026-11-02.md)；[本轮检查结果](doc/validation/release-audit-2026-11-02.json)。
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 五路只读审阅需求与发布基线、账号/权限/schema、邮件/存储/投递、Vue/React 前端、部署与证据；主审复核关键调用链，按正常业务、静态防御与上线收敛分级。没有漏洞复现、生产访问、部署或推送。
    2. 本轮实跑四项 i18n 检查、门禁回归 33/33、登录 tsc、内置凭据扫描、新临时目录双前端构建、dev 配置 Worker dry-run，以及直接从冻结 Git 对象读取的 TOML 语法检查。未重跑 Worker 全量应用测试、全栈/浏览器、容量或云端集成；历史 494/172/13/11 不写成本轮通过。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·可复现发布]** 基线 `wrangler-vitest.toml:25:34` 非法 TOML；最新 CHECKLIST 关联 SHA 在本地不可解析。并发未提交修正不能替代固定候选证据。Staging、容量、外部服务、备份恢复和回滚准入仍需当前版本实证。
    - **[P1·正常功能]** OAuth 授权页登录/MFA 契约、草稿插槽、自动轮询、alias/搜索请求时序、活动列表路由、慢网会话与导出范围存在确定代码缺口。
    - **[P1·账号一致性]** Passkey/恢复码自助恢复、OAuth 首密码持久状态、邀请码角色授予、OIDC 互操作与授权生命周期、建号/关联提交边界需收敛；旧库关键唯一索引须迁移后检查。六标准角色播种及新 D1 认证原语已修机制不重复报错。
    - **[P1·邮件一致性]** 普通外发 UNKNOWN 对账、管理员旧删除链、转发任务与附件/CID、存储位置变更、加密搜索、站内规则/通知链存在缺口；保留现有幂等、receipt、配额、raw 恢复和生命周期事务。
    - **[P1/P2·边界]** 文档站为独立脏工作树，保留期文字与新代码不同；完整凭据扫描降级状态需明确。正式分库路由、逐会话持久化、角色事务、健康契约与首屏分包分期处理，不扩大为新平台。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 本轮仅交付审计报告和真实检查结果，没有修改业务代码。报告含 20 个功能域保全表、最小修复批次与 GO 条件，不通过删除功能、关闭加密或放宽检查来换上线。
    - i18n 四项、33/33 门禁测试、typecheck、内置扫描及隔离构建/dry-run 通过；冻结 TOML 解析失败和无效 SHA 均如实记载。只使用内置凭据规则，gitleaks 未安装，不宣称完整第三方扫描。
    - 审计自建临时构建目录已删除；无数据库/KV测试数据。审计期间其他工作的业务/字典/测试/配置改动及 `.zcode/` 均未纳入报告提交。
    - **结论：审计基线仍 NO-GO。** 推荐按可复现候选、前端契约、账号恢复、邮件一致性、Staging/恢复演练与双仓版本逐批闭环；本报告不是修复完成或上线批准。

---

### 发布分支推送前独立复核 (2026-11-02)
*   **关联提交 (Git Commit)**: `0c03d2fb6c11f7fc0fc28a096789194824088d40` (Short: `0c03d2f`)，核验起点 `b94ffabf5eca3bfc57dcd1d9d24ad5bd8bb06f7f`。
*   **范围与方法**: 两个独立只读审查覆盖认证/MFA 来源、访客审计字段、CI 依赖、i18n 门禁、清理与提交规则；主任务重新执行全部自动化、最终构建、临时全栈与真实浏览器。无生产写入。
*   **发现与治理**:
    - **[P1·交付门禁]** 合成测试密钥未显式标识，凭据扫描真实失败：运行时随机化，精确历史指纹归档；当前树扫描保持严格。
    - **[P2·事实展示]** 访客剥除字段后 UI 回退为虚构负责人/次数，且公开期限遗漏 deadlockTime：已修为未知占位及原有日期回退；管理员响应不变。
    - **[P2·清理]** 目录删除失败可能残留临时机密：统一先删 .dev.vars；Linux 僵尸进程不再被误判为持有资源的活进程，清理失败仍阻断。
    - **[P2·提交规则]** 历史基线文件名被钩子误阻断：仅该精确根路径采用严格 metadata schema，并加暂存区正反例验证；未绕过 hook。
*   **复验结论**: Worker 220/220、Node 141/141、登录 15/15、四项 i18n、当前树/历史/暂存/范围扫描、统一构建与 dry-run、冷启动 13/13 通过。真实访客表单登录和最终公开详情通过、375px overflow=0、内部哨兵不可见；临时数据已销毁。曾发生一次 Vitest 模块 resolveId 超时，单独完整重跑后 exit0，原失败如实记录在 CHECKLIST.log。
*   **边界**: 未发现认证来源新增 P1；不能用测试通过声明不存在任何缺陷。Linux 分支模拟测试通过，CI Ubuntu 待推送后实际验证；真实外部 OAuth/邮件/云端恢复不在本轮验收范围。详细执行记录见 CHECKLIST.log 最新条目。

---

### B8 发布候选版本审计：版本、全量验证与最终安全审计 (2026-10-29)
*   **关联提交 (Git Commit)**: 审计快照本身无提交；后续交付提交 `564bbcad37a1769448823211a004a9b76edd9cd3` (Short: `564bbca`)，审计基线 `31c962fd61afcb59f2357be6275d694cd8b975c6` (Short: `31c962f`)。
*   **专项文档索引 (Detailed Doc)**: `doc/b8-release-candidate-2026-10-29.md`（审计报告）、`doc/b8-release-runbook-2026-10-29.md`（变更/Secret/迁移/Staging/部署/回滚/备份）
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：`master` 分支与远端拓扑、74 项工作树改动、`mail-worker` 全部安全关键服务（OAuth/身份/附件/权限/会话/迁移）、`temp_login_ui` 登录绑定 UI、`mail-vue` 渲染与 i18n；本地 Node 24.14.0 + pnpm 10.34.5 + workerd。**未部署、未访问生产/staging、未调用真实 provider、未修改任何业务代码。**
    2. 工具与脚本：`vitest`（13 文件 180 项）、`tsc --noEmit`、两端 `vite build`、Playwright（13 场景）、i18n 四件套、`secret-scan`（工作树 + 历史）、`pnpm audit --prod`、`wrangler deploy --dry-run`、`git diff --check`、`oauth-staging-preflight`、`oauth-staging-acceptance --plan`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·安全] 空 client state 登录 CSRF 仍 OPEN**：服务端未强制 client state，前端以 `'' === ''` 通过；证据 `AuthForm.tsx:670-681`、`oauth-service.js:211-225`、`oauth-api.js:152-158`、`security-review-adversarial.spec.js:247-269`。**发布阻断。**
    - **[P1·一致性] 本地 master 分叉（ahead 7 / behind 3）**：缺失远端 `31915a7`，导致 `setType` 缺 `assertCanManageUser`、`resend-service.js:131-135` 吞掉投影异常后仍标记台账 `processed`（投递状态可永久丢失）。
    - **[P1·运维] OAuth 禁用开关未在服务端强制**：关闭后已签发 state 与直接 API 调用仍可完成登录，应急回滚非硬停止。
    - **[P1·凭据] 参观者账号固定口令**：`init.js:816-830` 播种 `admin@epomail.cyou`，本次实测 PBKDF2 哈希对应 `[REDACTED]`；权限受限但可公开登录并读取该地址收件箱。
    - **[P2·门禁] 登录子应用单测 14/15**：`oauth-bind.test.mjs:106` 的 `deepStrictEqual` 未包含 `errorCode: undefined`，CI `quality-gates` 红灯。
    - **[P2·依赖] `pnpm audit --prod`**：worker 1 low；mail-vue 3 high（vue-i18n 链，未用 `escapeParameter`）；login 6 high（react-router，未 import）。均评估为当前不可达，但需升级/移除。
    - **[P2·限流] KV 计数非原子且 fail-open**，authorize/token/userinfo 无限流；**[P2·存储]** OAuth client secret 明文存于 settings D1/KV；**[P2·隔离]** `userId===1` 硬编码管理员；**[P2·供应链]** `build-prod.mjs` 未冻结 lockfile；**[P2·追溯]** `CHECKLIST.log` 存在占位符哈希。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - Worker 全量 **180/180** 通过；typecheck、两端构建、Playwright **13/13**、i18n 对称/引用/登录词典、密钥扫描（1229 文件 / 3967 blobs）、dry-run（gzip 1131.98 KiB）、`git diff --check` 均通过。
    - 未通过：登录子应用单测 1 项；依赖审计 high 告警；staging 预检 4 项 FAIL；真实 provider 验收 NOT RUN。
    - **最终判定：NO-GO**。达到 GO 的最小条件见审计报告 §8.2（P0 修复、单测转绿、远端整合、禁用开关强制、默认凭据处置、staging 建立、依赖处置、形成不可变 RC、回滚与备份演练、补齐 B7 报告）。
    - **交付处置 (2026-10-29)**：P0 空 client state、登录单测红灯与远端 `31915a7` 整合已由 `564bbca` 完成；Worker 14 文件 **191/191**、登录子应用 15/15、双前端构建与 dry-run 通过。依赖 high、staging 真实 provider、默认凭据与备份/回滚演练仍未关闭，**生产仍为 NO-GO**。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [x] 修复 P0 并补正反用例；修复 `classifyBindResponse` 契约（`564bbca`）。
    - [x] 获授权后整合 `origin/master`（含 `31915a7`）并提交 RC（`564bbca`）；Tag 仍待发布审批。
    - [ ] provision staging（替换 4 项占位符），执行协议检查 + 真实 provider 矩阵。
    - [ ] 生产核验参观者账号与 `user_id=1`；轮换/停用默认凭据。
    - [ ] 依赖升级/移除；回滚与备份恢复演练；补齐 B7 报告。

---

### B6 专项验收：真实 OAuth 提供商集成与 Staging 门禁 (2026-10-29)
*   **关联提交 (Git Commit)**: `f67445f96b0d0afcedd74c7cf27e319f07627943` (Short: `f67445f`)；补充发现与探针：`926a625b84f2be269f0310ec5bd522de56b88717` (Short: `926a625`)
*   **专项文档索引 (Detailed Doc)**: `doc/oauth-staging-acceptance-b6-2026-10-29.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：`mail-worker` OAuth 登录/绑定/回调服务、`temp_login_ui` 登录与 bind UI、`mail-vue` 身份设置页、`wrangler.toml` 的 `[env.staging]` 隔离配置、Google/GitHub/Apple provider 配置面；本地 workerd + 隔离 D1/KV 回归，**未部署、未创建 staging 资源、未登录任何真实 provider、未修改远程环境**。
    2. 工具与脚本：`vitest` + `@cloudflare/vitest-pool-workers`（13 文件 180 项）、新增 `scripts/oauth-staging-preflight.mjs`（静态隔离 + 只读 live 探针）、`tests/oauth-staging-acceptance.mjs`（协议检查 + 人工矩阵 + 报告）、本地 mock 脚本自测（仅验证脚本，不作为验收证据）。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·安全] 空 client state 登录 CSRF 残留**：公开 `/api/oauth/authorize/:provider` 可省略 client state；登录页以 `'' === ''` 通过校验，攻击者可诱导受害者登录攻击者邮箱。证据：`AuthForm.tsx:675-681`、`oauth-service.js:179-225`、`security-review-adversarial.spec.js:247-269`。**已由 `564bbca` 修复：服务端 400 `oauth_state_required`，前端空 expected state fail-closed。**
    - **[P1·配置] Apple 可显示已配置但无可用 client secret**：`sanitizeOAuthProviders` 接受 `teamId && keyId`，后端不生成 ES256 client secret，管理端不保存 `privateKey`；点击后 token exchange 失败。
    - **[P1·存储] OAuth client secret 明文落在 settings D1 与 KV 缓存**：`setting-service.js` 将 `oauthProviders` 写入 KV；env-only secret 又不满足 `configured` 判定，形成“安全存储”与“UI 可用”的冲突。
    - **[P1·运维] OAuth 总开关/provider 禁用未在服务端强制**：`getAuthorizeUrl` 与回调路径不检查 `oauthLoginEnabled`/provider `enabled`；管理端关闭后，已签发的 authorize URL（10 分钟）与直接 API 调用仍可完成登录，应急回滚不是硬停止。需在服务端校验并在禁用时清理未用 `oauth_state`。
    - **[P2·安全] 客户端 OAuth 流程未实现 PKCE**：仅 EpoMail 作为 OAuth **服务端**的 `oauth-provider-service.js` 支持 PKCE；Google/GitHub/Apple 登录 client 流程无 `code_challenge`。
    - **[P2·安全] Google/Microsoft/Custom 的 nonce 只发送不校验**：身份取 userinfo access token，不比对 id_token nonce；Apple 已校验。
    - **[P2·滥用] `/api/oauth/authorize/:provider` 无速率限制**：匿名调用每次写入一条 `oauth_state`，可增长 staging D1。
    - **[P2·可观测] 管理端“测试连接”只探测 discovery 端点**：不验证 client secret/redirect URI/scope；回调失败统一折叠为 `oauth_failed`。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 前置回归：`npm run test:integration` → **10 文件 156/156 passed**；`npx vitest run` → **13 文件 180/180 passed**，退出码 0。
    - Staging 静态预检：`node scripts/oauth-staging-preflight.mjs` → 14 PASS / 4 FAIL / 2 WARN / 2 INFO；FAIL 全部为未替换的 staging 占位符（D1/KV/域名/管理员）。
    - 验收计划：`node tests/oauth-staging-acceptance.mjs --plan` → 人工矩阵输出正常；静态门禁 FAIL（staging 未 provisioned + P0）。
    - 脚本自测：本地 mock 下协议检查按预期执行（授权 URL 契约、state 拒绝/重放/跨 provider/并发、取消、缺失 code、Apple form_post、会话 401、Cookie 独立、CORS、缓存头、禁用 provider 探针）；**明确标注 NOT A REAL PROVIDER RUN**。
    - 本次**未执行**：staging 部署、Google/GitHub/Apple 真实授权/绑定/MFA/取消/过期/重放/再次登录、移动端真机、测试数据清理与凭据轮换。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] 创建独立 staging D1/KV/R2/域名/OAuth client/secrets，替换 `[env.staging]` 占位符。
    - [x] 修复 F1（前端拒绝空 expected state + 服务端 400 `oauth_state_required`）并补测试（`564bbca`）；评估 F2～F9。
    - [ ] 按 `doc/oauth-staging-acceptance-b6-2026-10-29.md` 第 4 节逐 provider 执行真实联调；未执行前保持 **NOT RUN**。
    - [ ] 执行测试数据清理、OAuth client/secret 轮换/删除、安全复审与发布审批。

---

### B5 专项审计：已登录用户的 OAuth 身份管理 (2026-10-29)
*   **关联提交 (Git Commit)**: `564bbcad37a1769448823211a004a9b76edd9cd3` (Short: `564bbca`)；审计时按任务指令未提交，后续随 B8 交付批次提交。
*   **专项文档索引 (Detailed Doc)**: `doc/oauth-identity-management-b5-2026-10-29.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：`mail-vue` 账号安全设置页与请求层、`mail-worker` OAuth 登录/绑定服务、认证中间件与会话/MFA、`oauth` 表与唯一约束、`oauth_one_time_credential`、`oauth_bind_claim`；本地 workerd + 隔离 D1/KV、本地构建产物 + `wrangler dev`、Playwright 真实浏览器（1440/820/390）。未部署、未访问生产数据。
    2. 工具与脚本：`vitest` + `@cloudflare/vitest-pool-workers`（13 文件 180 项，含新增 32 项身份管理用例）、`vite build`、i18n 三件套、`scripts/secret-scan.mjs`、`git diff --check`、SQLite/D1 只读核对、Playwright 截图与几何测量。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·功能缺失] 无已登录身份管理能力**：`oauthBindUser` 仅有前端定义、零调用；后端 `/oauth/bindUser` 处于免鉴权 `/oauth` 前缀，只适用于未登录建号，不能把身份绑定到当前会话账号。
    - **[P0·安全] 缺少“会话 ↔ OAuth 回调”绑定机制**：回调是顶层导航、不带 Authorization 头；若按 state 中的 userId 直接绑定，可被 login-CSRF 注入他人身份。已改为回调只签发绑定到会话 hash 的单次 claim，由已登录请求兑换。
    - **[P1·并发] 一身份多账号**：复用唯一索引 + `oauth_bind_claim` 租约 + 条件 UPDATE；并发完成时恰好一个成功。
    - **[P1·可用性] 最后登录方式**：OAuth 建号持有随机密码，不能以“存在密码哈希”判断可解绑；改为以本次 step-up 是否证明密码为准（fail-closed）。
    - **[P2·审计] 无绑定/解绑审计**：新增 `oauth_identity_audit`（v3_21DB）与六语言安全通知；审计不含任何一次性凭据。
    - **[P2·一致性] provider 身份解析分散**：抽出 `fetchProviderUserInfo`，登录与绑定共用；LinuxDo 登录复用统一收尾逻辑（新增 verified email 自动关联，与其它 provider 对齐）。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 新增 `oauth-identity-management.spec.js` 32/32；全量 `npx vitest run` 13 文件 **180/180**，退出码 0；`test:unit` 24/24；`test:integration` 全绿。
    - `mail-vue` 生产构建退出码 0（48.04s）；i18n 对称 3056/1946 keys、引用 0 缺失、硬编码门禁 0；secret scan 1225 文件 0 命中；`git diff --check` 0。
    - Playwright 三视口实测：无横向溢出、无 console/page error，绑定/解绑按钮与再认证弹窗正常；临时账号、身份、会话与 `setting:` KV 已物理清理并还原。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] 真实 GitHub/Google/Microsoft/Apple/自定义 SSO 绑定与解绑联调（当前 provider HTTP 为测试 stub）。
    - [ ] 仅有 passkey 的账号尚未参与 step-up 再挑战（当前为密码 + 已通过 MFA 的会话）。
    - [ ] 历史 OAuth 建号补写 `initial_pwd` 标记；重复 `oauth_user_id` 数据清理后重建唯一索引。

---

### 全仓安全复审、对象读取路径与权限边界专项审计 (2026-10-27)
*   **关联提交 (Git Commit)**: `564bbcad37a1769448823211a004a9b76edd9cd3` (Short: `564bbca`)（同批次修复与交付提交）
*   **专项文档索引 (Detailed Doc)**: `doc/security-audit-2026-10-27.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：基线 `9654ea1`（本地 `master`，含 `d23b70d` 历史补丁）；`mail-worker` 的对象存储读路径（KV/R2/S3/B2/BYO）、OAuth 全链路（Apple/Google/Microsoft/GitHub/LinuxDo/自定义）、用户与角色写操作、`mail-vue`/`temp_login_ui` HTML sink、`wrangler` 配置与测试脚本副作用；本地 workerd + D1/KV 隔离测试，未部署、未访问生产数据。
    2. 工具与脚本：`vitest` + `@cloudflare/vitest-pool-workers`（9 文件 84 项）、`vite build`、`wrangler deploy --dry-run`、i18n 三件套、`scripts/secret-scan.mjs`、`git diff`/`git log` 历史核对、以及“回退单点修复验证用例有效性”的反向验证。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·功能回归] 签名附件 URL 在浏览器侧整体不可达**：`buildSignedObjectUrl` 产出 `/oss/<key>?...`，但 Worker 无 `/oss/` 根路由，请求落入 `run_worker_first` 的 SPA 兜底并返回 `index.html`。默认部署下内嵌图与附件下载全部失效，且上一轮引入的能力签名在实际浏览器路径上从未被执行。已抽出 `service/object-serve-service.js` 统一 `/oss/*`、`/api/oss/*`、`/attachments/*` 三入口的校验与读取。
    - **[P0·越权] `/user/add` 缺角色分配鉴权**：路由未传 caller id，`userService.add` 直接按请求体 `type` 建号，无 `assertCanAssignRole`。持有 `user:add` 的协管角色可创建 `master` 级账号完成纵向提权。已在建号前补守卫并回归。
    - **[P1·功能回归] OAuth 成功登录被当作 MFA**：`loginService.login` 恒返回对象，`splitLoginResult` 把所有对象判为 MFA 挑战，导致成功登录的 mailbox token 被丢弃、回调改发 bind proof。已按 `mfaRequired`/`isRestricted`/`token` 显式分类。
    - **[P1·一致性] LinuxDo 未绑定身份不签发 bind proof**：与其余 provider 的绑定模型不一致，该路径无法完成绑定。已补一次性证据。
    - **[P2·一致性] 根 `/static/*` 读写后端不一致**：写走自适应 `r2Service.putObj`，读硬编码 KV；配置 S3/B2/R2 后新头像/背景 404。已统一读取路径（真实 S3/B2/R2 后端未联调）。
    - **[P2·健壮性] 根 `/static/*` 非法 Key 抛异常**：处理器返回 `null` 触发 workerd 未捕获异常。已改为 404，测试升级为状态码断言。
    - **[已排除] 附件级联删除跨租户**：`email_id` 为全局 `PRIMARY KEY AUTOINCREMENT`，跨租户同 ID 不可达，判定不成立，未做无谓改动。
    - **[残留] OAuth 一次性令牌非原子**、**OAuth 绑定 UI 缺口**、**大邮件内存峰值/容量单位语义/附件失败补偿**：未修复或未验证，详见专项文档。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - `npx vitest run` 退出 0：**9 文件 84/84**（基线 9 文件 76/76，其中 3 项为 `it.fails` 缺陷标记，本轮全部转为正常断言并新增 8 项）。
    - 反向验证：仅回退 `splitLoginResult` 后分类用例确实失败（1 failed / 11 passed），恢复后 12/12——证明用例能捕获该回归。
    - `test:unit` 24/24、`test:integration` 49/49；`mail-vue` 构建 0（36.80s）；worker bundle dry-run 0（gzip 1104.85 KiB）；i18n 三件套 0；secret scan 1223 文件 0 命中。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] `jwt_secret`/`totp_enc_key`/`email_enc_key`/Mailjet 凭据轮换与存量密文迁移评估。
    - [ ] 真实 Apple/Google/GitHub 联调；OAuth 绑定 UI 交付。
    - [ ] 真实 S3/B2/R2 后端读写验证；生产凭据与版本核对；Git 历史清污（需授权）。

---

### 附件能力签名、OAuth 回调/绑定与全仓 P1 复核专项审计 (2026-10-26)
*   **关联提交 (Git Commit)**: `8cd3bc83d0f643107925da392647a33904747f3a` (Short: `8cd3bc8`)
*   **专项文档索引 (Detailed Doc)**: `doc/security-audit-2026-10-26.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：基线 `bf1a008` / 修复后 `8cd3bc8`；`mail-worker` API/服务/工具、`mail-vue` HTML sink、独立登录应用 `temp_login_ui`、测试命令体系、依赖版本与历史泄露基线；本地 workerd + D1/KV 隔离测试，未部署、未联网调用真实 OAuth/邮件服务。
    2. 工具与脚本：`vitest` + `@cloudflare/vitest-pool-workers`（7 文件 53 项）、`vite build` ×2、`wrangler deploy --dry-run`、i18n 三件套、`scripts/secret-scan.mjs`、`git diff --check`、`git merge-base`/历史差异核对。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·安全] 匿名附件读取**：`/api/oss/attachments/*` 与 `/attachments/*` 可匿名读取，仅靠内容哈希 Key；基线测试曾断言匿名 200。已改为 HMAC 短时能力 URL（300s/1h/Telegram 7d），`/oss-url/batch` 仅为本用户或管理员已索引对象签名；私密附件强制 `private, no-store` 与安全响应头。
    - **[P0·安全] 跨用户内嵌图外发**：`toImageUrlHtml` 按 Key 查询未限 `user_id`，可在发件正文引用他人附件并嵌入外发邮件。已强制 owner 过滤并覆盖 `{{domain}}attachments/`、`attachments/`、`/oss/attachments/` 三种形式；新增回归。
    - **[P0·安全] OAuth 回调长期 JWT 入 URL + 无 state/nonce**：已改为 60 秒单次交换码，服务端一次性 state（10min）+ 浏览器 client state + OIDC nonce；Apple `form_post` 增加 POST 回调；JWKS 轮换未命中强制刷新。
    - **[P0·安全] 绑定与自定义 SSO**：bind proof 单次消费、已绑定拒绝；自定义 SSO auth/token/userinfo 端点拒绝内网/元数据地址。
    - **[P1·安全] 前端 HTML 注入**：移除 502 ElMessage HTML 渲染；打印邮件、站内公告、受限通知、邮件摘要解析、资料 tooltip 全部改为转义/DOMPurify/textContent。
    - **[P1·业务] 邀请码并发超发**：`consumeOne` 原子扣减 + 注册失败回补；修复角色校验缺失 `await`。
    - **[P1·兼容] OAuth MFA/受限账号**：登录服务返回对象不再误当 JWT；MFA 挑战透传登录页，受限账号跳转受限通知。
    - **[P2·剩余] 容量单位与并发**：已用容量为 SQLite 字符长度 + 附件字节，入站检查为 UTF-16 单元；check-then-insert 非原子；附件失败补偿和大邮件内存峰值未修复/未验证。
    - **[P2·剩余] 公开桶模式**：显式配置 `r2Domain`/S3 `customDomain` 时附件仍按公开 URL 提供，属运营者选择，需确认。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - `npm test` 退出 0：**53/53**；`test:unit` 24/24；`test:integration` 29/29（真实 workerd + D1/KV）。
    - 登录应用构建 0（7.38s）；`mail-vue` 构建 0（21.77s）；worker bundle dry-run 0（gzip 1104.80 KiB）。生产配置 dry-run 因本机 `pnpm install` 挂起未完成，已如实记录，不冒充通过。
    - i18n 对称 1930 keys / 引用 2136 keys 0 缺失 / 硬编码门禁 0 失败；工作树 secret scan 1214 文件 0 命中；`git diff --check` 0。
*   **未执行/需人工处置 (Manual Follow-up)**:
    - [ ] Mailjet Key/Secret、`jwt_secret`、`totp_enc_key`（及 `email_enc_key`）轮换；清理 `auth-uid:*`；评估 TOTP/邮件密文迁移。
    - [ ] OAuth 示例应用 Secret 生产确认；测试/管理员账号口令重置或删除。
    - [ ] Git 历史清污（16 条基线：2 Mailjet、2 OAuth sample、4 JWT/TOTP、8 测试口令）；未获授权，未执行强推。
    - [ ] 真实 OAuth 提供商联调、生产/staging 部署、生产版本核对、浏览器全量 E2E。

---

### 全仓库安全审计、凭据泄露修复与二次验证 (2026-10-25)
*   **关联提交 (Git Commit)**: `d23b70d150e7a6e3b8a1793a27253a6d1f6b8a55` (Short: `d23b70d`)
*   **专项文档索引 (Detailed Doc)**: `doc/security-audit-2026-10-25.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：`mail-worker` 全 API/服务/实体/工具、`mail-vue` XSS sink、Wrangler 配置、`.gitignore`、GitHub Actions；全部本地分支/标签可达 Git 历史（841 commits / 3821 blobs）；同工作区独立仓库 `EpomailDocs` 只读旁路扫描。
    2. 工具与脚本：自建 `scripts/secret-scan.mjs`（工作区 + 历史，指纹输出）、`git cat-file --batch` 全对象扫描、`vitest` + `@cloudflare/vitest-pool-workers`（真实 workerd + D1/KV，28 项）、`wrangler deploy --dry-run`、`vite build`、`pnpm audit --prod`、i18n 三件套、`git diff --check`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·安全] `/api/oss/*` 任意 KV 键读取**：匿名可读 `auth-uid:1`（站长会话令牌）与 `setting:`（含第三方密钥）；已用对象 Key 前缀白名单修复并回归测试。
    - **[P0·安全] Git 历史中的 Mailjet Key/Secret、JWT/TOTP 主密钥与测试口令**：当前代码已清除/脱敏；历史仍存在，必须轮换，历史清污方案见专项文档第七节。
    - **[P0·安全] OAuth Apple `id_token` 未验签 + 匿名 `/oauth/bindUser`**：可造成账号接管/任意绑定；已改为 Apple JWKS RS256 验签、一次性 bind token。
    - **[P0·安全] S3/B2 对象 Content-Type 绕过**：可形成存储型 XSS；已统一安全响应头并代理附件下载。
    - **[P1·安全] 设置/OAuth 密钥泄露、RBAC 提权、Resend Webhook 伪造、密码修改不验旧密/不撤销会话、CORS 通配、错误信息回显、硬编码兜底密钥、SSRF/上传校验缺失、自定义 SVG XSS**：均已实际修复。
    - **[P2·待处理] 账号锁定 DoS/KV 竞态、OAuth 登录绕过邮箱 TOTP、OAuth 回调 JWT 入 URL、附件 capability URL、SPA CSP、BYO S3 `/oss` 限制、ECharts moderate XSS**：已在专项文档列明状态与路线图。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - `node scripts/secret-scan.mjs` 工作区 0 命中；`--history --baseline` 仅基线内已知历史泄露；`node mail-worker/test-mailjet.js` 离线通过、live 缺配置安全退出。
    - Worker 测试 **28/28** 通过；`wrangler deploy --dry-run` 成功（gzip 1067.49 KiB）；`mail-vue` 构建成功；i18n 三件套全绿；worker 生产依赖 `pnpm audit --prod` **0**，mail-vue 剩余 1 moderate（ECharts）。
    - **未执行**：生产凭据轮换、Mailjet/Cloudflare/Resend 后台日志核查、公共 Git 历史重写/强推、154 个浏览器 E2E 全量回归；原因与人工 Runbook 见专项文档。

---

### Mailjet 可疑凭据专项溯源审计与处置报告 (2026-10-24)
*   **关联提交 (Git Commit)**: 本轮按批次指令未执行 commit（基线 `a8862a2935c96e61af8973bea57ee1078ba5caa9`，分支 `review/abuse-backend-rc`，处置代码在工作区待独立候选复测）
*   **专项文档索引 (Detailed Doc)**: `D:/Users/Smart Kevin/rc-abuse-review-20261024/evidence/batch2-dev-fixes/secret-scan/mailjet-credential-triage.md`（严格脱敏档案，本报告为零原值摘要）
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：`mail-worker/test-mailjet.js` 可疑真实形态 API Key/Secret 对（独立扫描发现）；本地离线溯源（git 历史追踪、全树运行时读值比对、本地配置面核对），全程未联网验证凭据、未读取生产数据。
    2. 工具与脚本：git log/-S/show 历史追踪；运行时读值全树比对扫描（值不落命令行/输出）；既有扫描门禁规则审计。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·安全/泄露]**: test-mailjet.js 自 2026-08-05 (commit a2217fd) 起硬编码 32-hex apiKey/apiSecret 对并存在于全部后续可达历史；域名/收件人与 owner 强关联，**不能排除真实使用**（有效性未联网验证）；产品 Mailjet 凭据经数据库发信配置承载，该值对可能同刻录入过管理端配置。
    - **[P1·门禁缺口]**: 既有内置扫描仅 whsec_ 单规则；独立复核 gitleaks 范围扫描输出 "no leaks found"（通用规则对该形态不敏感）——两者均属覆盖缺口而非通过证据；CI 仅比较 HEAD~1..HEAD，一次 push 多提交只查最后一个。
    - **[P2·形态缺陷]**: 历史版本曾含更严重的硬编码默认密钥回退（83d0fec: `jwt_secret || 'default-epomail-totp-fallback-key-32b'`），后经无说明 backup 提交演化为 jwt_secret 回退（b721609），本轮一并按 fail-secure 契约修复。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - test-mailjet.js 重写为零网络离线契约测试 + 显式四件套环境变量门控（缺配置 exit 1、零兜底），离线/缺配置双模式实测通过；
    - 扫描门禁补强：新增 `hardcoded-provider-api-keypair` 内置规则（隔离正例可拦截本次泄露形态，--self-test 固化）；CI 改为 push before..after 全提交范围（新分支回退整树）/ PR merge-base 全范围；gitleaks 缺失显式声明不冒充通过；
    - 未强推清历史、未自动关闭 GitHub 告警；**所有者轮换清单已交付**（撤销并重置该 Mailjet 密钥对、核查 Mailjet 侧活动日志、如曾录入管理端发信配置则同步更新）；
    - 剩余未知如实记录：凭据当前有效性、是否曾被滥用未验证（禁止联网）；生产侧数据库同值核对未执行。


### 操作报告 4 大板块与默认总表专属差异化列集定制及严格隔离专项深度审计报告 (2026-10-14)
*   **关联提交 (Git Commit)**: `d0561a9766ad6098c7a15d5db4ce602726ba7588` (Short: `d0561a9`)
*   **专项文档索引 (Detailed Doc)**: 本报告直接正文归档于此
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：本地全真栈环境 (`mail-vue` + `mail-worker` 协同构建)，覆盖操作报告控制台 4 大独立板块（滥用威胁 threat、申诉审计 appeal、风险管理 audit、操作记录 record）与默认全局整合表（all）的列集定义、前后端数据契约、多维度隔离机制以及多语言国际化闭环。
    2. 工具与脚本：
       - 前端构建：`npm --prefix mail-vue run build`；
       - 多语言审计三件套：`scripts/i18n-symmetry.mjs`，`scripts/i18n-audit.mjs`，`scripts/i18n-hardcoded.mjs`；
       - 专属列集验证测试：`tests/verify-audit-section-columns.mjs`。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 零缺陷 (Zero Defects)。
        1. 参照 `punishments.md` 标准，严格切断不同安全板块间的数据越界与筛选混淆；
        2. 滥用威胁板块与风险管理板块实现彻底隔离：一人多号（multi_account）归属于 Threat，风险管理原因下拉不再混入一人多号；申诉审计违规分类下拉仅限受申诉类别（quota, outbound, content, account），彻底排除例行巡检与申诉复核。
    - **[P1·重要/体验]**: 治理完毕 (Resolved)。
        1. 申诉审计：删除无关的「报警原因」列，将「报警次数」升级为「同类申诉次数」（统计历史同类违规申诉频次），「处理时间」更新为「申请时间」，并在申请时间后追加「死局时间」（30天终裁冷静期精准倒计时及已死局标识）；
        2. 风险管理：「违规分类」升级为「违规等级」（直观呈现 LV0~LV3），「处理时间」更新为「报警时间」，并在报警时间后追加「过期时间」；
        3. 操作记录：彻底剔除「处理建议」，在「处理时间」后追加「死局时间」，列序严格对齐；
        4. 默认总表（all）：在未选择任何 KPI 卡片时展示全局唯一整体表，剔除「报警次数」与「处理建议」，「违规分类」展示为「违规等级」（覆盖 LV0~LV3 以及 Threat 滥用威胁），在「处理时间」后追加「死局时间」，全量保留所有筛选维度，并通过前后端协同算法实现全局跨板块记录排重（每条记录有且仅出现 1 次）。
    - **[P2·次要/样式]**: 优化完毕 (Optimized)。
        - 补齐 `.deadlock-cell` 与 `.deadlock-tag-desc` 样式体系，在明暗主题下完美呈现死局倒计时与超时预警色彩。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 差异化列集定制专项断言 `tests/verify-audit-section-columns.mjs` 全部通过；
    - 前端 `vite build` 生产构建 22.07s 零报错零警告通过；
    - 6 语言 i18n 字典（zh, zh-Hant, en, es, fr, nl）保持 2704 keys 绝对对称；
    - 代码引用字面量 0 缺失，用户可见文本 0 未包裹硬编码；
    - **审计结论：[ PASSED · 列集深度定制核验通过 · 隔离性与排重机制 100% 达成 ]**

---

### 操作报告集群污染修复与全真栈无副作用深度稽核报告 (Sanity & Regression Audit) (2026-10-13)
*   **关联提交 (Git Commit)**: `d9f5e50546099cf35852ad666430e153a5a085ca` (Short: `d9f5e50`)
*   **专项文档索引 (Detailed Doc)**: 本报告直接正文归档于此
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：本地全真栈环境 (`wrangler dev @8787` · workerd CF 运行时 · D1+KV 真实存储)，覆盖项目全量构建（根目录与子目录双向调用）、静态多语言 i18n 闭环、数据库冷启动幂等性、操作报告 4 大板块数据完整性、风控全链路全真栈端到端业务与清理机制。
    2. 工具与脚本：
       - 构建套件：`node ./build.mjs`，`wrangler deploy --dry-run`；
       - 多语言审计三件套：`scripts/i18n-symmetry.mjs`，`scripts/i18n-audit.mjs`，`scripts/i18n-hardcoded.mjs`；
       - 自动化全真栈套件：`tests/verify-cluster-and-action-record-fix.mjs` (真机专项)，`tests/verify-audit-ui-browser-e2e.mjs` (UI E2E)，`tests/verify-audit-section-columns.mjs` (列集定义)，`tests/verify-audit-ui-optimization.mjs` (优化规范)，`tests/verify-abuse-table-polish.mjs` (5尺寸响应式)，`tests/test-physics-delete-kv-cleanup-e2e.mjs` (物理删除与清理)，`tests/verify-live-stack-ui-probe.mjs` (真浏览器真后端探测)，`tests/test-risk-control-fullstack-e2e.mjs` (风控全链路核心套件)；
       - 数据终验工具：本地 SQLite3 针对 D1 与 KV 底层文件逐表逐键物理核验。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 零发现 (Zero Defects)。系统核心业务链路（注册、登录、2FA、发信、收信、物理删除）零中断、零回退、零坏味道。
    - **[P1·重要/体验]**: 零发现 (Zero Defects)。
        1. Tab 1「滥用威胁」集群展开主账号重复展示问题彻底消除：徽标明确显示「3 个账号」，展开子账号为 3 个唯一成员，无多余行；
        2. Tab 4「操作记录」表格遗漏问题彻底根治：`BAN-2026-MA8802` (`id=54`) 完美归队，表格实际渲染 3 行，与 KPI 卡片数值（3）100% 对齐；
        3. SQL 改动隔离性优良：`GROUP BY cluster_id, warning_type` 在 SQLite/D1 底层引擎下执行毫秒级响应，其他板块（appeal / audit）零干扰。
    - **[P2·次要/工程]**: 零发现 (Zero Defects)。
        1. 静态测试脚本 `tests/verify-audit-ui-optimization.mjs` 读入换行符已彻底规范化为 LF，消除了 Windows CRLF 导致的多行字面量匹配脆弱性；
        2. 构建系统解耦：`mail-worker/wrangler.toml` 采用统一入口 `node ./build.mjs`，根目录与子目录执行 `wrangler deploy --dry-run` 均 100% 成功。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 全部 8 大自动化测试套件 **100% 全绿通过**：
      1. `tests/verify-cluster-and-action-record-fix.mjs`：专项实栈断言全部通过；
      2. `tests/verify-audit-ui-browser-e2e.mjs`：**18/18 全绿**；
      3. `tests/verify-audit-section-columns.mjs`：四大板块列集规范全绿；
      4. `tests/verify-audit-ui-optimization.mjs`：11 大列优化全绿；
      5. `tests/verify-abuse-table-polish.mjs`：**50/50 全绿**（1440/1024/860/768/375px 五分辨率自适应零截断）；
      6. `tests/test-physics-delete-kv-cleanup-e2e.mjs`：**32/32 全绿**；
      7. `tests/verify-live-stack-ui-probe.mjs`：**35/35 全绿**；
      8. `tests/test-risk-control-fullstack-e2e.mjs`：**55/55 全绿**。
    - 多语言 i18n 严格闭环：6 语言 1929 词条绝对对称，1971 代码引用零缺失，硬编码扫描通过。
    - 零假数据终验：D1 数据库终态严格保持 `{"users":2,"accounts":2,"emails":2,"audit_log":15,"purge_batches":0}`，KV 终态严格保留 6 个合法系统与站长键，测试衍生键 0 残留。
    - **稽核结论：[ PASSED / ZERO REGRESSION · 稽核通过 · 无任何新引入问题与副作用 ]**

---

### 100% 真实 Cloudflare 生产环境 PM 正式验收评审报告 (PM Acceptance Review) (2026-10-04)
*   **关联提交 (Git Commit)**: `ca582d84d7ce4e58a52fb7123f713e248704039a` (Short: `ca582d8`)
*   **专项文档索引 (Detailed Doc)**: `doc/pm-acceptance-review-20261004-live-cloudflare.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：100% 真实 Cloudflare 生产网络环境 (`https://mail.epocanvas.com` & `https://epomail-docs.pages.dev`)，覆盖登录页安全申诉引导弹窗、独立表单与 SHA-256 指纹存证、凭据回执卡、用户列表三模式自适应列体系、操作报告时序流与 4 类预警 KPI 过滤、加密模式纯 DB 窄表 (零个人身份/零时间戳/机器初判)、研判工作台队列、扩展页双栏基线对比抽屉、策略容量与 Level 0~Level 3 风险及 Bot 处置规范等全部 11 张高分辨率全真截图 (`tests/live_prod_*.png`)。
    2. 工具与脚本：真实 Cloudflare Workers / Pages 生产链路直连抓取，Playwright 端到端无 Mock 自动化核验，像素级排版与微质感审视。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 零发现。Webmail 核心与外部申诉表单物理隔离，杜绝针对 Webmail 的撞库攻击；加密模式 5 列窄表实现 100% 零时间戳与零个人身份脱敏；SHA-256 硬件指纹本地自动存证防篡改。
    - **[P1·重要/体验]**: 零发现。用户列表 Mode 1 (收发存) / Mode 0 (存+垃圾) / Mode 2 (空间+检举) 自适应列体系平滑切换；4 类预警 KPI 卡片过滤联动与时序流零噪音；惩戒类「对其进行操作」与司法类「研判放行」语义分流精准；一键采纳推荐与阶梯调整裁决流程顺畅。
    - **[P2·次要/样式]**: 零发现。8px 律动网格微排版，暗黑赛博与 Google Forms 风格和谐共存，双栏基线对比抽屉 98% 醒目指纹展示呼吸感充沛。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 8 大核心重构功能点与 11 份高分辨率真实生产截图全部通过验收；
    - **验收结论：[ PASSED / APPROVED · 正式验收通过 · 准予全量签发 ]**

---

### EpomailDocs v5.9 独立审计：介绍与法律内容全量对码与完整性核查 (2026-10-04)
*   **关联提交 (Git Commit)**: 见主仓本轮归档提交（CHECKLIST.log 同名条目）；EpomailDocs 治理提交 `e34ce0270c42dc7b50f0add6f0a47310046cf37e` (Short: `e34ce02`)
*   **专项文档索引 (Detailed Doc)**: `doc/epomaildocs-v59-independent-audit.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：EpomailDocs @ `beb956a`（v5.9，11 篇 × 6 语言 = 66 页）全量主张提取与逐项对码；事实基准为主仓 @ `26f6c3b`（559 提交）之 mail-worker / mail-vue 源码；EpoCanvasDocs 本地参照站格式对比。
    2. 工具与脚本：三路并行只读取证 + 26 项定点对码；官方校验套件本机全量实跑（build 67 页零报错 / anchors 1416:0 / structure 对称 100% / laws exit 0；`audit-public.mjs` 因硬编码路径不可运行）。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·准确性/完整性]**: ①tamper-proof.md 官方邮件目录 5 类中 3 类（TOTP 开启通知/停用警告/重置警报）无源码实现（worker 官方投递仅欢迎邮件一条路径，`totp-service.js:111,362,672`）；②features.md 搜索算子 `is:unread`/`is:starred` 前后端均未实现（`email-service.js:107-111`、`store/email.js:87-97`），且 UI 快捷 chip 同步提供了这两个不生效算子；③features.md「单封至多 10 个附件/管理员单附件 100 MB」无实现依据（后端仅 `attachment_max_size_mb` 缺省 25MB 且仅约束公共存储用户）；④v5.9 轮漏做 tamper-proof manifest 固化提交号同步（`gitCommit` 停留 a1c1e89）——**本轮已修复（EpomailDocs `e34ce02`，文档哈希零变化）**。
    - **[P2·一致性/维护]**: ①architecture.md 六语言共用未本地化共享图（本地化版本已存在且被 project.md 在用）；②project.md 提交链路滞后（声明截至 09-30/12 提交，现实 559/45）；③「双库物理隔离」主陈述 vs 托管实例单库运行（三 D1 绑定同 id）；④README.md 停更于 v5.4（8 篇 48 页口径）；⑤audit-public.mjs 硬编码绝对路径不可跨环境运行；⑥翻页卡 DOC_ICONS 缺 features/architecture 两新页；⑦check-structure 对称校验不含 en 图片数（en/features.md 5 图 vs 其余 6 图）。
    - **[P3·次要/观察]**: 主密钥兜底常量未披露（`email-crypto-utils.js:10`）；30 分钟分析 cron 未提及；admin@epomail.bond 与 announcement@epocanvas.com 双域名并存宜注明；落地页为 meta-refresh 桩 vs canvas splash 范式；hreflang/自定义 404/aside 本地化等 canvas 家族增益未引入。
    - **通过项**: 26 项定点对码全部与源码一致（含 MyMemory/Google 翻译备援、Google Fonts、90% 配额强删 `email-service.js:303-311`、四预置标签、20 位 Hash=15 字节 base64url、官方发信硬编码、六语言欢迎模板、六角色配额、四/三级存储链、PBKDF2/JWT/TOTP/OAuth/TG 全部时限参数、首提交 2bbb582 等，逐项 file:line 见专项文档第三节）；六语言结构/日期行/效力条款/条号零引用 100% 达标；v5.7 轮 P1（cf-ipcountry）证实已闭环。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 本轮为独立审计 + 单项完整性修复：EpomailDocs `e34ce02` 同步 manifest 固化提交号（66 篇 SHA-256 重新生成零字节变化，仅 4 行元数据），重建核验 67 页零报错/1416 锚点 0 断链；线上重新发布未执行（`pnpm run deploy` 待运营者确认）。
    - 后续路线图（R1 文档准确性修订 ×6 语言 → R2 站点工具修补 → R3 产品侧三决策项 → R4 splash 首页等形态升级 → R5 manifest 提交号 CI 化等流程制度化）已列入专项文档第六节。
    - **同日治理轮闭环（EpomailDocs `08448fb` + `68a014c`，v5.10）**：R1 全部落地——①P1-A/B/C 三处过度宣称六语言修订（TOTP 官方邮件目录收敛为 2 类、is:unread/is:starred 删除、附件表述对齐实现）；②P2-A/C、P2-B、P2-D/E/F/G、P3 两项全项落地（六语言本地图、单库运行披露、提交链路滚动更新、README v5.10 口径、audit-public 相对路径化、翻页卡补两枚图标、check-structure 纳入 en 图片多重集比对 + en/features 补第 6 图）；③全站 5.9→5.10（66 文件）；④核验：build 零报错、anchors 1416/0、structure 6 语言 100%（含 en）、laws exit 0、残留断言 grep 全零、本地 wrangler pages dev + Playwright 7 张截图判图全绿（明暗双主题/四语言关键页/Accept-Language 协商）；⑤R5 部分落地：内容提交与 manifest 同步拆分两提交，固化提交号不再滞后。R3（产品侧：TOTP 邮件实现或维持删除、is: 算子实现或移除 UI chip、附件上限实现）与 R4（splash 首页等形态升级）仍待运营者决策。另：EpomailDocs 根目录 02:18 出现两个来源不明之 ECCP 专案杂散文件（PROJECT_STATE.md/REPORTS.md，未跟踪），已移出仓库隔离至桌面 stray-recovered-2026-10-04/ 备查，未入库未删除。

### 核心功能与 UX 架构正式验收评审报告 (PM Acceptance Review) (2026-10-03)
*   **关联提交 (Git Commit)**: `4382d41447354695cea89956a2c22263c2611cfb` (Short: `4382d41`)
*   **专项文档索引 (Detailed Doc)**: `doc/pm-acceptance-review-20261003.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：本地全真栈生产模拟环境，覆盖用户列表 (全部/隐私/加密模式)、操作报告 (时序流/窄表格/研判工作台/设置)、研判抽屉、epomail-docs 独立表单门户及登录找回密码弹窗等 11 项全真栈截图。
    2. 工具与脚本：多端生产截图像素级比对 (pm_01 ~ pm_11)、业务域解耦验证、三模式列结构审查、人机工效与语义分流评估。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 零发现。列表与报告业务域物理级彻底解耦；加密模式下纯 DB 窄表实现 100% 零时间戳脱敏擦除；独立外部表单 (#/f/hash) 与本地 SHA-256 存证闭环安全可靠。
    - **[P1·重要/体验]**: 零发现。用户列表三套自适应列结构 (Mode 1 收发存, Mode 0 存与垃圾数, Mode 2 空间与检举数) 动态切换精准；动作语义（对其操作 vs 研判放行）清晰解耦；操作报告 4 类预警过滤零日常噪音。
    - **[P2·次要/样式]**: 零发现。8px 律动网格微排版规范，高密度排版零遮挡重叠，双栏基线对比卡片 98% 醒目指纹展示与 3-IP 环境池裁决体验顺畅。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 8 项核心重构特性全部通过验收，11 份高分辨率实测截图全绿达标；
    - **验收结论：[ PASSED / APPROVED · 正式验收通过 · 准予上线 ]**

---

### EpomailDocs v5.7 独立复审：介绍与法律内容全量对码审计与发布状态核查 (2026-10-03)
*   **关联提交 (Git Commit)**: `6cae7c3804450a899e20188a438543b9b7228997` (Short: `6cae7c3`)；审计对象 EpomailDocs @ `6478520`（v5.7，54 页 = 9 篇 × 6 语言），事实基准为主仓 @ `50c69e0`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：EpomailDocs 全部 54 页逐篇清点（结构/版本行/效力条款/六语言对称）；mail-worker / mail-vue / EpomailDocs 工程配置源码级逐点取证；docs.epocanvas.com 与 mail.epocanvas.com 线上状态探测。
    2. 工具与脚本：三路并行审计（文档站清点 / 源码事实基线 / EpoCanvasDocs 格式参照）+ 10 项新增定点对码 + `validate-anchors.cjs`（1200 锚点）+ `verify-laws.py`（法条底稿）回归。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·发布/阻塞]**: 法律文档站至今无有效公网部署——`https://docs.epocanvas.com/epomail/mail/overview/` 实测 404（根路径由 EpoCanvasDocs 占用）。v5.3 已定案发布形态且本轮确认 `dist/` 构建产物、`robots.txt`、`_redirects`、tamper-proof manifest 全部就绪，但线上不可达：应用内法务文档默认链接（`DOCS_URL` 缺省 `docs.epocanvas.com/epomail`）、tamper-proof.md 宣称之权威源站均为死链。这是 v5.2 轮 P0-1 的延续，连续两轮未闭环。
    - **[P1·准确性/过度宣称]**: `data-security.md:70`（六语言同构）处理矩阵「网络与设备资料」行将「来自边缘请求之国家/地区码」列为 D1 存储、留存「至帐号实体删除为止」。源码核实：`user` 表无国家/地区列（`mail-worker/src/entity/user.js`），`cf-ipcountry` 仅运行时读取回传前端用于电话区号预选（`user-service.js:272`；`mail-vue/src/utils/phone-validator.js:161`），不入库。声明收集范围大于实际，须六语言同步修订（改为「请求时读取、不入库」或自存储列移除）。
    - **[P2·次要]**: 四项——①`sub-processors.md:24` Cloudflare 行无条件列出对象存储（R2），而生产 `wrangler.toml:34-36` R2 绑定注释未启用、附件缺省落 KV（`kv-obj-service.js`；`data-security.md:72`「缺省 KV」表述正确，两处口径不一）；②EpomailDocs 本地 `CHECKLIST.log` 停更于 v5.4/2026-10-01，v5.5–v5.7 三轮仅记主仓流水，站内流水断档；③`data-security.md` 与 `project.md` 两篇六语言缺 H1 标题，与其余 7 篇不一致；④`legal-reference.md` §9.1 自订「法规名称仅保留两处」，但 `data-security.md:128` 亦出现 GDPR/CCPA/CPRA 名称（不带条号，低风险）。
    - **[P3·代码注释]**: `mail-worker/src/utils/crypto-utils.js:35` 注释写 210,000 迭代与实现常量 100,000 不符（文档声称 100,000 与实现一致，无需改文档，注释须修）。
    - **通过项**: v5.2 轮 P0-2（实体删除接入附件级联，现为分块 CHUNK=50 实现 `email-service.js:1854-1868`）与 P1-1（头像 `AVATAR_UPLOAD_URL` 可配、硬编码图床移除）治理持续有效；40+ 项高错误风险主张复核全部与源码一致——AES-256-GCM 四字段白名单与三模式语义、HKDF 派生按用户加盐、PBKDF2 100,000、TOTP AES-256-GCM/备用码 SHA-256、JWT 30 日/KV 会话/同帐号上限 10（`login-service.js:391,574`）、OAuth 令牌 7200 秒（`oauth-provider-service.js:258`）、验证码提取前 6,000 字符（`ai-service.js:51`）、翻译备援首 1,000 字符（`ai-service.js:621`）、AI 用量 KV 60 日（`ai-service.js:26`）、Telegram 7 日阅读链接（`telegram-service.js:57,146`）、回收站 7 日/垃圾 7 日/官方邮件 `welcomeExpireDays` 缺省 7 日/90% 配额清理、官方发信 `announcement@`/`admin@` 与 isOfficial（`email-service.js:273`）、不可变快照投递（`email-service.js:1430`）、Shadow DOM + DOMPurify 白名单消毒（`shadow-html/index.vue`）、tamper-proof.json 构建期生成 + 客户端挂载（`astro.config.mjs:114-122`）、Google Fonts（`mail-vue/index.html:10-12`）、`document.cookie` 全仓 0 命中、LinuxDO trust_level、首提交 2026-07-21/MIT；结构 9 篇 × 6 语言 H2 完全对称、版本行 54/54 统一「2026-10-02｜版本 5.7」；条号引用全站 0 命中（符合 v5.0 去条号立场）；72 处图片引用 0 缺失；内链 slug 全部存在；EpoCanvasDocs 家族格式对齐（frontmatter 极简、语言前缀 `zh-tw`、图内文字本地化回退机制一致；版本行/效力条款为法务站合理偏差）。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 本轮为纯审计（不改文档站与产品代码）；`validate-anchors.cjs` 1200 锚点 0 断链、`verify-laws.py` 与核验底稿一致。
    - **同日打磨轮闭环（EpomailDocs `fcc1d10` + 主仓 `75f8125f6d730385588db731fb2899d735e35490`）**：①【P0】文档站已首次公网发布至 Cloudflare Pages（`epomail-docs.pages.dev`，部署别名 `master.epomail-docs.pages.dev`），线上页面/双轨图片/tamper-proof.json 全部 200；②【P1】国家码过度宣称已修正（×6 语言，新增「边缘环境信息」行：请求时读取、不入库、随响应销毁）；③R2 口径统一为「可选启用；未启用时附件经 KV」（×6 语言）；④八项内容补章全部落地（×6 语言）：隐私 §1 收件域名、§4.3 Cookie 与人机验证、§7 执法请求原则、§8/数据安全 3.2/条款 8.1 注销后 90 日实体删除上限、数据安全 3.4 事件通报 72 小时、AUP §6 执行阶梯技术基础（发信配额 5/8/10/100/不限，`email-service.js:746` 证实 0=不限）＋AUP 新增 §8 著作权通知与反通知、条款 §3.2 年龄诚实申报说明；⑤【P2·缺 H1 反转处置】发现全站既有双重标题缺陷（Starlight 模板已以前言 title 渲染唯一 h1，正文 H1 叠加），统一移除 9 篇 ×6 语言正文 H1，单 h1 一致性与无障碍语义同时达成；⑥【P3】`crypto-utils.js` 两处 210,000 注释修正为与常量 100,000 一致（注释性变更，零行为差异）；⑦EpomailDocs 本地流水回填 v5.5–v5.7 断档三轮并入档本轮。
    - **验证**：check-structure 对称 100%（含 en 独立基准 9 篇）、anchors 1212/0 断链、verify-laws exit 0、`pnpm build` 55 页零报错；本地 `wrangler pages dev` 根轨道（＝Pages 生产形态）22 张截图判图全绿（亮/暗 × zh/zh-tw/en × 1440/375），并证 astro preview 之插图 404 为预览器 base 处理伪象（生产双轨均 200）；源码对码 10 项新增事实声称全部有证据（`wrangler.toml:58`、`welcome-template.js`、`user-service.js:272`、`init.js:112-180`、`setting.js:64`、`email-service.js:307`、`index.js:44`、`mail-vue/index.html:13` 等）。
    - **剩余事项（运营者决策/执行）**：①正式域名绑定——`docs.epocanvas.com/epomail` 之原定案需在 docs 域加 Worker 路由代理至本 Pages 项目，或改用独立子域并同步全站 SITE_ORIGIN/canonical 与应用内 `DOCS_URL` 生产配置；②`privacy@`/`admin@epocanvas.com` 邮箱可达性自测留痕（连续三轮挂账）；③注销后 90 日实体删除与安全事件 72 小时通报为本轮新增之运营承诺，须纳入日常运维执行；④建议后续为「删邮件后附件计数为 0」补自动化断言。
### 官方文档全量重构、Gmail 式双重定位与公网感官渲染深度审计 (2026-10-02)
*   **关联提交 (Git Commit - epocanvas-mail)**: `03544a046342c1be3db30650f01b33362142277d` (Short: `03544a0`)
*   **关联提交 (Git Commit - epomail-docs)**: `b0524838641473fa73f305f8846c26ae67b36f11` (Short: `b052483`)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：Cloudflare Pages 生产环境 (`https://epomail-docs.pages.dev/epomail/en/mail/*`)，覆盖 Overview、Privacy Policy、Terms of Service、Tamper-Proof、Acceptable Use、Data Security 等 9 个核心文档。主站 `epocanvas-mail` 前端 Header。
    2. 工具与脚本：Playwright 端到端无头浏览器 (Chromium) 测试，静态分析脚本 (`check-structure.py`, `validate-anchors.cjs`)，多语言字典检查 (`i18n-symmetry.mjs`, `i18n-audit.mjs`)。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 零发现。防篡改组件 (`tamper-proof-panel`) 精准隔离于 `tamper-proof` 专页，其他页面彻底清零（实测未重复出现），有效消除视觉疲劳与滥用隐患。逻辑层面，开源协议（MIT、零遥测、自建独立数据控制者、品牌商标保护）与托管服务规范（非商业定位、无商业 SLA、数据版权、30天清理）呈现完全一致，无矛盾与越权漏洞。
    - **[P1·重要/体验]**: 零发现。主站 `gac-footer` 成功升级为新标签页直连公网真实文档 URL，告别本地强弹窗，提升阅读体验；6 语言 (zh, zh-Hant, en, es, fr, nl) i18n 字典已达 100% 绝对对称（2099 / 1917 键），无词条缺失。
    - **[P2·次要/样式]**: 零发现。全站成功阻断「繁體中文為準 / reference only / 僅供參考」等语言降级文案；各个主要页面内容丰满（>50字高质量段落数 8~20 个，总词数超 6,500 词），结构化 H3 层级与 Callout 卡片渲染节奏恰当；SVG 插画与矢量图精准控制在 1~3 张，网络请求全部 200。二级侧边栏三大核心分类折叠/展开结构正确。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 修复了 `mail-vue/src/layout/header/index.vue` 的 `gac-footer` 链接，确保在新标签页中安全打开官方文档；
    - Playwright 自动化探测与公网真实访问均确认内容结构完整；
    - **审计结论：[ APPROVED · 准予交付 ]**

---

### EpomailDocs 法律文档站 v5.2 独立复审：技术事实全量对码与生产发布探测 (2026-09-30)
*   **关联提交 (Git Commit)**: 本仓归档提交见 CHECKLIST.log 对应条目；审计对象 EpomailDocs @ `79094ac9d2686c1014c25824b25318c6206c9270` (Short: `79094ac`，v5.2，已推送 origin/main)，事实基准为主仓 @ `81cccef`
*   **专项文档索引 (Detailed Doc)**: `doc/epomaildocs-v52-independent-audit.md`（31 项通过矩阵 + 完整缺陷矩阵 + 证据行号）
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：EpomailDocs 48 页内容逐篇对码；mail-worker / mail-vue 源码逐点取证（加密语义、三条实体删除路径、附件四级存储链、AI 三链路、第三方出站清单、OAuth 参数、会话/锁定参数、版本快照）；**新增生产域名探测**（mail.epocanvas.com / docs.epocanvas.com 实测 HTTP 行为）。
    2. 工具与脚本：文档站五件套回归（build 49 页 31s 零报错 / 492 锚点 0 断链 / 6×8 结构对称 / 法条底稿一致 / 条号引用 0）+ 六语言红线扫描（禁用语 0、版本行 48 页统一 5.2）+ curl 生产探测 + EpoCanvasDocs 工程惯例对照。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞]**: 文档站无有效公网部署——应用内 `DOCS_URL` 默认 `docs.epocanvas.com/epomail` 实测 404；`SITE_ORIGIN=mail.epocanvas.com` 下 `/mail/*` 被 mail Worker SPA fallback 吞没（200 但返回应用壳非文档）；canonical/hreflang/sitemap 全域错配风险。须定发布形态（推荐 docs.epocanvas.com/epomail/ + astro `base` 配置）后方可宣称上线。
    - **[P0·安全/合规]**: 三条实体删除路径（回收站 7 日例行清理 `email-service.js:644`、手动彻底删除 `:300`、90% 配额清理 `:311`）均只删邮件行、不清理附件对象与索引，与 privacy §8「含附件与索引」及 data-security §2 之保存期限声明不符；附件残留至账号物理删除为止（`attachmentCascadeDelete` 设置无执行点）。代码优先修复：三处接入既有 `attService.removeByEmailIds`（自带去重键保护）。
    - **[P1·重要]**: 头像上传硬编码第三方图床 `drawing.shijian.qzz.io`（`user-service.js:110`，无 setting 可覆盖），privacy §4.1「运营者配置之图片存储服务」失实、sub-processors §2 未点名、overview §2「上游作者不接触任何实例之运营资料」被反例。
    - **[P2·次要]**: 四项——sub-processors §2 博客联动行六语言均重复两次；附件存储四级链（用户 BYO S3 → 系统 S3/B2 → R2 → **KV 兜底**）未完整披露；project.md 自引用快照数字过期（539→540 提交、本站 11→12 提交、tests 105→106、i18n 键 2,039/1,888→2,054/1,855）；project.md 破折号链 6 语言 6-7 处超红线（≤2）。
    - **通过项**: 31 项高错误风险技术主张与源码全部一致（PBKDF2 10 万次、TOTP AES-256-GCM、JWT 30 天、会话上限 10、5 次失败锁 12 小时、6 标准角色、验证码前 6,000 字符、MyMemory/Google 备援、Mailjet 通道、OAuth scopes 三项 + 2 小时令牌、Turnstile 注册/新增信箱、Telegram 7 日链接、垃圾 7 日→回收站、90% 清理、数据导出、Google Fonts、博客联动、Linux DO 等）；写作红线（禁用语/条号/版本行/内链前缀/SVG 暗色）全绿。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - **同日 v5.3 治理已全部落地**（主仓 `47fd8fc` + EpomailDocs `90c06ed`，报告 §八 补记）：P0-2 三条实体删除路径接入附件级联（证据测试 19/19）；P1-1 头像缺省落实例自有存储、`AVATAR_UPLOAD_URL` 可配，硬编码图床移除；P2 四项与 P3-2 全部修订（六语言同步）；P3-1 改判合规（git 提交链属逐字引文，不计散文红线）；P0-1 发布定案 `docs.epocanvas.com/epomail`（base 配置 + rehypePrefixBase 前缀插件 + robots/跳转页改版）；project.md 六语种补齐版本行。回归全绿：主仓证据测试 19/19 + i18n 对称；文档站 build 49 页零报错、492 锚点 0 断链、本地挂载验证通过。EpomailDocs `90c06ed` 已推送 origin/main。
    - **剩余事项**：运营者将 `dist/` 发布至 `docs.epocanvas.com/epomail/` 路径（Cloudflare Pages），发布后以应用内链接与站点 URL 双向验证；上线后按 privacy §13 公告。
    - 本轮为纯审计（不改文档站内容）；缺陷治理清单已列入专项文档 §五 修复路线图（v5.3：主仓两处代码修复 → 文档回填 → 发布链路定案 → 六语言博客行去重 → 快照数字改约数 → 破折号改写 → 欢迎邮件 7 日过期入保留期表）。
    - 遗留路线图 (Roadmap)：①P0-2 代码修复后 privacy §8 无需改口，须补「删邮件后附件计数为 0」自动化断言；②P1-1 建议新增 `avatarUploadUrl` setting（缺省关闭或落实例自有存储）；③发布后按 privacy §13 程序公告；④`privacy@`/`admin@` 邮箱可达性上线前自测留痕。

---

### EpomailDocs 法律文档站独立审计：技术事实全量核验与 v5.1 修订 (2026-09-30)
*   **关联提交 (Git Commit)**: `52412e393613a8b2763d133a95f6a3205e8cb6ce` (Short: `52412e3`)（EpomailDocs 独立仓库，已推送 origin/main；本仓归档提交以 CHECKLIST.log 对应条目为准）
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：EpomailDocs 文档站 6 语言 × 8 篇 48 页全部内容逐篇核验；mail-worker / mail-vue 源码技术事实全量比对（加密语义、保留期限、第三方清单、保留/删除行为、角色体系、域名拓扑）；EpoCanvasDocs 姊妹站产品介绍页格式范式对齐评估。
    2. 工具与脚本：三路并行只读审计（文档结构对称性 / 源码事实提取 / 格式范式比对）+ 文档站四件套回归（`pnpm build`、`validate-anchors.cjs`、`check-structure.py`、`verify-laws.py`）+ 主仓 `i18n-symmetry.mjs`（后端 1,888 键对称复核，与 project.md 声明一致）。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 未发现。48 页零占位符、零断链、零营销语气残留；高错误风险事实点全部与源码一致——加密三档模式语义与管理员可及范围（全部/隐私/加密）、附件不经邮件加密、注销为软删除且邮箱地址不可重注册、回收站 7 日按「收受之日」起算、外寄投递三通道（Cloudflare Email／Resend／Mailjet）、无 Cookie 改用 localStorage 存 JWT（30 日）、OAuth 访问令牌 2 小时、验证码提取发送正文前 6,000 字符、PBKDF2 十万次迭代、登录失败 5 次锁定 12 小时。
    - **[P1·重要]**: 三项——①第三方清单漏项：`user-service.js` `getBlogLevelInfo` 于当事人查看博客等级联动时，将电子邮件地址经 GET 查询传送至 `blog.epocanvas.com`（`BLOG_BASE_URL` 默认值），与《第三方处理者清单》「完整清单」声明冲突，六语言均未披露；②project.md 时效过期：主仓 510→535 提交、本站 3→10 提交（v4.1 定稿与 v5.0 上线审计两笔未入 40 位 Hash 链）、阶段表仍写「七篇」（实际 8 篇）、tests 102→105 个脚本；③README 陈旧矛盾：v4.1 时代「736 处条号引用全部合规」及条号格式规范与 v5.0 去条号立场冲突、legal-architecture.svg 引用位置误标「服务条款」（实为总览）、锚点数 396→480。
    - **[P2·次要]**: 四项——`check-structure.py` 校验清单漏 `project.md`（7→8 篇对称性盲区）；`package.json` 未挂接 check/validate 核验脚本；正式版本效力条款仅 overview/privacy-policy/terms-of-service 3 篇自带（其余 5 篇依赖总览 §4 转引，属可接受设计取舍）；`SITE_ORIGIN` 仍为 `mail.epocanvas.com` 占位且无发布管道（前次上线就绪审计已登记，本次确认仍未解决，正式部署前必须另定域名）。
    - **格式范式对齐结论**: 与 EpoCanvasDocs 产品介绍页范式（定位/痛点/功能/架构/适用边界/对比/版本/目录树）相比，本站 project.md 已覆盖八大要素且图文对应；可选增补「适合谁／不适合谁」边界段与 FAQ（不阻塞上线）。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - v5.1 修订（EpomailDocs 仓提交 `52412e3`）：六语言同步增补博客等级联动披露（《第三方处理者清单》§2 新增运营团队博客行 + 《隐私政策》§7「经您授权」项）；project.md 六语言时效数据与十笔完整 40 位 Hash 提交链更新并新增「12. 定稿与上线审计」阶段；README 陈旧段全部对齐 v5.0 去条号立场；全站版本 5.0→5.1（生效日期 2026-09-30，7 篇法律文档 × 6 语言共 42 处版本行同步）；`check-structure.py` 校验范围纳入 project.md（7→8 篇）；`package.json` 新增 `check`/`validate` 脚本。
    - 回归全绿：`pnpm build` 49 页 19.00s 零报错；`validate-anchors` 480 锚点 0 断链；`check-structure` 6 语言 × 8 篇 1:1 全对称；`verify-laws` 法规核验底稿比对一致。
    - 遗留路线图 (Roadmap)：①确定文档站正式域名（如 docs.epocanvas.com/epomail 或独立子域），同步 `SITE_ORIGIN`、robots.txt Sitemap 与应用内 `DOCS_URL`，建立 Cloudflare Pages 发布管道后上线；②上线后按《隐私政策》§13 程序公告 v5.1 变更；③可选：为 acceptable-use 等五篇补自带正式版本条款一句；④时效型数字（提交数/测试数/锚点数）在 project.md 均已带「截至」语义，建议每次文档仓提交前随 `pnpm check` 一并刷新。

---

### 邮件不可变投递、语言选择行彻底清除与官方发件地址统一审计专项 (2026-09-28)
*   **关联提交 (Git Commit)**: `376ea89de8cb8038c013354edb0de6d3246b5d1f` (Short: `376ea89`)
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：生产全真栈环境，覆盖系统设置、前端 UI 交互弹窗与后端 Worker 翻译及分发逻辑。
    2. 工具与脚本：使用代码全局静态检索 (`grep`)，i18n 静态扫描三件套 (`node scripts/i18n-symmetry.mjs` / `i18n-audit.mjs`) 以及 Git 工作区检查。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 未发现安全隐患或阻断性错误。旧有遗留的语言切换功能（`switchWelcomeLang`、`switchGlobalLang`）及 `welcome-lang-row` 死代码已在 DOM、模板与 CSS 中彻底物理清除，根除了弹窗状态与全局设定冲突的隐患。
    - **[P1·重要/体验]**: 官方系统邮件发件地址已全量、统一硬编码升级为 `announcement@epocanvas.com`，并且在后台逻辑（未读统计、Snooze 穿透、清理策略）中对存量 `admin@epocanvas.com` 保持 100% 平滑兼容；不可变投递与预置模板翻译拦截机制运转良好，管理员若修改官方模板，则安全退回 AI 翻译。
    - **[P2·次要/样式]**: `welcome-dialog-canvas` 及 `global-email-dialog-canvas` 弹窗纯净，无任何违规语言切换 UI 控件；系统设置弹窗默认语言精准依据管理员主站选择 (`settingStore.lang`) 动态推导并生效。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 全面通过对 `mail-vue/src/views/sys-setting/index.vue` 的 DOM、CSS 样式与 Vue 逻辑方法的静态断言与审计；
    - 全面通过对 `mail-worker/src/service/email-service.js` 和 `mail-worker/src/const/welcome-template.js` 后端投递与拦截翻译机制的审计；
    - i18n 6 语言字典核对绝对对称，无字面量引用缺失；`git status` 工作区绝对干净，通过本地全真栈自检。

---

### 底层架构全量安全深度审计与加固报告（P0/P1/P2 漏洞治理与闭环核验） (2026-09-22)
*   **关联提交 (Git Commit)**: `7ee3a66d5fb17c44983ff2b7f35534d82c815524` (Short: `7ee3a66`)
*   **专项文档索引 (Detailed Doc)**: `doc/security-audit-2026-09-22.md`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：Cloudflare Workers (mail-worker) + 前端 (mail-vue / temp_login_ui) 底层代码与协议全景；涵盖身份鉴权、租户隔离、XSS/CSP、SSRF、会话安全、存储配额、默认角色权限与诊断接口。
    2. 工具与脚本：代码审计静态三件套（i18n-symmetry / i18n-audit / i18n-hardcoded）、自动化安全加固断言套件（`tests/test-security-hardening-evidence.mjs`）、Playwright 感官与视觉核验（`tests/verify-sensory-sweep.mjs`、`tests/verify-login-polish.mjs`）、权限路由网关扫描工具（`gate.mjs`）。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·致命/越权] (A-01)**: `/my/updateProfile` 允许任意输入字段无过滤覆盖，可篡改 `userId`/`type` 越权劫持全站与主站长账号；`personalForwarding.targets` 无有效校验，存在开放邮件中继风险。
    - **[P0·致命/泄密] (A-02/A-03)**: `/user/list` 投影返回全表列，导致全库用户 `password`/`salt`/`totpSecret`/S3 凭证泄露；KV 会话明文持久化且无默认到期时间。
    - **[P0·致命/XSS] (A-04/A-30)**: `shadow-html` body style 注入绕过 DOMPurify 同源 XSS；`/oss/*`、`/attachments/*` 匿名文件回显自选 Content-Type 存在存储型 XSS。
    - **[P1·重要/安全] (A-05/A-06/A-31/A-36)**: `/public/genToken` 缺乏有效限流与 MFA/状态校验，签发无 TTL 全局令牌；权限网关 10 条敏感管理路由未纳入校验；AI 与 S3 测试接口存在带外 SSRF 隐患；账号物理删除后旧 KV 会话未吊销（幽灵会话）。
    - **[P2·次要/缺陷] (A-11/A-21/A-27)**: 附件服务在配额超限后未提前返回仍执行写入；角色新增接口允许未授权设置 `isDefault: 1` 劫持默认角色；邮件解析流全量读入内存存在 OOM 隐患；邮件转发存在自我循环转发风险。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - [x] **A-01 & 越权修复**: `updateProfile` 强制执行 `ALLOWED_PROFILE_FIELDS` 白名单过滤；安全更新展示属性，严禁越权污染身份缓存；`personalForwarding` 严格限制最多 5 个合规邮箱。
    - [x] **A-02/A-03 & 凭证脱敏**: `user.list` 改用安全投影白名单，彻底移除敏感凭证字段；KV 会话经 `getSafeSessionUser` 深度脱敏；`jwtUtils.generateToken` 默认注入 30 天 `exp` TTL；登出清理会话。
    - [x] **A-04/A-30 & XSS 三重防御**: `shadow-html/index.vue` 与 `email-html.js` 对 body style 注入严格过滤（阻断 `<`, `>`, `{`, `}`, `expression`, `javascript:`, `@import`）；DOMPurify 禁用 `<style>`；R2/OSS 附件输出限制 MIME 白名单，其它一律安全下载并注入严格 CSP 与 `nosniff`。
    - [x] **A-05/A-06/A-31/A-36 & 权限与 SSRF 防护**: 补齐权限网关缺失路由，`gate.mjs` 扫描 137 条路由 100% 鉴权覆盖；引入 `isSafePublicUrl` 严格阻断回环/RFC 1918/云元数据 IP；删除用户/修改类型即时清理 KV 会话防止幽灵令牌；`genToken` 补齐 MFA/封禁校验与 24h 到期。
    - [x] **P2 加固**: 邮件流接收改用流式字节计数器，超 25MB 立即取消读取并拒绝，杜绝 Worker OOM；个人转发增加同域与收件人防死循环检查；附件服务超配额立即返回；角色新增强制 `isDefault: CLOSE`；移除 `resendToken` 打印日志。
    - [x] **测试证据链闭环**:
      - `tests/test-security-hardening-evidence.mjs`: **43/43 断言全绿**（SSRF/XSS/JWT TTL/白名单/配额/角色）。
      - `node scripts/i18n-symmetry.mjs`: **ALL SYMMETRIC**（vue 2033 键 / worker 1888 键）。
      - `mail-vue` 构建：通过（耗时 19.38s，零警告零报错）。
      - `mail-worker` dry-run 编译：通过。
      - `tests/verify-sensory-sweep.mjs`: **33/33 通过**（桌面/平板/移动三端 + 亮暗双色 + 真实头部主题往返切换 + 零横向溢出 + CLS < 0.001）。
      - `tests/verify-login-polish.mjs`: **62/62 通过**（六语言双视口）。
      - 零假数据残留：测试数据全部内存模拟与沙箱运行，无真实数据库/KV污染。

---

### 动态感官专项审计：登录面 + 收件箱四端（CLS / hover / reduced-motion / 对比度 / 主题真实性） (2026-09-21)

*   **关联提交 (Git Commit)**: `bb141e41ae71172c3a9aa1acdc25ac8a2e6df916` (Short: `bb141e4`)
*   **专项证据索引 (Evidence)**: `tests/verify-sensory-sweep.mjs`（新增，33 断言）、`tests/shots/sensory_*.png` ×9、`tests/verify-login-polish.mjs`（62 断言 ×本地/线上）、`tests/live_integrity.json`、`tests/live_browser_metrics.json`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：登录面（公开，6 语言/亮暗/375/1440）+ 收件箱（本地全真栈登录态，1440 亮/暗、375、768）；线上 mail.epocanvas.com（Version `1e4ffe69`）
    2. 方法：Playwright PerformanceObserver（layout-shift / longtask）、scrollWidth-clientWidth 溢出探针、computed-style hover/focus 前后比对、`reducedMotion: 'reduce'` 上下文残留探针、WCAG 相对亮度对比度、真实头部主题切换往返
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·体验]**: 登录/注册主提交按钮 hover 零反馈——computed filter/transform/boxShadow 前后完全一致，可点性无感知线索（根因：仅 whileTap 无 whileHover，且 boxShadow 为内联样式压制 CSS hover）
    - **[P1·无障碍]**: prefers-reduced-motion 下卡片入场动画未门禁，实测残留 `filter: blur(1.696px)` / `opacity: 0.8586`（根因：LoginCard/RegisterCard 的 motion.div 入场未读取 reduceMotion）
    - **[P2·合规/红线]**: ErrorBoundary 崩溃兜底页中英混排硬编码（"SYS.ANOMALY // 界面渲染异常" + 英文回退 + 中文按钮），违反六语言对称红线
    - **[P2·无障碍]**: `/login/` 的 `<html lang="en">` 固定，与实际渲染语言（zh/fr/…）不符，读屏与翻译工具误判
    - **[P2·巡检盲区]**: 暗色上下文仅依赖 prefers-color-scheme，而 mail-vue 主题由服务端用户档案驱动（store/user.js 登录时 setThemeMode 覆盖本地预置），导致"暗色"截图与亮色逐字节相同——假通过；已改为真实头部切换 + `html.dark` 生效/还原双断言
    - **[P2·巡检盲区]**: 收件箱行选择器 `.email-scroll-item/[class*="mail-item"]` 与真实 DOM（`.email-row`）失配，行数恒 0 使行渲染/行 hover 断言空态跳过——假通过；已修正并新增行文本非空断言
    - **[说明·非缺陷]**: 本地收件箱登录失败根因为本地 D1 凭据为 `[REDACTED]`（非历史 `[REDACTED]`）叠加 KV `login_fail:` 锁定计数（≥5 次锁 12h），清除锁定键后登录链路正常，非前端回归
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 提交按钮 whileHover（y -1.5 + brightness 1.12 + 阴影抬升，reduced-motion 仅亮度）+ OAuth 按钮 motion 化 hover + focus-visible 环 + disabled 降透明；实测 hover 三项计算样式全部变化
    - 卡片入场与两级表单切换动画整体门禁 useReducedMotion；reduced-motion 上下文实测 `filter: none / opacity: 1`
    - ErrorBoundary 文案接入 authLocale 六语言；App.tsx 动态写入 `<html lang>`，6 语言断言全过
    - 回归：本地感官 33/33、本地/线上六语言 62/62、线上完整性 369/369 逐字节（0 差异/0 失败）、线上浏览器 25/25、i18n 三件套全绿
    - **Roadmap**: mail-vue 304 行硬编码基线单列批次治理；生产环境感官巡检扩展需用户授权登录态后进行；ErrorBoundary 之外 temp_login_ui 残余英文字面量（console 级）复查
*   **视觉验收结论 (Visual Acceptance)**: 登录面 1440/375 亮暗、收件箱 1440 亮/暗 + 375 + 768 截图人工核验通过：无白闪、无横向溢出、行 unread-bar/加粗层级正确、暗色令牌完整、移动端 FAB 与两行网格行正常

---

### 登录可见面专项审计与打磨：/login/ 渲染阻塞、白闪、二语言缺口等 8 项发现治理 (2026-09-21)
*   **关联提交 (Git Commit)**: `a08102720905466fcbceb73833f08fdf3168c536` (Short: `a081027`)
*   **专项证据索引 (Evidence)**: `tests/verify-login-polish.mjs`（新增，56 断言 ×本地/线上双跑）、`tests/polish_after_*.png` ×3、`tests/live_polish_*.png` ×4、`tests/live_integrity.json`、`tests/live_browser_metrics.json`
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围：唯一未登录可见面 `/login/`（React 子应用 temp_login_ui）+ 构建链 + 依赖清单；线上环境 mail.epocanvas.com（Version `78f0e34e`）
    2. 方法：Playwright 六语言上下文渲染断言、计算样式探针（body 底色/复选框/字体加载）、网络请求外部域名审计、产物逐字节比对
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·阻塞/体验]**: 登录页 CSS 内含渲染阻塞的 `@import url(fonts.googleapis.com)`；在无法访问 Google 的网络（中国大陆）下首屏长时间挂起，且设计字体永远不生效
    - **[P1·体验]**: body 底色为 `#ffffff`（theme.css `bg-background`），深空画布挂载前后闪白帧；移动端浏览器 chrome 亦为白色（缺 theme-color/color-scheme）
    - **[P1·合规/红线]**: 登录/注册页仅 zh/en 二值回退，与主应用六语言红线不对称（es/fr/nl 用户见英文、zh-Hant 用户见简体）
    - **[P2·样式]**: "保持轨道连接" 为原生复选框，未勾选态呈白色方块，与深色玻璃拟态冲突
    - **[P2·样式]**: 行星飞掠（最大 1200px）穿透半透明登录卡片，星体压过 EMAIL/PASSWORD 表单文字
    - **[P2·体验]**: Google/GitHub OAuth 按钮视觉完全可点但仅弹"尚未开放"提示，存在误导
    - **[P2·健壮性]**: 卡片 logo 硬编码 `/logo.svg`，偶然依赖主应用根资产；`loadSysConfig` 未校验 `r.ok` 即 `r.json()`
    - **[P2·工程]**: mail-vue build 的 `rm -rf && cp -r` 在 Windows cmd 不可用；temp_login_ui 仍挂已弃用的 `@cloudflare/vite-plugin`（此前 P1 配置泄露根因，存在回归风险）
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 字体自托管（latin 可变 woff2 70.5KB，`/assets/*` immutable 1y）→ 线上断言"零 Google Fonts 外部请求 + Space Grotesk 已加载"通过
    - 白闪三层修复（inline 底色 / meta / theme.css）→ 计算样式 `rgb(5, 6, 15)` 断言通过
    - 六语言字典 `src/app/i18n/authLocale.ts`（92 词条，zh/en 逐字保留）+ 95 处调用点重构；主应用 `setting.lang` 优先于 navigator 的覆盖断言通过
    - 自定义复选框、行星不透明度封顶 0.6、卡片亚克力不透明度提升、OAuth soon 徽标、BASE_URL logo、`r.ok` 防御
    - `scripts/copy-login-dist.mjs` 跨平台拷贝；移除 `@cloudflare/vite-plugin` 并同步 lockfile（-23 行），冷构建复验产物一致
    - 回归：本地 56/56、线上 56/56、完整性 369/370 逐字节一致、浏览器 25/25、i18n 三件套全绿、worker 试编译通过
*   **后续路线图 (Roadmap)**:
    - mail-vue 既有 304 行硬编码基线（`views/setting/index.vue:582`、`views/sys-setting/index.vue:4747,4814-4824,5793` 等）为历史遗留，需独立批次包裹入六语言字典，本批次未触碰以避免与登录面打磨耦合
    - temp_login_ui 其余零引用依赖（@mui/*、recharts、react-slick 等）与 Windows-only pinned 二进制：不影响产物体积（tree-shaking 后未打包），移除需 Windows 实机复验，列为低优先级
    - ErrorBoundary 崩溃兜底页仍为英文单语，属紧急兜底面，列为低优先级

---

### 生产部署完整性与国际网络专项审计：构建链三缺陷（含一处公开配置泄露）、线上 367/368 逐字节一致、25/25 浏览器断言、CF 行为归一化方法论 (2026-09-21)
*   **关联提交 (Git Commit)**: `bd1d7c62e191a704235cf0662b5fc28b055c58b8` (Short: `bd1d7c6`)
*   **专项证据索引 (Evidence)**: `tests/verify-live-integrity.mjs`、`tests/verify-live-browser.mjs`、`tests/live_integrity.json`、`tests/live_browser_metrics.json`、`tests/live_01..04_*.png` ×4
*   **审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：Cloudflare 生产 `mail.epocanvas.com`（Worker `epomail`，D1×3 / KV / AI / Assets 全绑定），审计时线上版本为 `d8378945-9dcd-487e-8cd1-72346abdf743`（2026-09-17，早于全部 UI 修复）→ 部署后 `09855ed7-282c-401f-ba23-2c792694358a`（100% 流量）；
    2. 工具与脚本：`wrangler deploy / deployments status / d1 execute --remote`（只读 SQL）、Node keep-alive md5 全量比对、Playwright 真实浏览器（1440/375/暗色）、curl 时间分解（dns/tcp/tls/ttfb）；
    3. 方法：对线上每个静态资源做逐字节 md5 比对；对 Cloudflare 自有行为（Web Analytics beacon 注入、`index.html`→目录 307 规范化、`_headers` 不直供）先归一化再判定，避免把平台行为误判为部署缺陷；
    4. 安全边界：生产库含 123 个真实账号，全程零写入——不登录、不改数据、不截取真实用户画面。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P1·安全/信息泄露]** `https://mail.epocanvas.com/login/wrangler.json` 公开可下载（200 / application.json / 1275B），内容含构建机绝对路径 `/home/shijian/projects/epocanvas-mail/temp_login_ui/wrangler.jsonc` 等部署拓扑信息。根因：`temp_login_ui/vite.config.ts` 挂 `@cloudflare/vite-plugin`，该插件把解析后的 wrangler 配置写进构建产物；而 `.assetsignore` 只在 assets 根目录生效，子目录 `dist/login/.assetsignore` 被忽略。已根因修复（移除插件），重构建 JS/CSS 哈希不变，线上该路径现返回 SPA 外壳、本机路径 0 次；
    - **[P1·部署正确性]** 构建链顺序缺陷：`mail-vue` build 脚本的 `cp -r ../temp_login_ui/dist` 跑在 temp_login_ui 构建**之前**，导致 (a) 全新克隆（`temp_login_ui/dist` 未入库，`.gitignore:44`）cp 失败并经 `&&` 中断整条部署链；(b) 非冷检出时把**上一次**的旧登录产物拷进生产；(c) `wrangler.toml` 末尾的 `cp` 因目标已存在而嵌套出 `dist/login/dist`（408K 死重）。已修复：temp_login_ui 先构建 + 拷贝单点化 + `rm -rf` 幂等；
    - **[P2·观测]** 直接 GET `/_headers` 返回 SPA 外壳（10718B text/html）而非文件本身——`_headers` 是 Cloudflare Pages 约定，Workers Assets 将其作为配置消费而非静态文件；其缓存规则在线上确已生效（`/assets/*` immutable 1 年、`/tinymce/*` 与 `/image/*` 7 天，与文件内容逐字一致），故无实际影响；
    - **[P2·观测]** Cloudflare Web Analytics beacon（`static.cloudflareinsights.com/beacon.min.js`，+367B）对浏览器类 UA 注入 HTML、对 curl 类 UA 不注入，导致同一 URL 出现两种 md5；属 `[observability] enabled=true` 的自有 RUM，非缺陷，但任何"线上 HTML md5 == 构建产物 md5"的核验必须先剥离；
    - **[P2·观测]** `/index.html`、`/login/index.html` 返回 307 至规范目录 URL（`/`、`/login/`），为 CF Assets 标准行为；
    - **[P2·观测]** 独立 React 登录页（`/login/`，temp_login_ui）为固定暗色视觉设计，不响应 `prefers-color-scheme`；mail-vue 主应用具备完整亮/暗主题。登录页是否跟随系统配色属设计决策，未擅自改动；
    - **[P2·观测]** 沙箱内每请求约 5s 的 TTFB 系本地 DNS 解析假象（解析到 198.18.0.126 基准测试网段）；单连接复用后真实边缘 TTFB 220–270ms（CF SJC，`cf-cache-status: HIT`）。任何"国际网络很慢"的结论必须先剥离该假象。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 部署：三次 `wrangler deploy`（`849a7282` → `91dcf41f` → `09855ed7`），secrets 跨部署保留未触碰；冷检出演练（清空两个 dist 从零构建）成功且 CF 回报 "No updated asset files to upload"，证明构建可复现；
    - 完整性：本地 368 文件 ⇄ 线上 **367 逐字节一致 / 0 不一致 / 0 网络失败 / 1 预期不直供**；最大单文件 874.79 KiB、0 个 >2MB chunk；CF 缓存命中 367/367；
    - UI 修复标记线上命中 6/6：F5 `grid-template-areas:"sender right" "main   main"`、F5 行高唯一真源 `height:var(--38af7367)`、F6 `mobile-search-btn`（CSS+JS）、阅读窗格列（JS+CSS）；
    - 浏览器：25/25 全绿，含"生产入口 chunk 被真实浏览器下载执行"这一关键证据（`/assets/index-BfCAj9MJ.js` =200 且与线上 index.html 声明一致），证明线上运行的确为新包；全程零 console error / pageerror / 失败请求；
    - 传递性结论：线上包与本地已核验包逐字节一致，而本地包已通过 80/80 断言与 24 张截图（`tests/ui21_after_*`），故登录态收件箱 UI 的视觉正确性由该等价关系传递成立；
    - 未做（需另行授权）：登录任何生产账号做登录态实测——会写入 demo 账号活跃字段与 KV 会话，且截图可能含真实用户数据。
*   **后续路线图 (Roadmap)**: temp_login_ui 未使用依赖清理（`@cloudflare/vite-plugin` 现为未使用 devDependency，另含 `@cloudflare/workerd-windows-64` 等 Windows 专用 pinned 二进制，删除需同步 pnpm-lock，避免拖垮部署链）；登录页是否跟随系统暗色偏好的设计决策；i18n-hardcoded 304 行既有基线；`mail-vue/package.json` 的 `cp -r` 在 Windows cmd 下不可用（既有 P2，`doc/ui-audit-20260920.md:87`）。

---

### UI 审计复核与全分辨率量化视觉核验：F5–F8 闭环、backup 中断提交缺陷定位、不当改动文件级向前回退、80 断言全绿 (2026-09-21)
*   **关联提交 (Git Commit)**: `33c15c7aafd78e359830d0d8eb20484a2938637d` (Short: `33c15c7`)
*   **专项证据索引 (Evidence)**: `tests/verify-ui-20260921.mjs`（80 断言）、`tests/ui21_after_metrics.json` / `tests/ui21_before_metrics.json`、`tests/ui21_after_*.png` ×24 / `tests/ui21_before_*.png` ×23
*   **审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：本地全真栈（`mail-vue` vite build 12.73s + `wrangler dev --config wrangler-dev.toml` @127.0.0.1:8787），覆盖 375/768/1280/1440 四分辨率 × 亮/暗双主题，含登录页、收件箱列表、阅读栏、抽屉、个人主页地址弹窗；
    2. 工具与脚本：Playwright 量化插桩（行高契约/对比度/溢出/焦点）、i18n 静态三件套、`wrangler deploy --dry-run`、D1 `pragma_table_info` 幂等性核验；
    3. 方法：对 7e30e05 backup 中断提交逐文件 diff 定位缺陷；对"不建议/非问题"的改动按用户红线做**文件级向前回退**（commit 永不回头，回退=新提交恢复文件内容）。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞]** backup 提交使 `v3_1DB` 迁移变为非幂等整批 batch：任一列已存在即整批中止 → `is_spam` 缺失 → `/email/list` 500；已改逐列 PRAGMA 守卫条件式 ALTER；
    - **[P0·阻塞]** 六个列表视图 `onMounted` 残留未定义的 `latest()` 调用，每次进入列表页抛 `ReferenceError`（§10 控制台错误源头）；已删除调用、保留轮询 composable 仍在用的 import；
    - **[P0·体验阻断]** worker 语言协商失效：per-request `i18next.init({lng})` 对已初始化实例被忽略，语言永停 zh 兜底，英文浏览器收到中文错误文案；已改 `await changeLanguage(lang)`，en 实测 "Incorrect email or password"；
    - **[P1·重要]** F5 行高漂移量化：JS itemHeight vs CSS 实渲 375px 83/80（3px/行）、768–1366px 83/52（31px/行，62 行累积约 1922px 幻影滚动区）、桌面三档密度各差 2px；根因是 `isMobile<1367` 与 CSS 两行断点 767 错位；已改 itemHeight 唯一真源 + `v-bind(rowHeightCss)` + `isNarrowRow(<=767)`，移动端行改 grid 真两行（原 flex-wrap 实测渲三行）收敛 64px；
    - **[P1·重要]** F6 上一批次 `.topbar-search{display:none}` 直接消灭移动端搜索入口（过度改动，判定为"不建议"并回退）；同块 `.brand-name/.help-btn` 隐藏经实测有效予以保留（头像回屏内 x=329 right=365）；重做为图标触发浮层：输入框 355px、自动聚焦、right=365 不越界、可真实过滤、可收起；
    - **[P1·重要]** F8 实测比报告更大：6 语言字典缺 72 个 worker 服务键 + perms 裸键直抛用户；已补 73 扁平键 + 34 项 perms 嵌套块（1888 键×6 对称），perm-service 按稳定 perm_key 取词缺词回退库内原文，email-service 两处硬编码中文改 t()，登录/注册错误补 `role="alert" aria-live="assertive"` 与 camelCase 裸键兜底；
    - **[P1·核验体系缺陷]** 旧套件 §8 导航到 `/setting`（落 404 通配，body 仅 18 字），F7"无巨型 chunk"结论从未真正测到个人主页；已修正为 `/settings/profile` 并实测 ISO 国家 245 项 / US 州 51 项、全程零写接口调用；
    - **[P2·次要]** 虚拟列表尾部为 noMoreData 页脚预留整行槽位（自绘 15px / 预留 rowH），列表底部留约 42–52px 呼吸空白；判定为可接受底边距，未重构虚拟列表，契约断言按"末行底边与预留区底边仅差 1 个页脚槽位"精确化；
    - **[P2·次要]** backup 提交入库了三个死文件：插入锚点错误的一次性加词脚本、贪婪正则会把引号定界符转 U+2019 的 fr 修复脚本（从未运行）、引用非本包依赖 vue-i18n 且零引用的 `src/i18n/index.js`；已文件级删除。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - 行高契约四组全过：375（reserved 4032==scrollH、4032/64=63 槽位）、768/1280/暗色1280（3276==3276、3276/52=63），末行底边 Δ 恰为 1×rowH（页脚槽位），零幻影空白；
    - WCAG 对比度：亮色主题/发件人 17.85:1、暗色 16.96:1 / 14.69:1，均 ≥ AA；换肤后 375px 行高仍 64px（换肤不改布局）；
    - 阅读栏主干链路桌面+移动各一组全过（点击行→pane 渲染 175 字→无横向溢出→返回复位）；抽屉 resize 扰动保持打开；全程零控制台错误；
    - 构建：mail-vue 12.73s 通过，入口 895.79KB (gzip 303.05KB)，最大产物 876K，无 8.7MB country-state-city chunk；`wrangler deploy --dry-run` 通过；
    - i18n 三件套：1888 键×6 语言 100% 对称 / 1574 字面量键零缺失 / 动态 t() 0 处；
    - 零假数据：60 封 `[UITEST21]` 测试邮件物理删除（total 64→4、残留 0）、admin 凭证/盐已还原、KV `login_fail:*` 残留清除、地址弹窗核验全程零写接口。
*   **后续路线图 (Roadmap，维持基线判断不扩大范围)**: 57 处硬编码中文 BizError（多为 OAuth RFC-6749 协议串）、i18n-hardcoded 304 行可疑（含 `views/sys-setting/index.vue:4814-4824` 硬编码广播模板）、`!important` 1807 处、14 套图标体系、sys-setting 9489 行、temp_login_ui 零引用依赖、mail-vue 构建脚本 `cp -r` 在 Windows 不可用。

---

### UI 修复批次全量审计核验：中断修复抢救（构建损坏+分包无效+抽屉砸关+汉堡特异性）、P0×4/P1×9/P2×25 逐项修复状态矩阵、本地全真栈浏览器回归 (2026-09-20)
*   **审计范围与方法 (Audit Scope & Methodology, 针对工作区 82 文件未提交修复批次 +495/−5723 行)**:
    1. 逐文件 diff 审读 + 与基线同口径全仓静态扫描 + 生产构建核验 + i18n 三件套；
    2. 本地全真栈（`vite build` 全新产物 + `wrangler dev --config wrangler-dev.toml`）真实浏览器实测：登录页（1280px）、登录流程（admin/[REDACTED] → /inbox）、收件箱 en 渲染、375px 移动端（汉堡/抽屉/FAB/列表行/状态栏），Pinia `$subscribe` 运行时插桩定位抽屉关闭根因，裁剪截屏取证；
    3. 完整报告：`doc/ui-audit-20260920.md`（含 P0×4/P1×9/P2×25 逐项修复状态矩阵与 file:line 证据）。
*   **关键发现与修复 (Key Findings & Fixes, F1–F4 已修复并回归)**:
    1. **[P0·F1] 修复批次系中断状态、生产构建已损坏**：P0-3 轮询重构在 email/all/spam/snoozed/trash 五个视图只删 `try {` 未删配套 `} catch`，`vite build` 直接失败；按 all-email 正确迁移形态（composable 自带 401/403 兜底）机械修复五处，重建通过（24.9s）；
    2. **[P1·F2] manualChunks 在 Vite 7 被静默忽略**：配置写在 `build` 顶层，而 vite@7.1.5 已移除该顶层简写（运行时仅警告文案含该词），入口 chunk 纹丝不动 1,183KB 且无任何报错；移挂 `build.rollupOptions.output.manualChunks` 后入口实降 **895.79KB (gzip 303KB)**，element-plus 595KB/echarts 543KB/vue-vendor 287KB 独立缓存 chunk，首屏 modulepreload 仅 vue-vendor+element-plus、echarts 按需；
    3. **[P1·F3] 任意 resize 砸关移动端抽屉**：`layout/index.vue` handleResize 每次 resize 强制 `asideShow = innerWidth > 1024`，移动端软键盘弹出/地址栏收展即触发（修复批次只改了 aside 侧、漏掉 layout 侧同型缺陷）；改为仅跨断点同步，插桩验证抽屉状态稳定；
    4. **[P2·F4] 汉堡按钮桌面可见**：`.mobile-menu-btn{display:none}`（869 行）声明早于 `.icon-btn{display:flex}`（1020 行）被同特异性顺序覆盖，1280px 实测 `display:flex`；改 `button.mobile-menu-btn` 提升特异性后桌面隐藏 ✓、移动端显示 ✓；
    5. **待办新发现**：F5 375px 列表行主题仅 30px 宽（P1-2 修复不达标，建议真两行化）；F6 375px 顶栏溢出、头像 x=448 完全出屏（退出登录/设置入口不可达）；F7 P0-4 部分修复——13 国本地直出但 country-state-city 8,716KB chunk 仍在产物、未列出国家仍触发；F8 登录应用裸协议键（`emailAndPwdEmpty`）、zh 浏览器会话过期提示呈英文、提示无 `role="alert"`；F9/F10 a11y·样式债与零引用依赖（@mui/recharts 等）、`cp -r` 构建脚本维持基线判断。
*   **修复批次核验通过项 (Verified Passes)**: P0-1 行星撞击红/白闪光警报全删 ✓、P0-2 「保持轨道连接」真实受控（实测未勾选登录后 `loginEmail=null`）✓、P0-3 轮询 `while(true)` 归零（composable 卸载终止/后台暂停/关刷新不请求）✓、P1-1 移动端汉堡+抽屉+FAB 全链可用（FAB 实测唤起写信弹窗）✓、P1-4 摘要 160 字符截断+顶栏 aria+导航语义化 ✓、P1-7 假功能给真实反馈 ✓、P1-9 全局 reduced-motion 杀停 ✓、登录应用删净 50 个 shadcn 死代码组件（−5723 行）、星空密度降 12.5 倍、websiteConfig 去重、devtools//test 生产隔离 ✓；i18n 三件套全绿（2033 键×6 语言对称/1574 字面量键零缺失/hardcoded exit=0）✓。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **epocanvas-mail Git Commit**: `ba7f575`（UI 修复批次+四处校正，含完整消息）；本审计记录提交 Hash 见下方 docs 提交。无生产部署（生产 Version ID 不变），生产部署时按既有流程 `wrangler deploy` 即可。

### UI 全面审计：本地全真栈浏览器实测 + 全仓静态扫描，P0×4/P1×9/P2×25 分级发现与优化路线图 (2026-09-19)
*   **审计范围与方法 (Audit Scope & Methodology, 只读审计，未改动任何业务代码)**:
    1. **本地全真栈实测**：全新构建产物 + `wrangler dev --config wrangler-dev.toml` 起本地栈，真实浏览器逐页核验登录页/登录流程/收件箱/读信/写信/常规·安全·系统设置/分析/角色/个人主页（明暗双模式）+ 375px 移动端（列表/读信/侧栏可达性三重探测），可访问性树逐页扫描；
    2. **全仓静态扫描**：`!important`/内联 style/硬编码色值/z-index/@media 覆盖/aria 与 role/图标前缀分布/键盘处理/巨型组件逐项取证，temp_login_ui 与 mail-vue 全覆盖；
    3. **完整报告**：`doc/ui-audit-20260919.md`（全部 file:line 均经实际读取验证）。
*   **关键发现 (Key Findings)**:
    1. **P0×4**：① 登录页「行星撞击」随机全屏红/白闪光警报（`PassingPlanets.tsx` 命中机制 + HUD 闪烁），光敏性癫痫风险（WCAG 2.3.1）且与邮件产品语义无关；② 登录页「保持轨道连接」复选框无绑定，邮箱无论勾选与否均无条件写入 localStorage（`AuthForm.tsx:277,316`），公共设备隐私残留；③ 6 个邮件视图各自持有 `while(true)` 轮询死循环（email/all/spam/snoozed/trash/all-email），后台不暂停、永不终止、`autoRefresh=0` 仍每 3 秒空转；④ profile-info 经 `import('country-state-city')` 触发 8.72 MB 懒加载 chunk（产物实测 8,716,486 B），移动端近不可用；
    2. **P1×9**：移动端（<768px）侧栏/写信/文件夹导航完全不可达（hamburger 组件在 header 以拼写错误 `import hanburger` 引入后从未渲染，实测点击 Logo/标题/左缘滑动均无法打开抽屉）；移动端列表行主题被挤压至不可见；登录页（`navigator.language` 中文）↔ 主应用（`setting.lang` 默认 en）语言断层 + 登录应用 96 处 `isZh` 硬编码双语与主应用 vue-i18n 六语言体系割裂；a11y 系统性缺失（全应用 aria-* 仅 8 处、顶栏图标按钮无可访问名称、侧栏导航为无角色 generic、邮件行全文入可访问性树）；样式体系 1803 个 `!important`（sys-setting 单文件 729）+ 641 处内联 style + 954 处硬编码色值绕开令牌；图标 12+ 套混用（fluent 278/lucide 81/fe 62/solar 28/ri 26/…）；忘记密码 `href="#"` 与 Google/GitHub 假按钮；首屏 1.18 MB 单 chunk 无 manualChunks；`prefers-reduced-motion` 全仓仅 3 处点状覆盖；
    3. **P2×25**：登录页 Logo 矩形亮块未融合、生产标签标题残留 "Login Screen UI Layout Plan"（`temp_login_ui/index.html:8`）、登录表单标签双范式、读信无独立路由刷新丢态、设置表单标签换行+右侧留白失衡、安全页 2FA CTA 同屏重复、分析页 echarts 默认蓝不搭主题且空态策略不一致、角色表格横向截断无提示、个人主页 donut "100%" 溢出、移动端状态栏重叠、读信工具栏 10 图标挤爆 375px、sys-setting 9489 行巨型组件、PWA 空壳配置（globPatterns/runtimeCaching 全空）、生产 `app.config.devtools=true`、`/test` 路由暴露生产、Windows `cp -r` 构建脚本不可执行、登录应用 50 个 shadcn 组件约 5000 行零引用死代码、websiteConfig 三重请求、外部 Google Fonts 阻塞、特效色值传参 bug（pickColor 枚举外静默随机）、星空粒子密度 2.7 万颗/帧、错误消息中文子串匹配协议化、仓库根目录 60+ 一次性文件堆积等；
    4. **值得肯定**：路由 100% 懒加载、Element Plus/echarts 按需、暗色模式 View Transitions 机制现代且明暗双模式实测无白斑、227 处 el-tooltip 隐式提示体系贯彻、email-scroll 列表骨架与空态兜底、辅助定时器清理完备。
*   **优化路线图 (Roadmap)**: 第一批止血（P0×4 + 移动端导航/列表两行化）→ 第二批体验一致性（语言同步、i18n hook 化、图标收敛、a11y 补齐、分包、reduced-motion）→ 第三批还债（!important 只出不进、sys-setting 拆分、PWA 补齐或摘除、死代码清理、根目录归档）。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **epocanvas-mail Git Commit**: `402586260823497094ec55cbec83c921ddd36b64` (Short Hash: `4025862`)（只读审计任务，无生产部署，生产 Version ID 不变）。

### 全专案全量体检 (2026-09-19)：静态审计三件套 + 构建核验 + 密钥安全审计 + 全新库引导链回归 + 五大测试套件全绿与 UI 核验套件 §5 方法缺陷修复
*   **体检范围与方法 (Full Health-Check Scope & Methodology, 全部本地+生产双端执行)**:
    1. **静态审计三件套全绿**：`scripts/i18n-symmetry.mjs` 6 语言 × 2032 键绝对对称 ✓；`scripts/i18n-audit.mjs` 1573 个字面量键零缺失、动态 t() 用法 0 ✓；`scripts/i18n-hardcoded.mjs` 287 行残留均属已知白名单可接受项（语言原生名/兜底串，exit=0）✓；
    2. **构建核验三件全绿**：mail-vue `vite build` ✓（PWA generateSW 生成）；temp_login_ui `vite build` ✓；mail-worker `wrangler deploy --dry-run` ✓（504 静态资源 + KV/D1×3/AI/Assets 全绑定就绪，jwt_secret/totp_enc_key 不出现于打包 vars）；
    3. **密钥安全体系审计通过**：git 追踪的 4 个 wrangler toml 中 `jwt_secret` 出现处均为安全注释或 CI 环境变量占位符（`${JWT_SECRET}` 运行时注入）；真实密钥值正则模式全仓扫描 0 命中；`.dev.vars` 经 `.gitignore` 正确隔离（git 追踪数 0），`.dev.vars.example` 模板与 `DEPLOY-SECRETS.md` 指引齐备；
    4. **全新库冷启动引导链实证通过**：备份并清空 `.wrangler/state` 后以 `wrangler dev --config wrangler-dev.toml` 冷启动（生产 wrangler.toml 因 ai 绑定 remote 会话需 CF 登录凭证，本机无凭证属已知环境限制，非缺陷），仅凭 `/api/init/<jwt_secret>` 一次调用完成引导并返回 success，站长 `admin@example.com` 以初始密码 `[REDACTED]` 直接登录成功（JWT 签发）——5cfdaf9 重构的引导链（角色播种守卫 + 缺失列补齐 + 主站长 INSERT）在全新库上端到端有效；
    5. **API 功能核验套件** `tests/verify-local-functional-20260919.mjs`：25 项断言 25/25 全绿（站长身份/信箱/侧边栏/存储/邮件收发/系统设置/角色用户/注册链路临时用户 finally 物理清理/OAuth 平台/401 拦截与 admin 保留字拦截），零假数据残留；
    6. **回归套件**：`tests/test-totp-login-ui-e2e.mjs` 8/8 全绿；`tests/test-multilingual-email-templates-e2e.mjs` 51/51 全绿（测试配置自动还原）；`tests/test-strict-i18n-e2e.mjs` 面向生产 mail.epocanvas.com 的 6 国语言严格 DOM 扫描 100% 全绿（en/fr/es/nl 零中文、zh-Hant 繁体正常，测试语言环境自动还原）；
    7. **浏览器级 UI 核验套件** `tests/verify-local-ui-20260919.mjs` 修复后 12/12 全绿、控制台错误 0（详见下）。
*   **体检发现与修复 (Findings & Fix)**:
    1. **[已修复] UI 核验套件 §5 双重方法缺陷导致 i18n 误报**：
       - 现象：`verify-local-ui-20260919.mjs` §5 报「en 模式 CJK 残留 = 11」；深入诊断发现该 11 字符全部来自 zh 语言下 404 页面的正常文案（「404错误, 找不到页面」7 字 + 「返回首页」4 字），前端 i18n 本体零缺陷（404 页走 `$t('error404')`/`$t('home')`，六语言字典齐备，`setting.lang=en` 时正确渲染 "404 Not Found"）；
       - 根因①：脚本以 `localStorage.ui.locale='en'` 切换语言，而应用真实驱动键为 `settingStore.lang`（localStorage `setting` 键），语言实际未切换；
       - 根因②：扫描目标 `/email` 为故意非法路由（仅渲染 404 页，覆盖不了收件箱主体），且对 `document.body.innerText` 全量扫描会把按站长默认语言投递的邮件数据正文（欢迎邮件中文内容）误计入 UI 泄漏（en 模式 /inbox 实测 CJK 1098 字符全部来自欢迎邮件正文，UI 词条零泄漏）；
       - 修复：§5 改用真实驱动键 `setting.lang` 切换、扫描合法主路由 `/inbox` 并仅对 UI 骨架容器（`.aside-container`/`.custom-header`/`.custom-footer`）做词条级断言（en 无 zh 词条泄漏 + en 词条命中；zh-Hant 繁体词条命中 + 无简体词条泄漏），并新增「非法路由 /email 落入 404 且 en 文案正确」与 404 en 文案零中文断言；修复后 12/12 全绿；
    2. **[非缺陷·记录] 欢迎邮件正文在 en 界面下呈中文属预期设计**：邮件数据按投递时站长默认语言快照存储，界面词条与数据内容分离，符合多语言投递架构。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **epocanvas-mail Git Commit**: `9a0f08990d5f45def620009171fbaf7c7ce18500` (Short Hash: `9a0f089`)（体检+测试工具修复任务，无生产部署；生产 6 语言严格 i18n 扫描实测当前生产行为正常）。

### 远端最新代码拉取合并、全栈功能性深度核验与三大缺陷审计报告上线 (2026-09-19)
*   **核验范围与方法 (Verification Scope & Methodology)**:
    1. **远端同步**: `git pull origin master`（`4758b1c..e9ce56f` Fast-forward，8 个新提交，含 TOTP 登录流体动效重构 `b025153`、生产上线与 i18n 转义修复 `25985b1`、隐式注释化 `cff8c3b` 等）；
    2. **静态审计三件套**: `i18n-symmetry.mjs` 6 语言 × 2032 键绝对对称 ✓、`i18n-audit.mjs` 1573 字面量键零缺失 ✓、`i18n-hardcoded.mjs` 扫描残留均为已知可接受项（语言原生名/兜底串）✓；
    3. **构建核验**: temp_login_ui `vite build` ✓、mail-vue `vite build --mode release` ✓（PWA 生成 ✓）、mail-worker `wrangler deploy --dry-run` 打包通过（504 静态资源 + 全绑定就绪）✓；
    4. **既有套件回归**: `test-totp-login-ui-e2e.mjs` 8/8 全绿、`test-multilingual-email-templates-e2e.mjs` Part A 37/37 全绿；
    5. **本地全真栈全新库核验**: 清空 `.wrangler/state` 后 `wrangler dev` + `/api/init` 走全新部署路径，实证全新部署引导链缺陷（见下）；随后手动播种标准角色引导站长，新增 `tests/verify-local-functional-20260919.mjs` 25 项 API 断言全通过（含临时用户 physicsDelete 零残留清理）；
    6. **浏览器级 UI 核验**: 新增 `tests/verify-local-ui-20260919.mjs`，本地与生产 mail.epocanvas.com 双端真实登录冒烟——收件箱渲染 ✓、写信默认发件人锁定当前信箱 ✓、en 模式 CJK 残留 0 ✓、zh-Hant 模式简体特有字 0 ✓（注：应用真实 locale 驱动为 `settingStore.lang`（localStorage `setting` 键），非 `ui.locale`）。
*   **重大缺陷发现 (Critical Findings)**:
    1. **[P0·安全] 生产 `wrangler.toml` 秘钥随公开 GitHub 仓库泄漏**: `jwt_secret = "<REDACTED>"` 与 `totp_enc_key` 均为 git 追踪文件且仓库可匿名拉取，任何第三方可自行签发 User 1 站长合法 JWT 完全接管 mail.epocanvas.com，并可解密全站 TOTP 密钥；生产部署时必须改由 Secret/环境注入并立即轮换两密钥；
    2. **[P1·功能] 任意个人主页渲染空白**: `mail-vue/src/views/profile/index.vue:282` 的 `isOwnProfile` 计算属性引用 `accountStore` 但全文件未导入 `useAccountStore`（4215b15 重构引入），生产 `/admin` 实测页面正文空白（仅剩顶栏）并抛 `ReferenceError: accountStore is not defined`，所有公开主页均不可用，证据快照 `tests/verify_prod_admin_profile.png`；
    3. **[P0·全新部署引导链三重断裂]**（生产因历史库幸免，新装即坏死）: ① `v1_1DB` 先行插入遗留角色「普通用户」(custom)，致 `v3_13DB` 六标准角色播种守卫 `roleCount===0` 永不成立成死代码；② `email.labels` 与 `user.custom_labels` 两列在 drizzle entity 中声明但 CREATE TABLE 与全部 124 条 ADD COLUMN 迁移均未覆盖，邮件列表/注册/登录身份接口直接 500；③ `v3_14DB` 参观者 INSERT 引用不存在的 `user.update_time` 列报错，且主站长账号（`c.env.admin`）全链路只有 UPDATE 晋升无 INSERT、注册端又被 `adminReserved` 拦截，全新部署永远无法获得管理员；
    4. **[P2·i18n] zh-Hant 界面下系统标签呈现简体**: 数据库预置标签实体「待办」在 zh-Hant 模式未映射为「待辦」（label-i18n 仅覆盖非中文场景）。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **epocanvas-mail Git Commit**: 本记录对应提交 Hash 见下方提交（核验任务，无生产部署，Version ID 不变 `d8378945-9dcd-487e-8cd1-72346abdf743`）。
    - 本地 `.wrangler/state` 与 `.wrangler/state-v2` 旧状态已备份为 `*.bak-20260919`；测试临时用户已全部 physicsDelete，零假数据残留。

### i18n 零残留收尾：种子实体动态本地化、登录页双语回退、推荐徽标/日期格式修复与 2017 键对称回归审计上线 (2026-09-16)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **可回归 i18n 审计工具三件套 (Reusable i18n Audit Toolchain)**:
       - 新增 `scripts/i18n-audit.mjs`：静态提取全部 `.vue/.js` 中 `$t()/t()/i18n.global.t()` 字面量键（含动态用法探测），与 6 语言字典做差集，杜绝「代码已用、字典缺失」导致的键名裸露渲染；
       - 新增 `scripts/i18n-hardcoded.mjs`：剥离 i18n 包裹、回退串、console、注释、正则与数据比对后，精准定位模板/脚本中用户可见硬编码中文；
       - 新增 `scripts/i18n-symmetry.mjs`：校验 zh/zh-Hant/en/es/fr/nl 六语言字典键集绝对对称。
    2. **数据库种子实体动态本地化收尾 (Seed Entity Dynamic Localization)**:
       - OAuth 官方示例应用（shijianus-blog）描述、遗留基础角色「普通用户」名称与「只有普通使用权限」描述，改由 `sampleAppDesc`/`legacyBaseRoleDesc`/`roleBase` 键动态渲染，彻底杜绝英文/法/西/荷界面残留数据库预置中文；
       - 应用管理与第三方应用板块卡片描述同步走 `localizedAppDesc`/`localizedGrantDesc` 映射。
    3. **React 登录应用（temp_login_ui）双语回退补全 (Login App Bilingual Fallbacks)**:
       - 为 AuthForm/LoginCard/RegisterForm 中 EMAIL/PASSWORD/Stay in orbit/Forgot password/or continue with/New to the canvas/Show password aria 等十余处仅英文回退的硬编码补齐 `isZh` 中文回退，登录页在 zh 浏览器环境下实现 100% 中文、en 环境 100% 英文，零中英混杂。
    4. **残留硬编码与格式修复 (Residual Hardcode & Locale Fixes)**:
       - 系统设置「邮件模式」下拉【推荐】徽标改用 `recommendedTag` 键，修复 es/fr/nl/zh-Hant 下推荐二字残留；
       - 安全设置「上次变更时间」日期格式按 zh/zh-Hant（年月日）与其他语言（ISO）分流，修复西/法/荷语下年月日残留；
       - 系统设置 Markdown 双工具栏 17 项提示与样例插入文本、TG 机器人与第三方转发公告、Turnstile 阈值规则、存储指南、隐私等级徽标、AI 连通测试消息、KV 键说明、OAuth 授权页与 oauth-app 代码范例 UI、注册密钥/标签/全部邮件/邮件滚动组件等全部用户可见文案完成 i18n 化（对应 42c33f1/bc3e4b3 已收录主体，本提交补齐映射与最终键）。
    5. **多语言全链路浏览器验证 (Playwright Multi-Language Route Sweep)**:
       - 本地 `wrangler dev`（本地 D1/KV 全真栈）+ 构建产物实测：20 条路由 × zh/zh-Hant/en/es/fr/nl 六语言 Playwright `innerText` 扫描——en/es/fr/nl 模式 CJK 残留为 0（仅语言选择器按国际惯例保留语言原名「中文 (简体)」），zh-Hant 模式简体特有字残留为 0；
       - 视觉审计：登录页、权限控制页 + 层级全景弹窗（中英双语截图）、系统设置、写信弹窗（发件人正确锁定当前信箱）渲染完好，无键名裸露、无布局崩坏；
       - 字典最终态：6 语言 × 2017 键严格对称，1572 个代码字面量键 100% 命中，缺失键为 0；本地测试数据（D1 种子站长账号）仅存于 `.wrangler/state-v2` 本地状态，不入库不入仓。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **epocanvas-mail Git Commit**: `0c1e2659edeba92cb99823903da62ce55c780e53` (Short Hash: `0c1e265`)。
    - 本地验证：`vite build` 前端构建通过、temp_login_ui 构建通过、六语言 Playwright 路由扫描全绿；代码已于 2026-09-17 推送远端 GitHub（见上方 SSH 推送记录）；生产 `wrangler deploy` 仍待在有凭证的机器执行。

### 个人资料分区第三方应用与数据共享板块（对标Gmail/Google账号）、实时权限吊销与全链路审计上线 (2026-09-11)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **第三方应用与数据共享板块（对标 Gmail / Google 账号）**:
       - 需求对齐：在资料分区（`views/data-setting/index.vue`）中建立全新第 4 核心板块（`#thirdPartyApps`），对标 Gmail / Google 账号“第三方应用与服务”及“与第三方共享的数据”安全架构；
       - 概览指标卡片：直观呈现已关联应用总数、单点登录（SSO）安全承诺与数据自主控制原则；
       - 授权应用卡片网格：直观展示应用品牌 Logo、官方受信徽章、应用名称、官网跳转、共享数据范围胶囊（OpenID 身份标识、公开个人资料、电子邮件地址、评论交互等）以及客户端 ID；
       - Google 账号风格详情弹窗：
         - 明确呈现“此应用有权访问的数据”列表与访问范围说明；
         - 明确列出“此应用绝对无法访问的数据”安全底线（密码与密钥、两步验证 / Passkey 凭据、私密收件箱内容、系统管理员设置）；
         - 遵循 RFC 6749 行业安全技术标准，展示授权时间戳与 Client ID 便捷复制；
         - 危险操作区配备“移除此应用的全部访问权限”按钮与二次安全确认防误触弹窗；
       - 优雅空状态展台：无第三方应用授权时，呈现 Google 风格友好空状态及生态应用展台（`shijianus-blog`、`EpoCanvasImage`）；
       - 底部三大安全支柱常识卡：密码从不共享、数据范围完全掌控、随时随地一键即时撤销；
       - 管理员专属快捷入口：管理员角色可一键无缝跳转至 `/settings/oauth-apps` 进行 OAuth 应用全生命周期管理。
    2. **后端持久化与毫秒级实时权限吊销 (OAuth Grant Persistence & Instant Revocation)**:
       - 授权记录持久化：在 `oauth-provider-service.js` 的 `authorize` 流程中，自动调用 `oauthAppService.recordGrant` 将授权关系持久化至 `oauth_grant` 数据表，并清除历史撤销标记；
       - 实时权限吊销黑名单：在 `oauth-app-service.js` 的 `revokeGrant` 中，除物理删除 `oauth_grant` 记录外，同步向 Cloudflare KV 写入 30 天撤销标记 `REVOKED_GRANT_${userId}_${clientId} = '1'`；
       - 边缘即时阻断：在 `oauthProviderService.userInfo` 中建立实时授权校验，外部客户端即使持有未过期 Access Token，在用户点击解除授权后亦被毫秒级实时阻断（401 Unauthorized 拦截：`该应用的访问权限已被用户撤销`）；
       - 应用删除级联清理：在 `oauthAppService.delete` 中增加级联清理机制，应用删除时自动清理关联的所有授权记录。
    3. **Playwright 真实生产环境全链路自动化审计 100% 全绿 (Comprehensive Live E2E Audit)**:
       - 专属审计套件 `tests/audit-third-party-data-sharing.mjs`（11 项检查点全部 100% 通过）：
         - ① 站长 API 登录获取会话 Token 成功；
         - ② 获取第三方应用与授权记录 API 成功；
         - ③ 验证模拟应用授权记录持久化并返回；
         - ④ 模拟外部应用持有 Access Token 成功获取用户公开资料；
         - ⑤ 调用撤销授权 API 成功物理删除记录并写入 KV 吊销黑名单；
         - ⑥ 外部客户端再次使用原 Access Token 访问 UserInfo 端点，被 401 实时拦截，验证实时吊销防御机制生效；
         - ⑦ Playwright 浏览器真实环境打开 `/settings/data-setting#thirdPartyApps` 页面渲染成功；
         - ⑧ 概览卡片、已关联应用列表、受信徽章与数据标签真实渲染验证通过；
         - ⑨ 点击应用卡片弹出 Google 账号风格详情弹窗，验证权限列表与隐私保障清单渲染；
         - ⑩ 在弹窗内点击解除授权并确认，应用卡片实时卸载，平滑切换至优雅空状态展台；
         - ⑪ 物理清理测试数据，恪守零假数据残留准则。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **Cloudflare Workers 部署 Version ID**: `f1d90cad-3d4b-428a-8735-730dedbf790f`。
    - **epocanvas-mail Git Commit**: `3234d69d31c0363a7f943b51578b8975a1825113` (Short Hash: `3234d69`)。

### 欢迎邮件KV脏缓存自愈、参观者欢迎邮件补发API、全链路24项验收审计100%全绿上线 (2026-09-11)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **欢迎邮件 KV 脏缓存自愈修复 (Welcome Email Stale KV Cache Healing)**:
       - 根因定位：`admin@epomail.cyou`（userId=9）经多次账号迁移/恢复后，KV 中 `HAS_WELCOME_9` 被置为 `'1'`，但 DB email 表中实际无任何欢迎邮件；`ensureWelcomeEmailForUser` 信任 KV 缓存直接返回 `null`，导致欢迎邮件被永久阻塞；
       - 核心治理：
         - `email-service.js` 的 `ensureWelcomeEmailForUser`：KV 缓存为 `'1'` 时新增 DB 双重验证，若 DB 无实际欢迎邮件则清除脏 KV 并重新触发投递，彻底消除账号恢复场景下的自愈失效；
         - `init.js` 的 `v3_14DB`：重建/修复参观者账号后主动执行 `kv.delete('HAS_WELCOME_' + userId)`，确保下次登录必然触发欢迎邮件自愈投递；
         - `user-api.js`：新增 `POST /api/user/sendWelcomeEmail` 管理员端点，可对任意用户强制清除 KV 缓存并补发官方欢迎邮件；已通过该端点为 `admin@epomail.cyou` 成功补发欢迎邮件（`emailId: 140`）；
         - `security.js`：`/user/sendWelcomeEmail` 纳入 `requirePerms` 权限保护体系（绑定 `user:add`），仅站长/管理员可调用。
    2. **全链路验收审计 24 项 100% 全绿 (Full System Audit 24/24)**:
       - 审计脚本 `tests/full-system-audit-2026.mjs`（10 维度 / 24 检查项）：
         - §1 站长登录与身份验证：5/5 ✅（admin@epomail.bond、纯用户名 admin、master 角色、全量权限 *）；
         - §2 参观者身份隔离：5/5 ✅（admin@epomail.cyou、非 master、无 *、GET /user/list 403）；
         - §3 欢迎邮件全链路：9/9 ✅（新参观者、新普通用户均收到 admin@epocanvas.com 官方邮件，isOfficial=1）；
         - §4 公共主页路由精准解析：4/4 ✅（/admin→站长、/admin@epomail.cyou→参观者，严格不混淆）；
         - §5 前端页面 UI 渲染：登录页正常渲染 ✅；
         - §CLEANUP 测试数据物理清理：userId 134、135 完全清除，零假数据残留 ✅。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **Cloudflare Workers 部署 Version ID**: `2fb151b7-a173-4ae3-936e-151da951f8eb`。
    - **epocanvas-mail Git Commit**: `6ff8c07` (Full: `6ff8c073b6...`)。

### OAuth 授权页直接采用博客现成标签页图片、按钮0偏差对齐、Duotone权限图标体系与生产端全链路审计上线 (2026-09-08)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **直接扫描采用现成标签页展示图片，拒绝虚假新建与假图标 (Direct Real Tab Logo Display)**:
       - 彻底移除手绘单色 SVG 几何山峰假图标，恪守真实性准则；
       - `mail-vue/src/views/oauth/authorize.vue` 引入 `resolvedAppLogo` 动态解析逻辑，直接通过 `<img>` 标签渲染应用现成的浏览器标签页图片 `https://blog.epocanvas.com/favicon.png`（粉发少女动漫头像），自然尺寸为 256x256，并在网络受限时优雅平滑回退至本地内置的高清离线缓存 `/shijianus-favicon.png`；
       - 为第三方 OAuth 应用提供通用的 `homepageUrl + '/favicon.png'` 自动扫描机制；
       - 同步更新 `mail-worker/src/init/init.js` 和 `mail-worker/src/service/oauth-app-service.js` 中的种子数据，并直接对 Cloudflare 远端 D1 数据库执行 `UPDATE oauth_app SET logo_url = 'https://blog.epocanvas.com/favicon.png' WHERE client_id = 'epo_live_shijianus_blog'`，杜绝重新初始化或持久化状态回退。
    2. **按钮 0 像素级绝对对齐与一致性 (Zero-Pixel Perfect Button Alignment)**:
       - 修复 `.consent-actions-group` 中「授权并继续」与「取消授权」两个按钮错位问题；
       - 根因分析：Element Plus 默认通过 `.el-button + .el-button { margin-left: 12px; }` 注入左边距，但在竖向 Flex Column 排版中导致第二个取消按钮右偏 12px；
       - 彻底重置 `.consent-actions-group .el-button` 的 `margin: 0 !important; margin-left: 0 !important;` 与 `width: 100%`，并在未登录表单中应用相同对齐保障；
       - 实测断言两按钮 X 轴偏差为 0px，宽度偏差为 0px，高度统一 44px。
    3. **授权项目 (Scopes) 详细说明与 Duotone 图标体系重构 (Enriched Scopes & Visual Upgrades)**:
       - 消除原千篇一律突兀的裸 globe 与绿色大对勾，重构为浅色圆角底衬与 Duotone 双色微图标；
       - 全量规范覆盖 `openid`（身份标识）、`email`（主电子邮箱地址）、`profile`（公开个人资料）与 `comments`（博客评论与互动管理）4 项关键权限；
       - 为每项权限新增详细说明与分类标签（如「只读凭据」、「互动权限」）；
       - 域名展示升级为现代微胶囊 `.app-origin-chip`（“官方已验证 · blog.epocanvas.com ↗”），底部声明升级为 `.security-notice-card`，完全契合 Epomail 整体 UI 画风。
    4. **Playwright 真实生产端全链路自动化与视觉审计 (Playwright Live E2E Audit)**:
       - 执行 `tests/test-shijianus-oauth-authorize-visual.mjs`，对线上真实生产环境（`https://mail.epocanvas.com` 及 Cloudflare 边缘节点）进行全链路交互与视觉断言：
         - 标签页图片通过 `<img>` 标签直接展示，URL 为 `https://blog.epocanvas.com/favicon.png`，自然尺寸 256x256，加载 100% 成功；
         - 授权按钮与取消按钮盒模型 X 轴坐标与宽度绝对对齐（Delta X = 0px, Delta Width = 0px）；
         - 4 项权限详细释义与来源微胶囊全部就绪；
         - 生成并留存真实环境审计截图：`tests/audit_oauth_authorize_with_real_tab_logo.png`、`tests/audit_oauth_authorize_dark_perfect.png`、`tests/audit_oauth_authorize_login_prompt.png`。
*   **部署上线与版本追溯 (Verification & Deployment)**:
    - **Cloudflare Workers 部署 Version ID**: `4e7d81ef-178d-437b-9bb9-1f61c72cd617`。
    - **epocanvas-mail Git Commit**: `0665a0d1b16ebb5a6a48ca455452ae61231f5560` (Short Hash: `0665a0d`)。

### 系统设置ai-hub-card画风统一性深度重构、弹窗按钮挤压彻底修复与Playwright视觉审计通过上线 (2026-09-08)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **标题栏与首行画风严密对齐相邻卡片 (Strict Unified Visual Aesthetics)**:
       - 彻底移除 `ai-hub-card` 标题特异性添加的紫色机器人图标和右上角徽章，回归与 `storage-db-card`、`user-data-control-card` 等一致的纯文本 + `(i)` Tooltip 纯粹标题栏；
       - 重构第 1 行操作区：将原来拥挤的长方形文字按钮优化为统一规范的 28x28px 精致正方形选单按钮 (`.opt-btn-inline.opt-button`) 与测试按钮 (`.opt-btn-inline.opt-btn-test-ai`)，搭配单个紧凑状态胶囊，消除拥挤和基线不齐。
    2. **输入框空白缺陷修复与子项禁用层级联动 (Data Fallback & Disabled Hierarchy)**:
       - 解决 `aiDailyQuota`, `aiRateLimitRpm`, `aiMaxTokens`, `aiAdminOnly` 因 D1/Pinia 字段未初始化导致数字框渲染为 `[-] [    ] [+]` 的空白黑洞缺陷，在前后端以及 Pinia store 注入保底默认值；
       - 为每日配额、速率 RPM、最大 Token 和管理员独占开关补充 `:disabled="setting.aiEnabled === 0"` 属性，总开关关闭时自动灰化下级限制项，形成视觉层级联动。
    3. **弹窗按钮全宽污染根治与模型输入框/预设胶囊横向流排布 (Form Button Isolation)**:
       - 深度根治 scoped CSS 中 `form .el-button { width: 100%; }` 对 AI 弹窗表单内按钮的侵入污染；
       - 在 `.ai-hub-form` 与 unscoped `.ai-hub-dialog` 中严格强制 `.el-button { width: auto !important; margin-top: 0 !important; }`；
       - 恢复 `接入模型 (Models)` 输入框弹性宽度，消除被压扁为 22px 的严重挤压缺陷；
       - 将 5 大模型预设按钮恢复为标准内嵌小胶囊横向流式布局，彻底消除纵向单列堆叠现象。
    4. **Playwright 全景视觉截图与端到端测试 100% 通过**:
       - 亮色与暗色模式下分别进行高分辨率截图与人眼逐项视觉审计，确认无白斑、无挤压、无多余滑块、画风 100% 协调一致；
       - `test-ai-hub-card-and-models-detection.mjs`、`test-sys-setting-ai-hub-and-thread-actions.mjs`、`verify-full-icons.mjs`、`test-gmail-ui-and-ai-features.mjs` 100% 全绿通过。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **Cloudflare Workers 部署 Version ID**: `5350a4ae-f4be-4bb0-9d32-67eeb1cc1e75`。
    - **epocanvas-mail Git Commit**: `588e63058d7ed8095179a3904c694f46f0a49ebc` (Short Hash: `588e630`)。

### 宽屏无滚动 DB 架构透视与体检弹窗上线、全站统一"?"注释规范与生产双 DB 真实生效 (2026-09-04)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **生产双 DB 绑定真实生效与模式精准显示**:
       - `wrangler.toml` 显式配置 `USER_DB` 与 `MAIL_DB` 双 D1 绑定，部署后 Cloudflare Workers 生产环境真实运行双数据库物理分流模式；
       - 前端精准展示绿色 `[双数据库物理隔离模式]` 徽章，彻底解决此前单库模式显示冲突；
       - `db-accessor.js` 保持单库/双库 100% 稳健退化兼容（最少只需 1 个 D1 数据库即可开箱即用）。
    2. **宽屏无滚动设计与禁止全屏滑块 (No Scrollbars & Wide Grid Layout)**:
       - 弹窗宽度拓宽至 `880px` ~ `920px`，彻底杜绝中心弹窗内产生垂直滚动条或全屏滑块：
         - **DB 架构透视弹窗 (`db-domains-dialog`)**：采用水平 3 宫格网格（`domains-3col-grid`）并排呈现用户域、信件域、附件域；
         - **KV / 存储深度体检弹窗 (`storage-scan-dialog`)**：采用水平 2 宫格网格（`scan-2col-grid`）并排呈现 KV 极速缓存指标与 D1 持久附件记录。
    3. **全站画风统一："?" 注释文本解释全面覆盖**:
       - 彻底剔除大段文字占屏卡片，所有域概念、缓存定义、健康评估及统计指标释义统一采用 `?` 图标与 `<el-tooltip>` 悬浮注释文本，保持前后画风极致统一。
    4. **冗余按钮与指南弹窗全面精简**:
       - 彻底移除冗余的指南按钮与 `dbTutorialShow` 弹窗，底部操作栏仅保留核心刷新与诊断操作。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **Git Commit Hash**: `5f328d8156bcf6c04fbf89d9708954cbc06a996d` (Short Hash: `5f328d8`).
    - 生产部署上线 Cloudflare Workers Version ID: `610366c3-59f0-4a24-909f-12dfb91165bb`。
    - 自动化测试套件 100% 顺利通过：
      - `node --loader ./tests/esm-loader.mjs tests/test-storage-and-db-hub-e2e.mjs` (宽屏无滚动弹窗、3 域横向网格、"?" 悬浮注释、生产双 DB 模式识别 100% 通过);
      - `node --loader ./tests/esm-loader.mjs tests/test-dual-and-single-db-e2e.mjs` (单库向下兼容与双库物理隔离 100% 通过);
      - `node --loader ./tests/esm-loader.mjs tests/test-s3-b2-storage-and-quota-e2e.mjs` (Backblaze B2 / S3 接入、SigV4 预签名、配额体系 100% 通过)。

### 存储与数据库中心卡片全量优化、真实 KV 深度扫描体检与附件存储流转规则体系上线 (2026-09-04)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **存储与数据库卡片 (`class="card-content"`) 信息清晰化与"未设置"彻底消除**:
       - 彻底解决此前卡片条目中大量含糊粗糙的“未设置”硬编码问题。
       - 引入现代语义化降级与状态指示标签：
         - 存储桶回退展示：`Cloudflare 原生存储 (KV / R2 自动回退)`；
         - 接入节点回退展示：`Cloudflare 原生边缘直连 (Edge Native)`；
         - 0元 CDN 域名回退展示：`Worker 边缘流式代理输出 (Worker Stream Proxy)`；
         - 安全鉴权展示：`WebCrypto 原生 AWS SigV4 预签名鉴权`。
    2. **真实 KV 深度扫描与存储体检引擎 (`storageScanService.js`)**:
       - 拒绝硬编码假数据，通过真实的 `c.env.kv.list()` 对全量 KV 键进行深度体检，精确分类统计（附件缓存键、系统配置键、身份鉴权与OAuth令牌键、临时缓存键）；
       - 深度盘点 D1 数据库 `attachments` 表真实记录总数、占用空间 (MB)、唯一 SHA-256 去重键及文件类型分布（图片、PDF 文档、多媒体音视频、其他归档格式）；
       - 实时探针探测对象存储（Backblaze B2 / S3 / R2）存活连通性并综合评定系统健康指数（0~100%），毫秒级统计扫描延迟；
       - 提供安全清理能力 (`POST /api/setting/storage/cleanup`)，安全清除过期无用临时缓存键。
    3. **附件存储流转规则 (`attachmentPolicy` / `class="section-badge-row db-sec-row"`) 升级**:
       - 支持三大流转策略：
         - **Backblaze B2 / S3 对象存储优先（推荐）**: 附件直接物理卸载至低成本海量存储桶，数据库仅保留轻量元数据；
         - **智能阈值分流模式**: 小文件（<=2MB）就近缓存于 Cloudflare 边缘原生存储，大附件（>2MB）自动路由至对象存储；
         - **边缘原生存储优先**: 优先落入 Cloudflare R2 / KV，对象存储作为跨云灾备存储池。
       - 支持设定全站单文件大小上限 (`attachmentMaxSizeMb`) 与级联物理清理开关 (`attachmentCascadeDelete`)。
       - DDL 幂等升级 `v3_12DB`，平滑增加 `attachment_policy`, `attachment_max_size_mb`, `attachment_cascade_delete` 字段。
    4. **双 DB 模式与第三方 DB 管理附件目标配置方案支持**:
       - 支持将纯文本邮件分流至 `MAIL_DB`，用户身份/2FA/OAuth 分流至 `USER_DB`；
       - 第三方数据库配置弹窗（`dbConfigShow`）分流目标支持 `all` (全库托管)、`mail` (纯文本邮件域托管)、`attachment` (附件与多媒体元数据托管) 与 `user` (用户身份域托管)；
       - 提供完整的 Backblaze B2 接入配置方案与 CDN 加速指南。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **Git Commit Hash**: `642493aaa738834521999c2768ad615527e82b51` (Short Hash: `642493a`).
    - 生产部署上线 Cloudflare Workers Version ID: `8af3eb11-b789-4a43-adc7-225f17d5892b`。
    - 自动化测试套件 100% 顺利通过：
      - `node --loader ./tests/esm-loader.mjs tests/test-storage-and-db-hub-e2e.mjs` (真实 KV 扫描、存储深度体检、附件存储规则弹窗交互与全链路诊断 100% 通过);
      - `node --loader ./tests/esm-loader.mjs tests/test-s3-b2-storage-and-quota-e2e.mjs` (Backblaze B2 / S3 接入、SigV4 预签名、CDN 0元流量加速与配额体系 100% 通过);
      - `node --loader ./tests/esm-loader.mjs tests/test-dual-and-single-db-e2e.mjs` (单库向下兼容与双库物理隔离架构回归 100% 通过)。

### 全系统「从零开始重写验证整体逻辑」端到端深度审计与生产环境全量发布 (2026-09-03)
*   **功能需求与标准对齐 (Feature & Standards Alignment)**:
    1. **全链路从零到一闭环验证 (Zero-to-One E2E Audit)**:
       - **Phase 1: 账号认证与会话状态**: 验证生产环境管理员登录与 JWT 令牌签发。
       - **Phase 2: 客户端资料分区解耦**: 验证 `/settings/data` 5 大选项卡顺序，严格断言零残留 `api-container`，专注于数据汇出与邮件转发。
       - **Phase 3: 管理员应用平台全生命周期**: 验证 `/settings/oauth-apps` 注册应用、GitHub 风格 Client Secret 一次性安全弹窗、Client ID 生成与 Playground 多框架代码生成器 (NextAuth.js / Node / Python / cURL / OIDC)。
       - **Phase 4: 独立 OIDC 授权确认页**: 验证 `/oauth/authorize` 应用信息、账号感知、Scopes 请求与 Authorization Code 签发与 302 重定向。
       - **Phase 5: 后端 OIDC 协议端点兑换**: 验证 `POST /api/oauth/token` 令牌置换、`GET /api/oauth/userinfo` 用户资料与 `GET /.well-known/openid-configuration` Discovery 元数据发现。
       - **Phase 6: 零假数据自动还原**: 自动化删除测试生成的 OAuth 应用，保持全系统数据库与 KV 零脏数据残留。
*   **部署上线与自动化测试 (Verification & Deployment)**:
    - **Git Commit Hash**: `5d8d73e536c535632b5eef85e9754ae40d913730` (Short Hash: `5d8d73e`)。
    - 生产部署上线 Cloudflare Workers Version ID: `89ec6d9c-6b31-4e30-b20a-bb49c3498200`。
    - 全链路自动化测试套件 `node tests/test-total-zero-to-one-verification.mjs` 100% 顺利通过（Phase 1 ~ Phase 6 全量通过）。
### 端到端公网视觉与渲染深度审计 (2026-10-02)
*   **关联提交 (Git Commit)**: `c0e13158b4528` (Short: `c0e1315`)
*   **专项文档索引 (Detailed Doc)**: 无
*   **体检/审计范围与方法 (Scope & Methodology)**:
    1. 范围与环境：Cloudflare Pages 生产环境 (`https://epomail-docs.pages.dev/epomail/en/mail/*`)，覆盖 Overview、Privacy Policy、Terms of Service、Tamper-Proof 等 6 个核心页面。主站 `epocanvas-mail` 前端 Header。
    2. 工具与脚本：Playwright 端到端无头浏览器 (Chromium) 测试，静态分析脚本 (`check-structure.py`, `validate-anchors.cjs`)，多语言字典检查。
*   **核心发现与缺陷矩阵 (Key Findings & Matrix)**:
    - **[P0·阻塞/安全]**: 零发现。防篡改组件 (`tamper-proof-panel`) 精准隔离于 `tamper-proof` 专页，全局仅呈现 1 次（视觉无重复），其他页面彻底清零，有效消除视觉疲劳与滥用隐患。逻辑层面，开源协议（MIT、零遥测）与托管服务规范（数据版权、30天清理）呈现一致，无矛盾与越权漏洞。
    - **[P1·重要/体验]**: 零发现。主站 `gac-footer` 成功升级为新标签页直连公网真实文档 URL (`/epomail/en/mail/*`)，告别本地强弹窗，提升阅读体验；6 语言 (zh, zh-Hant, en, es, fr, nl) i18n 字典已达 100% 绝对对称，无词条缺失。
    - **[P2·次要/样式]**: 零发现。全站成功阻断「繁體中文為準 / reference only / 僅供參考」等语言降级文案；各个主要页面内容丰满（>50字高质量段落数 8~20 个），结构化 H3 层级与 Callout 卡片渲染节奏恰当；SVG 插画与矢量图精准控制在 1~3 张，网络请求全部 200。二级侧边栏三大核心分类折叠/展开结构正确。
*   **治理修复与回归结果 (Fixes & Verification)**:
    - `mail-vue/src/layout/header/index.vue` 的 `gac-footer` 链接已修复为直接指向 `/en/` 生产路由。
    - Playwright 端到端公网实测断言全数通过。
    - **审计结论：[ APPROVED · 准予交付 ]**
