# Lumidouce — 柔灯手记 (`lumidouce.net`)

基于 Astro 5 + Tailwind CSS v4 构建的个人博客，托管于 GitHub 并通过 Cloudflare Workers 自动部署。

## 日常写作与常用命令

```bash
pnpm dev                     # 本地启动预览（http://localhost:4321）
pnpm write                   # 启动并直接打开本地专属写作台（http://localhost:4321/write）
pnpm new:post "文章标题"      # 快速生成一篇带 frontmatter 的手记
pnpm new:moment "日常"        # 快速生成一条说说
pnpm new:friend "朋友站点"    # 快速生成一张星光邮票友链配置
pnpm new:media "作品名称"     # 快速生成一条星光书影（追番/游戏/阅读/音乐）记录
pnpm check:friends           # 手动检测所有友链连通性
pnpm check && pnpm build     # 类型校验、静态构建（含 Satori 动态封面图）与 Pagefind 全文索引
```

> 本地写作台 `/write` 仅在开发模式存在，支持 Markdown + KaTeX 公式 + 提示框 + 剧透遮罩实时预览、Ctrl+V 粘贴截图自动存入 `public/images/uploads/`，执行 `pnpm build` 打包上线时会自动剔除。

## Markdown 进阶语法

- **KaTeX 数学公式**：行内 `$e^{i\pi}+1=0$` 或独立块 `$$...$$`。
- **提示框（Callout）**：`> [!NOTE]` / `> [!TIP]` / `> [!IMPORTANT]` / `> [!WARNING]` / `> [!CAUTION]`，支持自定义标题。
- **剧透遮罩（Spoiler）**：用双竖线包裹 `||剧透内容||`，悬停或点击即可揭开。
- **仓库与书签卡片**：独立段落写 `::github{repo="owner/repo" desc="简介"}` 或 `::card{title="标题" url="https://..." desc="简介" portal="true"}`。
- **文章合集（Series）**：在文章 frontmatter 中填写 `series: "系列名"` 与 `seriesOrder: 1`，自动生成章节目录与连载导航。

## 自定义与自动化扩展

- **每篇专属 OG 封面图**：构建时由 Satori + Resvg 自动为每篇文章生成 `/og/<id>.png`。
- **星光书影（`/collection`）**：支持 `src/content/collection/*.json` 手动维护，也可在环境变量中设置 `BANGUMI_USERNAME` 在构建期自动同步 Bangumi（番组计划）公开收藏。
- **星夜留声歌单**：将 `.mp3` / `.ogg` 放进 `public/audio/` 并在 `public/audio/playlist.json` 登记即可加入歌单；未配置时播放内置柔和星夜八音盒。
- **星光来信 & 友链自动巡检**：在 `src/content/friends/*.json` 中补充 `rss` 字段即可在 `/about` 聚合友链近期更新；GitHub Action（`.github/workflows/check-friends.yml`）每周一自动巡检友链可用性，异常时自动提 Issue 提醒。
- **Cloudflare Web Analytics**：在 Cloudflare 控制台一键开启，或在 Workers 环境变量中配置 `PUBLIC_CF_ANALYTICS_TOKEN`。
