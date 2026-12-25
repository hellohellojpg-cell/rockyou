import fs from 'node:fs';
import path from 'node:path';

// Temporary bridge during the rockyou.cn root-path cutover:
// keep the old /rockyou/ prefix serving the same build after the custom
// domain moves from the account site repository to this project repository.
const dist = path.resolve('dist');
const legacy = path.join(dist, 'rockyou');
const temp = path.resolve('.legacy-build-copy');

if (!fs.existsSync(dist)) {
  throw new Error('dist directory not found; run astro build first');
}

fs.rmSync(temp, { recursive: true, force: true });
fs.rmSync(legacy, { recursive: true, force: true });
fs.cpSync(dist, temp, { recursive: true });
fs.mkdirSync(legacy, { recursive: true });
for (const entry of fs.readdirSync(temp)) {
  fs.renameSync(path.join(temp, entry), path.join(legacy, entry));
}
fs.rmSync(temp, { recursive: true, force: true });
