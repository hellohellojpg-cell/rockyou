import { getCollection } from 'astro:content';
import { exhibits } from '../config/exhibits';
import { sortedUpdates } from '../config/updates';
import { welcomeEditions } from '../config/welcomeEditions';

const scenes = Object.keys(welcomeEditions);

/** 根站点的页面路径（与旧 /rockyou/ 前缀路径一一对应）。 */
export async function getSiteRoutes() {
  const routes = new Set<string>(['/', '/welcome/', '/home/', '/articles/', '/updates/']);

  for (const scene of scenes) {
    routes.add(`/welcome/${scene}/`);
    routes.add(`/home/${scene}/`);
    routes.add(`/articles/${scene}/`);
    routes.add(`/updates/${scene}/`);
  }

  const articles = await getCollection('articles');
  for (const article of articles) {
    for (const scene of scenes) routes.add(`/articles/${scene}/${article.id}/`);
  }

  for (const entry of sortedUpdates) {
    for (const scene of scenes) routes.add(`/updates/${scene}/${entry.slug}/`);
  }

  for (const exhibit of Object.keys(exhibits)) routes.add(`/review/${exhibit}/`);

  return [...routes].sort((a, b) => a.localeCompare(b));
}
