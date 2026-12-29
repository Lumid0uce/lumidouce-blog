import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const GET: APIRoute = async () => {
  const [posts, moments, projects] = await Promise.all([
    getCollection('posts', ({ data }) => !data.draft),
    getCollection('moments'),
    getCollection('projects'),
  ]);

  const fmt = (d: Date) =>
    `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

  const items = [
    ...posts.map((p) => ({
      kind: 'ESSAY',
      title: p.data.title,
      subtitle: p.data.subtitle,
      summary: p.data.summary,
      tags: p.data.tags,
      date: fmt(p.data.date),
      url: `/posts/${p.id}`,
    })),
    ...moments.map((m) => {
      const body = (m.body ?? '').trim();
      return {
        kind: 'NOTE',
        title: body.slice(0, 48) + (body.length > 48 ? '…' : ''),
        subtitle: m.data.mood ?? '',
        summary: body,
        tags: [m.data.tag],
        date: fmt(m.data.date),
        url: '/moments',
      };
    }),
    ...projects.map((pr) => ({
      kind: 'WORK',
      title: pr.data.name,
      subtitle: pr.data.domain,
      summary: pr.data.summary,
      tags: pr.data.stack,
      date: pr.data.status,
      url: '/projects',
    })),
  ];

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
