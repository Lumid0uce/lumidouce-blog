import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/italiana/400.css';
import '@fontsource/noto-serif-sc/400.css';
import '@fontsource/noto-serif-sc/600.css';
import '@fontsource/noto-serif-sc/700.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import 'katex/dist/katex.min.css';
import '/src/styles/global.css';

import { marked } from 'marked';
import katex from 'katex';

const state = {
  mode: 'post',
  posts: [],
  moments: [],
  currentFile: '',
};

const $ = (id) => document.getElementById(id);

const editor = $('w-editor');
const preview = $('w-preview');
const fileList = $('w-file-list');
const fileCount = $('w-file-count');
const metrics = $('w-metrics');
const toastEl = $('w-toast');
const postFields = $('w-post-fields');
const momentFields = $('w-moment-fields');
const previewLink = $('w-preview-link');
const fileInput = $('w-file-input');

function todayStr() {
  // Site content is dated in Beijing time, whatever zone the browser is in.
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
}

function renderMarkdownWithMath(raw) {
  const blocks = [];
  // Extract block math $$...$$
  let text = String(raw || '').replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
    const idx = blocks.length;
    try {
      blocks.push(katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false }));
    } catch {
      blocks.push(`<pre>${expr}</pre>`);
    }
    return `\n@@KATEX_BLOCK_${idx}@@\n`;
  });

  // Extract inline math $...$
  text = text.replace(/(?<!\\)\$([^$\n]+?)\$/g, (_, expr) => {
    const idx = blocks.length;
    try {
      blocks.push(katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false }));
    } catch {
      blocks.push(`<code>${expr}</code>`);
    }
    return `@@KATEX_INLINE_${idx}@@`;
  });

  // Preview directives ::github{...} and ::card{...}
  text = text.replace(/^::github\{([^}]+)\}$/gm, (_, rawAttrs) => {
    const repo = (rawAttrs.match(/repo\s*=\s*"([^"]+)"/) || [])[1] || '';
    const desc = (rawAttrs.match(/desc\s*=\s*"([^"]+)"/) || [])[1] || 'GitHub 仓库卡片预览';
    if (!repo) return _;
    const idx = blocks.length;
    blocks.push(
      `<div class="lm-embed-card"><div class="lm-embed-head"><span class="lm-embed-badge"><span class="ink-gold">✦</span> GitHub 仓库</span><span>github.com</span></div><div class="lm-embed-title">${repo}</div><div class="lm-embed-desc">${desc}</div></div>`,
    );
    return `\n@@KATEX_BLOCK_${idx}@@\n`;
  });

  let html = marked.parse(text, { breaks: true, gfm: true });
  // Preview callouts > [!TIP]
  html = String(html).replace(
    /<blockquote>\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+([^<\n]*))?(?:<br\s*\/?>|\n)?([\s\S]*?)<\/blockquote>/gi,
    (_, k, title, rest) => {
      const labels = { note: '笔记', tip: '小贴士', important: '要点', warning: '提醒', caution: '注意' };
      const kind = k.toLowerCase();
      return `<aside class="lm-callout lm-callout-${kind}"><div class="lm-callout-title"><span class="lm-callout-star">✦</span><span>${(title || '').trim() || labels[kind]}</span></div><div class="lm-callout-body"><p>${rest}</div></aside>`;
    },
  );
  // Preview spoilers ||text||
  html = html.replace(/\|\|([^|\n<]+?)\|\|/g, '<span class="lm-spoiler" tabindex="0">$1</span>');
  html = html.replace(/@@KATEX_(?:BLOCK|INLINE)_(\d+)@@/g, (_, i) => blocks[Number(i)] || '');
  return html;
}

function updatePreview() {
  if (!editor || !preview) return;
  const raw = editor.value || '';
  const title = state.mode === 'post' ? ($('f-title')?.value || '').trim() : '';
  const headerHtml = title
    ? `<h1 class="font-cn-serif text-2xl sm:text-3xl font-bold ink-main mb-6 pb-4 border-b hairline">${title.replace(/</g, '&lt;')}</h1>`
    : '';

  preview.innerHTML =
    headerHtml +
    (raw.trim()
      ? renderMarkdownWithMath(raw)
      : '<p class="ink-muted text-sm">左侧输入内容后，这里会实时呈现最终的博客排版效果。</p>');

  const chars = raw.replace(/\s+/g, '').length;
  const mins = Math.max(1, Math.ceil(chars / 360));
  if (metrics) metrics.textContent = `${chars.toLocaleString('zh-CN')} 字 · 预计阅读 ${mins} 分钟`;
}

function setMode(nextMode) {
  state.mode = nextMode;
  document.querySelectorAll('button[data-mode]').forEach((btn) => {
    const active = btn.getAttribute('data-mode') === nextMode;
    btn.classList.toggle('soft-btn-primary', active);
    btn.classList.toggle('font-medium', active);
  });
  if (postFields) {
    postFields.classList.toggle('hidden', nextMode !== 'post');
    postFields.classList.toggle('grid', nextMode === 'post');
  }
  if (momentFields) {
    momentFields.classList.toggle('hidden', nextMode !== 'moment');
    momentFields.classList.toggle('grid', nextMode === 'moment');
  }
  renderSidebar();
  updatePreview();
}

function resetEditor() {
  state.currentFile = '';
  if (editor) editor.value = '';
  if ($('f-title')) $('f-title').value = '';
  if ($('f-subtitle')) $('f-subtitle').value = '';
  if ($('f-slug')) $('f-slug').value = '';
  if ($('f-category')) $('f-category').value = '随笔';
  if ($('f-tags')) $('f-tags').value = '';
  if ($('f-date')) $('f-date').value = todayStr();
  if ($('f-summary')) $('f-summary').value = '';
  if ($('f-series')) $('f-series').value = '';
  if ($('f-featured')) $('f-featured').checked = false;
  if ($('f-draft')) $('f-draft').checked = false;
  if ($('m-tag')) $('m-tag').value = '日常';
  if ($('m-mood')) $('m-mood').value = '';
  if ($('m-slug')) $('m-slug').value = '';
  renderSidebar();
  updatePreview();
}

function renderSidebar() {
  if (!fileList) return;
  const items = state.mode === 'post' ? state.posts : state.moments;
  if (fileCount) fileCount.textContent = String(items.length);

  if (!items.length) {
    fileList.innerHTML = '<div class="py-6 text-center ink-muted">暂无内容</div>';
    return;
  }

  fileList.innerHTML = items
    .map((item) => {
      const active = item.file === state.currentFile;
      return `<button type="button" data-open-file="${item.file}" class="w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
        active ? 'accent-soft-fill ink-accent font-medium' : 'hover:bg-[var(--bg-2)] ink-main'
      }">
        <div class="truncate">${String(item.title || item.file).replace(/</g, '&lt;')}</div>
        <div class="text-[11px] ink-muted mt-0.5 flex items-center justify-between gap-2 tabular-nums">
          <span>${String(item.date || '').slice(0, 10)}</span>
          <span>${item.draft ? '草稿' : item.tag || ''}</span>
        </div>
      </button>`;
    })
    .join('');

  fileList.querySelectorAll('[data-open-file]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void loadFile(state.mode, btn.getAttribute('data-open-file'));
    });
  });
}

async function refreshList() {
  try {
    const res = await fetch('/__writer/api/list');
    const data = await res.json();
    state.posts = data.posts || [];
    state.moments = data.moments || [];
    renderSidebar();
  } catch {}
}

async function loadFile(kind, file) {
  try {
    const res = await fetch(`/__writer/api/read?kind=${encodeURIComponent(kind)}&file=${encodeURIComponent(file)}`);
    const data = await res.json();
    if (!data.ok) return showToast(data.error || '读取失败');

    state.currentFile = data.file;
    if (kind === 'post') {
      $('f-title').value = data.meta.title || '';
      $('f-subtitle').value = data.meta.subtitle || '';
      $('f-slug').value = data.slug || '';
      $('f-category').value = data.meta.category || '随笔';
      $('f-tags').value = Array.isArray(data.meta.tags) ? data.meta.tags.join(', ') : data.meta.tags || '';
      $('f-date').value = String(data.meta.date || todayStr()).slice(0, 10);
      $('f-summary').value = data.meta.summary || '';
      if ($('f-series')) $('f-series').value = data.meta.series || '';
      $('f-featured').checked = Boolean(data.meta.featured);
      $('f-draft').checked = Boolean(data.meta.draft);
      if (previewLink) previewLink.href = `/posts/${data.slug}`;
    } else {
      $('m-tag').value = data.meta.tag || '日常';
      $('m-mood').value = data.meta.mood || '';
      $('m-slug').value = data.slug || '';
      if (previewLink) previewLink.href = '/moments';
    }
    if (editor) editor.value = data.body || '';
    renderSidebar();
    updatePreview();
    showToast(`已载入 ${data.file}`);
  } catch {
    showToast('读取文件失败');
  }
}

async function saveCurrent() {
  const body = editor?.value || '';
  if (!body.trim()) return showToast('先写点正文再保存吧');

  const payload =
    state.mode === 'post'
      ? {
          kind: 'post',
          title: $('f-title')?.value,
          subtitle: $('f-subtitle')?.value,
          slug: $('f-slug')?.value,
          category: $('f-category')?.value,
          tags: $('f-tags')?.value,
          date: $('f-date')?.value || todayStr(),
          summary: $('f-summary')?.value,
          series: $('f-series')?.value,
          featured: $('f-featured')?.checked,
          draft: $('f-draft')?.checked,
          body,
        }
      : {
          kind: 'moment',
          tag: $('m-tag')?.value,
          mood: $('m-mood')?.value,
          slug: $('m-slug')?.value,
          body,
        };

  try {
    const res = await fetch('/__writer/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) return showToast(data.error || '保存失败');

    state.currentFile = data.file;
    if (state.mode === 'post' && $('f-slug')) $('f-slug').value = data.slug;
    if (state.mode === 'moment' && $('m-slug')) $('m-slug').value = data.slug;
    if (previewLink && data.previewUrl) previewLink.href = data.previewUrl;
    await refreshList();
    showToast(`已保存至 ${data.relativePath}`);
  } catch {
    showToast('保存请求失败');
  }
}

function insertAtCursor(snippet) {
  if (!editor) return;
  const start = editor.selectionStart ?? editor.value.length;
  const end = editor.selectionEnd ?? editor.value.length;
  editor.value = editor.value.slice(0, start) + snippet + editor.value.slice(end);
  const pos = start + snippet.length;
  editor.selectionStart = editor.selectionEnd = pos;
  editor.focus();
  updatePreview();
}

async function uploadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  showToast('正在保存图片……');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  try {
    const res = await fetch('/__writer/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, filename: file.name }),
    });
    const data = await res.json();
    if (!data.ok) return showToast(data.error || '上传失败');
    insertAtCursor(`\n${data.markdown}\n`);
    showToast(`图片已保存到 ${data.url}`);
  } catch {
    showToast('图片保存失败');
  }
}

function syncThemeLabel() {
  const cur = document.documentElement.dataset.theme || 'light';
  const lbl = $('w-theme-label');
  if (lbl) lbl.textContent = cur === 'dark' ? '星穹' : '晨星';
}

// Event bindings
document.querySelectorAll('button[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.getAttribute('data-mode')));
});

$('w-new-btn')?.addEventListener('click', () => {
  resetEditor();
  showToast('已新建空白画布');
});

$('w-save-btn')?.addEventListener('click', () => void saveCurrent());
$('w-img-btn')?.addEventListener('click', () => fileInput?.click());
fileInput?.addEventListener('change', () => {
  const f = fileInput.files?.[0];
  if (f) void uploadImageFile(f);
  fileInput.value = '';
});

$('w-theme-btn')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('lumidouce:theme', next); } catch {}
  syncThemeLabel();
});

editor?.addEventListener('input', updatePreview);
$('f-title')?.addEventListener('input', updatePreview);

// Paste & drag-drop image upload inside editor
editor?.addEventListener('paste', (e) => {
  const items = Array.from(e.clipboardData?.items || []);
  const imgItem = items.find((it) => it.type.startsWith('image/'));
  if (!imgItem) return;
  e.preventDefault();
  const file = imgItem.getAsFile();
  if (file) void uploadImageFile(file);
});

editor?.addEventListener('dragover', (e) => e.preventDefault());
editor?.addEventListener('drop', (e) => {
  const file = Array.from(e.dataTransfer?.files || []).find((f) => f.type.startsWith('image/'));
  if (!file) return;
  e.preventDefault();
  void uploadImageFile(file);
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void saveCurrent();
  }
});

// Boot
syncThemeLabel();
if ($('f-date')) $('f-date').value = todayStr();
updatePreview();
void refreshList();
