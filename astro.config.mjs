import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { remarkLumidouce } from './src/plugins/remark-lumidouce.mjs';
import { localWriterPlugin } from './scripts/local-writer-plugin.mjs';

export default defineConfig({
  site: 'https://lumidouce.net',
  devToolbar: {
    enabled: false,
  },
  vite: {
    plugins: [tailwindcss(), localWriterPlugin()],
  },
  markdown: {
    remarkPlugins: [remarkMath, remarkLumidouce],
    rehypePlugins: [rehypeKatex],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark-dimmed',
      },
    },
  },
});
