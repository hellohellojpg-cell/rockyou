type VersionInfo = {
  id: string;
  name: string;
  mp3: string;
  wav?: string;
  duration: number;
  wave: number[];
  lyricFile?: string;
  noteImage?: string;
  noteAlt?: string;
  noteHtml?: string;
};
type PlaylistItem = {
  slug: string;
  title: string;
  url: string;
  version?: string;
  versions: Array<{ id: string; name: string }>;
};
type WorkConfig = {
  slug: string;
  title: string;
  noteEdition?: string;
  scene?: string;
  versions: VersionInfo[];
  playlist?: PlaylistItem[];
};
type Mode = 'list' | 'single' | 'stop';

const MODE_INFO: Record<Mode, { label: string; next: string; nextKey: Mode; icon: string; pressed: string }> = {
  list: { label: '列表循环', next: '单曲循环', nextKey: 'single', icon: 'list', pressed: 'false' },
  single: { label: '单曲循环', next: '播完停止', nextKey: 'stop', icon: 'single', pressed: 'true' },
  stop: { label: '播完停止', next: '列表循环', nextKey: 'list', icon: 'stop', pressed: 'false' },
};

let active: AbortController | undefined;

function setup() {
  active?.abort();
  const gallery = document.querySelector<HTMLElement>('.gallery');
  const cfgEl = gallery?.querySelector<HTMLElement>('[data-work-config]');
  if (!gallery || !cfgEl) return;
  const config = JSON.parse(cfgEl.dataset.workConfig!) as WorkConfig;
  let versions = config.versions;
  if (!versions?.length) return;
  const controller = active = new AbortController();
  const { signal } = controller;
  const status = gallery.querySelector<HTMLElement>('[data-feedback]') ?? cfgEl;
  const media = gallery.querySelector<HTMLAudioElement>('[data-work]');
  const listen = gallery.querySelector<HTMLButtonElement>('[data-listen]');
  const format = gallery.querySelector<HTMLButtonElement>('[data-format]');
  const loop = gallery.querySelector<HTMLButtonElement>('[data-loop]');
  const prevBtn = gallery.querySelector<HTMLButtonElement>('[data-prev]');
  const nextBtn = gallery.querySelector<HTMLButtonElement>('[data-next]');
  const toast = gallery.querySelector<HTMLButtonElement>('[data-reading-toast]');
  const deck = gallery.querySelector('.deck');
  const getOriginal = () => gallery.querySelector<HTMLElement>('[data-original]');
  const lyricMode = gallery.querySelector<HTMLButtonElement>('[data-lyric-mode]');
  const seek = gallery.querySelector<HTMLInputElement>('[data-seek]');
  const playlist = config.playlist ?? [];
  const memoryKey = 'rockyou.gallery.versions';
  const modeKey = 'rockyou.gallery.play-mode';

  function readVersions(): Record<string, string> {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(memoryKey) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  function rememberVersion(slug: string, id: string) {
    try {
      const memory = readVersions();
      if (memory[slug] !== id) sessionStorage.setItem(memoryKey, JSON.stringify({ ...memory, [slug]: id }));
    } catch { /* Session storage may be unavailable. */ }
  }
  function readMode(): Mode {
    try {
      const saved = localStorage.getItem(modeKey);
      if (saved === 'list' || saved === 'single' || saved === 'stop') return saved;
      // Migrate a legacy per-work single-loop preference without locking later lists.
      if (playlist.some(item => localStorage.getItem('rockyou.' + item.slug + '.loop') === '1')) return 'single';
    } catch { /* Local storage may be unavailable. */ }
    return 'list';
  }
  function saveMode(next: Mode) {
    try {
      localStorage.setItem(modeKey, next);
      for (const item of playlist) localStorage.removeItem('rockyou.' + item.slug + '.loop');
    } catch { /* Local storage may be unavailable. */ }
  }

  const url = new URL(location.href);
  const memory = readVersions();
  const versionParam = url.searchParams.get('version');
  const paramValid = versionParam !== null && versions.some(v => v.id === versionParam);
  const remembered = memory[config.slug];
  const rememberedValid = !!remembered && versions.some(v => v.id === remembered);
  const initialVersion = paramValid ? versionParam
    : rememberedValid ? remembered : versions[0].id;
  let vi = Math.max(0, versions.findIndex(v => v.id === initialVersion));
  const wiByVersion = playlist.findIndex(item => item.slug === config.slug && item.version === versions[vi].id);
  const wiBySlug = playlist.findIndex(item => item.slug === config.slug);
  let wi = Math.max(0, wiByVersion >= 0 ? wiByVersion : wiBySlug);
  let mode: Mode = readMode();
  let quality: 'mp3' | 'wav' = 'mp3';
  let lines: HTMLElement[] = [];
  let current: HTMLElement | undefined;
  let speed = 0, angle = 0, frame = 0, hold = 0, lockedUntil = 0;
  let engaged = false;
  let internalPause = 0;
  let transitionSeq = 0;
  let transitionToken = 0;
  let navToken = 0;
  let deferredDoc: Document | null = null;
  const docCache = new Map<string, Document>();
  const cur = () => versions[vi];

  // Let the shared BGM and version-check modules see an uninterrupted busy state
  // between a natural track end and the next work becoming audible.
  function refreshBusy() {
    const busy = engaged || transitionToken > 0;
    if (busy) document.documentElement.dataset.ryWorkBusy = '1';
    else delete document.documentElement.dataset.ryWorkBusy;
    if (media instanceof HTMLAudioElement) {
      if (busy) media.dataset.ryActive = '1';
      else delete media.dataset.ryActive;
    }
    document.dispatchEvent(new CustomEvent('ry-work-busy'));
  }
  function setEngaged(value: boolean) {
    if (engaged === value) return;
    engaged = value;
    refreshBusy();
  }
  function beginTransition() {
    transitionToken = ++transitionSeq;
    refreshBusy();
    return transitionToken;
  }
  function endTransition(token: number) {
    if (token !== transitionToken) return;
    transitionToken = 0;
    refreshBusy();
  }

  function sync() {
    const playing = !!media && !media.paused && !media.ended && !media.error;
    gallery.classList.toggle('playing', playing);
    gallery.dataset.currentWork = config.slug;
    gallery.dataset.playMode = mode;
    if (deck && media) {
      if (playing && !gallery.classList.contains('open-disc')) {
        gallery.classList.add('open-disc');
        hold = performance.now() + 800;
      }
      if (media.ended && mode === 'stop' && !transitionToken) gallery.classList.remove('open-disc');
      gallery.querySelectorAll('[data-toggle]').forEach(b => b.setAttribute('aria-label', playing ? '暂停' : '播放'));
      const playBtn = gallery.querySelector<HTMLElement>('.play');
      if (playBtn) playBtn.textContent = playing ? 'Ⅱ' : '▶';
      spin();
    }
    if (listen) {
      listen.setAttribute('aria-pressed', String(playing));
      const icon = listen.querySelector('span');
      if (icon) icon.textContent = playing ? 'Ⅱ' : '▶';
      if (listen.lastChild) listen.lastChild.textContent = playing ? '暂停' + cur().name : '试听' + cur().name;
    }
  }

  const clock = (n: number) => [Math.floor(n / 60), Math.floor(n % 60)].map(v => String(v).padStart(2, '0')).join(':');
  function progress() {
    if (!seek || !media) return;
    const duration = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : cur().duration;
    const bars = gallery.querySelectorAll('[data-bars] i');
    bars.forEach((bar, i) => bar.classList.toggle('past', i < bars.length * media.currentTime / (duration || 1)));
    seek.max = String(duration);
    seek.value = String(media.currentTime);
    seek.parentElement?.style.setProperty('--position', 100 * media.currentTime / (duration || 1) + '%');
    const now = gallery.querySelector('[data-now]');
    const total = gallery.querySelector('[data-total]');
    if (now) now.textContent = clock(media.currentTime);
    if (total) total.textContent = clock(duration);
    seek.setAttribute('aria-valuetext', clock(media.currentTime));
  }
  function spin() {
    if (!deck || frame || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(60, now - last);
      last = now;
      const running = gallery.classList.contains('playing');
      speed = Math.max(0, Math.min(1, speed + (running && now >= hold ? dt : -dt) / (now < hold ? 300 : 700)));
      angle = (angle + speed * dt * 360 / 14000) % 360;
      const flip = gallery.querySelector<HTMLElement>('.flip');
      if (flip) flip.style.setProperty('--angle', angle + 'deg');
      frame = running || speed ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }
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
    next.setAttribute('aria-current', 'true');
    const pane = next.parentElement!;
    pane.scrollTop += next.getBoundingClientRect().top - pane.getBoundingClientRect().top
      - (pane.clientHeight - next.offsetHeight) / 2;
  }
  function collectLines() {
    lines = [];
    current = undefined;
    gallery.querySelectorAll<HTMLElement>('[data-lyrics]').forEach(pane => {
      pane.hidden = pane.dataset.lyrics !== cur().lyricFile;
      if (!pane.hidden) {
        lines = Array.from(pane.querySelectorAll<HTMLElement>('[data-time]'));
        pane.scrollTop = 0;
      }
    });
    const original = getOriginal();
    if (original && lyricMode) {
      original.hidden = lines.length > 0;
      lyricMode.hidden = !original.hidden;
      lyricMode.textContent = '查看原文';
    }
  }
  function showContinue(message: string) {
    status.replaceChildren();
    const button = document.createElement('button');
    button.className = 'amber-key';
    button.dataset.retry = '';
    button.textContent = message;
    status.append(button);
  }
  function start() {
    if (!media) return;
    if (media.ended && media.currentTime) media.currentTime = 0;
    setEngaged(true);
    document.dispatchEvent(new Event('work-start'));
    media.play().catch(error => {
      if (error.name === 'AbortError') return;
      setEngaged(false);
      if (error.name === 'NotAllowedError') showContinue('浏览器阻止自动播放 · 点此继续');
      else status.textContent = '无法播放，请检查媒体连接或点此重试';
      sync();
    });
  }

  function showLoop() {
    if (!loop) return;
    const info = MODE_INFO[mode];
    loop.dataset.mode = mode;
    loop.setAttribute('aria-label', `播放模式：${info.label}，点击切换为${info.next}（L）`);
    loop.title = `${info.label}，点击切换为${info.next}（L）`;
    loop.setAttribute('aria-pressed', info.pressed);
    loop.querySelectorAll<SVGElement>('[data-loop-icon]').forEach(icon => {
      icon.toggleAttribute('hidden', icon.dataset.loopIcon !== info.icon);
    });
  }
  function showSide(back: boolean) {
    gallery.classList.toggle('side-b', back);
    const turn = gallery.querySelector<HTMLButtonElement>('[data-turn]');
    turn?.setAttribute('aria-pressed', String(back));
    const side = gallery.querySelector<HTMLElement>('[data-side]');
    if (side) side.textContent = side.textContent!.replace(/SIDE [AB]/, back ? 'SIDE B' : 'SIDE A');
  }
  function showCover(open: boolean) {
    const cover = gallery.querySelector<HTMLButtonElement>('[data-cover]');
    const print = gallery.querySelector<HTMLElement>('[data-print]');
    const sleeve = gallery.querySelector<HTMLElement>('.sleeve');
    if (!cover || !print) return;
    print.hidden = !open;
    cover.textContent = open ? '收起背封' : '查看背封';
    cover.setAttribute('aria-expanded', String(open));
    if (sleeve) sleeve.inert = open;
  }
  function loadNoteVisuals() {
    if (deferredDoc) return;
    const version = cur();
    const edition = gallery.querySelector<HTMLElement>('[data-edition]');
    if (edition) edition.textContent = version.id === 'folk' ? 'SIDE B / FOLK' : (config.noteEdition ?? '');
    const noteBox = gallery.querySelector<HTMLElement>('[data-note-html]');
    if (noteBox && version.noteHtml) noteBox.innerHTML = version.noteHtml;
    gallery.querySelectorAll<HTMLImageElement>('.notes figure img').forEach((img, i) => {
      const on = version.noteImage && img.getAttribute('src') === version.noteImage;
      (img as HTMLElement).style.opacity = on ? '1' : '0';
      if (i === 0 && !version.noteImage) (img as HTMLElement).style.opacity = '1';
    });
  }
  function load(keepTime = false, opts: { shouldPlay?: boolean } = {}) {
    const version = cur();
    gallery.classList.toggle('folk', version.id === 'folk');
    if (versions.length > 1) showSide(vi === 1);
    loadNoteVisuals();
    const bars = gallery.querySelector('[data-bars]');
    if (bars) bars.replaceChildren(...version.wave.map((height: number) => {
      const bar = document.createElement('i');
      bar.style.height = height + '%';
      return bar;
    }));
    if (!keepTime || opts.shouldPlay === false) collectLines();
    gallery.querySelectorAll<HTMLButtonElement>('[data-version]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.version === version.id));
      b.disabled = !versions.find(v => v.id === b.dataset.version)?.mp3;
    });
    if (!(media instanceof HTMLAudioElement)) return;
    const shouldPlay = opts.shouldPlay ?? (!media.paused && !media.ended);
    const position = keepTime ? media.currentTime : 0;
    internalPause++;
    media.pause();
    internalPause--;
    if (!version[quality]) quality = 'mp3';
    if (format) {
      format.hidden = !version.wav;
      format.textContent = quality.toUpperCase();
    }
    status.replaceChildren();
    media.preload = shouldPlay ? 'auto' : 'none';
    media.src = version[quality];
    if (position) media.currentTime = position;
    follow(true);
    setEngaged(shouldPlay);
    if (shouldPlay) start();
    else sync();
  }

  function turnDisc(next: number) {
    const now = performance.now();
    if (now < lockedUntil || next < 0 || (versions.length > 1 && next === vi)) return;
    showCover(false);
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    lockedUntil = now + (motion ? 1200 : 250);
    const turn = gallery.querySelector<HTMLButtonElement>('[data-turn]');
    if (motion && turn) {
      hold = now + 1000;
      gallery.classList.add('turning');
      setTimeout(() => gallery.classList.remove('turning'), 1200);
    }
    if (versions.length === 1) {
      showSide(!gallery.classList.contains('side-b'));
      return;
    }
    vi = next;
    rememberVersion(config.slug, cur().id);
    const queueIndex = playlist.findIndex(p => p.slug === config.slug && p.version === cur().id);
    if (queueIndex >= 0) wi = queueIndex;
    const nextUrl = new URL(location.href);
    nextUrl.searchParams.set('version', cur().id);
    history.replaceState(history.state, '', nextUrl);
    load();
  }

  let readingBeforeHide = false;
  function measureReadingNotes() {
    const notes = document.querySelector<HTMLElement>('.collection .notes');
    if (!notes) return false;
    const selection = document.getSelection();
    if (selection?.toString() && selection.anchorNode && notes.contains(selection.anchorNode)) return true;
    if (document.activeElement && notes.contains(document.activeElement)) return true;
    const rect = notes.getBoundingClientRect();
    return rect.top < window.innerHeight * 0.55 && rect.bottom > window.innerHeight * 0.25;
  }
  function isReadingNotes() {
    // Hidden tabs must keep the reading state captured before hiding.
    if (document.hidden) return readingBeforeHide;
    readingBeforeHide = measureReadingNotes();
    return readingBeforeHide;
  }
  function updateToast() {
    if (!toast) return;
    toast.hidden = !deferredDoc;
    if (deferredDoc) {
      const item = playlist[wi];
      toast.textContent = `正在播放《${item.title}》 · 查看当前作品`;
      toast.title = `当前播放：${item.title}`;
      toast.setAttribute('aria-label', `正在播放《${item.title}》，点击同步至播放区`);
    }
  }
  function applyNotes(doc: Document) {
    const nextNotes = doc.querySelector<HTMLElement>('.notes');
    const notes = document.querySelector<HTMLElement>('.collection .notes');
    if (!nextNotes || !notes) return;
    notes.replaceWith(document.importNode(nextNotes, true));
  }
  function flushDeferred() {
    if (!deferredDoc) return;
    const doc = deferredDoc;
    deferredDoc = null;
    applyNotes(doc);
    readingBeforeHide = measureReadingNotes();
    loadNoteVisuals();
    updateToast();
  }

  function applyWorkDoc(doc: Document, item: PlaylistItem, deferNotes: boolean) {
    const anchor = deferNotes
      ? document.querySelector<HTMLElement>('.collection .notes')
      : gallery.querySelector<HTMLElement>('.record');
    const anchorTop = anchor?.getBoundingClientRect().top ?? 0;
    const root = document.documentElement;
    const prevAnchor = root.style.overflowAnchor;
    root.style.overflowAnchor = 'none';
    config.slug = item.slug;
    config.title = item.title;
    config.noteEdition = doc.querySelector<HTMLElement>('.notes [data-edition]')?.textContent?.trim() || undefined;
    const nextCfgEl = doc.querySelector<HTMLElement>('[data-work-config]');
    if (nextCfgEl) {
      const nextCfg = JSON.parse(nextCfgEl.dataset.workConfig!) as WorkConfig;
      versions = nextCfg.versions;
      config.versions = versions;
    }
    const album = gallery.querySelector<HTMLElement>('.album');
    const nextAlbum = doc.querySelector<HTMLElement>('.album');
    if (album && nextAlbum) album.replaceWith(document.importNode(nextAlbum, true));
    const heading = gallery.querySelector<HTMLElement>('.deck h1');
    const nextHeading = doc.querySelector<HTMLElement>('.deck h1');
    if (heading && nextHeading) heading.replaceWith(document.importNode(nextHeading, true));
    const versionNav = gallery.querySelector<HTMLElement>('.deck .versions');
    const nextVersionNav = doc.querySelector<HTMLElement>('.deck .versions');
    if (nextVersionNav) {
      const imported = document.importNode(nextVersionNav, true);
      if (versionNav) versionNav.replaceWith(imported);
      // Insert next to a live node: the old heading has just been detached.
      else (gallery.querySelector<HTMLElement>('.deck h1 + small')
        ?? gallery.querySelector<HTMLElement>('.deck h1'))?.after(imported);
    } else versionNav?.remove();
    const lyrics = gallery.querySelector<HTMLElement>('details.lyrics');
    const nextLyrics = doc.querySelector<HTMLElement>('details.lyrics');
    if (lyrics && nextLyrics) {
      lyrics.querySelectorAll('[data-lyrics],[data-original]').forEach(node => node.remove());
      nextLyrics.querySelectorAll('[data-lyrics],[data-original]').forEach(node => {
        lyrics.append(document.importNode(node, true));
      });
    }
    const mv = document.querySelector<HTMLElement>('.collection > .mv-banner');
    const nextMv = doc.querySelector<HTMLElement>('.mv-banner');
    if (nextMv) {
      const imported = document.importNode(nextMv, true);
      if (mv) mv.replaceWith(imported);
      else document.querySelector('.collection')?.append(imported);
    } else mv?.remove();
    if (deferNotes) {
      deferredDoc = doc;
    } else {
      deferredDoc = null;
      applyNotes(doc);
    }
    updateToast();
    document.title = doc.title;
    gallery.classList.remove('side-b', 'folk', 'open-disc', 'turning');
    showCover(false);
    hold = 0;
    lockedUntil = 0;
    const drift = (anchor?.getBoundingClientRect().top ?? 0) - anchorTop;
    if (Math.abs(drift) > 1) window.scrollBy({ top: drift, behavior: 'instant' });
    root.style.overflowAnchor = prevAnchor;
  }

  async function workDoc(index: number): Promise<Document> {
    const item = playlist[index];
    const cached = docCache.get(item.slug);
    if (cached) return cached;
    const response = await fetch(item.url, { signal, headers: { Accept: 'text/html' } });
    if (!response.ok) throw new Error('work document ' + response.status);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (!doc.querySelector('.record')) throw new Error('invalid work document');
    docCache.set(item.slug, doc);
    return doc;
  }

  async function goTo(
    index: number,
    opts: { history?: 'none' | 'replace' | 'push'; auto?: boolean; versionId?: string; play?: boolean } = {},
  ) {
    if (!playlist.length || index < 0 || index >= playlist.length) return;
    const token = ++navToken;
    const mediaActive = !!media && !media.paused && !media.ended;
    const shouldPlay = opts.play ?? (opts.auto ? engaged : mediaActive);
    const transition = beginTransition();
    try {
      const doc = await workDoc(index);
      if (token !== navToken) return;
      const item = playlist[index];
      const wanted = opts.versionId ?? item.version ?? readVersions()[item.slug] ?? item.versions[0]?.id;
      const targetVi = item.versions.findIndex(v => v.id === wanted);
      vi = Math.max(0, targetVi);
      rememberVersion(item.slug, item.versions[vi].id);
      const nextUrl = new URL(item.url, location.href);
      if (item.versions.length > 1 && vi > 0) nextUrl.searchParams.set('version', item.versions[vi].id);
      else nextUrl.searchParams.delete('version');
      if (opts.history === 'replace' || opts.history === 'push') {
        // Stateless entries keep Astro's ClientRouter from intercepting
        // back/forward with a view transition (which would stop the audio).
        if (opts.history === 'push') history.pushState(null, '', nextUrl);
        else history.replaceState(null, '', nextUrl);
      }
      wi = index;
      applyWorkDoc(doc, item, !!(opts.auto && (deferredDoc || isReadingNotes())));
      load(false, { shouldPlay });
    } catch {
      if (token !== navToken) return;
      status.textContent = '切换作品失败，请检查网络后重试';
      if (!mediaActive) setEngaged(false);
      sync();
    } finally {
      if (token === navToken) endTransition(transition);
    }
  }

  function manualStep(delta: number) {
    if (!playlist.length) return;
    flushDeferred();
    const nextIndex = (wi + delta + playlist.length) % playlist.length;
    void goTo(nextIndex, {
      history: 'push',
      auto: false,
      play: !!media && !media.paused && !media.ended,
    });
  }

  if (media instanceof HTMLAudioElement) {
    media.loop = false;
    showLoop();
    const volume = gallery.querySelector<HTMLInputElement>('[data-volume]');
    const mute = gallery.querySelector<HTMLButtonElement>('[data-mute]');
    const download = gallery.querySelector<HTMLButtonElement>('[data-download]');
    function showVolume() {
      if (!mute || !volume) return;
      const off = media!.muted || !media!.volume;
      mute.setAttribute('aria-label', off ? '恢复声音' : '静音');
      mute.setAttribute('aria-pressed', String(off));
      volume.value = String(off ? 0 : media!.volume);
    }
    mute?.addEventListener('click', () => {
      media.muted = !media.muted && media.volume > 0;
      if (!media.volume) media.volume = 1;
      showVolume();
    }, { signal });
    volume?.addEventListener('input', () => {
      media.volume = Number(volume.value);
      media.muted = false;
      showVolume();
    }, { signal });
    gallery.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      if (media.error) media.load();
      if (media.paused) start();
      else {
        setEngaged(false);
        media.pause();
      }
    }, { signal }));
    prevBtn?.addEventListener('click', () => manualStep(-1), { signal });
    nextBtn?.addEventListener('click', () => manualStep(1), { signal });
    loop?.addEventListener('click', () => {
      const current = MODE_INFO[mode];
      mode = current.nextKey;
      saveMode(mode);
      showLoop();
      status.textContent = '播放模式：' + MODE_INFO[mode].label;
      sync();
    }, { signal });
    seek?.addEventListener('input', () => {
      if (!media.readyState) media.preload = 'auto';
      media.currentTime = Number(seek.value);
      follow(true);
    }, { signal });
    media.addEventListener('loadedmetadata', progress, { signal });
    media.addEventListener('seeked', () => follow(true), { signal });
    download?.addEventListener('click', async () => {
      const link = document.createElement('a');
      link.download = config.title + '-' + (cur().name || '原版') + '.' + quality;
      const src = media.src;
      download.disabled = true;
      status.textContent = '正在准备下载…';
      try {
        const response = await fetch(src, { signal });
        if (!response.ok) throw Error();
        link.href = URL.createObjectURL(await response.blob());
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        status.textContent = '已请求下载';
      } catch {
        if (signal.aborted) return;
        link.href = src;
        link.target = '_blank';
        link.textContent = '打开音频并另存为';
        status.replaceChildren(link);
      } finally { download.disabled = false; }
    }, { signal });
    media.addEventListener('play', () => {
      if (!media.paused) document.dispatchEvent(new Event('work-start'));
      sync();
    }, { signal });
    for (const type of ['pause', 'ended', 'playing', 'error'])
      media.addEventListener(type, () => {
        if (type === 'playing') status.replaceChildren();
        if (type === 'error') {
          status.textContent = '媒体暂时无法播放，请重试';
          if (!transitionToken && !internalPause) setEngaged(false);
        }
        // A natural end fires `pause` before `ended`; keep engaged so `ended` can advance.
        if (type === 'pause' && !media.ended && !transitionToken && !internalPause) setEngaged(false);
        if (type === 'ended') {
          sync();
          if (mode === 'single') {
            media.currentTime = 0;
            start();
          } else if (mode === 'stop' || !engaged || !playlist.length) {
            setEngaged(false);
            if (mode === 'stop') status.textContent = '已播完，点击播放可从头开始';
          } else {
            void goTo((wi + 1) % playlist.length, { auto: true, history: 'replace' });
          }
          return;
        }
        sync();
      }, { signal });
  }

  media?.addEventListener('timeupdate', () => follow(), { signal });
  gallery.querySelector('.lyrics')?.addEventListener('toggle', () => follow(true), { signal });
  gallery.addEventListener('click', e => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const retry = target.closest<HTMLButtonElement>('[data-retry]');
    if (retry) { start(); return; }
    const turn = target.closest<HTMLButtonElement>('[data-turn]');
    if (turn) { turnDisc((vi + 1) % versions.length); return; }
    const versionBtn = target.closest<HTMLButtonElement>('[data-version]');
    if (versionBtn) { turnDisc(versions.findIndex(v => v.id === versionBtn.dataset.version)); return; }
    const cover = target.closest<HTMLButtonElement>('[data-cover]');
    if (cover) { showCover(!!gallery.querySelector('[data-print]')?.hidden); return; }
    const lyricBtn = target.closest<HTMLButtonElement>('[data-lyric-mode]');
    const original = getOriginal();
    if (lyricBtn && original) {
      original.hidden = !original.hidden;
      lyricBtn.textContent = original.hidden ? '查看原文' : '跟随播放';
      gallery.querySelectorAll<HTMLElement>('[data-lyrics]').forEach(pane => {
        pane.hidden = !original.hidden || pane.dataset.lyrics !== cur().lyricFile;
      });
      collectVisibleLines();
      if (original.hidden) follow(true);
      return;
    }
    const line = target.closest<HTMLButtonElement>('[data-time]');
    if (line && media) {
      media.currentTime = Number(line.dataset.time);
      if (media.paused) start();
      follow(true);
    }
  }, { signal });
  function collectVisibleLines() {
    lines = Array.from(gallery.querySelectorAll<HTMLElement>('[data-lyrics]:not([hidden]) [data-time]'));
  }
  format?.addEventListener('click', () => {
    quality = quality === 'mp3' ? 'wav' : 'mp3';
    load(true);
  }, { signal });
  listen?.addEventListener('click', () => media?.paused ? start() : (setEngaged(false), media?.pause()), { signal });
  toast?.addEventListener('click', () => {
    flushDeferred();
    gallery.querySelector('.record')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, { signal });
  gallery.addEventListener('keydown', e => {
    if (!playlist.length || e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input,textarea,select,[contenteditable]')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); manualStep(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); manualStep(1); }
    else if ((e.key === 'l' || e.key === 'L') && loop) { e.preventDefault(); loop.click(); }
  }, { signal });
  gallery.querySelector('[data-share]')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = '链接已复制';
    } catch { status.textContent = location.href; }
  }, { signal });
  if (playlist.length) {
    history.replaceState(null, '', location.href);
    window.addEventListener('popstate', e => {
      if (e.state !== null) return;
      const targetUrl = new URL(location.href);
      const targetVersion = targetUrl.searchParams.get('version');
      const match = playlist.find(item =>
        targetUrl.pathname === new URL(item.url, location.href).pathname &&
        (!targetVersion || item.version === targetVersion));
      if (!match) return;
      e.stopImmediatePropagation();
      flushDeferred();
      void goTo(playlist.indexOf(match), {
        history: 'none',
        auto: false,
        versionId: targetUrl.searchParams.get('version') ?? undefined,
        play: !!media && !media.paused && !media.ended,
      });
    }, { capture: true, signal });
    const prefetchNext = () => { void workDoc((wi + 1) % playlist.length).catch(() => {}); };
    if ('requestIdleCallback' in window) window.requestIdleCallback(prefetchNext, { timeout: 2500 });
    else setTimeout(prefetchNext, 1200);
  }

  function recoverVisible() {
    if (document.hidden) return;
    progress();
    sync();
    // Keep notes deferred after returning from a hidden tab; the toast now names
    // the actual current work and syncs notes + player when clicked.
    if (deferredDoc && !readingBeforeHide && !measureReadingNotes()) flushDeferred();
    else updateToast();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      readingBeforeHide = measureReadingNotes() || readingBeforeHide;
      return;
    }
    recoverVisible();
  }, { signal });
  window.addEventListener('scroll', () => {
    if (!document.hidden && !deferredDoc) readingBeforeHide = measureReadingNotes();
  }, { signal, passive: true });
  window.addEventListener('pageshow', e => {
    if (e.persisted) setup();
    else recoverVisible();
  }, { signal });

  function stop() {
    media?.pause();
    setEngaged(false);
    transitionToken = 0;
    refreshBusy();
    sync();
    cancelAnimationFrame(frame);
    controller.abort();
  }
  window.addEventListener('pagehide', stop, { signal });
  document.addEventListener('astro:before-swap', stop, { signal });

  load();
  showLoop();
}
document.addEventListener('astro:page-load', setup);
window.addEventListener('pageshow', e => { if (e.persisted) setup(); });
