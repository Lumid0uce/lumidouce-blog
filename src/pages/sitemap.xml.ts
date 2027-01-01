import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { formatIsoDay } from '../lib/date';

export const GET: APIRoute = async ({ site }) => {
  const base = (site ?? new URL('https://lumidouce.net')).toString().replace(/\/$/, '');
  const posts = (await getCollection('posts', ({ data }) => !data.draft))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  // lastmod is a calendar day in site time (Asia/Shanghai), and edits (`updated`) count.
  const modified = (p: (typeof posts)[number]) =>
    p.data.updated && p.data.updated.valueOf() > p.data.date.valueOf() ? p.data.updated : p.data.date;
  const latestDate = posts.reduce<Date>(
    (max, p) => (modified(p).valueOf() > max.valueOf() ? modified(p) : max),
    posts.length ? modified(posts[0]) : new Date(),
  );
  const iso = formatIsoDay;

  const staticPages = [
    { path: '/', lastmod: iso(latestDate), priority: '1.0' },
    { path: '/posts/', lastmod: iso(latestDate), priority: '0.9' },
    { path: '/moments/', lastmod: iso(latestDate), priority: '0.8' },
    { path: '/projects/', lastmod: iso(latestDate), priority: '0.8' },
    { path: '/collection/', lastmod: iso(latestDate), priority: '0.8' },
    { path: '/about/', lastmod: iso(latestDate), priority: '0.8' },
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
    <loc>${base}/posts/${post.id}/</loc>
    <lastmod>${iso(modified(post))}</lastmod>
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
