#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [kind, ...rest] = process.argv.slice(2);
const rawArg = rest.join(' ').trim();

const pad = (n) => String(n).padStart(2, '0');
// The site is authored in Beijing time (+08:00); derive the calendar fields from that zone
// instead of the machine's local zone so the written offset always matches the written time.
const shifted = new Date(Date.now() + 8 * 60 * 60 * 1000);
const y = shifted.getUTCFullYear();
const mo = pad(shifted.getUTCMonth() + 1);
const d = pad(shifted.getUTCDate());
const h = pad(shifted.getUTCHours());
const mi = pad(shifted.getUTCMinutes());
const dateOnly = `${y}-${mo}-${d}`;
const dateTimeIso = `${y}-${mo}-${d}T${h}:${mi}:00+08:00`;

function toSlug(input, fallback) {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || fallback;
}

function yamlQuote(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function nextOrder(dir) {
  let max = 0;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    try {
      const n = Number(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).order);
      if (Number.isFinite(n) && n > max) max = n;
    } catch {}
  }
  return max + 1;
}

function ensureUniquePath(dir, baseName, ext) {
  fs.mkdirSync(dir, { recursive: true });
  let candidate = path.join(dir, `${baseName}${ext}`);
  let idx = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${baseName}-${idx}${ext}`);
    idx += 1;
  }
  return candidate;
}

if (kind === 'post') {
  const title = rawArg || '未命名手记';
  const slug = toSlug(title, `${dateOnly}-note`);
  const target = ensureUniquePath(path.join(root, 'src/content/posts'), slug, '.md');
  const content = `---
title: ${yamlQuote(title)}
subtitle: "Starlight Note"
date: ${dateOnly}
category: "随笔"
tags: ["手记"]
summary: "在这里写一句简短摘要，展示在文章列表与分享卡片里。"
featured: false
draft: false
readingTime: "3 min"
---

在这里开始写你的正文。支持标准 Markdown、代码块高亮与 KaTeX 数学公式（例如行内 $e^{i\\pi} + 1 = 0$ 或独立公式块）。
`;
  fs.writeFileSync(target, content, 'utf8');
  console.log(`已创建手记: ${path.relative(root, target)}`);
} else if (kind === 'moment') {
  const tag = rawArg || '日常';
  const base = `${dateOnly}-${h}${mi}`;
  const target = ensureUniquePath(path.join(root, 'src/content/moments'), base, '.md');
  const content = `---
date: ${dateTimeIso}
tag: ${yamlQuote(tag)}
mood: "柔灯夜色"
---

随手记下此刻的想法。
`;
  fs.writeFileSync(target, content, 'utf8');
  console.log(`已创建说说: ${path.relative(root, target)}`);
} else if (kind === 'friend') {
  const name = rawArg || '新朋友的小站';
  const dir = path.join(root, 'src/content/friends');
  fs.mkdirSync(dir, { recursive: true });
  const order = nextOrder(dir);
  const slug = toSlug(name, `friend-${order}`);
  const target = ensureUniquePath(dir, `${pad(order)}-${slug}`, '.json');
  const payload = {
    order,
    name,
    role: '友链',
    domain: 'example.com',
    url: 'https://example.com',
    description: '一句话介绍这个站点。',
    portal: {
      title: name,
      domain: 'example.com',
      caption: '印在明信片左下角的寄语',
      stamp: `${y} · ${mo} · ${d}`,
      prefix: '正在准备跳转至 ',
      highlight: `${name} 的个人空间`,
    },
  };
  fs.writeFileSync(target, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`已创建友链: ${path.relative(root, target)}`);
} else if (kind === 'media') {
  const title = rawArg || '新收藏作品';
  const dir = path.join(root, 'src/content/collection');
  fs.mkdirSync(dir, { recursive: true });
  const order = nextOrder(dir);
  const slug = toSlug(title, `media-${order}`);
  const target = ensureUniquePath(dir, `${pad(order)}-${slug}`, '.json');
  const payload = {
    order,
    title,
    originalTitle: '',
    kind: 'anime',
    status: 'doing',
    rating: 5,
    year: String(y),
    tags: ['追番'],
    note: '写一句你对这部作品的短评。',
  };
  fs.writeFileSync(target, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`已创建书影条目: ${path.relative(root, target)}`);
} else {
  console.log('用法:');
  console.log('  pnpm new:post "文章标题"');
  console.log('  pnpm new:moment "标签"');
  console.log('  pnpm new:friend "站点名称"');
  console.log('  pnpm new:media "作品名称"');
  process.exit(1);
}
