let active: AbortController | undefined;
function setup() {
  active?.abort();
  const gallery = document.querySelector<HTMLElement>('.gallery');
  if (!gallery?.querySelector('[data-tracks]')) return;
  const controller = active = new AbortController();
  const { signal } = controller;
  const config = gallery.querySelector<HTMLElement>('[data-tracks]')!;
  const tracks = JSON.parse(config.dataset.tracks!);
  const status = gallery.querySelector<HTMLElement>('[data-feedback]') ?? config;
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
    if (deck && media) {
      if (playing && !gallery.classList.contains('open-disc')) {
        gallery.classList.add('open-disc');
        hold = performance.now()+800;
      }
      if (media.ended && !media.loop) gallery.classList.remove('open-disc');
      gallery.querySelectorAll('[data-toggle]').forEach(b=>b.setAttribute('aria-label',playing?'暂停':'播放'));
      get('.play').textContent = playing?'Ⅱ':'▶';
      spin();
    }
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
  const deck = gallery.querySelector('.deck');
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => gallery.querySelector<T>(selector)!;
  const seek = get<HTMLInputElement>('[data-seek]');
  const clock = (n: number) => [Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':');
  function progress() {
    if (!seek || !media) return;
    const duration = Number.isFinite(media.duration) ? media.duration : tracks[version].duration;
    const bars = gallery.querySelectorAll('[data-bars] i');
    bars.forEach((bar,i)=>bar.classList.toggle('past',i < bars.length*media.currentTime/duration));
    seek.max = String(duration);
    seek.value = String(media.currentTime);
    seek.parentElement!.style.setProperty('--position',100*media.currentTime/duration+'%');
    get('[data-now]').textContent = clock(media.currentTime);
    get('[data-total]').textContent = clock(duration);
    seek.setAttribute('aria-valuetext',clock(media.currentTime));
  }
  let speed = 0, angle = 0, frame = 0, hold = 0;
  function spin() {
    if (!deck || frame || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(60,now-last);
      last = now;
      const running = gallery.classList.contains('playing');
      speed = Math.max(0,Math.min(1,speed + (running && now>=hold ? dt : -dt)/700));
      angle = (angle + speed*dt*360/14000)%360;
      get('.flip').style.setProperty('--angle',angle+'deg');
      frame = running || speed ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }
  if (deck && media instanceof HTMLAudioElement) {
    const loop = get('[data-loop]');
    const volume = get<HTMLInputElement>('[data-volume]');
    const mute = get('[data-mute]');
    const key = 'rockyou.feng.loop';
    function showLoop() {
      loop.setAttribute('aria-pressed',String(media!.loop));
      loop.title = media!.loop ? '单曲循环已开启' : '单曲循环已关闭';
    }
    try { media.loop = localStorage.getItem(key)==='1'; } catch {}
    showLoop();
    loop.addEventListener('click',()=>{
      media.loop = !media.loop;
      showLoop();
      status.textContent = loop.title;
      try { localStorage.setItem(key,media.loop?'1':'0'); } catch {}
    },{signal});
    function showVolume() {
      const off = media!.muted || !media!.volume;
      mute.setAttribute('aria-label',off?'恢复声音':'静音');
      mute.setAttribute('aria-pressed',String(off));
      volume.value = String(off?0:media!.volume);
    }
    mute.addEventListener('click',()=>{
      media.muted = !media.muted && media.volume>0;
      if (!media.volume) media.volume = 1;
      showVolume();
    },{signal});
    volume.addEventListener('input',()=>{
      media.volume = Number(volume.value);
      media.muted = false;
      showVolume();
    },{signal});
    gallery.querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>{
      if (media.error) media.load();
      media.paused ? start() : media.pause();
    },{signal}));
    seek.addEventListener('input',()=>{
      if (!media.readyState) media.preload='auto';
      media.currentTime = Number(seek.value);
      follow(true);
    },{signal});
    media.addEventListener('loadedmetadata',progress,{signal});
    media.addEventListener('seeked',()=>follow(true),{signal});
    const download = get<HTMLButtonElement>('[data-download]');
    download.addEventListener('click',async()=>{
      const link = document.createElement('a');
      link.download = '风还是那阵风-'+(version==='rock'?'摇滚':'民谣')+'版.'+quality;
      const src = media.src;
      download.disabled = true;
      status.textContent = '正在准备下载…';
      try {
        const response = await fetch(src,{signal});
        if (!response.ok) throw Error();
        link.href = URL.createObjectURL(await response.blob());
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),60000);
        status.textContent = '已请求下载';
      } catch {
        link.href = src;
        link.target = '_blank';
        link.textContent = '打开音频并另存为';
        status.replaceChildren(link);
      } finally { download.disabled = false; }
    },{signal});
  }
  const original = gallery.querySelector<HTMLElement>('[data-original]');
  const mode = gallery.querySelector<HTMLButtonElement>('[data-lyric-mode]');
  const panes = gallery.querySelectorAll<HTMLElement>('[data-lyrics]');
  let lines: HTMLElement[] = [];
  let current: HTMLElement | undefined;
  function follow(force = false) {
    if (!media) return;
    progress();
    const next = lines.findLast(line => Number(line.dataset.time) <= media.currentTime);
    if (!force && next === current) return;
    current?.removeAttribute('aria-current');
    current = next;
    if (!next) {
      if (lines.length) lines[0].parentElement!.scrollTop = 0;
      return;
    }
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
      if (media.paused) start();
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
    if (deck && !keepTime) {
      const folk = version==='folk';
      gallery.classList.toggle('folk',folk);
      get('[data-side]').textContent = 'RY-001　 /　 SIDE '+(folk?'B':'A');
      get('[data-edition]').textContent = folk?'SIDE B / FOLK':'SIDE A / ROCK';
      gallery.querySelectorAll('.notes figure img').forEach((img,i)=>img.setAttribute('aria-hidden',String(i!==Number(folk))));
      get('[data-bars]').replaceChildren(...tracks[version].wave.map((height:number)=>{
        const bar = document.createElement('i');
        bar.style.height = height+'%';
        return bar;
      }));
    }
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
      format.textContent = quality.toUpperCase();
    }
    status.textContent = '';
    const src = tracks[version][quality];
    media.preload = resume ? 'auto' : 'none';
    media.src = src;
    if (position) media.currentTime = position;
    follow(true);
    if (resume) start();
    else sync();
  }
  load();
  versions.forEach(b => b.addEventListener('click', () => {
    if (version === b.dataset.version) return;
    version = b.dataset.version!;
    url.searchParams.set('version', version);
    history.replaceState(history.state, '', url);
    if (gallery.classList.contains('open-disc')) hold = performance.now()+850;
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
    cancelAnimationFrame(frame);
    controller.abort();
  }
  window.addEventListener('pagehide', stop, {signal});
  document.addEventListener('astro:before-swap', stop, {signal});
}
document.addEventListener('astro:page-load', setup);
window.addEventListener('pageshow', e => { if (e.persisted) setup(); });
