// Node 24, ffmpeg. Local staging stays outside the public tree.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import assert from 'node:assert/strict';

const [, , mode, dir] = process.argv;
const stage = 'node_modules/.bgm';
const manifest = 'src/config/bgm.json';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (data) => JSON.stringify(data, null, 2) + '\n';
const read = (path) => JSON.parse(readFileSync(path));
const file = (t) => join(stage, t.path);
const host = 'https://media.rockyou.cn/';
const run = (...args) =>
  execFileSync('ffmpeg', ['-v', 'error', '-xerror', ...args], { maxBuffer: 128 * 1024 * 1024 });
const decode = (path) => run('-i', path, '-ac', '2', '-ar', '48000', '-f', 's16le', '-');
const current = read(manifest);
const queue = stage + '/tracks.json';

function scan() {
  assert(dir, 'Provide the BGM source directory');
  mkdirSync(stage + '/bgm', { recursive: true });
  const tracks = [],
    seen = new Map();
  const inputs = ['welcome', 'home'].map((name, i) => [
    'public/audio/cloud-valley/' + name + '.mp3',
    '阳光下的巨构 · ' + (i + 1),
    'sun-' + (i + 1),
  ]);
  for (const name of readdirSync(dir, { recursive: true }).sort()) {
    if (!/\.(wav|mp3|flac|m4a|ogg)$/i.test(name)) continue;
    inputs.push([join(dir, name), parse(name).name]);
  }
  for (const [source, title, fixed] of inputs) {
    const pcm = decode(source);
    assert(pcm.length, title);
    const fingerprint = hash(pcm);
    if (seen.has(fingerprint)) {
      console.warn('Duplicate audio', title, seen.get(fingerprint));
      continue;
    }
    seen.set(fingerprint, title);
    const id = fixed || hash(title.normalize('NFC')).slice(0, 20);
    assert(
      !tracks.some((t) => t.id === id || t.title.trim() === title.trim()),
      'Duplicate title: ' + title,
    );
    const tmp = stage + '/' + id + '.mp3';
    if (/\.mp3$/i.test(source)) copyFileSync(source, tmp);
    else
      run('-y', '-i', source, '-vn', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '192k', tmp);
    assert(Math.abs(decode(tmp).length - pcm.length) < 192000, title);
    const digest = hash(readFileSync(tmp));
    const t = { id, title, path: 'bgm/' + id + '-' + digest.slice(0, 20) + '.mp3', sha256: digest };
    copyFileSync(tmp, file(t));
    console.log(JSON.stringify(title), (pcm.length / 192000).toFixed(3), t.path);
    tracks.push(t);
  }
  assert(inputs.length > 2, 'No new source files found. Check the selected directory.');
  writeFileSync(queue, json(tracks));
  return tracks;
}
const tracks = mode === 'scan' ? scan() : read(queue);
assert(tracks.length);
for (const t of tracks) {
  assert(/^bgm\/[a-z0-9-]+\.mp3$/.test(t.path));
  assert.equal(hash(readFileSync(file(t))), t.sha256);
  const old = current.find((x) => x.id === t.id);
  console.log(!old ? 'ADD' : JSON.stringify(old) === JSON.stringify(t) ? 'KEEP' : 'UPDATE', t.title);
}
for (const t of current) if (!tracks.some((x) => x.id === t.id)) console.log('UNLIST', t.title);

if (mode === 'preview') {
  mkdirSync('dist/bgm', { recursive: true });
  for (const t of tracks) copyFileSync(file(t), 'dist/' + t.path);
} else if (mode === 'upload') {
  // S3 conditional creation. Never list, overwrite or delete objects.
  const { R2_ACCOUNT_ID: account, AWS_ACCESS_KEY_ID: key, AWS_SECRET_ACCESS_KEY: secret } = process.env;
  assert(
    account && /^[a-f0-9]{32}$/.test(account) && key && secret && /^[a-zA-Z0-9]+$/.test(key + secret),
    'Missing R2 S3 credentials',
  );
  for (const t of tracks) {
    const head = await fetch(host + t.path, { method: 'HEAD' });
    if (head.ok) {
      console.log('EXISTS', t.path);
      continue;
    }
    assert.equal(head.status, 404, 'Unexpected response for ' + t.path);
    const result = execFileSync(
      'curl',
      [
        '--disable',
        '--silent',
        '--show-error',
        '--config',
        '-',
        '--aws-sigv4',
        'aws:amz:auto:s3',
        '-H',
        'If-None-Match: *',
        '-H',
        'Content-Type: audio/mpeg',
        '-H',
        'x-amz-content-sha256: ' + t.sha256,
        '-T',
        file(t),
        '-o',
        process.platform === 'win32' ? 'NUL' : '/dev/null',
        '-w',
        '%{http_code}',
        'https://' + account + '.r2.cloudflarestorage.com/rockyou-media/' + t.path,
      ],
      { input: 'user = "' + key + ':' + secret + '"\n' },
    ).toString();
    assert(['200', '201', '412'].includes(result), t.path + ' HTTP ' + result);
    console.log(t.path, result);
  }
} else if (mode === 'verify') {
  const { chromium } = await import('../node_modules/.bgm/node_modules/playwright-core/index.mjs');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  try {
    const page = await browser.newPage();
    for (const t of tracks) {
      const url = host + t.path;
      const r = await fetch(url, { headers: { Range: 'bytes=0-15' } });
      assert.equal(r.status, 206);
      assert.match(r.headers.get('content-range') || '', /^bytes 0-15\/\d+$/);
      assert.match(r.headers.get('content-type') || '', /^audio\/mpeg/i);
      assert.equal((await r.arrayBuffer()).byteLength, 16);
      assert.equal(hash(new Uint8Array(await (await fetch(url)).arrayBuffer())), t.sha256);
      await page.evaluate(async (url) => {
        const a = new Audio(url);
        await Promise.race([
          new Promise((resolve, reject) => {
            a.ontimeupdate = () => {
              if (a.currentTime > 0) resolve();
            };
            a.play().catch(reject);
          }),
          new Promise((_, reject) => setTimeout(() => reject(Error('Playback timeout')), 20000)),
        ]);
        a.pause();
      }, url);
    }
    writeFileSync(manifest, json(tracks));
  } finally {
    await browser.close();
  }
} else assert(['scan', 'diff'].includes(mode), 'scan | diff | preview | upload | verify');
