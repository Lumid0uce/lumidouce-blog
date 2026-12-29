// Optional Build-Time Bangumi (bgm.tv) Public Collection Sync
// Set BANGUMI_USERNAME in environment variables to merge public anime/game/book records automatically.

export interface ShelfItem {
  id: string;
  order: number;
  title: string;
  originalTitle?: string;
  kind: 'anime' | 'game' | 'book' | 'music';
  status: 'doing' | 'done' | 'wish';
  rating: number;
  cover?: string;
  year?: string;
  tags: string[];
  note: string;
  url?: string;
  source: 'local' | 'bangumi';
  portal?: {
    title: string;
    domain: string;
    image?: string;
    caption: string;
    stamp: string;
    countdown?: string;
    prefix: string;
    highlight: string;
  };
}

const BGM_SUBJECT_KIND: Record<number, ShelfItem['kind']> = {
  1: 'book',
  2: 'anime',
  3: 'music',
  4: 'game',
};

const BGM_COLL_STATUS: Record<number, ShelfItem['status']> = {
  1: 'wish',
  2: 'done',
  3: 'doing',
};

export async function fetchBangumiShelf(username?: string): Promise<ShelfItem[]> {
  const user = (username || '').trim();
  if (!user) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(
      `https://api.bgm.tv/v0/users/${encodeURIComponent(user)}/collections?limit=24`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'LumidouceBlog/1.0 (https://lumidouce.net)',
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      data?: Array<{
        subject_id: number;
        subject_type: number;
        type: number;
        rate?: number;
        comment?: string;
        tags?: string[];
        subject?: {
          name?: string;
          name_cn?: string;
          date?: string;
          images?: { large?: string; common?: string };
        };
      }>;
    };

    if (!Array.isArray(payload.data)) return [];
    return payload.data
      .filter((row) => row.subject && BGM_SUBJECT_KIND[row.subject_type] && BGM_COLL_STATUS[row.type])
      .map((row, idx) => {
        const sub = row.subject!;
        const title = (sub.name_cn || sub.name || '未命名作品').trim();
        const originalTitle = sub.name && sub.name !== title ? sub.name : undefined;
        const cover = sub.images?.common || sub.images?.large;
        return {
          id: `bgm-${row.subject_id}`,
          order: 100 + idx,
          title,
          originalTitle,
          kind: BGM_SUBJECT_KIND[row.subject_type],
          status: BGM_COLL_STATUS[row.type],
          rating: row.rate ? Math.max(1, Math.min(5, Math.round(row.rate / 2))) : 0,
          cover,
          year: sub.date ? sub.date.slice(0, 4) : undefined,
          tags: Array.isArray(row.tags) ? row.tags.slice(0, 3) : ['Bangumi'],
          note: (row.comment || '来自 Bangumi 番组计划同步收藏。').trim(),
          url: `https://bgm.tv/subject/${row.subject_id}`,
          source: 'bangumi' as const,
        };
      });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
