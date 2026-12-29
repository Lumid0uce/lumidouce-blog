// Build-time Friends RSS / Atom Aggregator («星光来信»)
// Gracefully fetches optional `rss` feeds configured in src/content/friends/*.json
// with strict per-feed timeouts so slow or offline friend sites NEVER fail the build.

export interface FriendFeedSource {
  name: string;
  domain: string;
  url: string;
  rss?: string;
}

export interface FriendFeedItem {
  friendName: string;
  friendDomain: string;
  title: string;
  url: string;
  date: Date;
  excerpt: string;
}

function decodeXml(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function tagText(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeXml(m[1]) : '';
}

function atomLink(block: string): string {
  const m = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
  return m ? m[1].trim() : '';
}

function parseFeedXml(xml: string, src: FriendFeedSource): FriendFeedItem[] {
  const items: FriendFeedItem[] = [];

  // RSS 2.0 <item>
  const rssItems = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of rssItems.slice(0, 4)) {
    const title = tagText(block, 'title');
    const url = tagText(block, 'link');
    const dateRaw = tagText(block, 'pubDate') || tagText(block, 'dc:date');
    const excerpt = (tagText(block, 'description') || tagText(block, 'content:encoded')).slice(0, 96);
    const parsed = dateRaw ? new Date(dateRaw) : new Date(0);
    if (!title || !url || !/^https?:\/\//i.test(url)) continue;
    items.push({
      friendName: src.name,
      friendDomain: src.domain,
      title,
      url,
      date: Number.isNaN(parsed.getTime()) ? new Date(0) : parsed,
      excerpt,
    });
  }

  // Atom <entry>
  if (items.length === 0) {
    const atomEntries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
    for (const block of atomEntries.slice(0, 4)) {
      const title = tagText(block, 'title');
      const url = atomLink(block) || tagText(block, 'id');
      const dateRaw = tagText(block, 'updated') || tagText(block, 'published');
      const excerpt = (tagText(block, 'summary') || tagText(block, 'content')).slice(0, 96);
      const parsed = dateRaw ? new Date(dateRaw) : new Date(0);
      if (!title || !url || !/^https?:\/\//i.test(url)) continue;
      items.push({
        friendName: src.name,
        friendDomain: src.domain,
        title,
        url,
        date: Number.isNaN(parsed.getTime()) ? new Date(0) : parsed,
        excerpt,
      });
    }
  }

  return items;
}

export async function fetchFriendsFeed(sources: FriendFeedSource[]): Promise<FriendFeedItem[]> {
  const withRss = sources.filter((s) => s.rss && /^https?:\/\//i.test(s.rss));
  if (withRss.length === 0) return [];

  const settled = await Promise.all(
    withRss.map(async (src) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(src.rss!, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'LumidouceBlog/1.0 (+https://lumidouce.net)',
            Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
          },
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseFeedXml(xml, src);
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  return settled
    .flat()
    .sort((a, b) => b.date.valueOf() - a.date.valueOf())
    .slice(0, 12);
}
