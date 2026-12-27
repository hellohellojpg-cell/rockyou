let cleanup: (()=>void) | undefined;

function setupCinema() {
  cleanup?.();
  const root = document.querySelector<HTMLElement>('.cinema');
  if (!root) return;
  const controller = new AbortController();
  const {signal} = controller;
  const get = <T extends HTMLElement = HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const video = get<HTMLVideoElement>('video') as HTMLVideoElement & {webkitEnterFullscreen?:()=>void};
  const stage = get('.projection');
  const bar = get('.cine-bar');
  const seek = get<HTMLInputElement>('[data-position]');
  const level = get<HTMLInputElement>('[data-level]');
  const speed = get<HTMLSelectElement>('select');
  const glow = get('[data-action=glow]');
  const loop = get('[data-action=loop]');
  const message = get('.cine-message');
  const preference = 'rockyou:cinema:glow';
  let idle = 0, notice = 0, frame = 0, dragging = false, started = false;
  function tell(text:string) {
    clearTimeout(notice);
    message.textContent = text;
    notice = window.setTimeout(()=>message.textContent='',3500);
  }
  function reveal() {
    clearTimeout(idle);
    root.classList.remove('idle');
    if (!video.paused && !dragging) idle = window.setTimeout(()=>{
      if (!video.paused && !dragging && !speed.matches(':focus')) root.classList.add('idle');
    },3000);
  }
  function label(action:string,text:string,icon?:string) {
    root.querySelectorAll<HTMLButtonElement>('[data-action='+action+']').forEach(b=>{
      b.title = text;
      b.setAttribute('aria-label',text);
      if (icon) b.querySelector('use')!.setAttribute('href','#cine-'+icon);
    });
  }
  function setLight(mode:string) {
    const playing = mode==='play'||mode==='resume';
    root.dataset.light=mode;
    root.classList.toggle('running',playing);
    label('play',playing?'暂停':'播放',playing?'pause':'play');
    reveal();
  }
  function setGlow(on:boolean) {
    root.dataset.glow = on?'on':'off';
    glow.setAttribute('aria-pressed',String(on));
    glow.title = on?'环境映光已开启':'环境映光已关闭';
  }
  function clock(n:number) {
    const seconds = Math.max(0,Math.floor(n));
    const parts = [Math.floor(seconds/60)%60,seconds%60];
    if (seconds>=3600) parts.unshift(Math.floor(seconds/3600));
    return parts.map(v=>String(v).padStart(2,'0')).join(':');
  }
  function progress() {
    const length = video.duration;
    if (!Number.isFinite(length) || length<=0) return;
    seek.disabled = false;
    seek.max = String(length);
    if (!dragging) seek.value = String(video.currentTime);
    const t = Number(seek.value);
    seek.style.setProperty('--fill',100*t/length+'%');
    seek.setAttribute('aria-valuetext',clock(t));
    get('[data-elapsed]').textContent = clock(t);
    get('[data-duration]').textContent = clock(length);
  }
  function size() {
    if (video.videoHeight) get('.reel').style.setProperty('--ratio',String(video.videoWidth/video.videoHeight));
    progress();
  }
  function volume() {
    const silent = video.muted || !video.volume;
    level.value = String(silent?0:video.volume);
    level.style.setProperty('--fill',100*Number(level.value)+'%');
    label('mute',silent?'恢复声音':'静音',silent?'silent':'sound');
  }
  function mute() {
    video.muted = !video.muted && video.volume>0;
    if (!video.volume) video.volume=1;
    volume();
  }
  function fail() {
    setLight('failed');
    tell('视频暂时无法播放，点击播放重试');
  }
  function toggle() {
    if (!video.paused) return video.pause();
    if (video.error) video.load();
    video.play().catch(error=>{
      if (!signal.aborted && error.name!=='AbortError') fail();
    });
  }
  function fullState() {
    const active = !!document.fullscreenElement || stage.classList.contains('expanded');
    label('full',active?'退出全屏':'全屏',active?'shrink':'expand');
    reveal();
  }
  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(()=>{});
      return;
    }
    if (stage.classList.contains('expanded')) {
      stage.classList.remove('expanded');
    } else {
      try { await stage.requestFullscreen(); }
      catch {
        if (signal.aborted) return;
        try {
          if (!video.webkitEnterFullscreen) throw Error();
          video.webkitEnterFullscreen();
        } catch { stage.classList.add('expanded'); }
      }
    }
    fullState();
  }
  video.addEventListener('play',()=>{
    if (video.paused) return;
    document.dispatchEvent(new Event('work-start'));
    message.textContent='';
    label('play','暂停','pause');
    reveal();
  },{signal});
  video.addEventListener('playing',()=>{
    if (video.paused || root.classList.contains('running')) return;
    setLight(started && root.dataset.light==='pause'?'resume':'play');
    started=true;
  },{signal});
  video.addEventListener('pause',()=>{
    if (!video.paused || video.error) return;
    if (video.ended && !video.loop) setLight('end');
    else if (!video.ended) setLight('pause');
  },{signal});
  video.addEventListener('ended',()=>{ if (!video.loop) setLight('end'); },{signal});
  video.addEventListener('error',fail,{signal});
  video.addEventListener('volumechange',volume,{signal});
  video.addEventListener('loadedmetadata',size,{signal});
  video.addEventListener('resize',size,{signal});
  video.addEventListener('timeupdate',progress,{signal});
  video.addEventListener('durationchange',progress,{signal});
  let wakeOnly = false;
  video.addEventListener('pointerdown',e=>{
    wakeOnly = e.pointerType==='touch' && root.classList.contains('idle');
  },{signal});
  video.addEventListener('click',()=>{
    if (!wakeOnly) toggle();
    wakeOnly=false;
  },{signal});
  video.addEventListener('webkitendfullscreen',fullState,{signal});
  document.addEventListener('fullscreenchange',fullState,{signal});
  level.addEventListener('input',()=>{
    video.muted=false;
    video.volume=Number(level.value);
    volume();
  },{signal});
  seek.addEventListener('pointerdown',()=>{dragging=true;reveal();},{signal});
  for (const type of ['pointerup','pointercancel']) window.addEventListener(type,()=>{
    if (dragging) { dragging=false; reveal(); }
  },{signal});
  seek.addEventListener('input',()=>{
    video.currentTime=Number(seek.value);
    progress();
  },{signal});
  speed.addEventListener('change',()=>{video.playbackRate=Number(speed.value);speed.blur();reveal();},{signal});
  speed.addEventListener('blur',reveal,{signal});
  root.addEventListener('click',async event=>{
    const action = (event.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action;
    switch (action) {
      case 'play': toggle(); break;
      case 'mute': mute(); break;
      case 'loop':
        video.loop=!video.loop;
        loop.setAttribute('aria-pressed',String(video.loop));
        loop.title=video.loop?'单片循环已开启':'单片循环已关闭';
        tell(loop.title);
        break;
      case 'glow':
        setGlow(root.dataset.glow!=='on');
        try { localStorage.setItem(preference,root.dataset.glow!); } catch {}
        tell(glow.title);
        break;
      case 'full': void fullscreen(); break;
      case 'share': {
        const link = location.href;
        try { await navigator.clipboard.writeText(link); if (!signal.aborted) tell('链接已复制'); }
        catch { if (!signal.aborted) tell(link); }
      }
    }
  },{signal});
  for (const type of ['pointermove','pointerdown','focusin']) document.addEventListener(type,reveal,{signal,passive:true});
  document.addEventListener('keydown',event=>{
    reveal();
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (event.key==='Escape' && stage.classList.contains('expanded')) {
      void fullscreen();
      return;
    }
    if (target.closest('input,select,textarea,[contenteditable],dialog,.site-header,.music-player')) return;
    switch (event.key.toLowerCase()) {
      case ' ':
        if (target.closest('button,a')) return;
        if (!event.repeat) toggle();
        break;
      case 'arrowleft': case 'arrowright':
        if (Number.isFinite(video.duration)) video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(event.key==='ArrowRight'?5:-5)));
        break;
      case 'm': if (!event.repeat) mute(); break;
      case 'f': if (!event.repeat) void fullscreen(); break;
      default: return;
    }
    event.preventDefault();
  },{signal});
  cleanup=()=>{
    controller.abort();
    clearTimeout(idle);
    clearTimeout(notice);
    cancelAnimationFrame(frame);
    video.pause();
    stage.classList.remove('expanded');
    root.classList.remove('running','idle','enhanced');
    root.dataset.light='enter';
    cleanup=undefined;
  };
  window.addEventListener('pagehide',cleanup,{signal});
  document.addEventListener('astro:before-swap',cleanup,{signal});
  video.controls=false;
  loop.setAttribute('aria-pressed',String(video.loop));
  speed.value=String(video.playbackRate);
  root.classList.add('enhanced');
  setGlow(true);
  try { setGlow(localStorage.getItem(preference)!=='off'); } catch {}
  bar.querySelectorAll('button').forEach(b=>b.title=b.getAttribute('aria-label')!);
  size();
  volume();
  if (video.error) fail();
  else if (!video.paused) setLight('play');
  else {
    frame=requestAnimationFrame(()=>{
      frame=requestAnimationFrame(()=>{if(root.dataset.light==='enter') setLight('ready');});
    });
  }
}
document.addEventListener('astro:page-load',setupCinema);
window.addEventListener('pageshow',event=>{ if (event.persisted) setupCinema(); });
