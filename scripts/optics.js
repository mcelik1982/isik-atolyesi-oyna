export const LEVELS = [
  {
    title: "İlk yansıma", subtitle: "Tek aynayla ışığın yönünü değiştir.",
    instruction: "Aynayı numaralı yuvaya sürükle veya aynayı seçip yuvaya tıkla. Aynayı döndür, sonra Işığı dene düğmesine bas. Hedef üstteki yıldız.",
    hint: "Aynayı sağ üstten sol alta eğik duracak şekilde çevir. Sağa giden ışık yukarı dönsün.",
    source: { x: 175, y: 385 }, target: { x: 480, y: 145 },
    slots: [{ x: 480, y: 385 }], solution: [-45],
    image: "gorev1.png", voice: "gorev1.wav", hintVoice: "ipucu1.wav"
  },
  {
    title: "İki ayna, yeni bir yol", subtitle: "Önce yukarı, sonra sağa.",
    instruction: "İki aynayı boş yuvalara yerleştir. Her aynayı ayrı seçip döndür. Işığı önce yukarıya, sonra sağdaki yıldıza yönlendir. Işığı dene düğmesiyle kontrol et.",
    hint: "Alttaki aynayı eğerek ışığı yukarı gönder. Üstteki aynayı aynı eğime getirip ışığı sağa çevir.",
    source: { x: 175, y: 390 }, target: { x: 815, y: 170 },
    slots: [{ x: 380, y: 390 }, { x: 380, y: 170 }], solution: [-45, -45],
    image: "gorev2.png", voice: "gorev2.wav", hintVoice: "ipucu2.wav"
  },
  {
    title: "Son ışık düzeneği", subtitle: "Üç aynayla yıldızı aydınlat.",
    instruction: "Üç aynayı boş yuvalara yerleştir. Aynaları sırayla seçip döndür. Işığı önce yukarı, sonra sağa, son olarak sağ alttaki yıldıza yönlendir.",
    hint: "İlk iki aynayı aynı yöne eğ. Son aynayı ters yöne eğerek ışığı aşağı yönlendir.",
    source: { x: 175, y: 370 }, target: { x: 705, y: 435 },
    slots: [{ x: 335, y: 370 }, { x: 335, y: 160 }, { x: 705, y: 160 }], solution: [-45, -45, 45],
    image: "gorev3.png", voice: "gorev3.wav", hintVoice: "ipucu3.wav"
  }
];
const cross = (a, b) => a.x * b.y - a.y * b.x;
export function rayPolygonDistance(origin,direction,polygon){
 let inside=false,nearest=Infinity;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[j],b=polygon[i];
  if((a.y>origin.y)!==(b.y>origin.y)&&origin.x<(b.x-a.x)*(origin.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  const segment={x:b.x-a.x,y:b.y-a.y},delta={x:a.x-origin.x,y:a.y-origin.y},denominator=cross(direction,segment);
  if(Math.abs(denominator)<1e-9)continue;
  const distance=cross(delta,segment)/denominator,along=cross(delta,direction)/denominator;
  if(distance>=0&&along>=0&&along<=1)nearest=Math.min(nearest,distance);
 }
 return inside?0:nearest;
}
export function traceLight(level, mirrors, bounds = { left: 100, right: 900, top: 90, bottom: 475 }) {
  let origin = { ...level.source }, direction = level.direction ? {...level.direction} : { x: 1, y: 0 }, previous = -1;
  const points = [{ ...origin }], mirrorHits=[];
  for (let bounce = 0; bounce < 16; bounce++) {
    let nearest = Infinity, mirrorHit = -1;
    mirrors.forEach((mirror, i) => {
      if (!mirror || i === previous) return;
      const angle = mirror.angle * Math.PI / 180;
      const segment = { x: Math.cos(angle) * (level.mirrorLength || 86), y: Math.sin(angle) * (level.mirrorLength || 86) };
      const delta = { x: mirror.x - segment.x / 2 - origin.x, y: mirror.y - segment.y / 2 - origin.y };
      const denominator = cross(direction, segment);
      if (Math.abs(denominator) < 1e-8) return;
      const distance = cross(delta, segment) / denominator, along = cross(delta, direction) / denominator;
      if (distance > .001 && along >= 0 && along <= 1 && distance < nearest) { nearest = distance; mirrorHit = i; }
    });
    const edge = Math.min(...[
      direction.x > 1e-8 ? (bounds.right - origin.x) / direction.x : direction.x < -1e-8 ? (bounds.left - origin.x) / direction.x : Infinity,
      direction.y > 1e-8 ? (bounds.bottom - origin.y) / direction.y : direction.y < -1e-8 ? (bounds.top - origin.y) / direction.y : Infinity
    ].filter(distance => distance > .001));
    const limit = Math.min(nearest, edge);
    let entrance=Infinity;
    if(level.targetPolygon?.length>=3)entrance=rayPolygonDistance(origin,direction,level.targetPolygon);
    else{
      const delta={x:level.target.x-origin.x,y:level.target.y-origin.y},projection=delta.x*direction.x+delta.y*direction.y;
      const perpendicularSquared=Math.max(0,delta.x*delta.x+delta.y*delta.y-projection*projection),targetRadius=level.targetRadius||23;
      if(projection>=0&&perpendicularSquared<=targetRadius**2)entrance=projection-Math.sqrt(targetRadius**2-perpendicularSquared);
    }
      if (entrance >= 0 && entrance <= limit) {
        points.push(level.centeredTarget?{...level.target}:{ x: origin.x + direction.x * entrance, y: origin.y + direction.y * entrance });
        return { points, success: true, reflections: bounce, mirrorHits };
      }
    if (!Number.isFinite(limit)) return { points, success: false, reflections: bounce, mirrorHits };
    const lastOrigin=origin;
    origin = level.centeredMirrors&&mirrorHit>=0&&nearest<=edge ? {x:mirrors[mirrorHit].x,y:mirrors[mirrorHit].y} : { x: origin.x + direction.x * limit, y: origin.y + direction.y * limit };
    points.push({ ...origin });
    if (mirrorHit < 0 || nearest > edge) return { points, success: false, reflections: bounce, mirrorHits };
    const hitMirror=mirrors[mirrorHit];
    if(level.singleSidedMirrors){
      const normalAngle=hitMirror.angle*Math.PI/180,side=hitMirror.frontSign||1;
      const incidence=(-Math.sin(normalAngle)*direction.x+Math.cos(normalAngle)*direction.y)*side;
      if(incidence>=0)return {points,success:false,reflections:bounce,mirrorHits,blockedMirror:mirrorHit};
    }
    mirrorHits.push(mirrorHit);
    if(level.centeredMirrors){const length=Math.hypot(origin.x-lastOrigin.x,origin.y-lastOrigin.y);direction={x:(origin.x-lastOrigin.x)/length,y:(origin.y-lastOrigin.y)/length};}
    const angle = mirrors[mirrorHit].angle * Math.PI / 180;
    const tangent = { x: Math.cos(angle), y: Math.sin(angle) }, dot = direction.x * tangent.x + direction.y * tangent.y;
    direction = { x: 2 * dot * tangent.x - direction.x, y: 2 * dot * tangent.y - direction.y };
    previous = mirrorHit;
  }
  return { points, success: false, reflections: 16, mirrorHits };
}
export function nextAfterVideo(index) {
  if (index === 0) return { type: "video", index: 1 };
  if (index >= 1 && index <= 3) return { type: "task", index: index - 1 };
  return { type: "finish" };
}
export function videoAfterTask(index) { return index + 2; }

// The five short films share one timeline. Activities stop forward progress
// until their preceding film has been watched and the experiment is solved.
export const STORY_TASK_TIMES=[16,24,32];
export const STORY_DURATION=40;
export function createStoryProgress(){
 let watched=0;
 const completed=[false,false,false];
 const limit=()=>Math.min(watched,STORY_TASK_TIMES[completed.indexOf(false)]??STORY_DURATION);
 const canOpen=index=>Number.isInteger(index)&&index>=0&&index<3&&watched>=STORY_TASK_TIMES[index]-.05&&completed.slice(0,index).every(Boolean);
 return{
  get watched(){return watched;},get completed(){return [...completed];},get limit(){return limit();},
  watch(seconds){const gate=STORY_TASK_TIMES[completed.indexOf(false)]??STORY_DURATION;watched=Math.max(watched,Math.min(gate,Math.max(0,seconds)));return watched;},
  canOpen,
  complete(index){if(!canOpen(index))return false;completed[index]=true;return true;},
  seek(seconds){return Math.max(0,Math.min(Number.isFinite(seconds)?seconds:0,limit()));}
 };
}
export function snapSlot(level, mirrors, selected, point, radius = 65) {
  let closest = -1, distance = radius;
  level.slots.forEach((slot, i) => {
    if (mirrors.some((mirror, j) => j !== selected && mirror?.slot === i)) return;
    const candidate = Math.hypot(point.x - slot.x, point.y - slot.y);
    if (candidate < distance) { closest = i; distance = candidate; }
  });
  return closest;
}

// Narration belongs to the playthrough, not to a resettable arrangement.
export function createNarrationHistory(){
 const played=new Set();
 return{claim(task,cue,repeat=false){const key=task+':'+cue;if(!repeat&&played.has(key))return false;played.add(key);return true;},reset(){played.clear();}};
}

// A movement sound owns one player and stops on release or a short idle gap.
export function createMotionSound({load,allowed=()=>true,setTimer=setTimeout,clearTimer=clearTimeout,idleMs=180,onError=()=>{}}){
 let player=null,loading=null,timer=null,epoch=0,starting=false;
 function stop(){epoch++;starting=false;clearTimer(timer);timer=null;if(player){player.pause();player.currentTime=0;}}
 async function pulse(){
  if(!allowed()){stop();return;}
  clearTimer(timer);timer=setTimer(stop,idleMs);
  if(starting||(player&&!player.paused))return;
  starting=true;const token=epoch;
  try{loading??=Promise.resolve().then(load);player=await loading;if(token!==epoch||!allowed())return;player.loop=true;await player.play();}
  catch(error){if(token===epoch){loading=null;stop();onError(error);}}
  finally{if(token===epoch)starting=false;}
 }
 return{pulse,stop};
}
