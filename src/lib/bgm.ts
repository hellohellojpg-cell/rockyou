import { failed, next, restore, started } from './bgmQueue';

type Track = { id: string; title: string; src: string };

export function initBgm() {
  const root = document.querySelector<HTMLElement>('[data-music-player]');
  if (!root || root.hidden || root.dataset.bound) return;
  root.dataset.bound = '1';
  const tracks: Track[] = JSON.parse(root.dataset.tracks!);
  const ids = tracks.map((t) => t.id);
  const key = root.dataset.storageKey!;
  const get = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const audio = get<HTMLAudioElement>('audio');
  const slider = get<HTMLInputElement>('input');
  const fab = get('button'),
    panel = get('section'),
    toggle = get('.toggle'),
    mute = get('.mute');
  const prev = get<HTMLButtonElement>('.prev');
  function read(name: string) {
    try {
      return localStorage.getItem(key + name);
    } catch {
      return null;
    }
  }
  function load() {
    try {
      return JSON.parse(read(':v2') || '{}') || {};
    } catch {
      return {};
    }
  }
  const saved = load();
  const q = restore(ids, saved.queue);
  let id: string = ids.includes(saved.id) ? saved.id : next(q, ids, q.history.at(-1)) || ids[0];
  let position = id === saved.id && Number.isFinite(saved.time) ? Math.max(0, saved.time) : 0;
  let enabled = typeof saved.enabled === 'boolean' ? saved.enabled : read(':enabled') !== '0';
  let muted = saved.muted === true;
  let volume = Number(saved.volume ?? read(':volume') ?? 0.5);
  if (!(volume >= 0 && volume <= 1)) volume = 0.5;
  let token = 0,
    frame = 0,
    timeout = 0,
    lastWrite = 0;
  let suspended = false,
    pending = false,
    blocked = false,
    exhausted = false,
    held = false,
    resume = false;
  let loaded = '',
    backwards = false;
  // A request token invalidates old play promises and timeouts after a track or owner change.
  const failures = new Set<string>();
  function save() {
    if (!exhausted && loaded === id && audio.readyState && !audio.ended) position = audio.currentTime;
    try {
      localStorage.setItem(
        key + ':v2',
        JSON.stringify({ id, time: position, enabled, muted, volume, queue: q }),
      );
      localStorage.setItem(key + ':enabled', enabled ? '1' : '0');
      localStorage.setItem(key + ':volume', String(volume));
    } catch {
      /* Keep the in-memory session. */
    }
  }

  function place() {
    panel.style.right = '0px';
    const rect = panel.getBoundingClientRect();
    if (rect.left < 10) panel.style.right = rect.left - 10 + 'px';
  }
  function expand(open: boolean) {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    if (open) place();
    render();
  }
  function render() {
    const active = pending || !audio.paused || (held && resume);
    const prompt = panel.hidden && !held && (blocked || exhausted);
    root.dataset.status = prompt ? 'prompt' : active && !held ? 'playing' : 'idle';
    fab.setAttribute('aria-label', prompt ? '播放音乐' : panel.hidden ? '展开音乐控制' : '收起音乐控制');
    get('.prompt').textContent = exhausted ? '重试播放' : '播放音乐';
    get('strong').textContent = tracks[ids.indexOf(id)].title;
    get('.now small').textContent = ids.indexOf(id) + 1 + ' / ' + ids.length;
    toggle.textContent = exhausted ? '重试播放' : active ? '暂停音乐' : held ? '结束后播放' : '播放音乐';
    mute.textContent = muted ? '取消静音' : '静音';
    mute.setAttribute('aria-pressed', String(muted));
    slider.value = String(volume);
    prev.disabled = q.history.length < 2;
    root
      .querySelectorAll<HTMLElement>('[data-id]')
      .forEach((b) => b.setAttribute('aria-current', String(b.dataset.id === id)));
  }
  function cancelFade() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function stop() {
    token++;
    pending = false;
    clearTimeout(timeout);
    cancelFade();
    audio.pause();
  }
  function fade(to: number, ms: number, done?: () => void) {
    cancelFade();
    const from = audio.volume,
      begin = performance.now();
    function tick(now: number) {
      const fraction = Math.max(0, Math.min(1, (now - begin) / ms));
      audio.volume = from + (to - from) * fraction;
      if (fraction < 1) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        done?.();
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function unavailable(request: number) {
    if (request !== token || suspended || held || !enabled || exhausted || blocked) return;
    stop();
    if (!navigator.onLine) {
      loaded = '';
      exhausted = true;
      save();
      render();
      return;
    }
    failures.add(id);
    failed(q, id);
    loaded = '';
    if (failures.size >= ids.length) {
      exhausted = true;
      save();
      render();
      return;
    }
    advance();
  }
  function advance() {
    const target = next(q, ids, q.history.at(-1));
    if (target) select(target);
    else {
      exhausted = true;
      save();
      render();
    }
  }
  function select(target: string, back = false) {
    stop();
    id = target;
    position = 0;
    loaded = '';
    backwards = back;
    play();
  }
  async function play() {
    if (suspended) return;
    enabled = true;
    blocked = exhausted = false;
    if (held) {
      stop();
      resume = true;
      save();
      render();
      return;
    }
    stop();
    const request = token;
    pending = true;
    audio.muted = muted;
    // Background tabs throttle requestAnimationFrame, so a fade-in would stall at 1%.
    // Hidden playback starts at the user's volume directly; foreground keeps its fade-in.
    audio.volume = document.hidden ? volume : Math.min(volume, 0.01);
    if (loaded !== id || audio.error) {
      loaded = id;
      audio.src = tracks[ids.indexOf(id)].src;
      if (position > 0) audio.currentTime = position;
    }
    render();
    save();
    timeout = window.setTimeout(() => unavailable(request), 20000);
    try {
      await audio.play();
      if (request !== token) return;
      clearTimeout(timeout);
      pending = false;
      // Only a fulfilled play() commits a selection to this round.
      started(q, id, backwards);
      backwards = false;
      failures.clear();
      // play() resolves asynchronously: the tab may have been hidden since it started.
      if (document.hidden) {
        cancelFade();
        audio.volume = volume;
      } else fade(volume, 1600);
    } catch (error) {
      if (request !== token) return;
      if ((error as Error).name === 'NotAllowedError') {
        stop();
        blocked = true;
      } else {
        unavailable(request);
        return;
      }
    }
    save();
    render();
  }
  function togglePlayback() {
    if (pending || !audio.paused || (held && resume)) {
      enabled = resume = false;
      stop();
      save();
      render();
    } else {
      failures.clear();
      if (exhausted && !q.remaining.length && !q.played.length)
        Object.assign(q, restore(ids, { history: q.history }));
      void play();
    }
  }
  function syncWorks() {
    // galleryPlayer marks the whole work-to-work transition as busy so BGM cannot
    // slip in during the brief gap between a natural end and the next track.
    const busy = document.documentElement.dataset.ryWorkBusy === '1' ||
      !!document.querySelector('audio[data-work][data-ry-active="1"]') ||
      Array.from(document.querySelectorAll<HTMLMediaElement>('audio[data-work],video')).some(
        (m) => !m.paused && !m.ended && !m.muted && m.volume > 0 && !m.error,
      );
    if (suspended || busy === held) return;
    held = busy;
    if (busy) {
      resume = enabled && !blocked && !exhausted && (pending || !audio.paused);
      if (pending || document.hidden) stop();
      else if (!audio.paused)
        fade(0, 120, () => {
          stop();
          save();
          render();
        });
    } else {
      const restart = resume && enabled;
      resume = false;
      if (restart) void play();
    }
    render();
  }
  for (const event of ['play', 'playing', 'pause', 'ended', 'volumechange', 'emptied', 'error']) {
    document.addEventListener(
      event,
      (e) => {
        if (e.target instanceof HTMLMediaElement && e.target !== audio) syncWorks();
      },
      true,
    );
  }
  document.addEventListener('ry-work-busy', syncWorks);
  document.addEventListener('astro:after-swap', () => {
    expand(false);
    syncWorks();
  });
  window.addEventListener('resize', () => {
    if (!panel.hidden) place();
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !root.contains(e.target as Node)) expand(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      expand(false);
      fab.focus();
    }
  });
  fab.onclick = () => {
    const prompt = root.dataset.status === 'prompt';
    expand(panel.hidden);
    if (prompt) togglePlayback();
  };
  toggle.onclick = togglePlayback;
  get('.next').onclick = () => {
    failures.clear();
    advance();
  };
  prev.onclick = () => {
    failures.clear();
    select(q.history.at(-2)!, true);
  };
  root.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => {
    b.onclick = () => {
      failures.clear();
      select(b.dataset.id!);
    };
  });
  mute.onclick = () => {
    audio.muted = muted = !muted;
    save();
    render();
  };
  slider.oninput = () => {
    volume = Number(slider.value);
    if (!held) {
      cancelFade();
      audio.volume = volume;
    }
    save();
  };
  audio.onended = () => {
    if (!suspended && enabled && !held && audio.ended) advance();
  };
  audio.onerror = () => {
    if (audio.error && loaded === id) unavailable(token);
  };
  audio.ontimeupdate = () => {
    if (Date.now() - lastWrite > 1500) {
      save();
      lastWrite = Date.now();
    }
  };
  window.addEventListener('online', () => {
    if (enabled && exhausted) togglePlayback();
  });
  window.addEventListener('pagehide', () => {
    suspended = true;
    save();
    stop();
  });
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    suspended = held = resume = false;
    syncWorks();
    if (enabled && !blocked && !exhausted) void play();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      save();
      if (held) stop();
      else {
        // Cancel an unfinished foreground fade-in and restore the configured volume.
        cancelFade();
        audio.volume = volume;
      }
    }
  });
  audio.volume = volume;
  audio.muted = muted;
  render();
  syncWorks();
  if (enabled) void play();
}
