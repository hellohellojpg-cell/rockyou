/**
 * 手作数据自检（不生成页面）：
 *   npm run check:handcraft
 *
 * 正式数据会在这里重新校验一次，并用负例确认守门确实生效：
 * 重复 slug、未知分类、失效资源、发行信息缺失、非法下载地址。
 * Astro 构建时 src/config/handcraft.ts 模块加载也会自动校验正式数据。
 */
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({
  root,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false },
});

try {
  const h = await server.ssrLoadModule('/src/config/handcraft.ts');
  const works = h.handcraftWorks;
  const first = works[0];
  const last = works[works.length - 1];

  h.validateHandcraftData();

  const cases = [
    ['重复 slug', () => h.validateHandcraftData({ works: [...works, { ...first }] }), '重复 slug'],
    ['未知分类', () => h.validateHandcraftData({ works: [{ ...first, category: '__unknown__' }, ...works.slice(1)] }), '未知分类'],
    [
      '失效资源',
      () =>
        h.validateHandcraftData({
          works: [{ ...first, screenshots: [{ ...first.screenshots[0], src: '/images/handcraft/screenshots/__missing__.png' }] }, ...works.slice(1)],
        }),
      '失效资源',
    ],
    [
      '发行信息缺失',
      () => h.validateHandcraftData({ works: [{ ...first, release: { ...first.release, sha256: '' } }, ...works.slice(1)] }),
      '发行信息缺失',
    ],
    [
      '非法下载地址',
      () =>
        h.validateHandcraftData({
          works: [{ ...first, release: { ...first.release, downloadUrl: 'https://example.com/downloads/handcraft/mangareader/x.zip' } }, ...works.slice(1)],
        }),
      '非法下载地址',
    ],
    [
      '越界下载路径',
      () =>
        h.validateHandcraftData({
          works: [{ ...first, release: { ...first.release, downloadUrl: 'https://media.rockyou.cn/downloads/handcraft/underkeep/x.zip' } }, ...works.slice(1)],
        }),
      '非法下载地址',
    ],
  ];

  for (const [name, run, expected] of cases) {
    let got = '';
    try {
      run();
    } catch (error) {
      got = error instanceof Error ? error.message : String(error);
    }
    if (!got.includes(expected)) {
      throw new Error(`自检未捕获「${name}」：收到「${got || '没有抛错'}」`);
    }
    console.log(`PASS 负例 ${name}：${got}`);
  }

  console.log(
    `PASS 正式数据：${works.length} 件作品（${works.map((w) => w.slug).join(', ')}）；` +
      `分类计数 ${h.handcraftCollectionIds.map((id) => `${id}=${h.handcraftCountOf(id)}`).join(' ')}；` +
      `精选 ${h.handcraftFeaturedWorks.map((w) => w.slug).join(', ')}`,
  );
  console.log(`末条核对：${last.slug}，release=${last.release ? last.release.version : 'null'}`);
  await server.close();
} catch (error) {
  await server.close();
  console.error('FAIL 手作数据校验：', error);
  process.exitCode = 1;
}
