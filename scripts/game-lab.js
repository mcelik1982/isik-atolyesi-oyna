import {nextAfterVideo,videoAfterTask} from './optics.js';
import {createExperiment,traceExperiment,setObjectAngle,objectPoint,moveLabObject,mirrorOrder,easyMirrorAngle,rotationHandles,rotationFromHandle} from './overhead-lab.js';
import {createLab3D,loadLabModels} from './lab-3d.js';
import {needsLandscape,nearestTouchHandle,acceptsPointer} from './mobile-support.js';
const W=1000,H=562.5,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const ARRIVAL_MS=1900;
const ease=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const INTRO_SECOND_PART=8;
const VIDEO_NAMES=['Deneye başlıyoruz','Işığın yönünü değiştir','Yeni bir ışık yolu','Işık atölyesi','Birlikte başardık'];
const mirrorSelection=index=>({type:'mirror',index});
const sameSelection=(a,b)=>a?.type===b?.type&&a?.index===b?.index;

export async function mountGame({resolveAsset,host=document.body}){
 document.getElementById('isik-oyun')?.remove();
 const root=document.createElement('main');root.id='isik-oyun';root.lang='tr';
 root.innerHTML=`<div class="game-frame">
  <section class="screen cover" data-screen="cover"><div class="cover-copy"><p>HAKAN VE BİLGE İLE</p><h1>Işık Atölyesi</h1><button data-action="start" disabled>Hazırlanıyor…</button><p class="load-error" role="alert" hidden></p></div></section>
  <section class="screen cinema" data-screen="video" hidden><video playsinline preload="metadata" aria-label="Hakan ve Bilge deney videosu"></video><div class="video-hud"><span data-id="video-label"></span><button data-action="pause">Duraklat</button><button data-action="replay">Tekrar izle</button><button data-action="sound-video">Sesi kapat</button><button data-fullscreen>Tam ekran</button></div><div class="gate" hidden><div><h2 data-id="gate-title"></h2><p data-id="gate-text"></p><button data-action="resume">Devam et</button></div></div></section>
  <section class="screen table-scene" data-screen="task" hidden>
   <canvas width="2000" height="1125" tabindex="0" aria-label="Deney masası. Aynaları, ışık kaynağını ve yıldızı sürükleyebilirsin. Aynanın üzerinde sağa veya sola sürükleyerek kolayca çevirebilirsin."></canvas>
   <div class="task-toolbar">
    <div class="workshop-brand"><span class="brand-symbol" aria-hidden="true"><svg viewBox="0 0 32 36" width="30" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M11 3h10v3l-2 2v9l9 13q2 3-2 3H6q-4 0-2-3l9-13V8l-2-2Z"/><path fill="currentColor" fill-opacity=".35" d="m8 25 5-2 5 2 5-1 5 7H4Z"/><circle cx="16" cy="20" r="1"/><circle cx="19" cy="28" r="1"/></svg></span><div><strong>Işık Atölyesi</strong><span>Deney Alanı · Aynalarla Yıldız</span></div></div>
    <span class="task-counter" data-id="task-number" aria-label="Görev ilerlemesi"></span>
    <div class="toolbar-actions"><button data-action="listen">Dinle</button><button data-action="reset">Başlangıç düzeni</button><button data-action="sound-task">Sesi kapat</button><button data-fullscreen>Tam ekran</button></div>
   </div>
   <div class="lab-controls">
    <div class="control-panel">
     <div class="control-heading"><span aria-hidden="true">☷</span><strong>Deney<br>Kontrolleri</strong></div>
     <div class="progress-group"><p data-id="progress" aria-live="polite"></p><div class="mirror-indicators" data-id="mirror-indicators" aria-hidden="true"></div></div>
     <div class="edit-group"><button data-action="edit" aria-pressed="false">Düzeneği değiştir</button></div>
     <div class="selection-group"><div class="object-tabs" data-id="objects" aria-label="Deney nesneleri"></div></div>
     <div class="rotation-group"><div class="turn-buttons"><button data-action="rotate-left" aria-label="Seçili nesneyi sola çevir">↶ Sola</button><button data-action="rotate-right" aria-label="Seçili nesneyi sağa çevir">Sağa ↷</button></div></div>
     <label class="angle-setting"><span class="sr-only">Seçili nesnenin açısı</span><input data-id="angle" type="range" min="0" max="360" step="1" aria-label="Seçili nesnenin açısı"></label>
     <button data-action="light" aria-pressed="false">Işığı aç</button>
    </div>
    <p data-id="instruction" class="control-instruction"></p>
   </div>
   <p class="sr-only" data-id="status" aria-live="polite"></p>
   <div class="success" hidden><p>Yıldız aydınlandı!</p><button data-action="continue">Devam et</button></div>
  </section>
  <section class="screen cover finish" data-screen="finish" hidden><div class="cover-copy"><h1>Birlikte başardık!</h1><button data-action="restart">Yeniden oyna</button></div></section>
 </div><section class="rotate-notice" role="dialog" aria-modal="true" aria-labelledby="rotate-title" hidden><div class="rotate-phone" aria-hidden="true"><span>↻</span></div><h2 id="rotate-title">Ekranı yan çevir</h2><p>Deney masası daha rahat görünsün diye<br>telefonunu veya tabletini yatay tut.</p><p class="rotate-progress">Oyunun kaldığı yer korunuyor.</p></section>`;
 host.append(root);
 const el=id=>root.querySelector(`[data-id="${id}"]`),action=name=>root.querySelector(`[data-action="${name}"]`);
 const video=root.querySelector('video'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
 const tableScene=root.querySelector('.table-scene'),toolbar=root.querySelector('.task-toolbar');
 const dock=root.querySelector('.lab-controls');
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const abort=new AbortController(),urls=new Map(),images=new Map();
 const s={screen:'cover',task:0,video:0,combinedIntro:false,videoReady:false,experiment:null,selection:mirrorSelection(0),drag:null,generation:0,done:false,muted:false,
  beam:0,hitSince:null,intensity:0,lastTime:0,mobileBlocked:false,resumeVideo:false,pendingNextVideo:null,pointerKind:'mouse'};
 let frame=0,voice=null,voiceEnd=null,voiceToken=0,lab3d=null,repeatDelay=null,repeatTick=null;
 const on=(target,type,fn,options={})=>target.addEventListener(type,fn,{signal:abort.signal,...options});
 const asset=name=>{if(!urls.has(name)){const request=Promise.resolve().then(()=>resolveAsset(name));urls.set(name,request);request.catch(()=>urls.delete(name));}return urls.get(name);};
 function show(name){s.screen=name;root.dataset.screen=name;root.querySelectorAll('[data-screen]').forEach(section=>section.hidden=section.dataset.screen!==name);}
 function stopVoice(){voiceToken++;if(voice){voice.pause();voice.onended=null;voice.onerror=null;voice=null;}if(voiceEnd){voiceEnd();voiceEnd=null;}}
 async function speak(name){stopVoice();if(s.muted||s.mobileBlocked)return;const token=voiceToken,url=await asset(name);if(token!==voiceToken||s.muted||s.mobileBlocked)return;return new Promise(resolve=>{const audio=new Audio(url);voice=audio;voiceEnd=resolve;const end=()=>{if(voice===audio){voice=null;voiceEnd=null;}resolve();};audio.onended=end;audio.onerror=end;audio.play().catch(end);});}
 function mute(){s.muted=!s.muted;video.muted=s.muted;if(s.muted)stopVoice();['sound-video','sound-task'].forEach(name=>action(name).textContent=s.muted?'Sesi aç':'Sesi kapat');}
 function gate(title,text,retry=false){el('gate-title').textContent=title;el('gate-text').textContent=text;action('resume').dataset.retry=String(retry);action('resume').textContent=retry?'Yeniden yükle':'Videoyu sürdür';root.querySelector('.gate').hidden=false;}
 function videoFailure(error){console.error(`Video ${s.video+1}`,error,video.error);if(error?.name==='NotAllowedError')return gate('Videoyu sürdürelim','Devam etmek için düğmeye tıkla.');const messages={1:'Oynatma kesildi.',2:'Video yüklenemedi.',3:'Video çözümlenemedi.',4:'Video adresi veya biçimi desteklenmiyor.'};gate('Video başlatılamadı',`Video ${s.video+1}: ${messages[video.error?.code]||error?.message||'Yeniden yüklemeyi dene.'}`,true);}
 async function playVideo(index){
  const generation=++s.generation;cancelAnimationFrame(frame);stopVoice();video.pause();s.video=index;s.videoReady=false;s.done=false;s.hitSince=null;
  s.combinedIntro=index===0;
  s.resumeVideo=false;root.querySelector('.video-hud').hidden=false;root.querySelector('.gate').hidden=true;show('video');
  el('video-label').textContent=`${index+1} / 5 · ${VIDEO_NAMES[index]}`;action('pause').textContent='Duraklat';
  try{const url=await asset(s.combinedIntro?'video-giris.mp4':`video${index+1}.mp4`);if(generation!==s.generation)return;video.src=url;video.muted=s.muted;video.load();s.videoReady=true;if(s.mobileBlocked){s.resumeVideo=true;action('pause').textContent='Devam et';return;}await video.play();}catch(error){if(generation===s.generation&&s.screen==='video')videoFailure(error);}
 }
 function updateVideoArrival(){
  if(s.screen!=='video'||!s.videoReady||video.readyState<1||!Number.isFinite(video.duration))return;
  if(s.combinedIntro){
   s.video=video.currentTime>=INTRO_SECOND_PART?1:0;
   el('video-label').textContent=`${s.video+1} / 5 · ${VIDEO_NAMES[s.video]}`;
  }
  const next=nextAfterVideo(s.video);
  if(video.ended)afterVideo();
 }
 function afterVideo(){
  if(s.screen!=='video'||s.mobileBlocked||document.hidden)return;
  const next=nextAfterVideo(s.video);
  if(next.type==='video')return playVideo(next.index);
  if(next.type==='finish'){++s.generation;stopVoice();return show('finish');}
  video.pause();
  if(reducedMotion.matches)return enterTask(next.index,true);
  startArrival(next.index);
 }
 function startArrival(index){
  const generation=++s.generation;
  const photo=document.createElement('canvas');
  photo.width=video.videoWidth;photo.height=video.videoHeight;
  photo.getContext('2d').drawImage(video,0,0);
  const experiment=createExperiment(index);
  root.dataset.screen=s.screen='transition';
  root.querySelector('.video-hud').hidden=true;
  tableScene.hidden=false;tableScene.inert=true;
  toolbar.hidden=true;dock.hidden=true;root.querySelector('.success').hidden=true;
  let elapsed=0,previous=null;
  function step(time){
   if(generation!==s.generation)return;
   if(s.mobileBlocked||document.hidden){previous=null;frame=requestAnimationFrame(step);return;}
   if(previous!==null)elapsed+=Math.min(85,time-previous);
   previous=time;
   const progress=Math.min(1,elapsed/ARRIVAL_MS);
   const push=ease(progress/.4);
   const framing={zoom:1+.805*push,originX:.5,originY:.8,shiftY:-.067*push};
   ctx.setTransform(2,0,0,2,0,0);
   ctx.drawImage(photo,-W*.5*(framing.zoom-1),H*(framing.shiftY-.8*(framing.zoom-1)),W*framing.zoom,H*framing.zoom);
   // The virtual camera begins aligned to the tabletop before moving into play.
   const rise=ease((progress-.30)/.70);
   const opacity=ease((progress-.25)/.30);
   if(opacity>0){
    ctx.globalAlpha=opacity;
    ctx.drawImage(lab3d.render(experiment,rise,0,[],0,framing),0,0,W,H);
    ctx.globalAlpha=1;
   }
   if(progress===1){enterTask(index,true);return;}
   frame=requestAnimationFrame(step);
  }
  frame=requestAnimationFrame(step);
 }
 function enterTask(index,arrived=false){
  const generation=++s.generation;cancelAnimationFrame(frame);stopVoice();
  s.task=index;s.experiment=createExperiment(index);s.selection=mirrorSelection(mirrorOrder(index)[0]);
  tableScene.dataset.task=String(index+1);
  s.drag=null;s.done=false;s.beam=0;s.hitSince=null;s.intensity=0;s.lastTime=0;
  el('status').textContent='';el('task-number').textContent=(index+1)+' / 3';
  root.querySelector('.success').hidden=true;action('reset').disabled=false;
  canvas.style.cursor='';tableScene.inert=false;
  tableScene.classList.toggle('is-arrival',arrived);
  show('task');toolbar.hidden=false;dock.hidden=false;
  buildSelectors();controls();canvas.focus({preventScroll:true});tick();
  wait(600).then(()=>{if(generation===s.generation)speak('gorev'+(index+1)+'.wav');});
 }
 function selections(){return[...s.experiment.mirrors.map((_,index)=>mirrorSelection(index)),{type:'source'},{type:'star'}];}
 function name(selection){return selection.type==='mirror'?`Ayna ${selection.index+1}`:selection.type==='source'?'Işık kaynağı':'Yıldız';}
 function buildSelectors(){el('mirror-indicators').replaceChildren(...s.experiment.mirrors.map(()=>document.createElement('i')));el('objects').replaceChildren();selections().forEach(selection=>{const button=document.createElement('button');button.textContent=name(selection);button.dataset.type=selection.type;if(selection.index!==undefined)button.dataset.index=String(selection.index);button.setAttribute('aria-pressed',String(sameSelection(selection,s.selection)));on(button,'click',()=>select(selection));el('objects').append(button);});}
 function select(selection){if(s.done)return;s.selection={...selection};controls();el('status').textContent=`${name(selection)} seçildi.`;}
 function currentAngle(){return s.selection.type==='mirror'?s.experiment.mirrors[s.selection.index].angle:s.experiment.sourceAngle;}
 function controls(){
  const rotatable=s.selection.type!=='star',mirror=s.selection.type==='mirror',angle=currentAngle();
  const displayAngle=mirror?((angle%360)+360)%360:angle;
  el('angle').hidden=!rotatable;el('angle').min=mirror?'0':'-180';el('angle').max=mirror?'360':'180';el('angle').step='1';el('angle').value=String(displayAngle);el('angle').disabled=s.done;
  ['rotate-left','rotate-right'].forEach(key=>{action(key).hidden=!rotatable;action(key).disabled=s.done;});
  action('light').textContent=s.experiment.lightOn?'Işığı kapat':'Işığı aç';action('light').setAttribute('aria-pressed',String(s.experiment.lightOn));action('light').disabled=s.done;
  el('objects').querySelectorAll('button').forEach((button,i)=>{const choice=selections()[i];button.setAttribute('aria-pressed',String(sameSelection(choice,s.selection)));button.disabled=s.done;button.hidden=!s.experiment.editing&&choice.type!=='mirror';});
  action('edit').textContent=s.experiment.editing?'Düzeni sabitle':'Düzeneği değiştir';action('edit').setAttribute('aria-pressed',String(s.experiment.editing));action('edit').disabled=s.done;
  if(!s.done)el('instruction').textContent=s.experiment.editing?'Nesneleri sürükle, aynaları çevir.':'Işığı aç. Aynaları sırayla çevir: '+mirrorOrder(s.task).map(i=>i+1).join(' → ')+' → yıldız.';
 }
 function changed(){s.beam=s.experiment.lightOn?4000:0;s.hitSince=null;controls();}
 function rotate(angle){if(s.done||s.screen!=='task'||s.selection.type==='star')return;const requested=Math.round(angle*10)/10,value=s.selection.type==='mirror'?easyMirrorAngle(s.task,s.experiment,s.selection.index,requested):requested;setObjectAngle(s.experiment,s.selection,value);changed();}
 function toggleLight(){if(s.done)return;s.experiment.lightOn=!s.experiment.lightOn;changed();}
 function point(e){const r=canvas.getBoundingClientRect();return lab3d.unproject({x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H})||{x:-1000,y:-1000};}
 function angleHandles(selection=s.selection){if(selection.type==='star'||s.done)return[];const object=objectPoint(s.experiment,selection),angle=selection.type==='mirror'?object.angle:s.experiment.sourceAngle;return rotationHandles(object,angle,selection.type==='mirror');}
 function hitAngleHandle(p){const choices=[s.selection,...selections().filter(x=>x.type==='mirror'&&!sameSelection(x,s.selection))],r=canvas.getBoundingClientRect(),screen=p=>{const q=lab3d.project(p);return{x:q.x*r.width/W,y:q.y*r.height/H};},candidates=choices.flatMap(selection=>angleHandles(selection).map(handle=>({...screen(handle),handle,selection}))),hit=nearestTouchHandle(candidates,screen(p),s.pointerKind==='touch'?28:16);return hit?{...hit.handle,selection:hit.selection}:null;}
 function hitObject(p){return lab3d.pick(lab3d.project(p));}
 on(canvas,'pointerdown',e=>{
    if(s.screen!=='task'||s.done||s.mobileBlocked||e.button!==0||s.drag)return;e.preventDefault();s.pointerKind=e.pointerType||'mouse';canvas.focus({preventScroll:true});const p=point(e),handle=hitAngleHandle(p);
  if(handle){select(handle.selection);s.drag={mode:'rotate',selection:{...s.selection},side:handle.side,originalAngle:currentAngle()};}
  else{const selection=hitObject(p);if(!selection)return;select(selection);if(!s.experiment.editing){if(selection.type!=='mirror')return;s.drag={mode:'surface-rotate',selection:{...selection},startX:e.clientX,originalAngle:currentAngle()};}else{const object=objectPoint(s.experiment,selection);s.drag={mode:'move',selection:{...selection},start:p,original:{...object},offset:{x:p.x-object.x,y:p.y-object.y},moved:false};}}
  s.drag.pointerId=e.pointerId;canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';s.hitSince=null;
 });
 on(canvas,'pointermove',e=>{
  if(s.mobileBlocked||!acceptsPointer(s.drag,e)||s.screen!=='task')return;const p=point(e),drag=s.drag;if(!drag){s.pointerKind=e.pointerType||'mouse';const handle=hitAngleHandle(p),hit=hitObject(p);canvas.style.cursor=handle?'crosshair':hit?.type==='mirror'&&!s.experiment.editing?'ew-resize':hit?'grab':'default';return;}
  if(drag.mode==='surface-rotate'){rotate(drag.originalAngle+(e.clientX-drag.startX)*.25);return;}
  if(drag.mode==='rotate'){const object=objectPoint(s.experiment,s.selection);rotate(rotationFromHandle(p,object,drag.side));return;}
  if(Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>3)drag.moved=true;
  if(drag.moved){moveLabObject(s.task,s.experiment,drag.selection,{x:p.x-drag.offset.x,y:p.y-drag.offset.y});changed();}
 });
 on(canvas,'pointerup',e=>{if(!s.drag||!acceptsPointer(s.drag,e))return;s.drag=null;canvas.style.cursor='grab';s.hitSince=null;controls();});
 function cancelDrag(){if(!s.drag)return;if(s.drag.mode==='move')Object.assign(objectPoint(s.experiment,s.drag.selection),s.drag.original);else setObjectAngle(s.experiment,s.drag.selection,s.drag.originalAngle);s.drag=null;changed();}
 on(canvas,'pointercancel',e=>{if(acceptsPointer(s.drag,e))cancelDrag();});on(canvas,'lostpointercapture',e=>{if(s.drag&&acceptsPointer(s.drag,e))cancelDrag();});
 on(canvas,'wheel',e=>{if(s.screen!=='task'||s.done||s.selection.type==='star')return;e.preventDefault();rotate(currentAngle()+(e.deltaY<0?1:-1)*(e.altKey?.1:e.shiftKey?5:1));},{passive:false});
 on(canvas,'keydown',e=>{
  if(s.screen!=='task'||s.mobileBlocked)return;
  if(e.key==='Escape')return cancelDrag();if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||s.done)return;e.preventDefault();
  if(e.shiftKey||s.selection.type==='star'){const object=objectPoint(s.experiment,s.selection);moveLabObject(s.task,s.experiment,s.selection,{x:object.x+(e.key==='ArrowLeft'?-2:e.key==='ArrowRight'?2:0),y:object.y+(e.key==='ArrowUp'?-2:e.key==='ArrowDown'?2:0)});changed();}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotate(currentAngle()+(e.key==='ArrowLeft'?-1:1));
 });
 function draw(time){
  ctx.setTransform(2,0,0,2,0,0);
  const dt=s.lastTime?Math.min(50,Math.max(1,time-s.lastTime)):16;s.lastTime=time;
  const result=traceExperiment(s.task,s.experiment);
  if(s.experiment.lightOn)s.beam=Math.min(4000,s.beam+dt*2);
  const reached=s.experiment.lightOn&&result.success&&s.beam>=result.length;
  s.intensity+=(Number(reached||s.done)-s.intensity)*(1-Math.exp(-dt/95));
  ctx.drawImage(lab3d.render(s.experiment,1,s.intensity,s.experiment.lightOn?result.points:[],s.beam),0,0,W,H);
  s.experiment.mirrors.forEach((m,i)=>{const p=lab3d.project(m,3);ctx.fillStyle=s.experiment.lightOn&&result.used.includes(i)?'#b7f3cb':'#e1e8ed';ctx.textAlign='center';ctx.font='bold 12px Segoe UI';ctx.fillText(`${i+1}${s.experiment.lightOn&&result.used.includes(i)?' ✓':''}`,p.x,p.y+27);});ctx.textAlign='left';
  if(s.intensity>.005){const p=lab3d.project(s.experiment.star),image=images.get('yildiz-parlama.png'),w=185,h=w*image.height/image.width;ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=s.intensity*(.95+.05*Math.sin(time/170));ctx.drawImage(image,p.x-w/2,p.y-h/2,w,h);ctx.restore();}
  if(!s.done){const handles=angleHandles(),object=objectPoint(s.experiment,s.selection),centre=lab3d.project(object);ctx.save();ctx.strokeStyle='#ffe4a5aa';ctx.lineWidth=1.4;ctx.setLineDash([3,4]);ctx.beginPath();for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,p=lab3d.project({x:object.x+Math.cos(a)*43,y:object.y+Math.sin(a)*43});ctx[i?'lineTo':'moveTo'](p.x,p.y);}ctx.stroke();ctx.setLineDash([]);for(const handle of handles){const p=lab3d.project(handle);ctx.strokeStyle='#b8efff';ctx.beginPath();ctx.moveTo(centre.x,centre.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle='#eeffff';ctx.beginPath();ctx.arc(p.x,p.y,6,0,Math.PI*2);ctx.fill();}ctx.restore();}
  const progress='Işık yolundaki aynalar: '+(s.experiment.lightOn?result.used.length:0)+' / '+s.experiment.mirrors.length;
  el('mirror-indicators').querySelectorAll('i').forEach((indicator,i)=>indicator.classList.toggle('is-lit',s.experiment.lightOn&&result.used.includes(i)));
  if(el('progress').textContent!==progress)el('progress').textContent=progress;
  if(!s.done){
   if(reached&&!result.allUsed)el('instruction').textContent=`Yıldız ışık aldı. Görev için ${s.experiment.mirrors.length} aynayı da ışık yoluna kat.`;
   if(result.eligible&&reached&&!s.drag){if(s.hitSince===null)s.hitSince=time;if(time-s.hitSince>=800)complete();}else s.hitSince=null;
  }
 }
 function tick(time=0){if(s.screen!=='task')return;if(!s.mobileBlocked)draw(time);else s.lastTime=0;frame=requestAnimationFrame(tick);}
 async function complete(){
  if(s.done)return;s.done=true;s.drag=null;action('reset').disabled=true;dock.hidden=true;root.querySelector('.success').hidden=false;
  el('status').textContent='Başardın! Yıldız aydınlandı.';const generation=s.generation;await wait(1200);if(generation!==s.generation)return;await speak('basari.wav');if(generation!==s.generation)return;await wait(700);if(generation===s.generation){if(s.mobileBlocked)s.pendingNextVideo=videoAfterTask(s.task);else playVideo(videoAfterTask(s.task));}
 }
 on(action('start'),'click',()=>playVideo(0));on(video,'ended',updateVideoArrival);on(video,'error',()=>{if(s.screen==='video')videoFailure(video.error);});
 on(video,'timeupdate',updateVideoArrival);on(video,'seeked',updateVideoArrival);
 on(action('pause'),'click',()=>{if(video.paused)video.play().then(()=>action('pause').textContent='Duraklat').catch(videoFailure);else{video.pause();action('pause').textContent='Devam et';}});on(action('replay'),'click',()=>playVideo(s.video));
 on(action('resume'),'click',async()=>{if(action('resume').dataset.retry==='true')return playVideo(s.video);try{await video.play();root.querySelector('.gate').hidden=true;}catch(error){videoFailure(error);}});
 ['sound-video','sound-task'].forEach(name=>on(action(name),'click',mute));on(action('listen'),'click',()=>{if(!s.done)speak(`gorev${s.task+1}.wav`);});on(action('reset'),'click',()=>{if(!s.done)enterTask(s.task);});
 on(action('rotate-left'),'click',()=>rotate(currentAngle()-3));on(action('rotate-right'),'click',()=>rotate(currentAngle()+3));on(el('angle'),'input',()=>rotate(Number(el('angle').value)));on(action('light'),'click',toggleLight);on(action('edit'),'click',()=>{if(s.done)return;s.experiment.editing=!s.experiment.editing;cancelDrag();if(!s.experiment.editing&&s.selection.type!=='mirror')s.selection=mirrorSelection(mirrorOrder(s.task)[0]);controls();});
 function stopRepeat(){clearTimeout(repeatDelay);clearInterval(repeatTick);repeatDelay=repeatTick=null;}
 function updateMobile(){
  const blocked=needsLandscape(innerWidth,innerHeight),was=s.mobileBlocked;s.mobileBlocked=blocked;
  root.querySelector('.rotate-notice').hidden=!blocked;root.querySelector('.game-frame').inert=blocked;
  if(blocked&&!was){stopRepeat();cancelDrag();s.hitSince=null;stopVoice();if(s.screen==='video'&&!video.paused){s.resumeVideo=true;video.pause();action('pause').textContent='Devam et';}}
  if(!blocked&&was){s.lastTime=0;s.hitSince=null;updateVideoArrival();if(s.pendingNextVideo!==null){const next=s.pendingNextVideo;s.pendingNextVideo=null;s.resumeVideo=false;playVideo(next);}else if(s.resumeVideo&&s.screen==='video'){s.resumeVideo=false;video.play().then(()=>action('pause').textContent='Duraklat').catch(videoFailure);}}
 }
 on(window,'resize',updateMobile);on(window,'orientationchange',updateMobile);updateMobile();
 const viewport=document.querySelector('meta[name="viewport"]');if(viewport&&!viewport.content.includes('viewport-fit'))viewport.content+=', viewport-fit=cover';
 root.querySelectorAll('[data-fullscreen]').forEach(button=>{button.hidden=!root.requestFullscreen;on(button,'click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}catch(error){el('status').textContent='Tam ekran bu tarayıcıda kullanılamıyor.';}});});
 on(document,'fullscreenchange',()=>{root.querySelectorAll('[data-fullscreen]').forEach(button=>button.textContent=document.fullscreenElement?'Küçült':'Tam ekran');updateMobile();});
 for(const [key,step] of [['rotate-left',-3],['rotate-right',3]]){on(action(key),'pointerdown',e=>{if(e.button!==0||s.done)return;stopRepeat();repeatDelay=setTimeout(()=>{rotate(currentAngle()+step);repeatTick=setInterval(()=>rotate(currentAngle()+step),120);},350);});on(action(key),'pointerleave',stopRepeat);}
 on(window,'pointerup',stopRepeat);on(window,'pointercancel',stopRepeat);on(window,'blur',stopRepeat);
 on(action('continue'),'click',()=>{if(s.done)playVideo(videoAfterTask(s.task));});on(action('restart'),'click',()=>{++s.generation;stopVoice();video.pause();show('cover');});
 on(document,'visibilitychange',()=>{if(document.hidden){if(s.screen==='video'&&!video.paused){video.pause();action('pause').textContent='Devam et';}stopVoice();}else updateVideoArrival();});
 try{
  const names=['baslangic.png','bitis.png','yildiz-parlama.png'];
  const imageLoads=names.map(async name=>{const image=new Image();image.src=await asset(name);await image.decode();images.set(name,image);});
  const [models]=await Promise.all([asset('isik-duzenegi.glb').then(loadLabModels),...imageLoads]);

  root.querySelector('[data-screen="cover"]').style.backgroundImage=`url("${await asset('baslangic.png')}")`;root.querySelector('[data-screen="finish"]').style.backgroundImage=`url("${await asset('bitis.png')}")`;
  lab3d=createLab3D(models);
  lab3d.render(createExperiment(2));
  action('start').disabled=false;action('start').textContent='Başla';show('cover');
 }catch(error){console.error(error);const message=root.querySelector('.load-error');message.hidden=false;message.textContent='Görseller veya 3B düzenek yüklenemedi: '+error.message;}
 return{dispose(){++s.generation;abort.abort();stopRepeat();stopVoice();video.pause();cancelAnimationFrame(frame);lab3d?.dispose();root.remove();}};
}
