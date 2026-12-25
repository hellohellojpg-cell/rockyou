import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://rockyou.cn',
  integrations: [mdx()],
  vite: { plugins: [tailwind()] },
});
