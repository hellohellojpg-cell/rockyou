import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwind from '@tailwindcss/vite';

const pagesBuild = process.env.ROCKYOU_PAGES_BUILD === 'true';

export default defineConfig({
  ...(pagesBuild && {
    site: 'https://hellohellojpg-cell.github.io',
    base: '/rockyou/',
  }),
  integrations: [mdx()],
  vite: { plugins: [tailwind()] },
});
