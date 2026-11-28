# Production init_secret 轮换与独立审计交接包（2026-11-28）

部署源码：`8032f74086d027c06bf500e4b50b2a74e4cd31e1`（`8032f74`）。分支：`fix/public-beta-audited-20261120`。

验收归档提交：`fbd081116bc5153bd9a34e263095362c7de79b7c`（`fbd0811`），仅报告与脱敏证据，未作为应用重新部署。

**轮换、部署、迁移与存量保护已完成；全链路无缺陷签收未通过。** 桌面/移动端登录、站内收发、私有附件与会话撤销链路通过。仍存在 Cloudflare 分析脚本 CSP 冲突、210k PBKDF2 存量登录 CPU 风险；外部入站实收未验证，外发仍禁用且 Resend 凭据检查失败。本报告供独立复核，不冒称已获得独立审核人批准。

执行日期为工作区 UTC−08:00 的 2026-11-28；证据采用 UTC。预检开始于 10:53 UTC，最终控制面核对于 11:15:37 UTC。所有云端应用测试访问 `https://mail.epocanvas.com`，使用真实 Workers/D1/KV；本地测试单列。完整脱敏证据见 [manifest.json](validation/production-rotation-2026-11-28/manifest.json)，下载目录内 SHA-256 清单可验证文件完整性。

## 1. 发布身份、密钥处理与异常退出

| 项目 | 值 |
| --- | --- |
| 目标主站 | <https://mail.epocanvas.com/> |
| 实际源码 SHA | `8032f74086d027c06bf500e4b50b2a74e4cd31e1` |
| 当前 Deployment ID | `249e9c69-e39a-4579-8829-0020f80e0147` |
| 当前 Version ID | `7eab9386-cfb9-4e10-8edf-594e549a84a2`，100% 流量 |
| 轮换前 Version ID | `f6a02306-836f-4cb4-9ec1-08ba85535eea` |
| 仅轮换密钥后的回滚基线 Version ID | `810abe97-5026-49fb-b18f-c27ea259be03` |
| 初始化鉴权 | 独立 `init_secret`；POST 请求头；URL 传值禁用 |

按本轮明确授权，由本机密码学随机源生成 48 字节（384 bit），编码后以 0600 权限、排他创建方式暂存于 `/tmp/epomail-production-init.secret`。通过 stdin 执行：

```sh
pnpm --dir mail-worker exec wrangler secret put init_secret --env production
pnpm --dir mail-worker run deploy:prod --tag 8032f74086d027c06bf500e4b50b2a74e4cd31e1
```

候选新值在轮换前被 `/api/init` 拒绝为 403；更新后，两次持该值的初始化都成功。Cloudflare Secret API 返回 HTTP200、CLI 输出上传成功，控制面版本切换成功。`deploy:prod` 完成登录页构建 2.33s、Vue 构建 13.15s、Worker/资产上传及触发器发布；最终主域名 `/api/version` HTTP200，SHA 和 Version ID 与控制面一致。

**退出异常如实保留**：本环境 Wrangler 的 secret put 和 deploy 均在成功输出后仍不退出。分别通过 Cloudflare 控制面及实际站点核实操作完成后，结束了对应 CLI 进程；未重复轮换或重复部署。不能将这两条 CLI 的结果记作“自然退出 0”。恢复判断见 `rotation-summary.json`、`deploy-result.json` 和事件时间线。

验收完成后已删除指定临时密钥文件、Wrangler 调试目录、原始 tail 和原始部署日志。检查操作目录未发现该初始化值残留；公开交接包没有密钥、密码、JWT、签名下载查询参数或原始请求头。随机测试密码仅保留于测试进程内存。原始 tail 可能含会话请求头，已删除。私密 D1 备份留在本机 0700 目录内、文件权限 0600，未提交 Git。

本轮不修改应用源码。当前 SHA 相比上轮已通过 CI 的 `75197a0b7f8b56939e9b99fffe940ec416bfb8c5` 仅增加报告；7 个应用/测试/配置路径的 Git 对象一致，见 `source-provenance.json`。未为当前 SHA 另起远端 CI；不把旧 SHA 的 CI 当作当前 SHA 的新结果。

## 2. 本地门禁、迁移与存量保护

| 核验 | 本轮结果 |
| --- | --- |
| 登录页、mail-vue、Worker production dry-run | PASS；本地 build 50.519s，登录页 2.78s、Vue 16.00s；无构建警告/错误 |
| 迁移/初始化/配额专项 | 5 文件、66/66，100.74s |
| 隔离本地全栈 | 24/24；自动清理 |
| 隔离本地浏览器 | 37/37；自动清理 |
| 隔离隐私全栈 | 11 项；自动清理 |
| i18n 三项、源码密钥扫描、生产 readiness | PASS |
| 私密 D1 导出与隔离 SQLite 完整性检查 | 6,339,148 bytes；`integrity_check=ok` |
| 首次 POST `/api/init` | HTTP200，32.400s |
| 同时发起第二个初始化 | HTTP409，1.190s，观察到锁为 1 |
| 首次结束后及最终锁检查 | 0；未手工删除锁 |
| 重复 POST `/api/init` | HTTP200，25.640s，幂等 |
| 关键 schema、索引、角色 | 28 张表、15 个索引、6 标准角色；缺失 0，默认 visitor 保留 |
| 缺鉴权、随机错误值、URL 入口 | 均 HTTP403，拒绝后锁仍 0 |

本地浏览器套件包含一个模拟 OAuth-bind 返回的子用例，该子项不代表真实第三方 OAuth 验收；本轮 Production 浏览器账号链路未做网络模拟。隐私脚本首次误用不存在的路径而退出，修正为 `tests/privacy-fullstack.mjs` 后 11 项通过，首次调用错误留在事件时间线。

备份 SHA-256：`b48eb8277b8a4ae3f80edc5d19dc62d17b7dd93b4a1696ed30a13457075553ca`。本机路径：`/tmp/epomail-production-rotation-20261128/production-before.private.sql`；恢复点 bookmark 见 `backup-summary.json`。恢复验证仅在隔离 SQLite 内执行，未向 Production 导入备份。

| 存量域 | 基线 / 最终计数 | 删除数 | 已核对字段改写数 |
| --- | ---: | ---: | ---: |
| 用户 | 124 / 124 | 0 | 0 |
| 邮箱 | 125 / 125 | 0 | 0 |
| 邮件 | 205 / 205 | 0 | 0 |
| 附件元数据 | 2 / 2 | 0 | 0 |

逐行哈希覆盖用户身份/密码/盐/状态/TOTP 字段、邮箱所有权/状态、邮件归属/主题/HTML/文本，以及附件归属/key/size。分别在迁移后和全部清理后复核。此结论不是全库所有字段逐字节一致；自然 Cron、运行日志和访问计数可正常变化。既有审计账号及其邮件属于本轮基线，全部保留。

最终 USER_DB、MAIL_DB、db 均为 D1 `542cbca1-fce5-41c5-93f2-c1d04fa919e8`，KV 为 `e708c64d291e42c3a03b896914d42575`；三个自定义域名仍绑定 epomail。其他 Secret 名称集合一致；未执行其他 Secret 轮换。

## 3. 真实主域名功能与浏览器验收

| 链路 | 结果 |
| --- | --- |
| 首页、登录页、版本接口 | HTTP200；script-src 无 unsafe-inline/unsafe-eval |
| Webhook 缺签名 / 单次 512KiB+1 字节请求 | HTTP401 / HTTP413；未压测 |
| 普通 A、B 登录（100k 生产现行写入策略） | HTTP200；两账号访问管理接口均 HTTP403 |
| A 通过应用新增 cyou 邮箱 | HTTP200 |
| 站内发送含私有附件的邮件、相同幂等键重放 | HTTP200；收件箱该主题仅 1 封 |
| 所有者签发和下载 | HTTP200；54 bytes 与上传内容完全一致 |
| 已存在附件的未签名访问 / B 越权签发 | HTTP404 / HTTP404；不发放下载地址 |
| Chromium 桌面 1440×1000、移动 375×812 | 登录、收件箱、邮件正文、私有附件和会话撤销均通过；无横向溢出、无未捕获 JS 异常 |
| 撤销会话后重载 | API HTTP401，页面回登录页；通过 DELETE /api/logout 撤销，没有点击 UI 退出菜单 |
| 浏览器“零错误”要求 | **未通过**；每种尺寸 7 console errors、4 CSP 事件 |
| 自然 Cron | 3 次，均 outcome=ok |

两个用于验收的普通身份由真实 D1 定向新增，随后登录、邮箱新增、收发、附件和浏览器走真实应用；不把夹具准备声称为注册流程验证。未进行外部邮件发送。

每种尺寸的 7 条控制台记录包含：4 条 Cloudflare 自动注入 beacon 被 CSP 拦截、2 条会话撤销后预期 401 的资源/Axios 日志、1 条会话改变引发的请求取消。单独登录页仍有 1 条 CSP/console error。CSP 冲突不是测试程序的预期拒绝，应由具备 Cloudflare Web Analytics 权限的运维在 `mail.epocanvas.com` 对应主机排除自动注入后复测；当前只读配置 API 返回 HTTP403/code10000，未更改配置或放宽 CSP。

桌面和移动截图分别为 [desktop](validation/production-rotation-2026-11-28/browser-desktop.png) / [mobile](validation/production-rotation-2026-11-28/browser-mobile.png)。图片只有本轮已删除的合成测试邮件。

## 4. 首轮 CPU 超限、邮件外部链路与签收限制

**[P1·登录可用性]** 首轮复用脚本以 210,000 次 PBKDF2 为新测试账号写入密码，B 登录返回 HTTP503。实际 tail 显示 `exceededCpu`，CPU 1054ms、wall 1270ms，异常为 Worker exceeded CPU time limit。该参数超过 WebCrypto 的 100k 上限，现有实现改走纯 JS 校验。生产已配置 `PBKDF2_WRITER_ITERATIONS=100000`；首轮脚本没有采用现行策略。

首轮 A/B 已完整清理，随后重新生成独立 A/B 并按观测到的生产 100k 策略建号，API 与桌面/移动链路通过。未修改生产哈希策略、已有密码、CPU 限额或套餐。部署前备份中 121 个账号使用 100k、3 个使用 210k；后者仍可能遇到相同 CPU 风险，需要单独解决，不能用 100k 夹具成功掩盖。诊断过程查询时仍有 1 个尚在清理的临时 A，所以中间读数为 4 个 210k；以备份基线的 3 个为准。

**[P1·外部收发未验收]** bond/cyou 的 MX 与 Email Routing ready，catch-all 均交给 epomail；配置检查不证明外部实收。本环境没有外部发件箱用于真实投递，仍待授权外部发件方投递并核对实际入箱。`mail.epocanvas.com` 是 Webmail 主机，没有 MX。`EMAIL_OUTBOUND_ENABLED=false` 保持原值；Resend 两域只读 `/domains` 均 HTTP400/validation_error，未通过供应商凭据检查。未开启外发、未使用不明供应商凭据发测试邮件。

**[P2·浏览器噪声]** Cloudflare 分析脚本 CSP 冲突及上述撤销会话后的控制台记录仍在。R2/S3 未配置，真实私有附件在 KV 验证；本轮不能声明完成桶匿名权限验收。

Tail 窗口 `2026-11-28T11:04:33Z` 至 `2026-11-28T11:16:11Z`：95 事件，93 ok、1 exceededCpu、1 canceled（浏览器导航时取消 `/login/logo.svg`），异常 1、error 日志 0、预期拒绝 warning 6。三次自然 Cron 成功。按现行策略复测开始后未再观察到 CPU 超限；这是有限观测窗口，不是全站零错误保证。

## 5. 清理、独立复核与回滚

两轮共 4 个临时账号在各自 `finally` 中物理删除。每个身份核对 34 张相关表，残留 0；临时私有 KV 附件、会话缓存、受信设备及相关缓存不存在。带有其他真实用户的共享风险记录只移除临时身份引用。首轮与重测的清理证据分开归档。本轮未新增永久审计账号，也未将临时密码写入磁盘或报告。

独立审核方可从下列入口开始：

1. 在证据目录运行 `sha256sum -c SHA256SUMS`，核对 manifest 和每个证据文件；核对本报告 SHA、Version ID、Deployment ID。
2. 访问 <https://mail.epocanvas.com/api/version>，应返回本文源码 SHA 与 `7eab9386-cfb9-4e10-8edf-594e549a84a2`。独立控制面复核须为单版本 100%。
3. 从 `events-sanitized.json` 复核 200/409/403、关键表/索引、完整角色、第一次失败与复测，不仅查看最终 PASS。
4. 复核四个临时身份的两份清理汇总，以及 `data-integrity-summary.json` 的全部 0 删除/改写。
5. 使用先前独立审计交接的普通账号 `audit-prod-a-7d81e4d30b59@epomail.bond`，另一个邮箱为 `audit-prod-a-7d81e4d30b59@epomail.cyou`；凭据不在本包中，本轮没有重置其密码。该账号已在本轮开始前存在，见旧版交接包。
6. 由获授权的外部邮箱分别发往上述 bond/cyou 地址，核对实际入箱、正文、附件、延迟与尾日志；修复 CSP 配置后复测浏览器。现有 210k 账号 CPU 风险必须另有结论，才能关闭无缺陷签收缺口。

需要回退应用时，以下版本保留**本次新 init_secret**与轮换前应用；本轮未执行回滚：

```sh
pnpm --dir mail-worker exec wrangler rollback 810abe97-5026-49fb-b18f-c27ea259be03 --env production --message "Rollback application after 2026-11-28 init rotation"
```

Worker 回滚不恢复 D1/KV；不得对现用库执行删库重建。备份与 Time Travel 恢复点仅在确需恢复数据时按独立恢复规程使用。当前部署、数据库与 Secret 轮换均已完成，报告及后续追溯提交不会再次触发部署。
