# AGENTS.md · 黄金销售管理端（gold_admin）

只记录长期约束，命令与页面细节以代码为准。

## 1. 发布与验收（硬规则）

- 固定资源 ID `1796874496632132318`，固定入口 `https://gicp.fun/s/k77p10/`（别名 `https://k77p10.gicp.fun`），不得更换域名、不得新建资源。
- 发布只用原地更新：

  ```bash
  cd /workspace/gold_admin
  npm run build
  cd dist && rm -f /tmp/dist.zip && zip -qr /tmp/dist.zip .
  hsk-cli file-hosting update /tmp/dist.zip --resource-id 1796874496632132318 --yes --entry-file index.html --format json
  ```

- **禁止 `--reuse`**：它的语义是“复用最近一次资源，不存在则新建”，会新建资源并换掉短链。
- 验证顺序固定：构建 → 上传更新原资源 → 公网核验入口 JS 与本地 `dist/index.html` 一致 → 浏览器只在公网地址验证 → 全部通过后回写 `.trae/hsk-publish/state.json` 的 `distHash` / `updatedAt`。
- 不以本地 `npm run dev` / `npm run preview` 作为页面验收依据；本地只做构建与静态检查。
- 公网有 CDN 缓存，核验与截图带递增参数：`https://gicp.fun/s/k77p10/?cb=<时间戳>`。
- 发布状态文件：`.trae/hsk-publish/state.json`；凭据只存 `~/.hsk/api_key.json`，禁止写进仓库或提交 Git。

## 2. 环境自愈

- 缺依赖：`npm install --no-audit --no-fund`。
- 缺 `hsk-cli`：`npm install -g @aweray/hsk-cli`；`doctor` 报 binary fail 时，用 `curl -sL "https://dw.oray.com/onion/cli/<versions.json 中的 linux-amd64 文件名>" -o ~/.hsk/bin/<同名文件>` 并 `chmod +x`。

## 3. 发布前内容审查

- 扫描产物中的密钥、内网地址、真实手机号与身份证，命中真实数据即按敏感内容处理。
- 仅含演示 mock 数据（如 `13800138000`、`440300...` 占位证件）可按非敏感发布，但必须在汇报中说明。

## 4. 页面与交互

- 一个独立全屏页面独立一个路由，不复用同一路由。
- 不改动与当前需求无关的页面、菜单和数据。
