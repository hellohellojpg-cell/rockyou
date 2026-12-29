#!/usr/bin/env node
/**
 * 本地静态预览服务器（只监听 127.0.0.1，默认 no-store 方便反复验收）。
 *   node scripts/updates/serve.mjs --dir <dist> --port 4322
 * 只用于本机预览，不是部署工具。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const root = path.resolve(flag('dir', 'dist'));
const port = Number(flag('port', '4321'));
const host = flag('host', '127.0.0.1');

if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error(`找不到预览目录（缺少 index.html）：${root}`);
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.zip': 'application/zip',
  '.txt': 'text/plain; charset=utf-8',
};

function resolveFile(urlPath) {
  let relative;
  try {
    relative = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  const normalized = path.normalize(relative).replace(/^([/\\])+/, '');
  const candidate = path.resolve(root, normalized);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null;
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    const index = path.join(candidate, 'index.html');
    return fs.existsSync(index) ? index : null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  const index = path.join(candidate, 'index.html');
  return fs.existsSync(index) ? index : null;
}

const server = http.createServer((request, response) => {
  const file = resolveFile(new URL(request.url, `http://${host}:${port}`).pathname);
  if (!file) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('404');
    return;
  }
  const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const stat = fs.statSync(file);
  const headers = {
    'content-type': type,
    'content-length': stat.size,
    'cache-control': 'no-store',
  };
  if (request.method === 'HEAD') {
    response.writeHead(200, headers);
    response.end();
    return;
  }
  response.writeHead(200, headers);
  fs.createReadStream(file).pipe(response);
});

server.listen(port, host, () => {
  console.log(`预览：http://${host}:${port}/  （目录 ${root}；仅本机，no-store）`);
});
