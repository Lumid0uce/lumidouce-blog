// Lumidouce Custom Remark Plugin
// Supports:
//   1. Obsidian / GitHub Callouts: > [!NOTE|TIP|IMPORTANT|WARNING|CAUTION] Optional Title
//   2. Spoiler veil: ||hidden spoiler text||
//   3. Embed cards: ::github{repo="owner/repo" desc="..."} and ::card{title="..." url="..." desc="..." domain="..."}

const CALLOUT_LABELS = {
  note: '笔记',
  tip: '小贴士',
  important: '要点',
  warning: '提醒',
  caution: '注意',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseAttrs(raw) {
  const normalized = String(raw || '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
  const attrs = {};
  const re = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s}]+))/g;
  let m;
  while ((m = re.exec(normalized)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

function extractPlainText(node) {
  if (!node) return '';
  if (typeof node.value === 'string') return node.value;
  if (Array.isArray(node.children)) return node.children.map(extractPlainText).join('');
  return '';
}

function transformSpoilers(parent) {
  if (!parent || !Array.isArray(parent.children)) return;
  if (parent.type === 'code' || parent.type === 'inlineCode' || parent.type === 'html') return;

  const nextChildren = [];
  for (const child of parent.children) {
    if (child.type === 'text' && typeof child.value === 'string' && child.value.includes('||')) {
      const parts = child.value.split(/(\|\|[^|\n]+?\|\|)/g);
      for (const part of parts) {
        if (!part) continue;
        if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
          const inner = part.slice(2, -2);
          nextChildren.push({
            type: 'html',
            value: `<span class="lm-spoiler" tabindex="0" role="button" aria-pressed="false" title="点击或悬停查看剧透" aria-label="剧透遮罩">${escapeHtml(inner)}</span>`,
          });
        } else {
          nextChildren.push({ type: 'text', value: part });
        }
      }
    } else {
      transformSpoilers(child);
      nextChildren.push(child);
    }
  }
  parent.children = nextChildren;
}

function transformBlocks(parent) {
  if (!parent || !Array.isArray(parent.children)) return;

  for (let i = 0; i < parent.children.length; i++) {
    const node = parent.children[i];

    // 1. Standalone directive cards: ::github{...} or ::card{...}
    if (node.type === 'paragraph') {
      const text = extractPlainText(node).trim();

      const ghMatch = text.match(/^::github\{([^}]+)\}$/);
      if (ghMatch) {
        const attrs = parseAttrs(ghMatch[1]);
        const repo = (attrs.repo || '').trim();
        if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
          const desc = attrs.desc || '点击前往 GitHub 查看源码与最新动态';
          parent.children[i] = {
            type: 'html',
            value: `<a class="lm-embed-card lm-github-card" href="https://github.com/${escapeHtml(repo)}" target="_blank" rel="noreferrer" data-github-repo="${escapeHtml(repo)}">
  <div class="lm-embed-head">
    <span class="lm-embed-badge"><span class="ink-gold">✦</span> GitHub 仓库</span>
    <span class="lm-embed-meta" data-gh-meta>github.com</span>
  </div>
  <div class="lm-embed-title">${escapeHtml(repo)}</div>
  <div class="lm-embed-desc" data-gh-desc>${escapeHtml(desc)}</div>
</a>`,
          };
          continue;
        }
      }

      const cardMatch = text.match(/^::card\{([^}]+)\}$/);
      if (cardMatch) {
        const attrs = parseAttrs(cardMatch[1]);
        const url = (attrs.url || '').trim();
        const title = (attrs.title || url).trim();
        if (url && /^https?:\/\//i.test(url)) {
          let domain = attrs.domain || '';
          if (!domain) {
            try {
              domain = new URL(url).hostname.replace(/^www\./, '');
            } catch {
              domain = url;
            }
          }
          const desc = attrs.desc || '';
          const portalAttrs =
            attrs.portal === 'true'
              ? ` data-portal-trigger data-portal-url="${escapeHtml(url)}" data-portal-title="${escapeHtml(title)}" data-portal-domain="${escapeHtml(domain)}" data-portal-image="${escapeHtml(attrs.image || '')}" data-portal-caption="${escapeHtml(desc || domain)}" data-portal-stamp="${escapeHtml(attrs.stamp || '站外书签')}" data-portal-prefix="正在准备跳转至 " data-portal-highlight="${escapeHtml(title)}"`
              : '';
          parent.children[i] = {
            type: 'html',
            value: `<a class="lm-embed-card" href="${escapeHtml(url)}" target="_blank" rel="noreferrer"${portalAttrs}>
  <div class="lm-embed-head">
    <span class="lm-embed-badge"><span class="ink-accent">✦</span> 书签卡片</span>
    <span class="lm-embed-meta">${escapeHtml(domain)}</span>
  </div>
  <div class="lm-embed-title">${escapeHtml(title)}</div>
  ${desc ? `<div class="lm-embed-desc">${escapeHtml(desc)}</div>` : ''}
</a>`,
          };
          continue;
        }
      }
    }

    // 2. Callouts / Admonitions inside blockquote: > [!TIP] Optional title
    if (node.type === 'blockquote' && Array.isArray(node.children) && node.children.length > 0) {
      const first = node.children[0];
      if (first.type === 'paragraph' && Array.isArray(first.children) && first.children.length > 0) {
        const firstChild = first.children[0];
        if (firstChild.type === 'text' && typeof firstChild.value === 'string') {
          const m = firstChild.value.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+([^\n]*))?(?:\r?\n)?([\s\S]*)$/i);
          if (m) {
            const kind = m[1].toLowerCase();
            const customTitle = (m[2] || '').trim();
            const restFirstText = m[3] || '';
            const label = customTitle || CALLOUT_LABELS[kind] || '提示';

            if (restFirstText) {
              firstChild.value = restFirstText;
            } else {
              first.children.shift();
              if (first.children[0]?.type === 'break') first.children.shift();
              if (first.children.length === 0) node.children.shift();
            }

            // Recurse into inner blocks first
            transformBlocks(node);
            transformSpoilers(node);

            const openHtml = {
              type: 'html',
              value: `<aside class="lm-callout lm-callout-${kind}"><div class="lm-callout-title"><span class="lm-callout-star">✦</span><span>${escapeHtml(label)}</span></div><div class="lm-callout-body">`,
            };
            const closeHtml = {
              type: 'html',
              value: `</div></aside>`,
            };

            parent.children.splice(i, 1, openHtml, ...node.children, closeHtml);
            i += node.children.length + 1;
            continue;
          }
        }
      }
    }

    transformBlocks(node);
  }
}

export function remarkLumidouce() {
  return (tree) => {
    transformBlocks(tree);
    transformSpoilers(tree);
  };
}
