# RepairQuote AI

**AI-powered repair quote assistant for landlords and homeowners.**  
**面向美国房东与业主的 AI 维修报价助手。**

🌐 **Website / 官网:** [chenchen-stack.github.io/repairquote-ai](https://chenchen-stack.github.io/repairquote-ai/)  
📦 **Repository / 仓库:** [github.com/chenchen-stack/repairquote-ai](https://github.com/chenchen-stack/repairquote-ai)

---

Describe a small home repair, and RepairQuote AI structures the issue, searches compliant vendor data sources, prepares outreach drafts, helps you collect and parse vendor replies, and presents the best repair options — all while you keep final control of every message and decision.

描述一次小型家庭维修，RepairQuote AI 会结构化问题、检索合规商家数据、生成外联草稿、协助收集并解析商家回复，并呈现最优维修方案——**每一步消息与决策仍由你掌控**。

> **Demo login / 演示账号:** `demo@repairquote.app` / `Demo1234!`

---

## Table of contents · 目录

| # | English | 中文 |
|---|---------|------|
| 1 | [Product overview](#1-product-overview--产品概述) | 产品概述 |
| 2 | [Why assistant, not marketplace](#2-why-this-is-an-ai-repair-quote-assistant-not-a-marketplace--为何是助手而非中介平台) | 为何是助手而非中介 |
| 3 | [Architecture](#3-architecture--架构) | 架构 |
| 4 | [Screenshots](#4-mobile-app-screenshots--移动端截图) | 移动端截图 |
| 5 | [Local setup](#5-local-setup--本地运行) | 本地运行 |
| 6 | [Environment variables](#6-environment-variables--环境变量) | 环境变量 |
| 7 | [Mock mode](#7-mock-mode--模拟模式) | 模拟模式 |
| 8 | [Real provider mode](#8-real-provider-mode--真实服务模式) | 真实服务模式 |
| 9 | [Google Places](#9-google-places-setup--google-places-配置) | Google Places |
| 10 | [Yelp Fusion](#10-yelp-fusion-setup--yelp-fusion-配置) | Yelp Fusion |
| 11 | [Outreach compliance](#11-outreach-compliance--外联合规) | 外联合规 |
| 12 | [App Store checklist](#12-app-store-checklist--app-store-上架清单) | App Store 清单 |
| 13 | [Privacy checklist](#13-privacy-checklist--隐私清单) | 隐私清单 |
| 14 | [Account deletion](#14-account-deletion--账号删除) | 账号删除 |
| 15 | [Roadmap](#15-roadmap--路线图) | 路线图 |
| 16 | [License](#16-license--许可证) | 许可证 |

---

## 1. Product overview · 产品概述

RepairQuote AI is a productivity tool for US landlords and homeowners managing small home repairs — plumbing, electrical, appliances, HVAC, locksmith, drywall, cleaning, and handyman work.

RepairQuote AI 是一款面向**美国房东与业主**的生产力工具，用于管理水管、电路、家电、暖通、开锁、墙面、清洁、杂工等小型家庭维修事务。

### Core loop · 核心流程

| Step | English | 中文 |
|------|---------|------|
| 1 | **Describe** — submit a repair with photos, urgency, availability and budget | **描述** — 提交维修需求（含照片、紧急程度、可上门时间与预算） |
| 2 | **Structure** — AI normalizes summary, vendor type, search terms, gaps and risk flags | **结构化** — AI 归纳摘要、商家类型、检索词、缺失信息与风险标记 |
| 3 | **Search** — candidates from Google Places / Yelp / CSV import / mock data | **搜索** — 从合规数据源拉取商家（Google Places、Yelp、CSV 或模拟数据） |
| 4 | **Draft** — AI writes SMS/email/phone outreach drafts; you review and send manually | **草稿** — AI 生成外联草稿；你审阅、编辑后自行发送 |
| 5 | **Collect** — paste vendor replies; AI parses amounts, availability, conditions | **收集** — 粘贴商家回复；AI 解析报价、档期与条件 |
| 6 | **Compare** — transparent ranking (price 35%, availability 25%, rating 15%, distance 15%, speed 10%) | **对比** — 透明排序（价格 35%、档期 25%、评分 15%、距离 15%、响应 10%） |
| 7 | **Choose** — select a vendor and get a next-steps checklist | **选择** — 选定商家并获得后续行动清单 |

---

## 2. Why this is an AI repair quote assistant, not a marketplace · 为何是 AI 维修报价助手，而非中介平台

This distinction drives the whole design and matters for App Store review.

这一区分贯穿产品设计，也是 App Store 审核的关键。

| Principle | English | 中文 |
|-----------|---------|------|
| Vendors | Search results from data providers — we do not employ, vet, license, insure, or guarantee them | 商家仅为数据源检索结果——我们不雇佣、审核、持证背书或担保商家 |
| Payments | No in-app transactions or commissions | 不处理付款、不抽佣 |
| Contact | v1 `draft` mode: AI writes drafts only; you send from your own SMS/email apps | v1 默认草稿模式：AI 只写草稿，由你用自有渠道发送 |
| Data | Official APIs, user CSV, or fictional mock data — no scraping | 仅用官方 API、用户 CSV 或虚构模拟数据——不爬取 |
| Quotes | Estimates only: *"Quotes are estimates. Final price may vary after inspection."* | 报价仅为估算：*"报价为预估，实地勘察后价格可能变动。"* |

**Value proposition / 产品价值:** organization + AI assistance for a workflow landlords already do manually — not intermediation.

为房东**本就手动完成的流程**提供组织化与 AI 辅助——而非平台撮合。

---

## 3. Architecture · 架构

```
repairquote-ai/
├── apps/
│   ├── mobile/          # Expo (React Native + TypeScript + Expo Router)
│   │   └── src/
│   │       ├── app/     # file-based routes (tabs, auth, request flow, settings)
│   │       ├── api/     # ApiClient + RealApiClient + MockApiClient
│   │       ├── components/
│   │       └── stores/  # zustand auth store
│   ├── api/             # Fastify + Prisma + Zod (Node 20)
│   │   ├── prisma/      # schema.prisma (SQLite) + schema.postgres.prisma
│   │   └── src/
│   │       ├── routes/  # auth, properties, repair-requests, photos, ai, ...
│   │       └── services/ # llm/, vendors/, sms/ + state machine
│   └── admin/           # Vite + React + Ant Design (internal console)
├── packages/
│   └── shared/          # types, Zod schemas, deterministic AI fallback
├── docker-compose.yml
└── .env.example
```

**Monorepo layout / 单体仓库结构:** mobile app · API backend · admin console · shared package.

**Key design decisions / 关键设计:**

| Topic | English | 中文 |
|-------|---------|------|
| AI fallback | Shared deterministic engine (`aiFallback.ts`) — backend mock, LLM validation fallback, mobile offline mock; never crashes on bad AI output | 共享确定性引擎：后端 Mock、LLM 校验失败回退、移动端离线 Mock；畸形 AI 输出不导致崩溃 |
| Providers | `LLMProvider`, `VendorProvider`, `SmsProvider` abstractions; auto-select mock when keys absent | 提供商抽象；无 API Key 时自动切换 Mock |
| State machine | `draft → submitted → structured → vendors_found → outreach_drafted → outreach_in_progress → replies_received → quotes_ranked → vendor_selected → closed` (+ `cancelled`) | 维修单状态机；非法流转服务端拒绝 |
| Audit log | Append-only log for transitions, AI actions, consent changes, blocked outreach | 仅追加审计日志，记录状态、AI 操作、同意变更与拦截外联 |

---

## 4. Mobile app screenshots · 移动端截图

| Home | New request | AI review | Vendors | Drafts | Quotes |
|------|-------------|-----------|---------|--------|--------|
| _placeholder_ | _placeholder_ | _placeholder_ | _placeholder_ | _placeholder_ | _placeholder_ |

_Add screenshots from the iOS simulator before publishing._  
_上架前请补充 iOS 模拟器截图。_

---

## 5. Local setup · 本地运行

**Prerequisites / 前置条件:** Node 20+, npm 10+, (optional) Docker Desktop, (optional) Xcode or Expo Go.

```bash
git clone https://github.com/chenchen-stack/repairquote-ai.git
cd repairquote-ai

# 1. Install workspace deps (shared, api, admin)
npm install

# 2. Install mobile deps (separate tree for React Native)
cd apps/mobile && npm install && cd ../..

# 3. Backend setup (SQLite — zero config)
cd apps/api
copy ..\..\.env.example .env        # macOS/Linux: cp ../../.env.example .env
npm run db:push                      # create dev.db
npm run seed                         # demo user + data
npm run dev                          # http://localhost:4000
```

**Separate terminals / 另开终端:**

```bash
# Admin console → http://localhost:5173
npm run admin:dev

# Mobile — mock mode needs NO backend
cd apps/mobile && npm run start
# press "i" for iOS simulator, or scan QR in Expo Go
```

### Docker (Postgres + API)

```bash
docker compose up
# API :4000, Postgres :5432, auto-migrated and seeded
```

### Tests · 测试

```bash
npm run api:test   # 26 tests: auth, CRUD, AI mock flow, outreach, ranking, deletion
```

---

## 6. Environment variables · 环境变量

All secrets live **only** in `apps/api/.env`. The mobile bundle never contains API keys.

所有密钥**仅**存放在 `apps/api/.env`；移动端不包含第三方密钥。

### Backend · 后端

| Variable | Default | English | 中文 |
|----------|---------|---------|------|
| `DATABASE_URL` | `file:./dev.db` | SQLite demo; Postgres for prod | 演示用 SQLite；生产用 Postgres |
| `JWT_SECRET` | dev placeholder | **Change in production** | **生产环境务必更换** |
| `OPENAI_API_KEY` | _(empty)_ | Empty → MockLLMProvider | 为空则使用 Mock LLM |
| `OPENAI_BASE_URL` / `OPENAI_MODEL` | OpenAI defaults | Any OpenAI-compatible endpoint | 兼容 OpenAI 协议的任意端点 |
| `VENDOR_PROVIDER` | `mock` | `mock` \| `google` \| `yelp` \| `csv` | 商家数据源 |
| `GOOGLE_PLACES_API_KEY` | _(empty)_ | Backend-only | 仅后端 |
| `YELP_API_KEY` | _(empty)_ | Backend-only | 仅后端 |
| `OUTREACH_MODE` | `draft` | `draft` \| `manual` \| `live` | 外联模式 |
| `ENABLE_LIVE_OUTREACH` | `false` | Hard switch for live sending | 实发外联总开关 |
| `A2P_REGISTRATION_CONFIGURED` | `false` | Blocks live SMS until 10DLC registered | 未注册 10DLC 则拦截短信实发 |

### Mobile · 移动端 (`EXPO_PUBLIC_*` — not secret)

| Variable | Default | English | 中文 |
|----------|---------|---------|------|
| `EXPO_PUBLIC_API_MODE` | `mock` | `mock` = offline; `real` = use API | `mock` 完全离线；`real` 连接 API |
| `EXPO_PUBLIC_API_URL` | `http://localhost:4000` | API base URL in real mode | 真实模式下的 API 地址 |

---

## 7. Mock mode · 模拟模式

Everything works with **zero keys and zero servers**.

**无需任何 API Key 与服务器**即可完整体验。

**Mobile / 移动端:** `EXPO_PUBLIC_API_MODE=mock` runs the full flow in-memory — auth, properties, requests, AI structuring, 24 fictional US vendors, outreach drafts, reply parsing and ranking. Demo credentials are pre-filled.

**Backend / 后端:** no `OPENAI_API_KEY` → `MockLLMProvider`; `VENDOR_PROVIDER=mock` → fictional dataset labeled "Demo data" in UI.

---

## 8. Real provider mode · 真实服务模式

1. **Backend:** set `OPENAI_API_KEY` and/or `VENDOR_PROVIDER=google|yelp|csv` with keys.  
   **后端：** 配置 LLM 与商家数据源 Key。
2. **Mobile:** set `EXPO_PUBLIC_API_MODE=real` and `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`, restart with `npx expo start -c`.  
   **移动端：** 切换真实模式并重启 Expo。
3. All third-party calls are **server-side**. Invalid LLM JSON silently falls back to the deterministic engine.  
   第三方调用**全部在后端**；LLM 输出无效时静默回退确定性引擎。

---

## 9. Google Places setup · Google Places 配置

1. Google Cloud project → enable **Places API (New)**.  
   创建 GCP 项目并启用 **Places API (New)**。
2. Create API key; restrict to Places API and server IPs.  
   创建 Key 并限制 API 与服务器 IP。
3. Set `GOOGLE_PLACES_API_KEY` and `VENDOR_PROVIDER=google` in `apps/api/.env`.

**Compliance / 合规:** field mask for minimal fields; normalized storage only; 503/429/502 error handling.

**合规要点：** 字段掩码最小化抓取；仅存储规范化结果；完整错误处理。

---

## 10. Yelp Fusion setup · Yelp Fusion 配置

1. Create an app at <https://docs.developer.yelp.com> for an API key.  
   在 Yelp 开发者平台创建应用获取 Key。
2. Set `YELP_API_KEY` and `VENDOR_PROVIDER=yelp` in `apps/api/.env`.

Same compliance approach: minimal fields, no raw storage, source badge in UI.

与 Google 相同：最小字段、不存原始响应、UI 标注数据来源。

---

## 11. Outreach compliance · 外联合规

The most sensitive area of the product.  
本产品最敏感的能力域。

**Modes (`OUTREACH_MODE`):**

| Mode | English | 中文 |
|------|---------|------|
| `draft` *(default)* | AI generates drafts only; nothing leaves the system | AI 仅生成草稿；系统不发出任何消息 |
| `manual` | User copies drafts, sends externally, marks sent, pastes replies | 用户复制草稿自行发送，再回填回复 |
| `live` | System sends — **disabled in v1**, gated by multiple guards | 系统代发——**v1 禁用**，多重门禁 |

```text
live send allowed ⇔
      OUTREACH_MODE == "live"
  AND ENABLE_LIVE_OUTREACH == true
  AND vendor.consent_status == "opted_in"
  AND (channel != sms OR A2P_REGISTRATION_CONFIGURED == true)
```

**US SMS (A2P 10DLC / TCPA) before live SMS / 短信实发前要求:**

- Register 10DLC brand & campaign · 注册 10DLC 品牌与活动
- Log vendor opt-in consent · 记录商家 opt-in 同意
- Honor `STOP` / `HELP` · 支持退订与帮助关键词
- No marketing via transactional campaigns · 事务性通道不发营销内容

**Draft rules / 草稿规则:** homeowner tone; no full street address until vendor selected; always request quote + availability.

**草稿规则：** 真实业主语气；选定商家前不暴露完整街道地址；始终询问报价与档期。

---

## 12. App Store checklist · App Store 上架清单

| Item | Status | 中文说明 |
|------|--------|----------|
| Real native workflow (not WebView shell) | ✅ | 原生完整流程，非 WebView 壳 |
| Privacy Policy in-app + public URL | ✅ | 应用内隐私政策 + 公开 URL |
| Terms of Service in-app | ✅ | 应用内服务条款 |
| In-app account deletion | ✅ | 应用内账号删除 |
| Camera / photo / location permission strings | ✅ | 相机、相册、定位权限文案 |
| Location never required | ✅ | 定位非必填，可手输地址 |
| No admin console in binary | ✅ | 管理后台不打包进 App |
| No marketplace claims | ✅ | 文案不含中介/担保表述 |
| No automatic SMS (draft default) | ✅ | 默认草稿模式，不自动发短信 |
| Estimate disclaimers | ✅ | 报价估算免责声明 |
| Test credentials for App Review | ⬜ | 审核测试账号 |
| Stable production API in `eas.json` | ⬜ | 生产 API 端点 |
| Crash-free flow on physical device | ⬜ | 真机稳定流程验证 |
| App icon + splash assets | ⬜ | 图标与启动图 |

### App Store metadata draft · 上架文案草案

| Field | English | 中文 |
|-------|---------|------|
| Name | RepairQuote AI | RepairQuote AI |
| Subtitle | AI repair quote assistant | AI 维修报价助手 |
| Description | Helps landlords organize repair requests, search providers, draft outreach, record replies, and compare estimates. | 帮助房东组织维修需求、搜索服务商、准备外联、记录回复并对比报价。 |
| Disclaimer | Quotes are estimates; no guarantee on availability, workmanship, licensing, or final pricing. | 报价为估算；不保证档期、施工质量、资质或最终价格。 |
| Keywords | repair, landlord, handyman, home maintenance, quote, property | 维修、房东、杂工、房屋维护、报价、房产 |

---

## 13. Privacy checklist · 隐私清单

| Item | Status | 中文 |
|------|--------|------|
| bcrypt passwords; JWT in iOS Keychain | ✅ | 密码 bcrypt；JWT 存 Keychain |
| API keys server-side only | ✅ | 密钥仅服务端 |
| Drafts hide full property address | ✅ | 草稿不暴露完整地址 |
| Contact shared only with chosen vendors | ✅ | 联系方式仅分享给选定商家 |
| Data export (`GET /me/export`) | ✅ | 数据导出 |
| Account deletion + audit anonymization | ✅ | 删除账号 + 审计匿名化 |
| Minimal vendor data retention | ✅ | 最小化商家数据留存 |
| iOS privacy manifest | ✅ | iOS 隐私清单 |
| No analytics SDKs in v1 | ✅ | v1 无追踪 SDK |
| Real support email | ⬜ | 真实客服邮箱 |
| Legal review of Privacy / ToS | ⬜ | 隐私政策与条款法务审阅 |

---

## 14. Account deletion · 账号删除

Implemented end-to-end (App Store requirement).  
已端到端实现（App Store 要求）。

1. Settings → Delete Account explains what is removed.  
   设置 → 删除账号，说明将删除的数据。
2. User must type `DELETE` to confirm.  
   须输入 `DELETE` 确认。
3. `DELETE /me` removes user data; email/name anonymized.  
   删除用户数据并匿名化邮箱与姓名。
4. Audit logs retained but detached and anonymized.  
   审计日志保留但脱钩并匿名化。
5. JWT immediately invalidated.  
   JWT 立即失效。

---

## 15. Roadmap · 路线图

| Version | English | 中文 |
|---------|---------|------|
| **v1.1** | Dark mode, push notifications, Apple Sign In, password-reset emails | 深色模式、推送提醒、Apple 登录、找回密码邮件 |
| **v1.2** | Vendor opt-in portal, voice input, photo analysis | 商家同意门户、语音输入、照片分析 |
| **v2** | Live outreach (10DLC, STOP/HELP), vendor portal, multi-tenant teams | 合规实发外联、商家门户、多租户团队 |
| **Maybe** | Payments for physical repair services (not IAP; legal review first) | 实体维修付款（非 IAP；需法务评估） |

---

## 16. License · 许可证

MIT — see [LICENSE](./LICENSE).

MIT 许可证 — 详见 [LICENSE](./LICENSE)。
