import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const GET: APIRoute = async ({ site }) => {
  const base = (site ?? new URL('https://lumidouce.net')).toString().replace(/\/$/, '');
  const posts = (await getCollection('posts', ({ data }) => !data.draft))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  const latestDate = posts[0]?.data.date ?? new Date();
  const iso = (d: Date) => d.toISOString().split('T')[0];

  const staticPages = [
    { path: '/', lastmod: iso(latestDate), priority: '1.0' },
    { path: '/posts', lastmod: iso(latestDate), priority: '0.9' },
    { path: '/moments', lastmod: iso(latestDate), priority: '0.8' },
    { path: '/projects', lastmod: iso(latestDate), priority: '0.8' },
    { path: '/collection', lastmod: iso(latestDate), priority: '0.8' },
    { path: '/about', lastmod: iso(latestDate), priority: '0.8' },
  ];

  const urls = [
    ...staticPages.map(
      (p) => `  <url>
    <loc>${base}${p.path}</loc>
    <lastmod>${p.lastmod}</lastmod>
    <priority>${p.priority}</priority>
  </url>`,
    ),
    ...posts.map(
      (post) => `  <url>
    <loc>${base}/posts/${post.id}</loc>
    <lastmod>${iso(post.data.date)}</lastmod>
    <priority>0.7</priority>
  </url>`,
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
