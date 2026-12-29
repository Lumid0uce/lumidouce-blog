# Lumidouce — 柔灯手记 (`lumidouce.net`)

基于 **Astro 5 + Tailwind CSS v4** 构建的个人主页与博客：柔粉星光艺术字风格、丝滑跨页过渡与对角光扫亮暗切换、阅读夹、静态全文检索、RSS 订阅与 Giscus 评论。

## 目录结构与写作方式

所有内容均以本地纯文本存放，推到 GitHub 后由 Cloudflare Workers 自动构建上线：

```text
src/content/
├── posts/      # 长文手记（新建 .md 文件即可发布；draft: true 保持草稿）
├── moments/    # 页边说说（短动态 .md）
└── projects/   # 项目与子站导航（.json，按 order 排序）
```

### 新建一篇文章

在 `src/content/posts/` 下新建任意 `.md` 文件：

```markdown
---
title: "文章标题"
subtitle: "Optional English Subtitle"
date: 2026-12-30
category: "Notes"
tags: ["随笔", "技术"]
summary: "一句话摘要，用于首页与归档展示。"
featured: false
draft: false
readingTime: "4 min"
---

在这里写正文……
```

### 新建一条说说

在 `src/content/moments/` 下新建 `.md` 文件：

```markdown
---
date: 2026-12-30T22:00:00+08:00
tag: "日常"
mood: "安静"
---
在这里写下几句话……
```

## 本地开发

```bash
pnpm install
pnpm dev      # http://localhost:4321
pnpm check    # Astro + TypeScript 严格校验
pnpm build    # 构建静态产物至 dist/
```

## 部署到 Cloudflare Workers（绑定 `lumidouce.net`）

1. 登录拥有 `lumidouce.net` 的 [Cloudflare Dashboard](https://dash.cloudflare.com/)。
2. 进入 **Workers & Pages → Create → Import a repository**，选择 `Lumid0uce/lumidouce-blog`。
3. 构建设置保持：
   - **Production branch**: `main`
   - **Build command**: `pnpm build`
   - **Deploy command**: `npx wrangler deploy`（已内置 `wrangler.jsonc` 指向 `./dist`）
4. 首次部署完成后，进入该 Worker 的 **Settings → Domains & Routes → Add → Custom domain**，填入 `lumidouce.net`，Cloudflare 会自动配置 DNS 与 HTTPS 证书。
