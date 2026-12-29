---
title: "Hello, lumidouce.net"
subtitle: "A Quiet Luminous Beginning"
date: 2026-12-29
category: "Journal"
tags: ["开站", "Astro", "博客"]
summary: "lumidouce.net 正式落成：用纯 Markdown、柔粉艺术字与丝滑过渡搭起的个人自留地。"
featured: true
readingTime: "2 min"
palette: ["#fbf7fa", "#f294be", "#e0528f"]
---

欢迎来到 **lumidouce.net**。

域名买下之后一直零零散散挂着一些小工具，如今终于把主站认真搭了起来——做成一处安静、轻盈、能长期写字和收纳作品的个人角落。

> 写下来的东西未必宏大，但每次回头翻看，都是某个夜晚真实存在过的光。

## 这里会放些什么

- **手记（Essays）**：偏完整的技术记录、折腾复盘、工具工作流与视觉随想。
- **说说（Notes）**：不必写成千字长文的日常碎片、灵光一闪与随手摘录。
- **项目（Works）**：公开的开源工具、实验作品与值得分享的个人站点入口。

## 写作与发布方式

整站使用 **Astro + Tailwind CSS** 构建，所有内容都是本地纯文本 Markdown：

```text
src/content/
├── posts/      # 长文手记
├── moments/    # 页边说说
└── projects/   # 项目导航清单
```

平时在本地编辑器、Obsidian 或内置写作台写完，推送到 GitHub 后由 **Cloudflare Workers** 自动构建发布；评论区依托 GitHub Discussions 由 **Giscus** 驱动，点击右上角 **晨星 / 星穹** 即可切换阅读光影。

> [!TIP] 阅读小彩蛋
> 按下 `Ctrl / ⌘ + K` 可以全文检索；右下角「✦ 留声」藏着星夜八音盒；文章也支持剧透黑幕：||愿你在星光下灵感不断 ✦||。

::github{repo="Lumid0uce/lumidouce-blog" desc="lumidouce.net 主站源码仓库 · Astro 5 + Tailwind CSS + Cloudflare Workers"}

祝阅读愉快，也祝这里一直有光。
