import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteDateParts, pad2 } from '../lib/date';

function stripMd(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/::(?:github|card)\{[^}]*\}/g, ' ')
    .replace(/^\s*(?:[-*+]\s+|-{3,}\s*$)/gm, ' ')
    .replace(/[#*>`~$[\]()|!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const GET: APIRoute = async () => {
  const [posts, moments, projects, collection] = await Promise.all([
    getCollection('posts', ({ data }) => !data.draft),
    getCollection('moments'),
    getCollection('projects'),
    getCollection('collection'),
  ]);

  const fmt = (d: Date) => {
    const p = siteDateParts(d);
    return `${p.year}.${pad2(p.month)}.${pad2(p.day)}`;
  };

  const items = [
    ...posts.map((p) => ({
      kind: 'ESSAY',
      title: p.data.title,
      subtitle: p.data.subtitle,
      summary: p.data.summary,
      body: stripMd(p.body ?? '').slice(0, 1200),
      tags: [...p.data.tags, ...(p.data.series ? [p.data.series] : [])],
      date: fmt(p.data.date),
      url: `/posts/${p.id}`,
    })),
    ...moments.map((m) => {
      const body = stripMd(m.body ?? '');
      return {
        kind: 'NOTE',
        title: body.slice(0, 48) + (body.length > 48 ? '…' : ''),
        subtitle: m.data.mood ?? '',
        summary: body,
        body,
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
      body: pr.data.summary,
      tags: pr.data.stack,
      date: pr.data.status,
      url: '/projects',
    })),
    ...collection.map((c) => ({
      kind: 'SHELF',
      title: c.data.title,
      subtitle: c.data.originalTitle ?? '',
      summary: c.data.note,
      body: c.data.note,
      tags: c.data.tags,
      date: c.data.year ?? '',
      url: '/collection',
    })),
  ];

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
