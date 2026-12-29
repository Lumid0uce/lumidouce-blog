# Lumidouce — 柔灯手记 (`lumidouce.net`)

基于 Astro 5 + Tailwind CSS v4 构建的个人博客，托管于 GitHub 并通过 Cloudflare Workers 自动部署。

## 日常写作与常用命令

```bash
pnpm dev                     # 本地启动预览（http://localhost:4321）
pnpm write                   # 启动并直接打开本地专属写作台（http://localhost:4321/write）
pnpm new:post "文章标题"      # 快速生成一篇带 frontmatter 的手记
pnpm new:moment "日常"        # 快速生成一条说说
pnpm new:friend "朋友站点"    # 快速生成一张星光邮票友链配置
pnpm check && pnpm build     # 类型校验与静态构建
```

> 本地写作台 `/write` 仅在开发模式存在，支持 Markdown + KaTeX 公式实时预览、Ctrl+V 粘贴截图自动存入 `public/images/uploads/`，执行 `pnpm build` 打包上线时会自动剔除，不会暴露到生产环境。

## 自定义扩展

- **星夜留声歌单**：将喜欢的 `.mp3` / `.ogg` 放进 `public/audio/` 并在 `public/audio/playlist.json` 的 `tracks` 数组中登记即可自动加入播放列表；未配置时默认播放内置柔和星夜八音盒。
- **星光邮票友链**：在 `src/content/friends/` 下添加 `.json` 文件（或运行 `pnpm new:friend`），支持 `portal.image` 自定义封面和 `portal.countdown` 倒计时印记。
- **Cloudflare Web Analytics**：在 Cloudflare 控制台为 `lumidouce.net` 一键开启 Web Analytics，或在 Workers 环境变量中配置 `PUBLIC_CF_ANALYTICS_TOKEN` 即可零侵入统计访问数据。
- **发布上线**：提交并 `git push origin main`，Cloudflare Workers 会自动构建并部署到 `https://lumidouce.net`。
