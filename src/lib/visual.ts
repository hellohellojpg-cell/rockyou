function setupVisual() {
  const root = document.querySelector<HTMLElement>('.visual');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = 'true';
  const get = <T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
  const cards = [...root.querySelectorAll<HTMLElement>('.wall .work')];
  const photos = cards.filter(card=>card.dataset.type==='image');
  const tabs = root.querySelectorAll<HTMLButtonElement>('[data-kind]');
  const verse = get('.verse');
  const dialog = get<HTMLDialogElement>('.viewer');
  const stage = get('.stage');
  const img = get<HTMLImageElement>('.stage img');
  const caption = get('.viewer-caption');
  const authorLine = caption.querySelector<HTMLElement>('.viewer-author')!;
  const description = caption.querySelector<HTMLElement>('.viewer-description')!;
  const url = new URL(location.href);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, scale = 1, x = 0, y = 0, position = 0;
  function save(key:string,value?:string) {
    if (value) url.searchParams.set(key,value);
    else url.searchParams.delete(key);
    history.replaceState(history.state,'',url);
  }
  function filter(kind:string) {
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
    const visible = cards.filter(card=>{
      card.hidden = kind!=='all' && card.dataset.type!==kind;
      card.classList.remove('pair','solo','large','wide');
      card.style.setProperty('--ratio',card.dataset.ratio!);
      return !card.hidden;
    });
    // Keep entire rows together, including a featured work and two smaller neighbours.
    for (let i=0;i<visible.length;) {
      const left = visible.length-i;
      const count = left===4 ? 2 : Math.min(3,left);
      const row = visible.slice(i,i+count);
      const lead = row[0];
      const large = count===3 && (i===0 || lead.dataset.featured==='true');
      const ratio = large ? Number(lead.dataset.ratio) :
        row.reduce((sum,a)=>sum+Number(a.dataset.ratio),0)/count;
      row.forEach(card=>{
        card.style.setProperty('--shape',String(ratio));
        if (count===2) card.classList.add('pair');
      });
      if (count===1) lead.classList.add('solo');
      if (large) lead.classList.add('large');
      if (count===3) lead.classList.add('wide');
      i+=count;
    }
    // Mixed portrait collections flow at natural aspect ratios.
    get('.wall').classList.toggle('mixed',visible.some(card=>Number(card.dataset.ratio)<=1.2));
    verse.textContent = kind==='video'?'让时间再走一遍。':kind==='image'?'把时间留在这一刻。':'';
    if (!reduced.matches) verse.animate([{opacity:0},{opacity:.8}],{duration:380});
  }
  tabs.forEach(b=>b.addEventListener('click',()=>{
    const kind = b.dataset.kind!;
    save('type',kind==='all'?undefined:kind);
    if (!verse.textContent || reduced.matches) return filter(kind);
    const fade = verse.animate([{opacity:.8},{opacity:0}],{duration:150});
    fade.onfinish = ()=>{ if ((url.searchParams.get('type') || 'all')===kind) filter(kind); };
  }));
  function transform(next:number) {
    scale = Math.max(1,Math.min(5,next));
    const fit = Math.min(stage.clientWidth/img.naturalWidth,stage.clientHeight/img.naturalHeight);
    const bound = (v:number,size:number,box:number)=>{
      const limit = Math.max(0,(size*fit*scale-box)/2)||0;
      return Math.max(-limit,Math.min(limit,v));
    };
    x = bound(x,img.naturalWidth,stage.clientWidth);
    y = bound(y,img.naturalHeight,stage.clientHeight);
    img.style.transform = 'translate('+x+'px,'+y+'px) scale('+scale+')';
    stage.style.cursor = scale>1?'grab':'pointer';
  }
  function show(n:number) {
    index = (n+photos.length)%photos.length;
    const data = photos[index].dataset;
    if (!dialog.open) {
      position = scrollY;
      dialog.classList.remove('quiet');
      dialog.showModal();
    }
    x=y=0;
    transform(1);
    img.alt = data.title!;
    img.src = data.source!;
    get('[data-count]').textContent = (index+1)+' / '+photos.length;
    get('.viewer-caption h2').textContent = data.title!;
    get('.viewer-caption time').textContent = data.date!;
    const author = data.author;
    authorLine.replaceChildren();
    authorLine.hidden = !author;
    if (author) {
      const label = author + (data.authorCountry ? ' · '+data.authorCountry : '');
      if (data.authorUrl) {
        const link = document.createElement('a');
        link.href = data.authorUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = label;
        authorLine.append(link);
      } else {
        authorLine.textContent = label;
      }
    }
    description.textContent = data.description ?? '';
    description.hidden = !data.description;
    get('.viewer-caption [role=status]').textContent = '';
    save('art',data.id);
  }
  photos.forEach((card,i)=>{
    card.querySelector<HTMLAnchorElement>('.work-open')!.addEventListener('click',e=>{
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      show(i);
    });
  });
  dialog.addEventListener('close',()=>{
    if (!dialog.isConnected) return;
    save('art');
    window.scrollTo({top:position,behavior:'instant'});
  });
  const toggle = ()=>dialog.classList.toggle('quiet');
  dialog.addEventListener('click',async e=>{
    const button = (e.target as Element).closest('button');
    switch (button?.dataset.do) {
      case 'prev': show(index-1); break;
      case 'next': show(index+1); break;
      case 'close': dialog.close(); break;
      case 'hide': toggle(); break;
      case 'zoom-in': transform(scale+.5); break;
      case 'zoom-out': transform(scale-.5); break;
      case 'info':
        caption.hidden = !caption.hidden;
        button.setAttribute('aria-pressed',String(!caption.hidden));
        break;
      case 'copy': {
        const link = location.href;
        const message = get('.viewer-caption [role=status]');
        caption.hidden = false;
        get('[data-do=info]').setAttribute('aria-pressed','true');
        try { await navigator.clipboard.writeText(link); message.textContent='链接已复制'; }
        catch { message.textContent=link; }
      }
    }
  });
  dialog.addEventListener('keydown',e=>{
    if (e.key==='ArrowLeft') show(index-1);
    if (e.key==='ArrowRight') show(index+1);
    if (e.key==='+' || e.key==='=') transform(scale+.5);
    if (e.key==='-') transform(scale-.5);
    if (e.key.toLowerCase()==='h') toggle();
  });
  let drag: {id:number;left:number;top:number;x:number;y:number}|undefined;
  stage.addEventListener('pointerdown',e=>{
    if (!e.isPrimary) return;
    stage.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,left:e.clientX,top:e.clientY,x,y};
  });
  stage.addEventListener('pointermove',e=>{
    if (drag?.id!==e.pointerId || scale===1) return;
    x=drag.x+e.clientX-drag.left;
    y=drag.y+e.clientY-drag.top;
    transform(scale);
  });
  stage.addEventListener('pointercancel',()=>{ drag=undefined; });
  stage.addEventListener('pointerup',e=>{
    if (drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.left,dy=e.clientY-drag.top;
    drag=undefined;
    if (Math.hypot(dx,dy)<8) toggle();
    else if (scale===1 && Math.abs(dx)>Math.max(45,Math.abs(dy))) show(index+(dx<0?1:-1));
  });
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    transform(scale-Math.sign(e.deltaY)*.25);
  },{passive:false});
  const selected = photos.findIndex(a=>a.dataset.id===url.searchParams.get('art'));
  const kind = url.searchParams.get('type');
  filter(selected>=0 && kind==='video'?'image':kind==='video'||kind==='image'?kind:'all');
  if (selected>=0) show(selected);
}
document.addEventListener('astro:page-load',setupVisual);
