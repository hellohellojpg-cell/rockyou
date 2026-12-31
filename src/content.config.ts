import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const articles = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    author: z.string().optional(),
    subtitle: z.string().optional(),
    category: z.string(),
    eventDate: isoDate.optional(),
    eventLabel: z.string().optional(),
    eventSubtitle: z.string().optional(),
    publishedAt: isoDate,
    excerpt: z.string().optional(),
    coverAlt: z.string().optional(),
    coverRatio: z.string().optional(),
    themeImageMapping: z.record(z.string(), z.record(z.string(), z.string())).optional(),
  }),
});

export const collections = { articles };
