import {nextAfterVideo,videoAfterTask,createStoryProgress,createNarrationHistory,createMotionSound,STORY_TASK_TIMES,STORY_DURATION} from './optics.js';
import {createExperiment,traceExperiment,setObjectAngle,objectPoint,moveLabObject,mirrorOrder,easyMirrorAngle,rotationHandles,rotationFromHandle} from './overhead-lab.js';
import {createLab3D,loadLabModels} from './lab-3d.js';
import {needsLandscape,nearestTouchHandle,acceptsPointer,placeOverlay} from './mobile-support.js';
const W=1000,H=562.5,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const INTRO_SECOND_PART=8;
const VIDEO_NAMES=['Deneye başlıyoruz','Işığın yönünü değiştir','Yeni bir ışık yolu','Işık atölyesi','Birlikte başardık'];
const NARRATION=[
 {intro:'anlatici-01-01.mp3',target:'anlatici-01-03.m4a',success:'anlatici-01-04.m4a'},
 {intro:'anlatici-02-01.m4a',next:'anlatici-02-02.m4a',success:'anlatici-02-03.m4a'},
 {intro:'anlatici-03-01.m4a',short:'anlatici-03-02.m4a',first:'anlatici-03-03.m4a',next:'anlatici-03-04.m4a',success:'anlatici-03-05.m4a'}
];
const EFFECTS={light:'efekt-01.m4a',select:'efekt-02.m4a',mirror:'efekt-05.m4a',short:'efekt-06.m4a',success:'efekt-07.m4a',transition:'efekt-08.m4a'};
const mirrorSelection=index=>({type:'mirror',index});
const sameSelection=(a,b)=>a?.type===b?.type&&a?.index===b?.index;

let disposeActiveGame=null;

export async function mountGame({resolveAsset,host=document.body}){
 disposeActiveGame?.();
 const previous=document.getElementById('isik-oyun');
 previous?.querySelectorAll('video,audio').forEach(media=>media.pause());previous?.remove();
 const root=document.createElement('main');root.id='isik-oyun';root.lang='tr';
 root.innerHTML=`<div class="game-frame">
  <section class="screen cover" data-screen="cover"><div class="cover-copy"><h1>Işık Atölyesi</h1><button class="center-play" data-action="start" aria-label="Videoyu başlat" disabled><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22 12 52 32 22 52Z" fill="currentColor"/></svg></button><p data-id="loading">Hazırlanıyor…</p><p class="load-error" role="alert" hidden></p></div></section>
  <section class="screen cinema" data-screen="video" hidden><video playsinline preload="metadata" aria-label="Hakan ve Bilge deney videosu"></video><div class="gate" hidden><div><h2 data-id="gate-title"></h2><p data-id="gate-text"></p><button data-action="resume">Devam et</button></div></div></section>
  <section class="screen table-scene" data-screen="task" hidden>
   <canvas width="2000" height="1125" tabindex="0" aria-label="Deney masası. Aynaları, ışık kaynağını ve yıldızı sürükleyebilirsin. Aynanın üzerinde sağa veya sola sürükleyerek kolayca çevirebilirsin."></canvas>
   <details class="experiment-menu"><summary aria-label="Ayarlar" title="Ayarlar"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m9 3-.6 2.1-1.8 1-2.1-.5L2.6 9l1.5 1.6v2.8L2.6 15l1.9 3.4 2.1-.5 1.8 1L9 21h6l.6-2.1 1.8-1 2.1.5 1.9-3.4-1.5-1.6v-2.8L21.4 9l-1.9-3.4-2.1.5-1.8-1L15 3Z"/><circle cx="12" cy="12" r="3.3"/></svg></summary><div class="experiment-settings">
   <div class="task-toolbar">
    <div class="workshop-brand"><span class="brand-symbol" aria-hidden="true"><svg viewBox="0 0 32 36" width="30" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M11 3h10v3l-2 2v9l9 13q2 3-2 3H6q-4 0-2-3l9-13V8l-2-2Z"/><path fill="currentColor" fill-opacity=".35" d="m8 25 5-2 5 2 5-1 5 7H4Z"/><circle cx="16" cy="20" r="1"/><circle cx="19" cy="28" r="1"/></svg></span><div><strong>Işık Atölyesi</strong><span>Deney Alanı · Aynalarla Yıldız</span></div></div>
    <span class="task-counter" data-id="task-number" aria-label="Görev ilerlemesi"></span>
    <div class="toolbar-actions"><button data-action="listen">Dinle</button><button data-action="reset">Başlangıç düzeni</button><button data-action="sound-task">Sesi kapat</button></div>
   </div>
   <div class="lab-controls">
    <div class="control-panel">
     <div class="control-heading"><span aria-hidden="true">☷</span><strong>Deney<br>Kontrolleri</strong></div>
     <div class="progress-group"><p data-id="progress" aria-live="polite"></p><div class="mirror-indicators" data-id="mirror-indicators" aria-hidden="true"></div></div>
     <div class="edit-group"><button data-action="edit" aria-pressed="false">Düzeneği değiştir</button></div>
     <div class="selection-group"><div class="object-tabs" data-id="objects" aria-label="Deney nesneleri"></div></div>
     <div class="rotation-group"><div class="turn-buttons"><button data-action="rotate-left" aria-label="Seçili nesneyi sola çevir">↶ Sola</button><button data-action="rotate-right" aria-label="Seçili nesneyi sağa çevir">Sağa ↷</button></div></div>
     <label class="angle-setting"><span class="sr-only">Seçili nesnenin açısı</span><input data-id="angle" type="range" min="0" max="360" step="1" aria-label="Seçili nesnenin açısı"></label>

    </div>
    <p data-id="instruction" class="control-instruction"></p>
   </div>
   </div></details>
   <button class="source-light" data-action="light" aria-pressed="false" hidden>Işığı aç</button>
   <p class="sr-only" data-id="status" aria-live="polite"></p>
   <div class="success" hidden><p>Yıldız aydınlandı!</p><button data-action="continue">Devam et</button></div>
  </section>
  <section class="screen cover finish" data-screen="finish" hidden><div class="cover-copy"><h1>Birlikte başardık!</h1><button data-action="restart">Yeniden oyna</button></div></section>
  <div class="story-player" aria-label="Video oynatıcı" data-id="player" hidden>
   <button data-action="backward" aria-label="10 saniye geri">↶<small>10</small></button>
   <button data-action="pause" aria-label="Duraklat">Ⅱ</button>
   <button data-action="forward" aria-label="10 saniye ileri">↷<small>10</small></button>
   <span class="story-time" data-id="story-time">0:00 / 0:40</span>
   <div class="story-timeline"><input data-id="seek" type="range" min="0" max="40" step="0.05" value="0" aria-label="Video zaman çizelgesi"><div class="story-markers" aria-label="Deneyler">${STORY_TASK_TIMES.map((time,index)=>`<button data-task-marker="${index}" style="left:${time/STORY_DURATION*100}%" aria-label="${index+1}. deney, ${index+1} ayna. Kilitli: önce videoyu izle" title="Önce videoyu izle" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8L2.2 9.2l6.8-1Z" fill="currentColor"/></svg></button>`).join('')}</div></div>
   <button data-action="sound-video" aria-label="Sesi kapat">♫</button><button class="screen-toggle" data-fullscreen aria-label="Tam ekran" title="Tam ekran" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></button>
   <span data-id="video-label" class="sr-only"></span>
  </div><button class="player-grip" data-action="player-grip" aria-label="Oynatıcıyı göster" hidden>⌃</button>
 </div><section class="rotate-notice" role="dialog" aria-modal="true" aria-labelledby="rotate-title" hidden><div class="rotate-phone" aria-hidden="true"><span>↻</span></div><h2 id="rotate-title">Ekranı yan çevir</h2><p>Deney masası daha rahat görünsün diye<br>telefonunu veya tabletini yatay tut.</p><p class="rotate-progress">Oyunun kaldığı yer korunuyor.</p></section>`;
 host.append(root);
 const el=id=>root.querySelector(`[data-id="${id}"]`),action=name=>root.querySelector(`[data-action="${name}"]`);
 const video=root.querySelector('video'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
 const tableScene=root.querySelector('.table-scene'),toolbar=root.querySelector('.task-toolbar');
 const dock=root.querySelector('.lab-controls');
 const menu=root.querySelector('.experiment-menu');
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let story=createStoryProgress(),playerTimer=null;
 const taskMarkers=[...root.querySelectorAll('[data-task-marker]')];
 const abort=new AbortController(),urls=new Map(),images=new Map();
 const s={screen:'cover',task:0,video:0,mediaIndex:0,lastMedia:0,lastSample:0,pendingSeek:0,combinedIntro:false,videoReady:false,experiment:null,selection:mirrorSelection(0),drag:null,generation:0,done:false,muted:false,
  beam:0,hitSince:null,intensity:0,lastTime:0,mobileBlocked:false,resumeVideo:false,pendingNextVideo:null,pointerKind:'mouse'};
 const narrationHistory=createNarrationHistory();
 let disposed=false,effectEpoch=0,completionBusy=false,pendingSuccess=false;
 const foregroundWaiters=new Set();
 let narrationQueue=[],narrationBusy=false,narrationEpoch=0,lastUsed=0,shortStar=false;
 const effectPlayers=new Map(),effectTimes=new Map();
 let frame=0,voice=null,voiceEnd=null,voiceToken=0,lab3d=null,repeatDelay=null,repeatTick=null,arrivalAnimation=null;
 const on=(target,type,fn,options={})=>target.addEventListener(type,fn,{signal:abort.signal,...options});
 disposeActiveGame=dispose;
 const asset=name=>{if(!urls.has(name)){const request=Promise.resolve().then(()=>resolveAsset(name));urls.set(name,request);request.catch(()=>urls.delete(name));}return urls.get(name);};
 const SoundContext=window.AudioContext||window.webkitAudioContext;
 const soundBank=SoundContext?createDecodedAudio({createContext:()=>new SoundContext(),fetchData:async name=>{const response=await fetch(await asset(name));if(!response.ok)throw new Error('Ses dosyası yüklenemedi: '+name);return response.arrayBuffer();},allowed:()=>!disposed&&!s.muted}):null;
 async function makeAudio(name,volume=1){if(soundBank)return soundBank.createPlayer(name,volume);const audio=new Audio(await asset(name));audio.volume=volume;return audio;}
 function unlockAudio(){if(!disposed&&!s.mobileBlocked&&!document.hidden)soundBank?.unlock().catch(()=>{});}
 on(root,'pointerdown',unlockAudio,{capture:true});on(root,'pointerup',unlockAudio,{capture:true});on(root,'click',unlockAudio,{capture:true});on(root,'keydown',unlockAudio,{capture:true});
 function wakeForeground(){for(const check of [...foregroundWaiters])check();}
 function waitForForeground(generation){return new Promise(resolve=>{const check=()=>{if(disposed||generation!==s.generation||(!document.hidden&&!s.mobileBlocked)){foregroundWaiters.delete(check);resolve(!disposed&&generation===s.generation);}};foregroundWaiters.add(check);check();});}
 const rotationSound=createMotionSound({
  load:()=>makeAudio('ayna-dondur.m4a',.3),
  allowed:()=>!disposed&&s.screen==='task'&&!s.done&&!s.muted&&!s.mobileBlocked&&!document.hidden,
  onError:error=>console.warn('Ayna dönüş sesi oynatılamadı:',error)
 });
 function show(name){
  s.screen=name;root.dataset.screen=name;
  root.querySelectorAll('[data-screen]').forEach(section=>section.hidden=section.dataset.screen!==name);
  // Experiments stay in this player, with a close view of the table only.
  showPlayer();refreshPlayer();
 }
 function formatTime(seconds){const value=Math.max(0,Math.floor(seconds));return Math.floor(value/60)+':'+String(value%60).padStart(2,'0');}
 function storyTime(){if(s.screen==='video'&&!s.videoReady)return s.mediaIndex*8+s.pendingSeek;return s.screen==='task'?STORY_TASK_TIMES[s.task]:s.screen==='finish'?STORY_DURATION:Math.min(STORY_DURATION,s.combinedIntro?Math.min(16,video.currentTime):s.mediaIndex*8+Math.min(8,video.currentTime));}
 function localTime(seconds){return s.combinedIntro?seconds:seconds-s.mediaIndex*8;}
 function refreshPlayer(){
  const time=storyTime(),inVideo=s.screen==='video';
  el('story-time').textContent=formatTime(time)+' / '+formatTime(STORY_DURATION);
  el('seek').value=String(time);el('seek').style.setProperty('--story-progress',time/STORY_DURATION*100+'%');
  el('seek').setAttribute('aria-valuetext',formatTime(time)+'. İzlenen bölüm: '+formatTime(story.limit));
  action('backward').disabled=time<=.1;action('forward').disabled=time+10>story.limit+.05;
  action('pause').disabled=!inVideo;action('pause').textContent=inVideo&&!video.paused?'Ⅱ':'▶';action('pause').setAttribute('aria-label',inVideo?(video.paused?'Videoyu sürdür':'Duraklat'):'Önce deneyi tamamla');
  taskMarkers.forEach((button,index)=>{const open=story.canOpen(index),done=story.completed[index];button.disabled=!open;button.classList.toggle('is-complete',done);button.classList.toggle('is-current',s.screen==='task'&&s.task===index);button.setAttribute('aria-label',`${index+1}. deney, ${index+1} ayna. ${done?'Tamamlandı':open?'Etkinliği aç':'Kilitli: önce videoyu izle'}`);button.title=done?'Tamamlanan deneyi yeniden aç':open?'Deneyi aç':'Önce videoyu izle';});
 }
 function updatePlayerGrip(){
  if(!el('player').hidden){const frameBox=root.querySelector('.game-frame').getBoundingClientRect(),bar=el('player').getBoundingClientRect();root.style.setProperty('--player-grip-bottom',(frameBox.bottom-bar.top)+'px');}
 }
 function showPlayer(){
  menu.open=false;
  clearTimeout(playerTimer);
  const visible=s.screen!=='cover'&&s.screen!=='finish';el('player').hidden=!visible;action('player-grip').hidden=!visible;action('player-grip').setAttribute('aria-label','Oynatıcıyı gizle');
  updatePlayerGrip();
  if(visible&&s.screen==='video'&&!video.paused)playerTimer=setTimeout(()=>{if(s.screen==='video'&&!video.paused){el('player').hidden=true;action('player-grip').setAttribute('aria-label','Oynatıcıyı göster');}},2600);
 }
 async function seekStory(requested){
  const seconds=story.seek(requested);
  if(seconds<requested-.1){el('status').textContent='İlerlemek için önce videoyu izle ve yıldızlı deneyi tamamla.';}
  if(s.screen==='task'&&seconds<requested-.1&&Math.abs(seconds-STORY_TASK_TIMES[s.task])<.06){refreshPlayer();return;}
  const marker=STORY_TASK_TIMES.findIndex(time=>Math.abs(time-seconds)<.06);
  if(marker>=0&&story.canOpen(marker)){return openTask(marker);}
  const index=seconds<16?0:Math.min(4,Math.floor(seconds/8)),offset=index===0?seconds:seconds-index*8;
  if(s.screen==='video'&&s.mediaIndex===index&&video.readyState>=1){
   video.currentTime=offset;s.lastMedia=offset;s.lastSample=performance.now();refreshPlayer();return;
  }
  await playVideo(index,offset);
 }
 async function openTask(index){
  if(!story.canOpen(index))return;
  video.pause();enterTask(index,true);
 }
 function stopVoice(clearQueue=true){if(clearQueue){narrationQueue=[];narrationBusy=false;narrationEpoch++;}voiceToken++;if(voice){voice.pause();voice.onended=null;voice.onerror=null;voice=null;}if(voiceEnd){voiceEnd();voiceEnd=null;}}
 async function speak(name){
  stopVoice(false);if(disposed||s.screen!=='task'||s.muted)return 'skipped';
  const token=voiceToken,generation=s.generation;
  if(!await waitForForeground(generation)||token!==voiceToken)return 'cancelled';
  let audio;try{audio=await makeAudio(name);}catch(error){return 'error';}
  if(disposed||token!==voiceToken||s.screen!=='task'||s.muted)return 'cancelled';
  return new Promise(resolve=>{
   voice=audio;const end=status=>{if(voice===audio){voice=null;voiceEnd=null;}resolve(status);};
   voiceEnd=()=>end('cancelled');audio.onended=()=>end('ended');audio.onerror=()=>end('error');
   audio.play().catch(error=>{audio.pause();end(error.name==='NotAllowedError'?'blocked':error.name==='AbortError'?'cancelled':'error');});
  });
 }
 function stopEffects(){rotationSound.stop();effectEpoch++;for(const player of effectPlayers.values()){player.pause();player.currentTime=0;}}
 async function effect(key){
  if(s.muted||s.mobileBlocked||document.hidden||s.screen!=='task'||disposed)return;
  const now=performance.now(),throttle=key==='drag'?1000:key==='turn'?220:120;
  if(now-(effectTimes.get(key)||-Infinity)<throttle)return;effectTimes.set(key,now);
  const generation=s.generation,epoch=effectEpoch;
  try{const url=await asset(EFFECTS[key]);if(disposed||epoch!==effectEpoch||generation!==s.generation||s.screen!=='task'||s.muted||s.mobileBlocked||document.hidden)return;
   let player=effectPlayers.get(key);if(!player){player=await makeAudio(EFFECTS[key]);effectPlayers.set(key,player);}if(disposed||epoch!==effectEpoch||generation!==s.generation)return;player.volume=key==='success'?.28:key==='light'?.16:.11;player.currentTime=0;await player.play();
  }catch(error){console.warn('Efekt oynatılamadı:',key,error);}
 }
 async function narrate(key,repeat=false){
  const name=NARRATION[s.task][key];if(!name||disposed||s.screen!=='task'||s.muted||!narrationHistory.claim(s.task,key,repeat))return;
  narrationQueue.push(name);if(narrationBusy)return;
  narrationBusy=true;const epoch=narrationEpoch,generation=s.generation;
  await wait(350);
  try{while(narrationQueue.length&&epoch===narrationEpoch&&generation===s.generation&&!s.done&&!document.hidden&&!s.mobileBlocked){await speak(narrationQueue.shift());}}
  catch(error){console.warn('Anlatım oynatılamadı:',error);}
  finally{if(epoch===narrationEpoch)narrationBusy=false;}
 }
 function mute(){s.muted=!s.muted;video.muted=s.muted;if(s.muted){stopVoice();stopEffects();}action('sound-video').textContent=s.muted?'♩':'♫';action('sound-video').setAttribute('aria-label',s.muted?'Sesi aç':'Sesi kapat');action('sound-task').textContent=s.muted?'Sesi aç':'Sesi kapat';}
 function gate(title,text,retry=false){el('gate-title').textContent=title;el('gate-text').textContent=text;action('resume').dataset.retry=String(retry);action('resume').textContent=retry?'Yeniden yükle':'Videoyu sürdür';root.querySelector('.gate').hidden=false;}
 function videoFailure(error){console.error(`Video ${s.video+1}`,error,video.error);if(error?.name==='NotAllowedError')return gate('Videoyu sürdürelim','Devam etmek için düğmeye tıkla.');const messages={1:'Oynatma kesildi.',2:'Video yüklenemedi.',3:'Video çözümlenemedi.',4:'Video adresi veya biçimi desteklenmiyor.'};gate('Video başlatılamadı',`Video ${s.video+1}: ${messages[video.error?.code]||error?.message||'Yeniden yüklemeyi dene.'}`,true);}
 async function playVideo(index,offset=0){
  cancelArrival();stopEffects();
  const generation=++s.generation;wakeForeground();cancelAnimationFrame(frame);stopVoice();video.pause();s.video=index;s.mediaIndex=index;s.pendingSeek=offset;s.lastMedia=offset;s.lastSample=performance.now();s.videoReady=false;s.done=false;s.hitSince=null;
  s.combinedIntro=index===0;
  s.resumeVideo=false;root.querySelector('.gate').hidden=true;show('video');
  el('video-label').textContent=`${index+1} / 5 · ${VIDEO_NAMES[index]}`;refreshPlayer();
  try{const url=await asset(s.combinedIntro?'video-giris.mp4':`video${index+1}.mp4`);if(generation!==s.generation)return;video.src=url;video.muted=s.muted;video.load();s.videoReady=true;if(s.mobileBlocked){s.resumeVideo=true;refreshPlayer();return;}await video.play();}catch(error){if(generation===s.generation&&s.screen==='video')videoFailure(error);}
 }
 function updateVideoArrival(){
  if(s.screen!=='video'||!s.videoReady||video.readyState<1||!Number.isFinite(video.duration))return;
  const now=performance.now(),delta=video.currentTime-s.lastMedia,realSeconds=(now-s.lastSample)/1000;
  if(!video.seeking&&(!video.paused||video.ended)&&delta>=0&&delta<=realSeconds*Math.max(1,video.playbackRate)+.6)story.watch(storyTime());
  s.lastMedia=video.currentTime;s.lastSample=now;
  if(s.combinedIntro)s.video=video.currentTime>=INTRO_SECOND_PART?1:0;
  el('video-label').textContent=`${s.video+1} / 5 · ${VIDEO_NAMES[s.video]}`;
  refreshPlayer();
  if(video.ended)afterVideo();
 }
 function afterVideo(){
  if(s.screen!=='video'||s.mobileBlocked||document.hidden)return;
  const next=nextAfterVideo(s.video);
  if(next.type==='video')return playVideo(next.index);
  if(next.type==='finish'){if(!story.completed.every(Boolean))return;++s.generation;stopVoice();return show('finish');}
  if(!story.canOpen(next.index))return;
  video.pause();enterTask(next.index,true);
 }
 function enterTask(index,arrived=false){
  if(!story.canOpen(index))return;
  const newArrival=s.screen==='video';
  const blendFromVideo=arrived&&s.screen==='video'&&!reducedMotion.matches;
  cancelArrival();
  video.pause();
  const generation=++s.generation;wakeForeground();completionBusy=false;pendingSuccess=false;cancelAnimationFrame(frame);stopVoice();
  s.task=index;s.experiment=createExperiment(index);s.selection=mirrorSelection(mirrorOrder(index)[0]);
  tableScene.dataset.task=String(index+1);
  menu.open=false;lastUsed=0;shortStar=false;stopEffects();s.drag=null;s.done=false;s.beam=0;s.hitSince=null;s.intensity=0;s.lastTime=0;
  el('status').textContent='';el('task-number').textContent=(index+1)+' / 3';
  root.querySelector('.success').hidden=true;action('reset').disabled=false;
  canvas.style.cursor='';tableScene.inert=blendFromVideo;
  tableScene.classList.toggle('is-arrival',arrived);
  show('task');toolbar.hidden=true;dock.hidden=true;
  buildSelectors();controls();tick();el('player').hidden=true;action('player-grip').hidden=blendFromVideo;action('player-grip').setAttribute('aria-label','Oynatıcıyı göster');
  function ready(){
   if(generation!==s.generation||s.screen!=='task')return;
   arrivalAnimation=null;delete root.dataset.transition;
   root.querySelector('[data-screen="video"]').hidden=true;
   tableScene.inert=false;toolbar.hidden=false;dock.hidden=false;action('player-grip').hidden=false;
   if(!s.mobileBlocked&&!document.hidden)canvas.focus({preventScroll:true});
   if(newArrival){effect('transition');narrate('intro');}
  }
  if(blendFromVideo){
   // Blend the real final video frame directly into the already-rendered table.
   // The video remains underneath until the single dissolve has finished.
   root.querySelector('[data-screen="video"]').hidden=false;
   root.dataset.transition='video-task';
   arrivalAnimation=canvas.animate([{opacity:0},{opacity:1}],{duration:720,easing:'cubic-bezier(.4,0,.2,1)'});
   arrivalAnimation.finished.then(ready,()=>{});syncArrivalPlayback();
  }else ready();
 }
 function cancelArrival(){
  arrivalAnimation?.cancel();arrivalAnimation=null;delete root.dataset.transition;tableScene.inert=false;
 }
 function syncArrivalPlayback(){
  if(!arrivalAnimation)return;
  if(s.mobileBlocked||document.hidden)arrivalAnimation.pause();else arrivalAnimation.play();
 }
 function selections(){return[...s.experiment.mirrors.map((_,index)=>mirrorSelection(index)),{type:'source'},{type:'star'}];}
 function name(selection){return selection.type==='mirror'?`Ayna ${selection.index+1}`:selection.type==='source'?'Işık kaynağı':'Yıldız';}
 function buildSelectors(){el('mirror-indicators').replaceChildren(...s.experiment.mirrors.map(()=>document.createElement('i')));el('objects').replaceChildren();selections().forEach(selection=>{const button=document.createElement('button');button.textContent=name(selection);button.dataset.type=selection.type;if(selection.index!==undefined)button.dataset.index=String(selection.index);button.setAttribute('aria-pressed',String(sameSelection(selection,s.selection)));on(button,'click',()=>select(selection));el('objects').append(button);});}
 function select(selection){if(s.done)return;if(selection.type==='mirror'&&!sameSelection(selection,s.selection))effect('select');s.selection={...selection};controls();el('status').textContent=`${name(selection)} seçildi.`;}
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
 function rotate(angle){if(s.done||s.screen!=='task'||s.selection.type==='star')return;const requested=Math.round(angle*10)/10,value=s.selection.type==='mirror'?easyMirrorAngle(s.task,s.experiment,s.selection.index,requested):requested;if(s.selection.type==='mirror'&&Math.abs(currentAngle()-value)>.05)rotationSound.pulse();setObjectAngle(s.experiment,s.selection,value);changed();}
 function toggleLight(){if(s.done)return;s.experiment.lightOn=!s.experiment.lightOn;if(s.experiment.lightOn){effect('light');if(s.task===2)narrate('first');}changed();}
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
 function cancelDrag(){rotationSound.stop();if(!s.drag)return;if(s.drag.mode==='move')Object.assign(objectPoint(s.experiment,s.drag.selection),s.drag.original);else setObjectAngle(s.experiment,s.drag.selection,s.drag.originalAngle);s.drag=null;changed();}
 on(canvas,'pointercancel',e=>{if(acceptsPointer(s.drag,e))cancelDrag();});on(canvas,'lostpointercapture',e=>{if(s.drag&&acceptsPointer(s.drag,e))cancelDrag();});
 on(canvas,'wheel',e=>{if(s.screen!=='task'||s.done||s.selection.type==='star')return;e.preventDefault();rotate(currentAngle()+(e.deltaY<0?1:-1)*(e.altKey?.1:e.shiftKey?5:1));},{passive:false});
 on(canvas,'keydown',e=>{
  if(s.screen!=='task'||s.mobileBlocked)return;
  if(e.key==='Escape')return cancelDrag();if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||s.done)return;e.preventDefault();
  if(e.shiftKey||s.selection.type==='star'){const object=objectPoint(s.experiment,s.selection);moveLabObject(s.task,s.experiment,s.selection,{x:object.x+(e.key==='ArrowLeft'?-2:e.key==='ArrowRight'?2:0),y:object.y+(e.key==='ArrowUp'?-2:e.key==='ArrowDown'?2:0)});changed();}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotate(currentAngle()+(e.key==='ArrowLeft'?-1:1));
 });
 function positionObjectControls(){
  const light=action('light');
  const blocked=s.done||tableScene.inert||!!arrivalAnimation||s.mobileBlocked;
  menu.hidden=false;
  light.hidden=blocked||s.drag?.selection.type==='source';
  if(light.hidden)return;
  const r=canvas.getBoundingClientRect(),sx=r.width/W,sy=r.height/H;
  const objects=lab3d.objectBounds().map(o=>({...o,left:o.left*sx,right:o.right*sx,top:o.top*sy,bottom:o.bottom*sy}));
  const controls=menu.querySelector('.experiment-settings');
  const obstacles=[...objects];
  for(const element of [menu,...(menu.open?[controls]:[]),el('player'),action('player-grip'),root.querySelector('.screen-toggle')])if(!element.hidden){const b=element.getBoundingClientRect();obstacles.push({left:b.left-r.left,right:b.right-r.left,top:b.top-r.top,bottom:b.bottom-r.top});}
  const b=light.getBoundingClientRect();
  const position=placeOverlay(objects.find(o=>o.type==='source'),{width:b.width,height:b.height},obstacles,{width:r.width,height:r.height});
  if(!position){light.hidden=true;return;}
  light.style.left=position.x+'px';light.style.top=position.y+'px';
 }
 function draw(time){
  ctx.setTransform(2,0,0,2,0,0);
  const dt=s.lastTime?Math.min(50,Math.max(1,time-s.lastTime)):16;s.lastTime=time;
  const result=traceExperiment(s.task,s.experiment);
  if(s.experiment.lightOn)s.beam=Math.min(4000,s.beam+dt*2);
  const reached=s.experiment.lightOn&&result.success&&s.beam>=result.length;
  let illuminated=0,travelledToMirror=0;
  if(s.experiment.lightOn)for(let i=0;i<result.used.length;i++){
   const a=result.points[i],b=result.points[i+1];if(!b)break;
   travelledToMirror+=Math.hypot(b.x-a.x,b.y-a.y);if(s.beam>=travelledToMirror)illuminated++;
  }
  if(illuminated>lastUsed){effect('mirror');if(s.task===1&&illuminated>=2)narrate('next');if(s.task===2&&illuminated>=2)narrate('next');if(s.task===0)narrate('target');}
  lastUsed=illuminated;
  if(reached&&!result.allUsed&&!shortStar){shortStar=true;effect('short');narrate('short');}
  s.intensity+=(Number(reached||s.done)-s.intensity)*(1-Math.exp(-dt/95));
  ctx.drawImage(lab3d.render(s.experiment,0,s.intensity,s.experiment.lightOn?result.points:[],s.beam),0,0,W,H);
  positionObjectControls();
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
 async function finishCompletion(generation,playSuccess){
  if(completionBusy)return;completionBusy=true;action('continue').disabled=true;
  if(!await waitForForeground(generation)){completionBusy=false;return;}
  const status=playSuccess?await speak(NARRATION[s.task].success):'skipped';
  if(generation!==s.generation||disposed){completionBusy=false;return;}
  if(!s.muted&&(status==='blocked'||status==='error')){
   pendingSuccess=true;completionBusy=false;action('continue').textContent='Sesi dinle ve devam et';action('continue').disabled=false;return;
  }
  pendingSuccess=false;completionBusy=false;action('continue').textContent='Devam et';action('continue').disabled=false;
  await wait(700);if(!await waitForForeground(generation)){completionBusy=false;return;}
  completionBusy=false;playVideo(videoAfterTask(s.task));
 }
 async function complete(){
  if(s.done)return;s.done=true;stopVoice();stopEffects();effect('success');action('light').hidden=true;story.complete(s.task);refreshPlayer();s.drag=null;action('reset').disabled=true;dock.hidden=true;action('continue').disabled=true;action('continue').textContent='Devam et';root.querySelector('.success').hidden=false;
  el('status').textContent='Başardın! Yıldız aydınlandı.';const generation=s.generation;
  await wait(1200);if(generation!==s.generation)return;
  await finishCompletion(generation,narrationHistory.claim(s.task,'success'));
 }
 on(action('start'),'click',()=>{unlockAudio();soundBank?.preload([...NARRATION.map(n=>n.success),EFFECTS.success]).catch(()=>{});if(mobileTouch&&innerWidth>innerHeight)setFullscreen(true);playVideo(0);});on(video,'ended',updateVideoArrival);on(video,'error',()=>{if(s.screen==='video')videoFailure(video.error);});
 // Keep the single player in sync when a clip becomes ready.
 on(video,'loadeddata',refreshPlayer);
 on(video,'loadedmetadata',()=>{if(s.pendingSeek>0){video.currentTime=s.pendingSeek;s.pendingSeek=0;}s.lastSample=performance.now();});
 on(video,'seeking',()=>{const requested=storyTime(),allowed=story.seek(requested);if(requested>allowed+.15)video.currentTime=Math.max(0,localTime(allowed));s.lastMedia=video.currentTime;s.lastSample=performance.now();});
 on(video,'play',()=>{s.lastMedia=video.currentTime;s.lastSample=performance.now();showPlayer();refreshPlayer();});on(video,'pause',()=>{refreshPlayer();if(s.screen==='video')showPlayer();});
 on(video,'timeupdate',updateVideoArrival);on(video,'seeked',updateVideoArrival);
 on(action('pause'),'click',()=>{if(s.screen!=='video')return;if(video.paused)video.play().catch(videoFailure);else video.pause();refreshPlayer();showPlayer();});
 on(action('backward'),'click',()=>seekStory(storyTime()-10));on(action('forward'),'click',()=>seekStory(storyTime()+10));
 on(el('seek'),'input',()=>seekStory(Number(el('seek').value)));
 taskMarkers.forEach((button,index)=>on(button,'click',()=>openTask(index)));
 on(menu,'toggle',()=>{if(menu.open){clearTimeout(playerTimer);el('player').hidden=true;action('player-grip').hidden=true;action('player-grip').setAttribute('aria-label','Oynatıcıyı göster');}else if((s.screen==='task'||s.screen==='video')&&!arrivalAnimation){action('player-grip').hidden=false;}});
 on(action('player-grip'),'click',()=>{if(el('player').hidden)showPlayer();else{clearTimeout(playerTimer);el('player').hidden=true;action('player-grip').setAttribute('aria-label','Oynatıcıyı göster');}});on(root,'pointermove',()=>{if(s.screen==='video')showPlayer();});on(root,'focusin',()=>{if(s.screen==='video')showPlayer();});
 on(action('resume'),'click',async()=>{if(action('resume').dataset.retry==='true')return playVideo(s.video);try{await video.play();root.querySelector('.gate').hidden=true;}catch(error){videoFailure(error);}});
 ['sound-video','sound-task'].forEach(name=>on(action(name),'click',mute));on(action('listen'),'click',()=>{if(!s.done){stopVoice();narrate('intro',true);};});on(action('reset'),'click',()=>{if(!s.done)enterTask(s.task);});
 on(action('rotate-left'),'click',()=>rotate(currentAngle()-3));on(action('rotate-right'),'click',()=>rotate(currentAngle()+3));on(el('angle'),'input',()=>rotate(Number(el('angle').value)));on(action('light'),'click',toggleLight);on(action('edit'),'click',()=>{if(s.done)return;s.experiment.editing=!s.experiment.editing;cancelDrag();if(!s.experiment.editing&&s.selection.type!=='mirror')s.selection=mirrorSelection(mirrorOrder(s.task)[0]);controls();});
 function stopRepeat(){rotationSound.stop();clearTimeout(repeatDelay);clearInterval(repeatTick);repeatDelay=repeatTick=null;}
 function updateMobile(){
  const blocked=needsLandscape(innerWidth,innerHeight),was=s.mobileBlocked;s.mobileBlocked=blocked;
  syncArrivalPlayback();updatePlayerGrip();
  root.querySelector('.rotate-notice').hidden=!blocked;root.querySelector('.game-frame').inert=blocked;
  if(blocked&&!was){stopEffects();soundBank?.suspend().catch(()=>{});stopRepeat();cancelDrag();s.hitSince=null;if(s.screen==='video'&&!video.paused){s.resumeVideo=true;video.pause();refreshPlayer();}}
  if(!blocked&&was){soundBank?.resume().catch(()=>{});s.lastTime=0;s.hitSince=null;updateVideoArrival();if(s.pendingNextVideo!==null){const next=s.pendingNextVideo;s.pendingNextVideo=null;s.resumeVideo=false;playVideo(next);}else if(s.resumeVideo&&s.screen==='video'){s.resumeVideo=false;video.play().then(refreshPlayer).catch(videoFailure);}}
  wakeForeground();
 }
 on(window,'resize',updateMobile);on(window,'orientationchange',updateMobile);updateMobile();
 const viewport=document.querySelector('meta[name="viewport"]');if(viewport&&!viewport.content.includes('viewport-fit'))viewport.content+=', viewport-fit=cover';
 // Include these in Construct exports as well as the standalone HTML page.
 for(const [name,content] of Object.entries({'apple-mobile-web-app-capable':'yes','apple-mobile-web-app-title':'Işık Atölyesi','apple-mobile-web-app-status-bar-style':'black-translucent','mobile-web-app-capable':'yes'})){
  if(!document.querySelector(`meta[name="${name}"]`)){const tag=document.createElement('meta');tag.name=name;tag.content=content;document.head.append(tag);}
 }
 const fullscreenButton=root.querySelector('[data-fullscreen]');
 const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
 const mobileTouch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
 let lastLandscape=innerWidth>innerHeight,fullscreenBusy=false;
 function updateFullscreen(){
  const active=!!fullscreenElement();
  const label=active?'Tam ekrandan çık':'Tam ekran';
  fullscreenButton.disabled=false;fullscreenButton.setAttribute('aria-label',label);fullscreenButton.title=label;fullscreenButton.setAttribute('aria-pressed',String(active));updateMobile();
 }
 async function setFullscreen(enter,manual=false){
  if(fullscreenBusy||disposed)return;
  const active=!!fullscreenElement();if(active===enter){updateFullscreen();return;}
  if(enter&&manual&&window.self!==window.top&&document.fullscreenEnabled===false){
   // Embedded preview permissions belong to the editor. A separate preview
   // is a user-requested escape route without changing Construct settings.
   window.open(location.href,'isik-oyun-onizleme','popup,width=1280,height=800');return;
  }
  const method=enter?(root.requestFullscreen||root.webkitRequestFullscreen):(document.exitFullscreen||document.webkitExitFullscreen);
  if(!method)return;
  fullscreenBusy=true;
  try{await method.call(enter?root:document);}catch(error){if(enter&&manual&&window.self!==window.top)window.open(location.href,'isik-oyun-onizleme','popup,width=1280,height=800');}
  finally{fullscreenBusy=false;if(!disposed){updateFullscreen();if(enter&&mobileTouch&&innerHeight>innerWidth&&fullscreenElement())setFullscreen(false);}}
 }
 function followOrientation(){
  if(!mobileTouch)return;
  const landscape=innerWidth>innerHeight;if(landscape===lastLandscape)return;lastLandscape=landscape;
  if(!landscape)setFullscreen(false);else if(s.screen!=='cover'&&s.screen!=='finish')setFullscreen(true);
 }
 on(fullscreenButton,'click',()=>setFullscreen(!fullscreenElement(),true));
 on(window,'orientationchange',followOrientation);on(window,'resize',followOrientation);
 on(document,'fullscreenchange',updateFullscreen);on(document,'webkitfullscreenchange',updateFullscreen);updateFullscreen();
 for(const [key,step] of [['rotate-left',-3],['rotate-right',3]]){on(action(key),'pointerdown',e=>{if(e.button!==0||s.done)return;stopRepeat();repeatDelay=setTimeout(()=>{rotate(currentAngle()+step);repeatTick=setInterval(()=>rotate(currentAngle()+step),120);},350);});on(action(key),'pointerleave',stopRepeat);}
 on(window,'keyup',stopRepeat);on(el('angle'),'change',()=>rotationSound.stop());
 on(window,'pointerup',stopRepeat);on(window,'pointercancel',stopRepeat);on(window,'blur',stopRepeat);
 on(action('continue'),'click',()=>{if(!s.done||completionBusy)return;unlockAudio();if(pendingSuccess)finishCompletion(s.generation,true);else playVideo(videoAfterTask(s.task));});on(action('restart'),'click',()=>{++s.generation;cancelArrival();stopVoice();video.pause();stopEffects();narrationHistory.reset();story=createStoryProgress();show('cover');});
 on(document,'visibilitychange',()=>{syncArrivalPlayback();if(document.hidden){stopEffects();soundBank?.suspend().catch(()=>{});if(s.screen==='video'&&!video.paused){video.pause();refreshPlayer();}}else{if(!s.mobileBlocked)soundBank?.resume().catch(()=>{});updateVideoArrival();}wakeForeground();});
 try{
  const names=['baslangic.png','bitis.png','yildiz-parlama.png'];
  const imageLoads=names.map(async name=>{const image=new Image();image.src=await asset(name);await image.decode();images.set(name,image);});
  const [models]=await Promise.all([asset('isik-duzenegi.glb').then(loadLabModels),...imageLoads]);

  if(disposed)return{dispose};
  root.querySelector('[data-screen="cover"]').style.backgroundImage=`url("${await asset('baslangic.png')}")`;root.querySelector('[data-screen="finish"]').style.backgroundImage=`url("${await asset('bitis.png')}")`;
  lab3d=createLab3D(models,{taskView:true});
  // Prepare every arrangement in the shared table camera before playback.
  for(let index=0;index<3;index++){
   const experiment=createExperiment(index);
   lab3d.render(experiment,0);
   await new Promise(resolve=>requestAnimationFrame(resolve));
   if(disposed)return{dispose};
  }
  action('start').disabled=false;el('loading').hidden=true;show('cover');
 }catch(error){if(disposed)return{dispose};console.error(error);const message=root.querySelector('.load-error');message.hidden=false;message.textContent='Görseller veya 3B düzenek yüklenemedi: '+error.message;}
 function dispose(){if(disposed)return;disposed=true;++s.generation;wakeForeground();soundBank?.close();cancelArrival();abort.abort();clearTimeout(playerTimer);stopRepeat();stopVoice();stopEffects();video.pause();video.removeAttribute('src');video.load();cancelAnimationFrame(frame);lab3d?.dispose();root.remove();if(disposeActiveGame===dispose)disposeActiveGame=null;}
 return{dispose};
}

// Decode once and reuse a gesture-unlocked context on desktop and mobile.
export function createDecodedAudio({createContext,fetchData,allowed=()=>true}){
 let context=null,pausedByApp=false,closed=false;const buffers=new Map(),players=new Set();
 const getContext=()=>{if(closed)throw new Error('Ses sistemi kapalı.');return context??=createContext();};
 function buffer(name){
  if(!buffers.has(name)){const task=Promise.resolve().then(()=>fetchData(name)).then(data=>getContext().decodeAudioData(data));buffers.set(name,task);task.catch(()=>buffers.delete(name));}
  return buffers.get(name);
 }
 function unlock(){if(closed)return Promise.resolve();const ctx=getContext();if(pausedByApp)return Promise.resolve();return ctx.state==='running'?Promise.resolve():ctx.resume();}
 function suspend(){pausedByApp=true;return context&&context.state==='running'?context.suspend():Promise.resolve();}
 function resume(){pausedByApp=false;return unlock();}
 function createPlayer(name,initialVolume=1){
  let source=null,gain=null,token=0,volume=initialVolume;
  const player={paused:true,currentTime:0,loop:false,onended:null,onerror:null,
   async play(){
    const request=++token,data=await buffer(name),ctx=getContext();if(request!==token)return;
    if(!allowed()){const error=new Error('Ses oynatma iptal edildi.');error.name='AbortError';throw error;}
    if(ctx.state!=='running'&&!pausedByApp){const error=new Error('Ses için dokunma gerekiyor.');error.name='NotAllowedError';throw error;}
    release();source=ctx.createBufferSource();gain=ctx.createGain();gain.gain.value=volume;source.buffer=data;source.loop=player.loop;source.connect(gain);gain.connect(ctx.destination);player.paused=false;
    const current=source;source.onended=()=>{if(source!==current)return;release();player.paused=true;player.currentTime=0;player.onended?.();};source.start(0,player.currentTime);
   },
   pause(){token++;release();player.paused=true;player.currentTime=0;}
  };
  function release(){if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}gain?.disconnect();gain=null;}
  Object.defineProperty(player,'volume',{get:()=>volume,set:value=>{volume=value;if(gain)gain.gain.value=value;}});
  players.add(player);return player;
 }
 return{unlock,suspend,resume,createPlayer,preload:names=>Promise.all(names.map(buffer)),close(){if(closed)return;closed=true;players.forEach(p=>p.pause());players.clear();buffers.clear();context?.close().catch(()=>{});}};
}
