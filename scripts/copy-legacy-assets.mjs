import fs from 'node:fs';
import path from 'node:path';

// Compatibility for direct old-prefix asset links while page URLs under
// /rockyou/ are redirected to the new root paths by Astro routes.
const dist = path.resolve('dist');
const legacy = path.join(dist, 'rockyou');
const entries = ['_astro', 'audio', 'images', 'fonts', 'favicon.ico'];

if (!fs.existsSync(dist)) {
  throw new Error('dist directory not found; run astro build first');
}

fs.mkdirSync(legacy, { recursive: true });
for (const entry of entries) {
  const source = path.join(dist, entry);
  if (!fs.existsSync(source)) continue;
  const target = path.join(legacy, entry);
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(source, target, { recursive: true });
}
