import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const MOMENTS_DIR = path.join(ROOT, 'src/content/moments');
const UPLOADS_DIR = path.join(ROOT, 'public/images/uploads');
const WRITER_HTML = path.join(ROOT, 'scripts/writer/index.html');

const ALLOWED_MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 16 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function safeResolve(baseDir, fileName) {
  const clean = path.basename(String(fileName || '').trim());
  if (!clean || !clean.endsWith('.md')) return null;
  const full = path.resolve(baseDir, clean);
  if (!full.startsWith(path.resolve(baseDir) + path.sep)) return null;
  return full;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const lines = match[1].split(/\r?\n/);
  const meta = {};
  for (const line of lines) {
    const m = line.match(/^([A-Za-z0-9_]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      meta[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    } else if (val === 'true' || val === 'false') {
      meta[key] = val === 'true';
    } else if (val.length >= 2 && val.startsWith('"') && val.endsWith('"')) {
      // Mirror yamlStr(): undo \\ and \" so load -> save round-trips don't double the escapes.
      meta[key] = val.slice(1, -1).replace(/\\([\\"])/g, '$1');
    } else {
      meta[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body: match[2] };
}

function yamlStr(val) {
  return `"${String(val ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function estimateReadingTime(body) {
  const clean = String(body || '').replace(/\s+/g, '');
  const mins = Math.max(1, Math.ceil(clean.length / 360));
  return `${mins} min`;
}

function sanitizeSlug(raw, fallback) {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/\.md$/i, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

function formatLocalDate(withTime) {
  // Site content is authored in Beijing time; use it regardless of the machine's zone so the
  // hard-coded +08:00 offset below is truthful.
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  if (!withTime) return day;
  return `${day}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00+08:00`;
}

// Front-matter keys the writer UI does not edit. When re-saving an existing file they must be
// carried over verbatim, otherwise editing a post silently drops them.
function readPreservedLines(target, keys) {
  if (!fs.existsSync(target)) return {};
  const raw = fs.readFileSync(target, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const found = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_]+)\s*:/);
    if (m && keys.includes(m[1])) found[m[1]] = line;
  }
  return found;
}

function listDir(dir, kind) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((file) => {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      return {
        kind,
        file,
        slug: file.replace(/\.md$/, ''),
        title: kind === 'post' ? meta.title || file : body.trim().slice(0, 32) || file,
        date: String(meta.date || ''),
        draft: Boolean(meta.draft),
        tag: String(meta.tag || meta.category || ''),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function localWriterPlugin() {
  return {
    name: 'lumidouce-local-writer',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlObj = new URL(req.url || '/', 'http://localhost');
        const pathname = urlObj.pathname;

        // Serve dev-only Writing Studio UI at /write
        if ((pathname === '/write' || pathname === '/write/') && req.method === 'GET') {
          try {
            const rawHtml = fs.readFileSync(WRITER_HTML, 'utf8');
            const transformed = await server.transformIndexHtml(pathname, rawHtml);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(transformed);
          } catch (err) {
            next(err);
          }
          return;
        }

        // List existing posts & moments
        if (pathname === '/__writer/api/list' && req.method === 'GET') {
          return sendJson(res, 200, {
            posts: listDir(POSTS_DIR, 'post'),
            moments: listDir(MOMENTS_DIR, 'moment'),
          });
        }

        // Read single post or moment
        if (pathname === '/__writer/api/read' && req.method === 'GET') {
          const kind = urlObj.searchParams.get('kind');
          const file = urlObj.searchParams.get('file');
          const base = kind === 'moment' ? MOMENTS_DIR : POSTS_DIR;
          const target = safeResolve(base, file);
          if (!target || !fs.existsSync(target)) {
            return sendJson(res, 404, { ok: false, error: '找不到该文件' });
          }
          const raw = fs.readFileSync(target, 'utf8');
          const { meta, body } = parseFrontmatter(raw);
          return sendJson(res, 200, {
            ok: true,
            kind,
            file: path.basename(target),
            slug: path.basename(target, '.md'),
            meta,
            body,
          });
        }

        // Save post or moment
        if (pathname === '/__writer/api/save' && req.method === 'POST') {
          try {
            const payload = await readJsonBody(req);
            const kind = payload.kind === 'moment' ? 'moment' : 'post';
            const body = String(payload.body || '').trim() + '\n';

            if (kind === 'post') {
              const title = String(payload.title || '').trim() || '未命名手记';
              const subtitle = String(payload.subtitle || '').trim() || 'Starlight Note';
              const date = String(payload.date || '').trim() || formatLocalDate(false);
              const category = String(payload.category || '').trim() || '随笔';
              const summary =
                String(payload.summary || '').trim() ||
                body.replace(/[#>*`$\-\[\]()]/g, '').trim().slice(0, 72);
              const tags = Array.isArray(payload.tags)
                ? payload.tags.map((t) => String(t).trim()).filter(Boolean)
                : String(payload.tags || '')
                    .split(/[,，\s]+/)
                    .map((t) => t.trim())
                    .filter(Boolean);
              const featured = Boolean(payload.featured);
              const draft = Boolean(payload.draft);
              const series = String(payload.series || '').trim();
              const seriesOrder = Number(payload.seriesOrder);
              const readingTime = String(payload.readingTime || '').trim() || estimateReadingTime(body);
              const slug = sanitizeSlug(payload.slug || title, `${date}-note`);
              const fileName = `${slug}.md`;
              const target = safeResolve(POSTS_DIR, fileName);
              if (!target) return sendJson(res, 400, { ok: false, error: '文件名不合法' });

              fs.mkdirSync(POSTS_DIR, { recursive: true });
              const kept = readPreservedLines(target, ['updated', 'palette', 'seriesOrder', 'readingTime']);
              const orderLine =
                !Number.isNaN(seriesOrder) && seriesOrder > 0
                  ? `\nseriesOrder: ${seriesOrder}`
                  : kept.seriesOrder
                    ? `\n${kept.seriesOrder}`
                    : '';
              const seriesLines = series ? `\nseries: ${yamlStr(series)}${orderLine}` : '';
              const extraLines = ['updated', 'palette'].map((k) => (kept[k] ? `\n${kept[k]}` : '')).join('');
              // The UI has no readingTime field. Keep a hand-set value, but an auto-estimated one
              // (== estimate of the previous body) must follow the edited body, not go stale.
              let readingTimeLine = `readingTime: ${yamlStr(readingTime)}`;
              if (!String(payload.readingTime || '').trim() && kept.readingTime && fs.existsSync(target)) {
                const old = parseFrontmatter(fs.readFileSync(target, 'utf8'));
                if (String(old.meta.readingTime || '') !== estimateReadingTime(old.body)) {
                  readingTimeLine = kept.readingTime;
                }
              }
              const md = `---
title: ${yamlStr(title)}
subtitle: ${yamlStr(subtitle)}
date: ${date}
category: ${yamlStr(category)}
tags: [${tags.map(yamlStr).join(', ')}]
summary: ${yamlStr(summary)}${seriesLines}
featured: ${featured}
draft: ${draft}
${readingTimeLine}${extraLines}
---

${body}`;
              fs.writeFileSync(target, md, 'utf8');
              return sendJson(res, 200, {
                ok: true,
                kind: 'post',
                file: fileName,
                slug,
                relativePath: `src/content/posts/${fileName}`,
                previewUrl: draft ? '/posts' : `/posts/${slug}`,
              });
            } else {
              const nowFull = formatLocalDate(true);
              const tag = String(payload.tag || '').trim() || '日常';
              const mood = String(payload.mood || '').trim();
              const defaultSlug = nowFull.slice(0, 16).replace(/[T:]/g, '-');
              const slug = sanitizeSlug(payload.slug, defaultSlug);
              const fileName = `${slug}.md`;
              const target = safeResolve(MOMENTS_DIR, fileName);
              if (!target) return sendJson(res, 400, { ok: false, error: '文件名不合法' });
              // Re-saving an existing moment must keep its original timestamp (the UI has no date field).
              const keptDate = readPreservedLines(target, ['date']).date;
              const date = String(payload.date || '').trim() || (keptDate ? keptDate.replace(/^date\s*:\s*/, '').trim() : nowFull);

              fs.mkdirSync(MOMENTS_DIR, { recursive: true });
              const moodLine = mood ? `\nmood: ${yamlStr(mood)}` : '';
              const md = `---
date: ${date}
tag: ${yamlStr(tag)}${moodLine}
---

${body}`;
              fs.writeFileSync(target, md, 'utf8');
              return sendJson(res, 200, {
                ok: true,
                kind: 'moment',
                file: fileName,
                slug,
                relativePath: `src/content/moments/${fileName}`,
                previewUrl: '/moments',
              });
            }
          } catch (err) {
            return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : '保存失败' });
          }
        }

        // Upload pasted or dropped image to public/images/uploads/
        if (pathname === '/__writer/api/upload' && req.method === 'POST') {
          try {
            const payload = await readJsonBody(req);
            const dataUrl = String(payload.dataUrl || '');
            const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
            if (!m) return sendJson(res, 400, { ok: false, error: '不支持的图片格式' });
            const mime = m[1].toLowerCase();
            const ext = ALLOWED_MIME[mime];
            if (!ext) return sendJson(res, 400, { ok: false, error: `不支持的图片类型: ${mime}` });

            const buf = Buffer.from(m[2], 'base64');
            const stamp = formatLocalDate(false).replace(/-/g, '');
            const hash = crypto.randomBytes(4).toString('hex');
            const name = `${stamp}-${hash}.${ext}`;
            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
            fs.writeFileSync(path.join(UPLOADS_DIR, name), buf);
            return sendJson(res, 200, {
              ok: true,
              url: `/images/uploads/${name}`,
              markdown: `![配图](/images/uploads/${name})`,
            });
          } catch (err) {
            return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : '上传失败' });
          }
        }

        next();
      });
    },
  };
}
