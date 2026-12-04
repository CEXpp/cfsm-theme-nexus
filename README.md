# NEXUS // Orbital Telemetry HUD — CF-Server-Monitor 未来科技感主题

![NEXUS Preview](./docs/preview.svg)

专为 [CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor/) 打造的全息星舰指挥舱风格第三方主题（Vue 3 + Vite Hash SPA），严格遵循官方 D1 零冗余消耗铁律、三态探测语义与四象限鉴权规范。

- **源码分支**：`main`
- **构建产物分支（直接用于后台加载或 GitHub Pages）**：`dist`（根目录仅含 `index.html` 与 `assets/`）

---

## 快速使用

### 方式一：在 CF-Server-Monitor 管理后台直接应用本主题（推荐）

在 CF-Server-Monitor 管理后台 **「外观设置 → 自定义主题地址」** 填入本仓库 `dist` 分支的提交地址：

```text
https://github.com/CEXpp/cfsm-theme-nexus/tree/<dist分支最新commit的SHA>
```

（可在 GitHub 仓库切换到 `dist` 分支查看最新 commit SHA，Worker 会自动反代并长期缓存 `index.html` 与 `assets/`。）

### 方式二：GitHub Pages 纯静态跨域部署

1. **开启 Actions 写权限**：进入仓库 **Settings → Actions → General → Workflow permissions**，选择 **Read and write permissions**（`contents: write`）。
2. **配置仓库 Secrets**（**Settings → Secrets and variables → Actions → New repository secret**，切勿把 Worker 地址写进仓库文件）：
   - `API_BASE`（必填）：后端 Worker 地址，多站用英文逗号分隔，如 `https://status.example.com`
   - `TITLE`（选填）：静态页面标题
   - `BACKGROUND_IMAGE`（选填）：静态页面背景图 HTTPS 地址
   - `CSP_API` / `CSP_STATIC`（选填）：额外允许的 API / 静态资源域名
3. **开启 GitHub Pages**：进入仓库 **Settings → Pages**，选择 **Deploy from a branch**，分支选 `dist`（`/ (root)`）。
4. **配置每个源站 Worker 跨域白名单**：在每个 Cloudflare Worker 环境变量中添加 `CORS_ALLOWED_ORIGINS`（纯 origin、英文逗号分隔）：
   ```text
   https://cexpp.github.io
   ```

---

## 核心特性

- **三种实时舰队视图**：全息装甲卡（Holo Armor）、同心星环核心卡（Orbital Ring）、高密度战术矩阵表（Tactical Matrix）。
- **5 套霓虹主能量光谱 + 深浅色双模式**：完整响应 `/api/config` 的 `preferred_theme`、`default_language`、`site_title`，支持调节面板玻璃不透明度以透出后台自定义壁纸，并通过 `POST /api/theme_options` 云端持久化主题配置。
- **严格遵守 D1 消耗铁律**：
  - `/api/config`、`/api/servers` 全程仅首次载入查 1 次，零 `setInterval` 轮询。
  - 首页 WebSocket 采样进入非响应式内存池，最多每秒 1 次批量合并更新；数字等宽 `tabular-nums` 零跳动。
  - 首页快览抽屉复用 `subscribe=all` 连接；独立详情页 `/#/server/:id` 严格使用 `subscribe=<id>` 与单次 `/api/history/all?id=&hours=0.167` 多维曲线复用。
  - 完整处理 `visibilitychange` 后台断开止损、指数退避重连、`frontend_ws_timeout_minutes` 到时询问与 `ping/loss` 的 `false / null / 0` 三态显示。

---

## 本地开发与构建

```bash
npm install
npm run dev
npm run build
```
