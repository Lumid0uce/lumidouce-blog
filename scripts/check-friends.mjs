#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FRIENDS_DIR = path.join(ROOT, 'src/content/friends');
const args = new Set(process.argv.slice(2));
const outputJson = args.has('--json');
const failOnError = args.has('--fail-on-error');

async function probeUrl(url) {
  for (const method of ['HEAD', 'GET']) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, {
        method,
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'LumidouceFriendsChecker/1.0 (+https://lumidouce.net)',
        },
      });
      clearTimeout(timer);
      // We only need the status line: release the connection instead of leaving the body unread.
      try { await res.body?.cancel(); } catch {}
      if (res.status < 400) {
        return { ok: true, status: res.status };
      }
      // Many servers answer HEAD with 4xx/5xx while serving GET fine, so always confirm with GET.
      if (method === 'HEAD') {
        continue;
      }
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    } catch (err) {
      clearTimeout(timer);
      if (method === 'HEAD') continue;
      return {
        ok: false,
        status: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
  return { ok: false, status: 0, error: '请求失败' };
}

async function main() {
  if (!fs.existsSync(FRIENDS_DIR)) {
    console.log(outputJson ? JSON.stringify({ checked: 0, failed: [] }) : '未找到友链目录');
    return;
  }

  const files = fs.readdirSync(FRIENDS_DIR).filter((f) => f.endsWith('.json')).sort();
  const results = [];

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(FRIENDS_DIR, file), 'utf8'));
    let res = await probeUrl(data.url);
    if (!res.ok) {
      // One polite retry
      res = await probeUrl(data.url);
    }
    results.push({
      file,
      name: data.name || file,
      domain: data.domain || data.url,
      url: data.url,
      ok: res.ok,
      status: res.status,
      error: res.error || '',
    });
  }

  const failed = results.filter((r) => !r.ok);

  if (outputJson) {
    console.log(JSON.stringify({ checked: results.length, failed, results }, null, 2));
  } else {
    console.log(`友链巡检完成：共检查 ${results.length} 个站点，异常 ${failed.length} 个\n`);
    for (const r of results) {
      console.log(`${r.ok ? '[正常]' : '[异常]'} ${r.name} (${r.url}) — ${r.ok ? `HTTP ${r.status}` : r.error}`);
    }
  }

  if (failOnError && failed.length > 0) {
    process.exit(1);
  }
}

void main();
