import {snapSlot,traceLight} from './optics.js';
const SCALE=1000/1280;
const point=([x,y])=>({x:x*SCALE,y:y*SCALE});
const shape=(home,rect,polygon)=>({...point(home),rect:rect.map(v=>v*SCALE),polygon:polygon.map(point)});
export const TABLE_SCENES=[
 {frame:'video2-son-kare.png',clean:'video2-ayna-arkasi.png',camera:{zoom:1.65,cx:500*SCALE,cy:500*SCALE},source:point([350,597]),target:point([642,472]),mirrors:[
  shape([773,565],[698,487,151,184],[[734,494],[810,502],[818,510],[819,555],[830,558],[834,570],[829,581],[822,583],[819,626],[837,633],[842,644],[835,654],[801,662],[755,661],[719,654],[705,646],[707,635],[718,627],[724,583],[717,577],[716,566],[725,556]])
 ]},
 {frame:'video3-son-kare.png',clean:'video3-ayna-arkasi.png',camera:{zoom:1.16,cx:700*SCALE,cy:410*SCALE},source:point([350,597]),target:point([930,486]),mirrors:[
  shape([558,548],[498,475,137,171],[[543,482],[595,493],[605,501],[594,542],[604,547],[607,556],[600,565],[590,567],[581,606],[609,612],[623,623],[617,633],[595,640],[546,640],[511,634],[504,625],[506,613],[514,607],[522,566],[515,560],[514,551],[520,542],[529,539]]),
  shape([1172,548],[1098,472,147,174],[[1136,480],[1210,488],[1220,497],[1217,545],[1229,548],[1234,558],[1230,570],[1218,574],[1215,605],[1234,614],[1239,626],[1230,635],[1195,640],[1151,638],[1118,632],[1107,625],[1110,614],[1120,607],[1127,566],[1122,560],[1121,551],[1128,542]])
 ]},
 {frame:'video4-son-kare.png',clean:'video4-ayna-arkasi.png',camera:{zoom:1.14,cx:710*SCALE,cy:405*SCALE},source:point([350,597]),target:point([958,548]),mirrors:[
  shape([515,586],[457,519,139,170],[[492,527],[560,536],[571,544],[570,585],[582,590],[586,601],[578,611],[568,614],[566,649],[585,656],[590,668],[583,678],[551,684],[502,682],[471,674],[463,665],[468,654],[478,650],[483,608],[474,602],[473,591],[484,583]]),
  shape([628,511],[576,448,116,145],[[599,454],[662,461],[672,468],[672,503],[683,509],[686,518],[680,527],[670,530],[669,553],[683,562],[687,573],[677,580],[644,584],[611,581],[588,575],[581,566],[586,557],[592,553],[595,526],[585,520],[585,509],[595,503]]),
  shape([1181,595],[1119,477,144,176],[[1151,485],[1220,494],[1231,502],[1228,550],[1239,553],[1244,564],[1239,575],[1227,579],[1224,614],[1241,621],[1247,632],[1238,642],[1200,649],[1157,646],[1128,638],[1121,629],[1126,619],[1136,612],[1140,575],[1130,570],[1129,559],[1140,549]])
 ]}
];
export function wrapAngle(angle){return ((angle+90)%180+180)%180-90;}
const direction=(a,b)=>{const length=Math.hypot(b.x-a.x,b.y-a.y);return{x:(b.x-a.x)/length,y:(b.y-a.y)/length};};
export const FRAME_LEVELS=TABLE_SCENES.map((scene,index)=>{
 const route=[scene.source,...scene.mirrors,scene.target];
 const solution=scene.mirrors.map((_,i)=>{
  const incoming=direction(route[i],route[i+1]),outgoing=direction(route[i+1],route[i+2]);
  return Math.round(wrapAngle((Math.atan2(incoming.y,incoming.x)+Math.atan2(outgoing.y,outgoing.x))*90/Math.PI));
 });
 // Integer-degree calibration accounts for the ray hitting a finite mirror
 // away from its centre after earlier angles have been rounded to 1 degree.
 if(index===2)solution[1]=-13;
 return{source:scene.source,target:scene.target,direction:direction(scene.source,scene.mirrors[0]),slots:scene.mirrors.map(m=>({x:m.x,y:m.y})),solution,mirrorLength:42,targetRadius:index===2?8:12,voice:`gorev${index+1}.wav`};
});
export const FRAME_BOUNDS={left:0,right:1000,top:0,bottom:562.5};
export function createTableMirrors(index){return TABLE_SCENES[index].mirrors.map((m,i)=>({x:m.x,y:m.y,slot:i,angle:0}));}
export function moveTableMirror(level,mirrors,index,p){
 const angle=mirrors[index].angle,slot=snapSlot(level,mirrors,index,p,25);
 const target=slot>=0?level.slots[slot]:{x:Math.max(120,Math.min(970,p.x)),y:Math.max(350,Math.min(515,p.y))};
 mirrors[index]={...target,slot:slot<0?null:slot,angle};return slot;
}
export function rotateTableMirror(mirrors,index,angle){if(mirrors[index])mirrors[index].angle=Math.max(-90,Math.min(90,angle));}
export function allMirrorsPlaced(index,mirrors){return FRAME_LEVELS[index].slots.every((_,slot)=>mirrors.some(m=>m.slot===slot));}
export function isFrameTaskSolved(index,mirrors){const result=traceLight(FRAME_LEVELS[index],mirrors,FRAME_BOUNDS);return allMirrorsPlaced(index,mirrors)&&result.success&&result.reflections===mirrors.length;}
export function toCamera(p,camera){return{x:500+(p.x-camera.cx)*camera.zoom,y:281.25+(p.y-camera.cy)*camera.zoom};}
export function fromCamera(p,camera){return{x:camera.cx+(p.x-500)/camera.zoom,y:camera.cy+(p.y-281.25)/camera.zoom};}
