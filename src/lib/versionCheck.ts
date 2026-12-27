// One module instance survives Astro's document swaps.
const build = () => document.querySelector<HTMLMetaElement>('meta[name="rockyou-build"]')?.content;
const key = 'rockyou:upgrade';
let lastCheck = 0, lastInput = Date.now(), timer = 0;
let checking = false, navigating = false, pending = '';
const mark = () => { lastInput = Date.now(); };
for (const type of ['pointerdown','pointermove','keydown','input','scroll','touchstart']) {
  window.addEventListener(type,mark,{passive:true});
}
function restore() {
  const url = new URL(location.href);
  if (!url.searchParams.has('_ry')) return;
  const target = url.searchParams.get('_ry');
  url.searchParams.delete('_ry');
  history.replaceState(history.state,'',url);
  try {
    const state = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (state?.target === target && state.href === url.href) {
      requestAnimationFrame(()=>window.scrollTo({top:state.y,behavior:'instant'}));
    }
  } catch {}
}
function apply() {
  clearTimeout(timer);
  if (!pending || pending === build() || document.hidden) return;
  const busy = navigating || Date.now()-lastInput < 15000 ||
    document.querySelector('dialog[open], [aria-expanded="true"], :is(input,textarea,select,[contenteditable]):focus') ||
    document.getSelection()?.toString() ||
    Array.from(document.querySelectorAll('audio,video')).some(m=>!(m as HTMLMediaElement).paused);
  if (busy) {
    timer = window.setTimeout(apply,15000);
    return;
  }
  try {
    const state = JSON.parse(sessionStorage.getItem(key) || 'null');
    // A stale edge response must never initiate a reload cycle.
    if (state?.target === pending || Date.now()-state?.at < 600000) return;
    const url = new URL(location.href);
    sessionStorage.setItem(key,JSON.stringify({target:pending,href:url.href,y:scrollY,at:Date.now()}));
    url.searchParams.set('_ry',pending);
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
    if (/^[a-f0-9]{40}$/.test(version)) pending = version;
    apply();
  } catch { /* Offline or deploying. Retry at the next check. */ }
  finally { checking = false; }
}
restore();
document.addEventListener('astro:before-preparation',()=>{ navigating = true; });
document.addEventListener('astro:page-load',()=>{ navigating = false; mark(); void check(); });
window.addEventListener('focus',check);
window.addEventListener('pageshow',check);
document.addEventListener('visibilitychange',check);
setInterval(check,600000);
void check();
