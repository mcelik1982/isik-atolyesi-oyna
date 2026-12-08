import {TABLE_SCENES,FRAME_LEVELS,FRAME_BOUNDS,createTableMirrors} from './table-interaction.js';
import {traceLight} from './optics.js';
const S=1000/1280,pt=([x,y])=>({x:x*S,y:y*S});
const shape=(anchor,rect,polygon)=>({...anchor,rect:rect.map(v=>v*S),polygon:polygon.map(pt)});
const starCards=[
 [[642,430],[656,460],[687,460],[662,481],[671,514],[642,495],[612,516],[622,482],[597,460],[629,460]],
 [[931,440],[945,471],[974,472],[952,491],[959,521],[931,504],[906,523],[914,492],[889,473],[920,472]],
 [[956,489],[972,523],[1006,524],[980,547],[989,581],[958,562],[926,583],[935,548],[909,526],[943,523]]
];
const starRects=[[589,424,111,145],[882,431,105,164],[902,479,116,181]];
const starOutlines=[
 [...starCards[0].slice(0,6),[646,545],[670,552],[673,561],[652,567],[619,565],[611,558],[617,551],[637,545],[637,499],...starCards[0].slice(6)],
 [...starCards[1].slice(0,6),[935,565],[955,571],[963,580],[948,587],[914,587],[895,581],[898,573],[925,565],[925,509],...starCards[1].slice(6)],
 [...starCards[2].slice(0,6),[963,631],[985,639],[989,648],[975,655],[940,655],[922,649],[922,640],[951,632],[951,568],...starCards[2].slice(6)]
];
export const LAB_SCENES=TABLE_SCENES.map((scene,i)=>({...scene,clean:`video${i+2}-bos-duzenek.png`,starCard:starCards[i].map(pt),
 sourceShape:shape(scene.source,[155,530,215,144],[[173,546],[193,533],[332,533],[352,547],[353,619],[365,635],[365,655],[353,667],[177,667],[165,650],[165,630],[172,619]]),
 starShape:shape(scene.target,starRects[i],starOutlines[i])}));
export function createExperiment(index){const level=FRAME_LEVELS[index];return{mirrors:createTableMirrors(index),source:{...level.source},star:{...level.target},sourceAngle:Math.atan2(level.direction.y,level.direction.x)*180/Math.PI,lightOn:false};}
export function normalizeAngle(value){return ((value+180)%360+360)%360-180;}
export function setObjectAngle(experiment,selection,angle){
 const value=normalizeAngle(Number(angle));
 if(selection.type==='mirror')experiment.mirrors[selection.index].angle=value;
 if(selection.type==='source')experiment.sourceAngle=value;
}
export function objectPoint(experiment,selection){return selection.type==='mirror'?experiment.mirrors[selection.index]:selection.type==='source'?experiment.source:experiment.star;}
export function objectShape(index,selection){const scene=LAB_SCENES[index];return selection.type==='mirror'?scene.mirrors[selection.index]:selection.type==='source'?scene.sourceShape:scene.starShape;}
export function moveLabObject(index,experiment,selection,point){
 const scene=LAB_SCENES[index],original=objectShape(index,selection),object=objectPoint(experiment,selection),camera=scene.camera;
 const bottomOffset=original.rect[1]+original.rect[3]-original.y;
 const halfWidth=original.rect[2]/2,viewLeft=camera.cx-500/camera.zoom,viewRight=camera.cx+500/camera.zoom;
 object.x=Math.max(viewLeft+halfWidth+10,Math.min(viewRight-halfWidth-10,point.x));
 object.y=Math.max(420-bottomOffset,Math.min(530-bottomOffset,point.y));
 if(selection.type==='mirror')object.slot=null;
}
export function traceExperiment(index,experiment){
 const scene=LAB_SCENES[index],level=FRAME_LEVELS[index],a=experiment.sourceAngle*Math.PI/180;
 const polygon=scene.starCard.map(p=>({x:p.x+experiment.star.x-scene.target.x,y:p.y+experiment.star.y-scene.target.y}));
 const result=traceLight({...level,source:experiment.source,target:experiment.star,direction:{x:Math.cos(a),y:Math.sin(a)},targetPolygon:polygon},experiment.mirrors,FRAME_BOUNDS);
 return{...result,eligible:experiment.lightOn&&result.success&&result.reflections>=1,
  length:result.points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-result.points[i].x,p.y-result.points[i].y),0),targetPolygon:polygon};
}
export function reflectedTargetHit(result,lightOn=true){return lightOn&&result.success&&result.reflections>=1;}
