import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    date: z.coerce.date(),
    category: z.string(),
    tags: z.array(z.string()).default([]),
    summary: z.string(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    readingTime: z.string().default('4 min'),
    palette: z.tuple([z.string(), z.string(), z.string()]).default(['#fbf7fa', '#f294be', '#d84f89']),
  }),
});

const moments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/moments' }),
  schema: z.object({
    date: z.coerce.date(),
    tag: z.string(),
    mood: z.string().optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/projects' }),
  schema: z.object({
    order: z.number(),
    code: z.string(),
    name: z.string(),
    domain: z.string(),
    url: z.string(),
    status: z.enum(['ONLINE', 'BUILDING', 'ARCHIVE']),
    category: z.string(),
    summary: z.string(),
    stack: z.array(z.string()),
    accent: z.string().default('#d84f89'),
    portal: z
      .object({
        title: z.string(),
        domain: z.string(),
        image: z.string(),
        caption: z.string(),
        stamp: z.string(),
        prefix: z.string(),
        highlight: z.string(),
      })
      .optional(),
  }),
});

export const collections = { posts, moments, projects };
