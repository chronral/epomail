# EpoMail Release Candidate Final Convergence & Staging Readiness Audit (`RC-FINAL-20261202`)

> **审计日期**：`2026-12-02`（UTC）/ `2026-12-01`（America/Los_Angeles）
> **唯一权威仓库**：`https://github.com/shijianus/epomail`（只读历史参考来源：`https://github.com/chronral/epomail`）
> **执行基线分支 / SHA**：`staging/rc-clean-20261201-v2` @ `83faaa60cc75a996f2a5e4281bf6fff856313e8e`
> **本轮业务修复提交 (`CODE_SHA`)**：`e410b65893d0cb9bca47af0769729935ac5c64be`（Short: `e410b65`）
> **本地双构建候选包摘要（仅限 Tier 3 验证，非 CI 正式制品）**：`sha256:275b07991658789c95299f479f0fbabb5055f6ec2dc23dc258cf31e02259f425`
> **总体发布晋级判定**：**`NO-GO`（受控代码候选已收口，阻断于人工凭据退役签署、WASM 源码溯源、独立人工审批与真实云端 Staging 验收）**
> **细分门禁状态**：`BLOCKED_MANUAL` · `BLOCKED_SECURITY` · `BLOCKED_WASM_PROVENANCE` · `BLOCKED_CI` · `REQUIRES_STAGING_REAL` · `REQUIRES_PHYSICAL_DEVICE`

---

## 1. S0 — 双仓库基线与远端收敛核验

### 1.1 远端引用与祖先关系实证

所有引用均通过 `git ls-remote`、`git fetch`、`git merge-base` 与 `git rev-list --left-right --count` 实时核实（`chronral` 远端显式设置 `pushurl=DISABLED_READ_ONLY`）：

| 对比维度 | 左侧引用 (`SHA`) | 右侧引用 (`SHA`) | `merge-base` | `left / right` (behind / ahead) | 结论 |
| :--- | :--- | :--- | :--- | :---: | :--- |
| 上游 `master` vs 基线 RC v2 | `origin/master` (`24870add2909702d5dcf8036abf0d45ecbd0203d`) | `origin/staging/rc-clean-20261201-v2` (`83faaa60cc75a996f2a5e4281bf6fff856313e8e`) | `24870add2909702d5dcf8036abf0d45ecbd0203d` | `0 / 39` | `master` 是 RC v2 的严格祖先 |
| Codex 来源分支 vs 基线 RC v2 | `chronral/codex/fix/prepush-staging-20261130` (`fda9b789e646cf6483ad5cb5ac9aed7c161238b6`) | `origin/staging/rc-clean-20261201-v2` (`83faaa60cc75a996f2a5e4281bf6fff856313e8e`) | `fda9b789e646cf6483ad5cb5ac9aed7c161238b6` | `0 / 9` | 完整无损继承 `fda9b78` 全部变更 |
| 旧候选 RC v1 vs 基线 RC v2 | `origin/staging/rc-clean-20261201` (`136e01ad8d90c73a3b5bc1f7321209840e047dc6`) | `origin/staging/rc-clean-20261201-v2` (`83faaa60cc75a996f2a5e4281bf6fff856313e8e`) | `fda9b789e646cf6483ad5cb5ac9aed7c161238b6` | `7 / 7` | 同一分叉点重写增强，存在 10 文件差异 |
| 上游已审分支 vs 基线 RC v2 | `origin/fix/public-beta-audited-20261120` (`4fff19c28674622d1d355b66bb19db9eedb51a6c`) | `origin/staging/rc-clean-20261201-v2` (`83faaa60cc75a996f2a5e4281bf6fff856313e8e`) | `4fff19c28674622d1d355b66bb19db9eedb51a6c` | `0 / 26` | 已完整包含于 RC v2 |

### 1.2 RC v1 (`136e01a`) 与 RC v2 (`83faaa6`) 10 文件树差异核查

RC v2 相对 RC v1 的 10 个文件差异（`118 insertions(+), 70 deletions(-)`）全部是正向安全与幂等性加固，严禁回退至 RC v1：
1. `mail-worker/src/init/init.js` + `mail-worker/test/migration-safety.spec.js`：`v3_22DB` 改为复用幂等补列函数 `ensureObjectDeletionQueue(mailDb)`，补齐旧表缺失 `lease_token` 的独立修复与回归测试。
2. `mail-worker/src/api/r2-api.js` + `mail-worker/src/service/object-serve-service.js` + `mail-worker/test/object-ownership.spec.js`：统一通过 `authVersionOf()` 提取管理员认证版本并拒绝 `uid>0` 混带 `aid/av` 的篡改参数。
3. `mail-worker/src/service/mail-lifecycle-service.js` + `mail-worker/test/mail-lifecycle.spec.js`：提取 `REQUEUE_DELETION_ON_CONFLICT_SQL`，使 `purgeOwnedMail` 与 `cascadeDeleteEmails` 同步保护在途对象删除租约。
4. `mail-vue/src/utils/attachment-urls.js` + `tests/attachment-urls.test.mjs`：将预续签偏移由 `30_000ms` 调至 `29_950ms`，消除与 `request()` 内 `expires > now + 30_000` 守卫的 0ms 边界不触发窗口。
5. `CHECKLIST.log`：显式标注历史凭据未吊销前禁止上线警示。

### 1.3 未合入分支只读核查

- `chronral/epomail` 无任何晚于 `fda9b78` 的新开发提交。
- 两仓库唯一仍在开启的另一历史分支为 PR #4 `devin/1795333968-csp-strict-script-src`（`dcd10e85de8f956b2387eb7023dc72370a79f9f1`，2026-11-22）：RC v2 已通过 `c16e336` 与 `/theme-init.js`、`/loading-init.js` 实现无 `unsafe-inline`/`unsafe-eval` 的严格 `script-src`，无需合入 PR #4。
- 其余未合入远端分支均为 2026-10 归档备份分支（`archive/superseded-wip-audit-*`、`security/audit-2026-10-25` 等）。

### 1.4 PR、CI 与分支保护现状

- **PR #5**（`https://github.com/shijianus/epomail/pull/5`）：状态 `OPEN`，`chronral:codex/fix/prepush-staging-20261130` (`fda9b78`) -> `shijianus:master` (`24870ad`)，`reviewDecision: REVIEW_REQUIRED`，存在 7 个未解决 Devin 审查线程。
- **远端 CI**：
  - `fda9b78` 的 3 项通过记录均为 `event=pull_request`（仅扫描 PR 增量范围），不具备正式候选效力。
  - `master` (`24870ad`) 的 `event=push` 中，`Quality Gates` (`44915834495`) 与 `Security Audit` (`44915834471`) 成功，但 **`Offline Secret Scanning Gate` (`44915834645`) 失败**（Gitleaks `--all` 命中历史记录）。
  - `staging/rc-clean-20261201-v2` 分支名不在工作流触发列表（`master`、`main`、`review/**`、`release/**`、`fix/**`）内，远端 push CI 记录为 0。
- **分支与环境保护**：
  - `master` 与 `release/2026-10-31` 已启用分支保护（`enforce_admins: true`、禁止 force push 与删除、11 项必需状态检查、`required_approving_review_count: 1`、`require_last_push_approval: true`、`required_conversation_resolution: true`）。
  - 仓库尚未配置 `release/*` 通配 Ruleset（当前仅存在 Tag Ruleset `Protect version release tags` ID `27796964`），`release/staging-20261201` 尚未创建。
  - GitHub API 实查 `repos/shijianus/epomail/collaborators` 仅存在唯一管理员账号 `shijianus`，无第二名独立人类审批者；`public-beta-promotion` 环境配置了 `prevent_self_review: true` 且审核人仅为 `shijianus`（同时 `can_admins_bypass: true` 建议在后台收紧为 `false`）。

---

## 2. S1 — 历史凭据调查与 Gitleaks 全历史门禁审计

### 2.1 官方制品校验与扫描范围陷阱发现

- 按 `.github/workflows/secret-scanning.yml` 下载官方 Gitleaks `v8.24.3`（`gitleaks_8.24.3_linux_x64.tar.gz`），校验 SHA-256 为 `9991e0b2903da4c8f6122b5c3186448b927a5da4deef1fe45271c3793f4ee29c`（`OK`）。
- **独立审计关键发现（本地 `refs/replace` 遮蔽效应）**：开发机原仓库 `.git/refs/replace/*` 存留了本地历史替换引用。若直接在该 `.git` 下不带 `GIT_NO_REPLACE_OBJECTS=1` 执行 `gitleaks git --log-opts="--all"`，3 条位于未替换祖先提交（`9554b59`、`2136d54`）的命中会被本地 replace 对象静默遮蔽（仅报 9 条）；而在模拟 GitHub Actions `actions/checkout`（无 `refs/replace`）的干净克隆或启用 `GIT_NO_REPLACE_OBJECTS=1` 时，`shijianus/epomail` 与 `chronral/epomail` 均精确返回 **退出码 `1`、共 12 条未豁免命中**（叠加 `.gitleaksignore` 既有 3 条已审豁免，全历史原始命中总计 15 条）。
- 增量范围 `24870add2909702d5dcf8036abf0d45ecbd0203d..e410b65893d0cb9bca47af0769729935ac5c64be`（39/40 commits）扫描结果为 **0 命中（退出码 `0`）**。

### 2.2 全历史命中分类矩阵（100% 脱敏指纹与单向摘要前缀）

#### A. 已在 `.gitleaksignore` 精确豁免的既有非实时凭据（3 条）
1. `de5d15077972c7c70778aea66777a6cd7a766857:mail-worker/src/service/oauth-app-service.js:generic-api-key:44`（退役样本 SHA-256 常量）
2. `de5d15077972c7c70778aea66777a6cd7a766857:mail-worker/src/service/oauth-app-service.js:generic-api-key:45`（退役样本 SHA-256 常量）
3. `9fd02b75dcaa31e1c12c2424b3b9c52b19eab203:mail-vue/src/views/oauth-app/index.vue:curl-auth-header:619`（UI 单段式占位示例）

#### B. 明确的合成测试假值（6 条，位于历史 `tests/*` 脚本）
1. `e5b1b7a0995da18f06395b68604f626a20dfe21d:tests/test-oauth-sso-full-stack.mjs:generic-api-key:83`（本地 Mock OAuth `clientSecret`，`len=20`，`sha256_16=4647345f811257c0`）
2. `e5b1b7a0995da18f06395b68604f626a20dfe21d:tests/test-oauth-sso-full-stack.mjs:generic-api-key:107`（本地 Mock OAuth `clientSecret`，`len=15`，`sha256_16=d5606f9e0e807d93`）
3. `5befa4ef2b63d7ded6901ef49aefaa2ccdd66a83:tests/test-2fa-try-another-way-and-stepup-e2e.mjs:generic-api-key:158`（本地测试固定 `passkeyChallenge`，`len=30`，`sha256_16=5003cf90ad3febe2`）
4. `b0251537e0a56b7d3b80f794ce79ff839871f945:tests/test-totp-login-ui-e2e.mjs:generic-api-key:68`（同上合成 `passkeyChallenge`，`len=30`，`sha256_16=5003cf90ad3febe2`）
5. `7ee3a66d5fb17c44983ff2b7f35534d82c815524:tests/test-security-hardening-evidence.mjs:generic-api-key:86`（单测 `mockEnv` 合成密钥，`len=48`，`sha256_16=c8c8d3eabbe82aa0`）
6. `83d0fecc1b80d97322dff518ca4c34181d7fdbae:tests/test-totp-security.mjs:generic-api-key:29`（单测 `mockEnv` 16 字符十六进制 ASCII 编码为 32B Base64 假键，`len=44`，`sha256_16=14448a0d3445327f`）

#### C. 尚未获得人工退役确认书的真实/疑似环境历史凭据（6 条 Gitleaks 命中 + 同提交关联字段 — **`BLOCKED_MANUAL`**）
1. **历史第三方 Mailjet API 凭据对**（2026-08-05）：
   - `a2217fd8cb8aecdd4e86330e54fb43df99e4caaf:mail-worker/test-mailjet.js:generic-api-key:2`（及同文件 L1 配套 `apiKey`：`sha256_16=ed306a6a65652b9d` / `apiSecret`：`sha256_16=f7a38c85167092c2`）
   - `9554b59902f5e12de78cac18ab8cc7f8eb223d76:mail-worker/test-mailjet.js:generic-api-key:2`（历史标签可达同构祖先提交）
2. **历史初始 Wrangler 配置环境密钥**（2026-07-21）：
   - `2bbb582e19b8a1aca410767a5b5c52ae5d7f4423:mail-worker/wrangler-dev.toml:generic-api-key:44`（`sha256_16=6177b460bbd55876`）
   - `2bbb582e19b8a1aca410767a5b5c52ae5d7f4423:mail-worker/wrangler-test.toml:generic-api-key:42`（`sha256_16=6177b460bbd55876`）
   - `2136d541570f855fe40c1c58a9dcd2e6c223b4ea:mail-worker/wrangler-dev.toml:generic-api-key:44`（`sha256_16=6177b460bbd55876`）
   - `2136d541570f855fe40c1c58a9dcd2e6c223b4ea:mail-worker/wrangler-test.toml:generic-api-key:42`（`sha256_16=6177b460bbd55876`）

#### D. 未分类或新出现命中：0 条

### 2.3 JWT 与派生验证链代码审计结论（S1.2）

经全量审计 `jwt-utils.js`、`object-token.js`、`oauth-provider-service.js`、`email-crypto-utils.js`、`totp-utils.js`、`hash-utils.js`、`device-trust-service.js`、`risk-service.js`、`init.js` 与 `index.js`：
1. **单一活跃验证密钥（无多密钥轮换残留）**：`jwt-utils.js` 与 `object-token.js` 仅接受单一 `c.env.jwt_secret`（不存在 `previous_jwt_secret` 或旧密钥兼容验证集合），因此只要云端 Cloudflare Secret 中的 `jwt_secret` 已非历史 `sha256_16=6177b460bbd55876` 值，泄露的历史密钥即完全无法伪造会话 JWT、OAuth `access_token`（2h TTL）、受限通知令牌、Telegram 分享令牌或 `/oss/*` 附件签名。
2. **OIDC `id_token` 域隔离**：`oauth-provider-service.js:339` 使用各 OAuth 应用独立加密存储的 `client_secret` 签发 `id_token`，不共享站点 `jwt_secret`；系统不签发持久化 OAuth Refresh Token。
3. **初始化与定时调度门禁隔离**：在 `ENVIRONMENT="staging"` 与 `"production"` 下，`/api/init` 强制要求独立 `init_secret` 且禁止 URL 传参（`init.js:73-82`）；`/api/scheduled` 强制要求独立 `scheduled_secret` 且显式拒绝与 `jwt_secret`/`init_secret`/`totp_enc_key`/`email_enc_key` 相等的值（`index.js:95-105`）。
4. **历史密文解封兼容影响说明**：`email-crypto-utils.js:170-172`（无域标签旧 `enc:v1` 邮件密文读取）与 `totp-utils.js:223`（`totp_key_version=1` 显式迁移解封）仍保留 `env.jwt_secret` 作为历史解封候选键（新写入永远走 `email_enc_key` 或 `totp_enc_key`，绝不回退 `jwt_secret`）。若线上某环境仍在使用历史泄露的 `jwt_secret` 需要轮换：
   - 轮换前须先确认全部 `totp_key_version=1` 记录已迁移至 `totp_key_version=2`，且无依赖旧 `jwt_secret` 加密的 `enc:v1` 历史邮件密文；
   - 轮换 `jwt_secret` 将立即使全站现有登录会话、2 小时内 OAuth `access_token`、受信设备 Cookie、短效附件链接及前端缓存的邮件列表 `hash` 失效（用户重新登录并刷新列表即可恢复）。
5. **门禁守则执行**：因仓库负责人尚未在本轮提供针对 Mailjet（`sha256_16=ed306a6a65652b9d` / `f7a38c85167092c2`）与历史 `jwt_secret`（`sha256_16=6177b460bbd55876`）的人工吊销/轮换确认记录，本轮严格遵守红线 #5/#6 与 S1.2/S1.3，**未修改 `.gitleaksignore` 与 `tests/gitleaks-historical-fingerprints.mjs`**，保持 `BLOCKED_MANUAL` / `BLOCKED_SECURITY`。

---

## 3. S2 — PR #5 全部七个 Devin 审查线程逐项核验

| 编号 | 审查主题 | PR #5 原始问题 (`fda9b78`) | 最新候选实现与本轮加固 | 对应修复 SHA | 回归测试与实际结果 | 当前剩余风险 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **S2.1** | D1 旧库升级 | `intDB` 在 `v2_7DB` 重命名旧列 `auto_refresh_time` 前即对 `setting(auto_refresh)` 执行 `INSERT ... WHERE NOT EXISTS`，导致含存量行的旧库升级报 `no column named auto_refresh` 永久卡死；`v3_22DB` 未幂等补齐 `object_deletion_queue.lease_token`。 | `intDB` 创建 `setting` 后立即调用幂等 `this.v2_7DB(c)` 完成 `auto_refresh_time -> auto_refresh` 重命名再播种默认行；`v3_22DB` 统一调用 `ensureObjectDeletionQueue(mailDb)` 幂等补齐 `lease_token`；`withInitializationLock` 对并发初始化返回 HTTP 409。 | `0945f09d1353ac5ad0e2ba8d2c441b4c57769318` | `mail-worker/test/migration-safety.spec.js`（37/37 通过）、`tests/fullstack-smoke.mjs`（24/24）、`tests/privacy-fullstack.mjs`（11/11）。 | 旧版 Worker 不识别 `auto_refresh` 新列名，真实库升级与回退须遵守维护窗口及 Schema 兼容性检查（待 E05/E06 实测）。 |
| **S2.2** | 无归属邮件附件 (`user_id=0`) | `/api/oss-url` 为无归属邮件签发 `uid=0`，而 `verifyObjectAccess` 统一拒绝 `uid=0`，导致管理员在 All Mail 无法下载无主邮件附件。 | `uid=0` 签发 `epomail-object-v2-unassigned` 域隔离签名，绑定 `aid`（管理员 ID）与 `av`（`auth_version`）；本轮 `e410b65` 进一步补齐 `allMailMode=2` 拦截，保持历史无 `aid/av` 的无主链接 404 拒绝。 | `beb7b59573fbb090099246307971bbf779311da9` + `e410b65893d0cb9bca47af0769729935ac5c64be` | `mail-worker/test/object-ownership.spec.js`（13/13 通过），覆盖 `/oss/*`、`/api/oss/*`、`/attachments/*` 全入口与参数篡改负例。 | 无代码级越权残留；真实云端自然 TTL 过期需在 E01 验收。 |
| **S2.3** | CID 与附件自动续签 | 会话打开超 1 小时后展开折叠旧消息，`formatImage` 返回透明像素且渲染无状态突变，不触发重签也不展示重试。 | `useAttachmentUrls` 增加到期前 `29,950ms` 生命周期续签定时器、`visibilitychange` 唤醒刷新，并在 `content/index.vue` 的 `toggleMsg`/`toggleExpandAll` 显式调用 `refreshAttachments()`；保持分批 200 上限、最多 2 并发 worker 与会话切换 `AbortController` + `URL.revokeObjectURL` 清理。 | `1393ccaa7824137f95251d67095a0fdac1702054` | `tests/attachment-urls.test.mjs`（14/14 通过，含 0/1/199/200/201/401 批次、部分失败、跨会话作废与无替换数组时钟推进）。 | 真实浏览器自然 300s/3600s 过期及物理 iPhone Safari 后台挂起恢复需在 E01/E08 验收。 |
| **S2.4** | 回复/转发 BMP 引用 | `write/index.vue` 引用内嵌图片材质化白名单缺少 `image/bmp`，导致回复/转发含内联 BMP 的邮件静默丢失图片。 | `QUOTED_INLINE_IMAGE_MIME_PATTERN` 纳入 `png\|jpeg\|gif\|webp\|avif\|bmp`，经鉴权 `readAttachment` 转 Data URL 后由 `attService.toImageUrlHtml` 转为出站 `cid:` 内嵌附件，非栅格/危险 MIME 降级为空串。 | `d2fe5ac23ec5bf92d7a52a32360db402121ac7f6` | `tests/attachment-urls.test.mjs` + `mail-worker/test/object-ownership.spec.js` 均通过。 | 真实外部收发客户端（Gmail/Outlook/Apple Mail）对出站 BMP CID 渲染待 E02 实测。 |
| **S2.5** | 对象删除租约被重入队截断 | 永久删信重入队 `ON CONFLICT DO UPDATE` 将 `next_retry_at` 重置为 `CURRENT_TIMESTAMP`，使另一 drainer 在原外部删除尚未结束前抢占同一行。 | `cascadeDeleteEmails` 与 `purgeOwnedMail` 共用 `REQUEUE_DELETION_ON_CONFLICT_SQL`：当行处于活跃租约（`status='pending' AND lease_token IS NOT NULL AND next_retry_at > CURRENT_TIMESTAMP`）时保留原 `next_retry_at` 并将 `lease_token` 置为 `'requeued'`，既阻止并发抢占又阻止旧 drainer 误删重入队记录。 | `a7987e36163d11d1b51b852069ef60b40c2913e3` | `mail-worker/test/mail-lifecycle.spec.js`（25/25 通过，覆盖 `cascadeDeleteEmails`、`purgeOwnedMail`、立即 drain 与定时 drain 竞争）。 | D1 `lease_token` 仅提供数据库层互斥，不构成外部对象存储世代条件删除（详见第 4.2 节 S3.2 分析）。 |
| **S2.6** | S3/B2 连通性探针超时预算 | 后端五步探针单步 15s，而前端 Axios 默认 15s 超时，慢写会截断后续 `cleanup` 结果展示。 | `a7987e3` 将 `/setting/s3/test` 与 `/my/storage/test` 设为 65s，但**本轮独立审计发现两处遗漏**：① 用户保存 BYO 存储 `PUT /my/storage`（后端同样调用 `s3Service.testConnection`）仍沿用 15s 超时；② `assertSafePublicUrl` 串行查询 `A`+`AAAA`（6s）叠加四步 S3（60s）最坏可达 66s > 65s。本轮 `e410b65` 为 `PUT /my/storage` 补齐 65s 超时，并将 DoH `A`/`AAAA` 改为并发查询（`<=3s`，总预算 `<=63s <= 65s`）。 | `a7987e36163d11d1b51b852069ef60b40c2913e3` + `e410b65893d0cb9bca47af0769729935ac5c64be` | `tests/attachment-http-errors.test.mjs`（5/5）、`mail-worker/test/external-timeouts.spec.js`（25/25）、`mail-worker/test/s3-diagnostics.spec.js`（7/7）全部通过。 | 真实 S3 / Backblaze B2 网络延迟与权限错误需在 E03 实测。 |
| **S2.7** | PBKDF2 WASM 供应链溯源 | `package-candidate.mjs` 直接复制预编译 `pbkdf2-sha256.wasm`（8,096 字节），仓库内无源码、编译器信息或构建脚本。 | **状态：`WASM_PROVENANCE_BLOCKED`**。经全历史检索与二进制反汇编核查，该文件于 `c16e336` 直接以二进制入库，无源码或构建脚本。指令级审计证实其 0 宿主导入、固定 1 页（64 KiB）内存、无 `memory.grow`/`call_indirect`，仅含 18 种纯整数/内存 MVP 指令，且通过全部 RFC/Noble/WebCrypto 向量比对；但按红线严禁伪造源码溯源。 | 未伪造修复（保持 `WASM_PROVENANCE_BLOCKED`） | `tests/pbkdf2-cooperative.test.mjs`（7/7）、`tests/test-pbkdf2-cloud-compat.mjs`（43/43）、`mail-worker/test/pbkdf2-210k-login.spec.js`（4/4）通过。 | **阻断公开 Beta 与真实用户口令准入**；须按第 5 节方案补齐可复现源码构建闭环。 |

---

## 4. S3 — 独立审计增补项与问题矩阵

### 4.1 附件授权撤销契约与本轮确认修复的缺陷矩阵

| 问题编号 | 严重度 | 状态 | 发现位置 | 问题描述与根因 | 处置结论与验证 |
| :---: | :---: | :---: | :--- | :--- | :--- |
| **AUD-01** | **P0** | **FIXED (`e410b65`)** | `mail-worker/src/api/r2-api.js`<br>`mail-worker/src/service/att-service.js`<br>`mail-worker/src/utils/object-token.js`<br>`mail-worker/src/service/object-serve-service.js` | **管理员跨用户/无归属附件隐私模式绕过与撤销逃逸**：① 签发阶段未校验 `setting.allMailMode`，导致在 `allMailMode=2`（加密模式，严禁管理员查看任何邮件）及 `allMailMode=0`（隐私模式，普通非垃圾/非回收站邮件受保护）下管理员仍可签发并下载任意用户私有附件；② 管理员签发 `uid>0` 他人附件时未绑定 `aid`+`av`，管理员会话撤销/封禁或站点切换至隐私模式后已签发链接仍可继续读取 1 小时。 | 先在 `object-ownership.spec.js` 复现失败，随后补齐 `findAdminAllowedKeyOwners`、`isAdminAllowedAttachmentRead` 与域分离签名 `epomail-object-v2-admin`；管理员个人邮箱自持附件不受影响，跨用户/无归属读取在签发与读取双阶段强制执行 `allMailMode` 与 `aid`+`av` 校验。 |
| **AUD-02** | **P1** | **FIXED (`e410b65`)** | `mail-vue/src/request/my.js`<br>`mail-worker/src/utils/url-utils.js` | **用户保存 BYO 存储接口超时失配与 DoH 串行预算溢出**：`PUT /my/storage` 后端执行完整 `s3Service.testConnection`（最坏 60s），前端却沿用默认 15s 超时（慢速探针成功入库后前端误报超时）；同时 `assertSafePublicUrl` 串行请求 `A`/`AAAA`（6s）使后端最坏耗时达 66s > 65s。 | 先在 `attachment-http-errors.test.mjs` 与 `external-timeouts.spec.js` 复现失败，随后对齐 `PUT /my/storage` 为 `65_000ms` 并将 DoH `A`/`AAAA` 改为 `Promise.all` 并发（`<=3s`，总预算 `<=63s`）。 |
| **AUD-03** | **P1** | **OPEN (`BLOCKED_MANUAL`)** | `.git` 全历史 & `.gitleaksignore` | Gitleaks `v8.24.3` `--all` 存在 12 条未豁免历史命中（含 6 条待负责人签署吊销/轮换确认的历史 Mailjet 与 Wrangler 密钥），且开发机原仓库 `.git/refs/replace/*` 会在本地静默遮蔽其中 3 条。 | 保持不豁免、不绕过；审计时强制使用无 `refs/replace` 干净检出或 `GIT_NO_REPLACE_OBJECTS=1`；待负责人按模板提供退役签署后方可进入 S1.3。 |
| **AUD-04** | **P1** | **OPEN (`WASM_PROVENANCE_BLOCKED`)** | `mail-worker/src/utils/pbkdf2-sha256.wasm` | 预编译 8,096 字节 WASM 密码派生内核缺少仓库内源码（`.wat`/`.c`/`.rs`）与确定性编译脚本，无法仅凭打包哈希证明供应链可追溯。 | 已完成完整二进制节区与全部 18 种指令静态安全审计及测试向量验证；提供最小 `.wat` + 固定校验和 `wat2wasm` 闭环方案（见第 5 节），未获源码前阻断公开 Beta。 |
| **AUD-05** | **P2** | **DOCUMENTED (架构待演进)** | `mail-worker/src/service/att-service.js:223,327`<br>`mail-worker/src/service/email-service.js:1235` | **外部对象存储缺乏世代条件删除（Fencing）**：入站（`claimKey`）、本地投递（`local-*`）与新出站任务（`out-*`）已使用不可变唯一对象键，但内联 `data:image/*` 转 CID（`toImageUrlHtml`）与旧 `saveSendAtt` 仍使用纯内容寻址键 `attachments/<sha256><ext>`；在 D1 引用检查通过后、外部 `DELETE` 完成前的极短窗口内若并发上传同内容内联图，无条件外部 `DELETE` 可能删掉新上传对象；且 `USER_S3` 缺少每对象持久化桶定位符。 | 本轮按 S2.5/S3.2 约束不重构存储模型；建议下一架构迭代将内联图片键统一改为 `attachments/inline-<task_or_uuid>-<sha256><ext>` 不可变键，并在 `attachments`/`object_deletion_queue` 持久化 `storage_locator` 与可选 `etag`。 |
| **AUD-06** | **P2** | **FIXED (`e410b65`)** | `doc/PRELAUNCH-SECURITY.md:5` | 文档中 `script-src` 描述未同步 `c16e336` 显式放行的 `https://static.cloudflareinsights.com`。 | 已同步修正为实际生效策略描述。 |
| **AUD-07** | **已排除 (By Design)** | **VERIFIED SAFE** | `mail-worker/src/service/object-serve-service.js:30-42` | **普通用户自持附件短期 Bearer Capability 语义核实**：对 `ownerUserId > 0` 的自持签名链接（单文件下载 TTL `300s`、阅读页批量内联 TTL `3600s`、校验器硬上限 `7d`）：<br>• 账号封禁（`status!=0`）或软/硬删除（`is_del!=0`）：**立即 404 失效**（D1 实时核验）；<br>• 会话登出 / 全局会话撤销 / 永久删信后物理对象待清理窗口：新签发请求**立即拒绝（401/404）**，前端切换会话立即 `abort()` 并销毁 Blob URL；已签发的短效链接在剩余 TTL 内具备显式设计的短期 Bearer 语义（与 `index.spec.js:108`、`security-review-adversarial.spec.js:230` 一致）；<br>• BYO 存储变更在存在任何邮件/附件/待删队列时均硬阻断（HTTP 409 `storage_in_use`）。 | 符合既定短期 Bearer Capability 安全契约，非越权漏洞。 |

### 4.2 安全证据与 SHA 分层一致性（S3.3）

- 历史文档中的候选测试记录（如 `d2991c8`、`fda9b78`、`8032f74`、`75197a0`、`d35a742`）均对应各自历史提交，**严禁直接继承至本轮候选**。
- 本轮严格区分：
  1. **业务代码与自动化测试/构建归档验证 SHA (`CODE_SHA`)**：`e410b65893d0cb9bca47af0769729935ac5c64be`（本报告第 6 节全部测试及双构建确定性候选包 `275b0799...` 均在该干净检出上实测产生）。
  2. **文档归档后最终分支提交 (`FINAL_SHA`)**：仅在 `CODE_SHA` 之上追加 `doc/release/RC-FINAL-AUDIT-2026-12-02.md`、`REPORTS.md` 与 `CHECKLIST.log` 三份纯文档文件，零业务代码差异。
  3. **正式云端部署准入要求**：进入受保护 `release/*` 分支合并后，必须由 GitHub Actions 针对最终候选 SHA 的 `event=push` 重新生成官方 `epomail-candidate-<SHA>` 制品。

---

## 5. S2.7 专项 — PBKDF2 WASM 内核二进制审计与可复现替换方案

### 5.1 现有二进制技术事实
- **路径**：`mail-worker/src/utils/pbkdf2-sha256.wasm`
- **字节大小 / SHA-256**：`8,096 bytes` / `4648f96e5677a174acb75bdc27c4c2a2cb342d77b13e3e34bbe45b7cc4e80d2b`
- **引入提交**：`c16e3360f1df876c92aff446194673cc6c98b72e`（2026-11-29）
- **节区结构**：仅包含 `Type(id=1, 11B)`、`Function(id=3, 3B)`、`Memory(id=5, 3B: min=1 page 64KiB)`、`Export(id=7, 26B: memory, pbkdf2_rounds)`、`Code(id=10, 8034B)` 五个标准节区；**不含 `Import`、`Global`、`Table`、`Elem`、`Data` 及 `Custom/producers` 节区**。
- **全量指令审计**：2 个函数共解码全部字节零未知指令，仅使用 18 种确定性 WebAssembly MVP 指令（`local.get/set/tee`、`i32.load/store`、`i32.const/add/xor/rotr/and/or/shr_u/lt_u`、`block/loop/br_if/call/end`），**零外部调用、零动态内存扩容（`memory.grow=0`）、零间接跳转（`call_indirect=0`）**；每次调用在 `pbkdf2-cooperative.js:78,136` 独立实例化 `new WebAssembly.Instance(wasmModule)` 并在 `finally` 清零前 48 个 `i32` 状态槽位。
- **兼容性与性能保护**：与 Node OpenSSL、WebCrypto 及 `@noble/hashes` 在 `1 / 4096 / 80000 / 100000 / 100001 / 210000 / 840000` 轮及多语言非 ASCII 口令下逐字节完全一致。

### 5.2 溯源阻断原因与最小可审计闭环方案
- **阻断原因（`WASM_PROVENANCE_BLOCKED`）**：仓库及 Git 历史中不存在生成该 8,096 字节二进制的 `.wat` 文本源码或确定性生成器脚本，不满足可复现源码构建要求。
- **推荐最小治理方案（独立 PR / 独立提交落地）**：
  1. 在 `mail-worker/src/utils/pbkdf2-sha256.wat` 提交带明确 MIT/Apache-2.0 许可证头的人类可读 WebAssembly Text (`.wat`) 源码（保持完全相同的 `memory` + `pbkdf2_rounds(i32)` 导出契约与 65,536 轮切片语义，不降低任何 PBKDF2 迭代次数，不改动存量密码哈希格式）。
  2. 在 `scripts/build-pbkdf2-wasm.mjs` 使用固定版本与 SHA-256 校验和的官方 WABT `wat2wasm`（无调试名、确定性输出）从 `.wat` 生成 `pbkdf2-sha256.wasm`，并在 `quality-gates.yml` 增加 `cmp` 校验步骤（源码重编译产物必须与入库 `.wasm` 逐字节一致）。
  3. 完整复跑 `tests/pbkdf2-cooperative.test.mjs`、`tests/test-pbkdf2-cloud-compat.mjs` 与 `mail-worker/test/pbkdf2-210k-login.spec.js` 验证向量 100% 一致。

---

## 6. S4 — 真实测试执行矩阵（基于 `CODE_SHA = e410b65893d0cb9bca47af0769729935ac5c64be`）

> 本机执行环境：Linux, Node `v22.18.0`, `pnpm 10.34.5`, Playwright Chromium, Gitleaks `v8.24.3`（官方校验和核验通过）。所有全真栈与 Vitest 测试均在本地隔离临时 D1/KV 中运行并通过 `finally` 物理清理，未连接生产或真实云端 Staging。

| 层级 | 测试项与实际执行命令 | 被测 SHA | 退出码 | 结果计数 | 备注 |
| :---: | :--- | :---: | :---: | :--- | :--- |
| **Tier 0** | `node scripts/secret-scan.mjs` | `e410b65` | `0` | 1526 files, 0 findings | 工作树零密钥泄漏 |
| **Tier 0** | `node scripts/scan-staged-secrets.mjs --self-test` + 暂存区扫描 | `e410b65` | `0` | 4/4 自检 + 0 findings | 预提交门禁通过 |
| **Tier 0** | `node --test tests/check-staged-files.test.mjs tests/historical-credential-docs.test.mjs` | `e410b65` | `0` | 11/11 passed | 公开配置与历史凭据脱敏文档门禁通过 |
| **Tier 0** | `GIT_NO_REPLACE_OBJECTS=1 gitleaks(v8.24.3) git --no-banner --redact=100 --log-opts="24870ad..e410b65"` | `e410b65` | `0` | 39 commits, 0 leaks | 相对 `master` 增量提交零泄漏 |
| **Tier 0** | `GIT_NO_REPLACE_OBJECTS=1 gitleaks(v8.24.3) git --no-banner --redact=100 --log-opts="--all"` | `e410b65` | **`1`** | **FAIL (12 historical hits)** | 阻断于待人工退役签署的既有历史基线（`BLOCKED_MANUAL`） |
| **Tier 1** | 缺陷复现（修复前）：`tests/attachment-http-errors.test.mjs` + `vitest run object-ownership external-timeouts` | `83faaa6` (+新单测) | `1` | 3 项精准失败复现 | 实证复现 AUD-01 / AUD-02 |
| **Tier 1** | 缺陷修复验证：`node --test tests/attachment-http-errors.test.mjs` + `vitest run` 6 安全/超时文件 | `e410b65` | `0` | 5/5 + 116/116 passed | 修复后全部转绿 |
| **Tier 2** | `pnpm --dir mail-worker test`（完整 Worker 套件） | `e410b65` | `0` | **69 files, 939/939 passed** | 含 D1 迁移、生命周期租约、PBKDF2、S3、隐私与越权回归 |
| **Tier 2** | 18 个 Node / Vue / 恢复 / 发布门禁测试文件（构建后含 `verify-production-readiness.test.mjs`） | `e410b65` | `0` | **202/202 passed** | 全量契约测试通过 |
| **Tier 2** | `node tests/test-pbkdf2-cloud-compat.mjs` + `node --test tests/pbkdf2-cooperative.test.mjs` | `e410b65` | `0` | 43/43 + 7/7 passed | WebCrypto / Wasm / Noble / OpenSSL 跨实现一致性 |
| **Tier 2** | `pnpm --dir temp_login_ui run typecheck && pnpm --dir temp_login_ui test` | `e410b65` | `0` | `tsc` 0 error, **36/36 passed** | 登录子应用类型与单测通过 |
| **Tier 2** | `node tests/oauth-bind-login-ui-e2e.mjs` | `e410b65` | `0` | **17/17 passed** | 登录与 OAuth 绑定 Chromium E2E 通过 |
| **Tier 2** | 六语门禁四件套 + `tests/test-i18n-gates.mjs` | `e410b65` | `0` | Vue 3306 / Worker 1950 / Auth 161 对称，33/33 passed | 零缺失引用、零未包裹硬编码 |
| **Tier 2** | 三子项目 `pnpm audit --prod --audit-level=high` | `e410b65` | `0` | 3/3 `No known vulnerabilities` | 生产依赖零高危/严重漏洞 |
| **Tier 3** | 双独立 worktree 冻结构建与 `package-candidate.mjs` + `cmp` 字节比对 | `e410b65` | `0` | **IDENTICAL** (`275b0799...`) | 确定性归档验证通过 |
| **Tier 3** | `verify-production-readiness.mjs` + `verify-staging-config.mjs --sandbox-outbound` + 解包 `--env staging --no-bundle --dry-run` | `e410b65` | `0` | 全部 PASS，`bundle/index.js` 一致 | 显式命名环境预检通过 |
| **Tier 3** | 冻结解包制品全真栈：`fullstack-smoke.mjs` + `privacy-fullstack.mjs` + `fullstack-browser-e2e.mjs` + 5 项专项浏览器测试 | `e410b65` | `0` | **24/24 + 11/11 + 47/47 + 5/5 passed** | 零 Console/CSP 报错，临时数据 100% 物理清理 |
| **Tier 4** | 受保护 `release/*` 分支真实远端 `push` CI 三工作流及官方制品下载 | - | - | **`NOT_RUN` (`BLOCKED_CI`)** | 前置依赖 S1 历史凭据退役与 S6 受保护分支/独立审批 |
| **Tier 5** | 真实隔离云端 Staging 验收矩阵（E01–E10）与物理 iPhone Safari 验收 | - | - | **`NOT_RUN` (`REQUIRES_STAGING_REAL` / `REQUIRES_PHYSICAL_DEVICE`)** | 前置依赖 S7 正式 CI 制品、云资源隔离确认与用户部署授权 |

---

## 7. S8 / S9 — 隔离 Staging 准备核查与真实验收矩阵待办清单

### 7.1 资源隔离配置审计（只读核查）
- **已验证物理隔离项（`mail-worker/wrangler.toml`）**：
  - Worker：`epomail-staging` vs 生产 `epomail`（顶层默认环境已移除入口并由 `require-deploy-env.mjs` 阻断无 `--env` 部署）。
  - D1：`c3a49885-603e-4387-b4df-82a1117e963a`（`epomail-staging-db`）vs 生产 `542cbca1-fce5-41c5-93f2-c1d04fa919e8`（`epomail`）。
  - KV：`c5a59d7cfc6a4091b792238ec569e315` vs 生产 `e708c64d291e42c3a03b896914d42575`。
  - 外发沙箱：`OUTBOUND_WHITELIST_ENFORCE="true"`、`OUTBOUND_WHITELIST="delivered@resend.dev,bounced@resend.dev,complained@resend.dev"`、`PERSONAL_FORWARDING_ENABLED="false"`。
  - Cron：`["*/5 * * * *"]`（与生产双 Cron 独立）。
- **待人工补齐或确认的云端边界（真实部署前必须闭环）**：
  1. **同 Cloudflare 账户配额共享**：Workers AI 与账户级 Cron 槽位与生产同属账户 `0a1276d9d2f920936dc2f3eda8c126f8`，执行 E07 压测前须锁定并发与停发阈值。
  2. **独立收发信域与供应商凭据**：`workers.dev` 无 MX 记录；E02 须绑定专用测试子域 MX/Email Routing 与沙箱 Resend/Webhook Secret，严禁改动生产 `epomail.bond` / `epomail.cyou`。
  3. **独立 S3 / B2 测试桶**：Staging 尚未注入独立测试 S3/B2 桶凭据（E03 前置条件）。
  4. **WASM 未溯源期间账号约束**：在 S2.7 关闭前，Staging 仅允许使用一次性合成测试口令与合成测试数据，严禁使用真实用户密码。

### 7.2 S9 真实 Staging 验收矩阵状态（E01–E10）

| 编号 | 验收专项 | 当前状态 | 阻塞/前置条件说明 |
| :---: | :--- | :---: | :--- |
| **E01** | 真实私有附件（含自然 TTL 过期、续签、201+ 附件、管理员无归属邮件） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需 S7 正式 CI 制品部署至真实 Staging 并等待至少一次 300s 自然过期 |
| **E02** | 真实邮件收发（受控 MX、自发自收、别名、CID、BMP 引用、Webhook、UNKNOWN 恢复） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需配置独立测试子域 MX 与 Staging Resend / Svix Webhook 沙箱凭据 |
| **E03** | 真实 S3 / Backblaze B2（权限、混合批量删除、部分失败重试、探针 cleanup） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需提供与生产完全隔离的 Staging S3/B2 测试桶及受限 IAM 凭据 |
| **E04** | 真实自然 Cron（观察 `*/5 * * * *` 实际调度日志与队列收敛） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需在真实 Staging 部署后通过 `wrangler tail --env staging` 观察连续自然触发 |
| **E05** | D1 升级及恢复（仅在隔离数据副本上验证老库迁移、中断重试与完整性） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需按 `ROLLBACK-PLAN.md` 建立独立 `RECOVERY_DB` 演练 |
| **E06** | 发布回滚与存储恢复（Worker Version 回滚 + D1/KV/对象恢复验证） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需记录部署前旧 Version ID 并核验 Schema 向后兼容性 |
| **E07** | 30 分钟真实负载（锁定并发、配额与停发条件，记录 p50/p95/p99 与 CPU/D1 指标） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需用户明确批准云端压测窗口与配额预算后执行 |
| **E08** | iPhone 真机 Safari 物理设备验收 | `NOT_RUN` (`REQUIRES_PHYSICAL_DEVICE`) | 当前自动化环境无物理 iPhone 真机，严禁用 Chromium 移动模拟替代 |
| **E09** | 监控、外发熔断、队列积压告警、日志脱敏与人工恢复演练 | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 需结合真实 Staging 观测面与当班恢复入口演练 |
| **E10** | 测试期安全与隐私清场核验（零生产数据、零残留测试账号与存储对象） | `NOT_RUN` (`REQUIRES_STAGING_REAL`) | 随 E01–E09 完成后执行全表与对象清场核验 |

---

## 8. 下一步最小人工行动清单（按门禁解锁顺序）

1. **[人工门禁 1 — 历史凭据退役确认 (`BLOCKED_MANUAL`)]**：
   仓库负责人核实并签署以下两类历史凭据的吊销/轮换记录（含脱敏标识、涉及环境、吊销/轮换时间、操作人、旧会话/旧密文兼容核查结论）：
   - 历史 Mailjet API 凭据对（`a2217fd`/`9554b59`：`sha256_16=ed306a6a65652b9d`、`sha256_16=f7a38c85167092c2`）；
   - 历史初始 Wrangler 配置 `jwt_secret`（`2bbb582`/`2136d54`：`sha256_16=6177b460bbd55876`）。
   确认完成后，方可按精确 `commit:path:rule:line` 收口 `.gitleaksignore` 与 `tests/gitleaks-historical-fingerprints.mjs`（同时清理开发机本地 `.git/refs/replace/*` 以消除本地与 CI 扫描差异）。
2. **[工程门禁 2 — PBKDF2 WASM 源码可复现闭环 (`BLOCKED_WASM_PROVENANCE`)]**：
   提交可读 `.wat` 源码与固定版本校验和的编译核验脚本，在 CI 验证源码编译产物与 `pbkdf2-sha256.wasm` 逐字节一致。
3. **[治理门禁 3 — 受保护 `release/staging-20261201` 分支与独立审批人 (`BLOCKED_MANUAL_APPROVAL`)]**：
   由仓库管理员基于 `master` (`24870add2909702d5dcf8036abf0d45ecbd0203d`) 创建 `release/staging-20261201` 并配置与 `release/2026-10-31` 同等的分支保护规则，邀请真正独立的第二名授权审核人加入仓库及 `public-beta-promotion` 环境（并将环境 `can_admins_bypass` 设为 `false`），发起替代 PR #5 的新 PR，经独立审批合并后触发三项权威 `push` CI 生成 `epomail-candidate-<SHA>`，再由维护者关闭旧 PR #5。
4. **[验收门禁 4 — 真实隔离 Staging 部署与 E01–E10 实测 (`REQUIRES_STAGING_REAL` / `REQUIRES_PHYSICAL_DEVICE`)]**：
   仅使用第 3 步通过的官方 CI 制品按 `ROLLBACK-PLAN.md` 备份后执行 `--env staging --no-bundle` 部署，逐项完成 E01–E10 与 iPhone 真机 Safari 验收。
