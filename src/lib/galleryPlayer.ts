let active: AbortController | undefined;
function setup() {
  active?.abort();
  const gallery = document.querySelector<HTMLElement>('.gallery');
  if (!gallery) return;
  const controller = active = new AbortController();
  const { signal } = controller;
  const status = gallery.querySelector<HTMLElement>('[data-tracks]')!;
  const tracks = JSON.parse(status.dataset.tracks!);
  const media = gallery.querySelector<HTMLMediaElement>('[data-work]');
  const listen = gallery.querySelector<HTMLButtonElement>('[data-listen]');
  const format = gallery.querySelector<HTMLButtonElement>('[data-format]');
  const versions = gallery.querySelectorAll<HTMLButtonElement>('[data-version]');
  const url = new URL(location.href);
  let version = versions.length && url.searchParams.get('version') === 'folk' ? 'folk' : 'rock';
  let quality = 'mp3';
  function sync() {
    const playing = !!media && !media.paused && !media.ended && !media.error;
    gallery.classList.toggle('playing', playing);
    gallery.classList.toggle('dim', playing && media instanceof HTMLVideoElement);
    if (listen) {
      listen.setAttribute('aria-pressed', String(playing));
      listen.querySelector('span')!.textContent = playing ? 'Ⅱ' : '▶';
      listen.lastChild!.textContent = playing ? '暂停摇滚版' : '试听摇滚版';
    }
  }
  function start() {
    document.dispatchEvent(new Event('work-start'));
    media?.play().catch(error => {
      if (error.name !== 'AbortError') status.textContent = '无法播放，请检查媒体连接';
    });
  }
  const cover = gallery.querySelector<HTMLImageElement>('[data-cover]');
  const original = gallery.querySelector<HTMLElement>('[data-original]');
  const mode = gallery.querySelector<HTMLButtonElement>('[data-lyric-mode]');
  const panes = gallery.querySelectorAll<HTMLElement>('[data-lyrics]');
  let lines: HTMLElement[] = [];
  let current: HTMLElement | undefined;
  function follow(force = false) {
    if (!media) return;
    const next = lines.findLast(line => Number(line.dataset.time) <= media.currentTime);
    if (!force && next === current) return;
    current?.removeAttribute('aria-current');
    current = next;
    if (!next) return;
    next.setAttribute('aria-current','true');
    const pane = next.parentElement!;
    pane.scrollTop += next.getBoundingClientRect().top - pane.getBoundingClientRect().top
      - (pane.clientHeight - next.offsetHeight)/2;
  }
  media?.addEventListener('timeupdate', () => follow(), {signal});
  gallery.querySelector('.lyrics')?.addEventListener('toggle', () => follow(true), {signal});
  panes.forEach(pane => pane.addEventListener('click', e => {
    if (media && e.target instanceof HTMLButtonElement) {
      media.currentTime = Number(e.target.dataset.time);
      if (media.readyState === 0) start();
      follow(true);
    }
  }, {signal}));
  mode?.addEventListener('click', () => {
    if (!original) return;
    original.hidden = !original.hidden;
    mode.textContent = original.hidden ? '查看原文' : '跟随播放';
    panes.forEach(pane => { pane.hidden = !original.hidden || pane.dataset.lyrics !== version; });
    if (original.hidden) follow(true);
  }, {signal});
  function load(keepTime = false) {
    if (cover) cover.src = tracks[version].cover;
    if (original && mode && !keepTime) {
      lines = [];
      panes.forEach(pane => {
        pane.hidden = pane.dataset.lyrics !== version;
        if (!pane.hidden) {
          lines = Array.from(pane.querySelectorAll<HTMLElement>('[data-time]'));
          if (!keepTime) pane.scrollTop = 0;
        }
      });
      original.hidden = lines.length > 0;
      mode.hidden = !original.hidden;
      mode.textContent = '查看原文';
    }
    versions.forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.version === version));
      b.disabled = !tracks[b.dataset.version!].mp3;
    });
    if (!(media instanceof HTMLAudioElement)) return;
    const position = keepTime ? media.currentTime : 0;
    const resume = !media.paused;
    media.pause();
    if (!tracks[version][quality]) quality = 'mp3';
    if (format) {
      format.hidden = !tracks[version].wav;
      format.textContent = quality === 'wav' ? '切换 MP3' : '切换 WAV';
    }
    status.textContent = '';
    const src = tracks[version][quality];
    media.src = src;
    if (position) media.currentTime = position;
    follow(true);
    if (resume) start();
  }
  load();
  versions.forEach(b => b.addEventListener('click', () => {
    if (version === b.dataset.version) return;
    version = b.dataset.version!;
    url.searchParams.set('version', version);
    history.replaceState(history.state, '', url);
    quality = 'mp3';
    load();
  }, {signal}));
  format?.addEventListener('click', () => {
    quality = quality === 'mp3' ? 'wav' : 'mp3';
    load(true);
  }, {signal});
  listen?.addEventListener('click', () => media?.paused ? start() : media?.pause(), {signal});
  gallery.querySelector('[data-share]')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = '链接已复制';
    } catch { status.textContent = location.href; }
  }, {signal});
  media?.addEventListener('play', () => {
    if (!media.paused) document.dispatchEvent(new Event('work-start'));
    sync();
  }, {signal});
  for (const type of ['pause','ended','playing','error'])
    media?.addEventListener(type, () => {
      if (type === 'error') status.textContent = '媒体暂时无法播放';
      sync();
    }, {signal});
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && media instanceof HTMLVideoElement) media.pause();
    sync();
  }, {signal});
  function stop() {
    media?.pause();
    sync();
    controller.abort();
  }
  window.addEventListener('pagehide', stop, {signal});
  document.addEventListener('astro:before-swap', stop, {signal});
}
document.addEventListener('astro:page-load', setup);
window.addEventListener('pageshow', e => { if (e.persisted) setup(); });
