// One module instance survives Astro's document swaps.
const build = () => document.querySelector<HTMLMetaElement>('meta[name="rockyou-build"]')?.content;
const key = 'rockyou:upgrade';
const seenKey = 'rockyou:upgrade:seen';
const latestKey = 'rockyou:upgrade:latest';
const staleKey = 'rockyou:upgrade:stale';
let lastCheck = 0, lastInput = Date.now(), timer = 0;
let checking = false, navigating = false, pending = '';
let lastBuild = '';
const mark = () => { lastInput = Date.now(); };
for (const type of ['pointerdown','pointermove','keydown','input','scroll','touchstart']) {
  window.addEventListener(type,mark,{passive:true});
}
function readSeen(): string[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(seenKey) || '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch { return []; }
}
function rememberSeen(version: string) {
  if (!/^[a-f0-9]{40}$/.test(version)) return;
  try {
    const seen = readSeen();
    if (!seen.includes(version)) sessionStorage.setItem(seenKey, JSON.stringify([...seen.slice(-19), version]));
  } catch {}
}
function readLatest() {
  try { return sessionStorage.getItem(latestKey) || ''; } catch { return ''; }
}
function writeLatest(version: string) {
  try { sessionStorage.setItem(latestKey, version); } catch {}
}
function clearStale() {
  try { sessionStorage.removeItem(staleKey); } catch {}
}
// 短时旧响应不立即降级；同一旧版本连续两次被观察到（真实检查有 60s 节流，
// 所以至少跨约一分钟）才认定为「正式回退」。
function observeOldVersion(version: string) {
  let record: { version?: string; count?: number } | null = null;
  try { record = JSON.parse(sessionStorage.getItem(staleKey) || 'null'); } catch {}
  const next = record?.version === version
    ? { version, count: (Number(record.count) || 0) + 1 }
    : { version, count: 1 };
  try { sessionStorage.setItem(staleKey, JSON.stringify(next)); } catch {}
  return next.count >= 2;
}
function noteBuild() {
  const current = build() || '';
  if (current && current !== lastBuild) {
    if (lastBuild) rememberSeen(lastBuild);
    // 自然导航到了另一个构建（例如 A 等 B 时跳到 C）：旧的 pending 必须作废，
    // 否则会按陈旧目标重载回 B。被跳过的 B 记入 seen，迟到的旧响应也不会再
    // 覆盖当前状态。
    if (pending && pending !== current) rememberSeen(pending);
    pending = '';
    clearStale();
    // 正常导航也可能到达一个比接口更新的构建；把它记为最新。
    if (!readSeen().includes(current)) writeLatest(current);
    lastBuild = current;
  }
}
function restore() {
  const url = new URL(location.href);
  if (!url.searchParams.has('_ry')) return;
  const target = url.searchParams.get('_ry');
  url.searchParams.delete('_ry');
  url.searchParams.delete('_rt');
  history.replaceState(history.state,'',url);
  try {
    const state = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (state?.target === target && state.href === url.href) {
      requestAnimationFrame(()=>window.scrollTo({top:state.y,behavior:'instant'}));
      // Successful reload: forget the retry/attempt guard so a later back or
      // forward into an old cached page can upgrade again right away.
      if (build() === target) sessionStorage.removeItem(key);
    }
  } catch {}
}
function apply() {
  clearTimeout(timer);
  noteBuild();
  if (!pending || pending === build() || document.hidden) return;
  const busy = navigating || Date.now()-lastInput < 15000 ||
    document.querySelector('dialog[open], [aria-expanded="true"], :is(input,textarea,select,[contenteditable]):focus') ||
    document.getSelection()?.toString() ||
    document.documentElement.dataset.ryWorkBusy === '1' ||
    !!document.querySelector('audio[data-work][data-ry-active="1"]') ||
    Array.from(document.querySelectorAll('audio,video')).some(m=>!(m as HTMLMediaElement).paused);
  if (busy) {
    timer = window.setTimeout(apply,15000);
    return;
  }
  try {
    const state = JSON.parse(sessionStorage.getItem(key) || 'null');
    const now = Date.now();
    // A stale edge response must never initiate a tight reload cycle. If a
    // reload could not pick up `pending` yet, retry with a bounded backoff
    // instead of giving up forever (the old guard could stay stuck for good).
    if (state?.target === pending) {
      const attempts = Math.max(1, Number(state.attempts) || 1);
      const delay = Math.min(60000 * 2 ** Math.min(attempts - 1, 4), 600000);
      const elapsed = now - Number(state.at || 0);
      if (elapsed < delay) {
        timer = window.setTimeout(apply, delay - elapsed);
        return;
      }
    }
    const nextAttempts = state?.target === pending ? Math.min((Number(state.attempts) || 0) + 1, 9) : 1;
    const url = new URL(location.href);
    sessionStorage.setItem(key,JSON.stringify({
      target:pending,
      href:url.href,
      y:scrollY,
      at:now,
      attempts:nextAttempts,
    }));
    url.searchParams.set('_ry',pending);
    // 重试时换一个 URL，避免上一次部署时差的旧 HTML 又被 HTTP 缓存命中。
    url.searchParams.set('_rt',String(nextAttempts));
    location.replace(url);
  } catch { /* Without session storage we cannot guarantee the reload guard. */ }
}
async function check() {
  if (document.hidden || checking || !build()) return;
  if (Date.now()-lastCheck < 60000) return apply();
  checking = true;
  lastCheck = Date.now();
  try {
    const response = await fetch('/version.json?t='+lastCheck,{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if (!response.ok) return;
    const {version} = await response.json();
    if (/^[a-f0-9]{40}$/.test(version)) {
      noteBuild();
      // A stale response may still say the version we are already on. It must
      // not clear a pending upgrade (and a previously retired build must not
      // bring the page back to an older release).
      if (version !== build()) {
        if (version === readLatest()) {
          pending = version;
          clearStale();
        }
        else if (!readSeen().includes(version)) {
          pending = version;
          writeLatest(version);
          clearStale();
        } else if (observeOldVersion(version)) {
          // 同一个旧版本持续被观察到：认定为正式回退并允许降级。
          pending = version;
          writeLatest(version);
          clearStale();
        }
      } else {
        clearStale();
      }
    }
    apply();
  } catch { lastCheck = 0; /* Offline or deploying; allow an immediate online retry. */ }
  finally { checking = false; }
}
lastBuild = build() || '';
if (lastBuild) {
  const known = readSeen().includes(lastBuild);
  rememberSeen(lastBuild);
  if (!readLatest() || !known) writeLatest(lastBuild);
}
clearStale();
restore();
document.addEventListener('astro:before-preparation',()=>{ navigating = true; });
document.addEventListener('astro:page-load',()=>{ navigating = false; noteBuild(); mark(); void check(); });
window.addEventListener('focus',check);
window.addEventListener('pageshow',check);
window.addEventListener('online',check);
document.addEventListener('visibilitychange',check);
setInterval(check,600000);
void check();
