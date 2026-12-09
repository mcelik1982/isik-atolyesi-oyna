import {TABLE_SCENES} from './table-interaction.js';
import {traceLight} from './optics.js';
import {normalizeAngle} from './optical-lab.js';
export {normalizeAngle,setObjectAngle,objectPoint} from './optical-lab.js';
export const WORK_AREA={left:78,right:780,top:92,bottom:476};
// Keep the first film-calibrated arrangement; later tasks follow clear
// left-to-right zigzag routes so each reflection is easy to follow.
export const projectToTable=p=>({x:60+p.x*.72,y:90+(p.y-300)*1.85});
const outline=(center,radius=23)=>Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?radius*.46:radius;return{x:center.x+Math.cos(a)*r,y:center.y+Math.sin(a)*r};});
export const LAB_SCENES=TABLE_SCENES.map((scene,index)=>({...scene,camera:{zoom:1,cx:500,cy:281.25},source:projectToTable(scene.source),target:index===2?{x:710,y:390}:index===1?{x:710,y:190}:projectToTable(scene.target),mirrors:index===1?[{x:360,y:190},{x:540,y:390}]:index===2?[{x:340,y:190},{x:470,y:390},{x:640,y:190}]:scene.mirrors.map(projectToTable)}));
export const mirrorOrder=index=>LAB_SCENES[index].mirrors.map((_,i)=>i);
export const surfaceAngle=angle=>((angle+90)%180+180)%180-90;
export function rotationHandles(object,angle,dual=true){const a=angle*Math.PI/180;return(dual?[1,-1]:[1]).map(side=>({x:object.x+Math.cos(a)*40*side,y:object.y+Math.sin(a)*40*side,side}));}
export function rotationFromHandle(point,object,side){const angle=Math.atan2(point.y-object.y,point.x-object.x)*180/Math.PI-(side<0?180:0);return((angle+180)%360+360)%360-180;}
export function createExperiment(index){const scene=LAB_SCENES[index],first=scene.mirrors[mirrorOrder(index)[0]],angles=solutionAngles(index);return{mirrors:scene.mirrors.map((m,i)=>({...m,angle:surfaceAngle(angles[i]+(i%2?-12:12)),frontSign:mirrorFrontSign(index,i)})),source:{...scene.source},star:{...scene.target},sourceAngle:Math.atan2(first.y-scene.source.y,first.x-scene.source.x)*180/Math.PI,lightOn:false,editing:false};}
export function guidedAngle(index,experiment,id){
 const order=mirrorOrder(index),at=order.indexOf(id),mirror=experiment.mirrors[id];
 const previous=at?experiment.mirrors[order[at-1]]:experiment.source;
 const next=at===order.length-1?experiment.star:experiment.mirrors[order[at+1]];
 const target=surfaceAngle((Math.atan2(mirror.y-previous.y,mirror.x-previous.x)+Math.atan2(next.y-mirror.y,next.x-mirror.x))*90/Math.PI);
 const radians=target*Math.PI/180;
 const incidence=(-Math.sin(radians)*(mirror.x-previous.x)+Math.cos(radians)*(mirror.y-previous.y))*(mirror.frontSign||1);
 return normalizeAngle(target+(incidence>=0?180:0));
}
// Help the angle control settle on a real centre-to-centre reflection. Never
// bend a traced ray or move its collision point away from the glass surface.
export function easyMirrorAngle(index,experiment,id,requested){const m=experiment.mirrors[id],value=normalizeAngle(requested);if(experiment.editing)return value;const target=guidedAngle(index,experiment,id),before=Math.abs(normalizeAngle(m.angle-target)),after=Math.abs(normalizeAngle(value-target));return after<=3.5&&(after<before||before<.001&&after<=1.5)?target:value;}
export function objectShape(index,selection){const home=selection.type==='mirror'?LAB_SCENES[index].mirrors[selection.index]:selection.type==='star'?LAB_SCENES[index].target:LAB_SCENES[index].source;const r=selection.type==='source'?32:selection.type==='star'?25:31;return{...home,rect:selection.type==='source'?[home.x-50,home.y-28,58,56]:[home.x-r,home.y-r,r*2,r*2],polygon:outline(home,r)};}
// Cover each model's full horizontal envelope, including mirror handles and
// the source chassis. Its pivot is at the lens, 51 units ahead of the body.
export function objectFootprint(experiment,selection){
 const object=selection.type==='mirror'?experiment.mirrors[selection.index]:selection.type==='star'?experiment.star:experiment.source;
 if(selection.type==='source'){const a=experiment.sourceAngle*Math.PI/180;return{x:object.x-51*Math.cos(a),y:object.y-51*Math.sin(a),radius:72};}
 return{x:object.x,y:object.y,radius:selection.type==='mirror'?44:34};
}
export function moveLabObject(index,experiment,selection,point){
 if(!experiment.editing||!Number.isFinite(point.x)||!Number.isFinite(point.y))return false;
 const object=selection.type==='mirror'?experiment.mirrors[selection.index]:selection.type==='star'?experiment.star:experiment.source;
 const radius=selection.type==='source'?36:32;
 const target={x:Math.max(WORK_AREA.left+radius,Math.min(WORK_AREA.right-radius,point.x)),y:Math.max(WORK_AREA.top+radius,Math.min(WORK_AREA.bottom-radius,point.y))};
 const dx=target.x-object.x,dy=target.y-object.y,lengthSquared=dx*dx+dy*dy;
 if(lengthSquared<1e-12)return false;
 const from=objectFootprint(experiment,selection);
 const others=[{type:'source'},{type:'star'},...experiment.mirrors.map((_,index)=>({type:'mirror',index}))].filter(other=>other.type!==selection.type||other.index!==selection.index);
 let fraction=1;
 for(const other of others){
  const obstacle=objectFootprint(experiment,other),x=from.x-obstacle.x,y=from.y-obstacle.y,r=from.radius+obstacle.radius+4;
  const c=x*x+y*y-r*r,toward=x*dx+y*dy;
  // A previously overlapping arrangement may be pulled apart, never deeper in.
  if(c<0){if(toward<0)fraction=0;continue;}
  const discriminant=toward*toward-lengthSquared*c;
  if(toward>=0||discriminant<0)continue;
  const contact=(-toward-Math.sqrt(discriminant))/lengthSquared;
  if(contact>=0&&contact<=fraction)fraction=Math.max(0,contact-1e-6);
 }
 // Sweeping the entire drag segment also catches fast mouse and touch moves:
 // a free endpoint on the far side cannot tunnel through another object.
 object.x+=dx*fraction;object.y+=dy*fraction;
 return fraction>0;
}
export function traceExperiment(index,experiment){
 const a=experiment.sourceAngle*Math.PI/180,targetPolygon=outline(experiment.star);
 const result=traceLight({source:experiment.source,target:experiment.star,direction:{x:Math.cos(a),y:Math.sin(a)},targetPolygon,singleSidedMirrors:true,mirrorLength:56},experiment.mirrors,WORK_AREA);
 const used=new Set(result.mirrorHits),allUsed=experiment.mirrors.every((_,i)=>used.has(i));
 return{...result,used:[...used],allUsed,eligible:experiment.lightOn&&result.success&&allUsed,length:result.points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-result.points[i].x,p.y-result.points[i].y),0),targetPolygon};
}
export function solutionAngles(index){const scene=LAB_SCENES[index],order=mirrorOrder(index),route=[scene.source,...order.map(i=>scene.mirrors[i]),scene.target],angles=[];order.forEach((id,i)=>{const a=route[i],b=route[i+1],c=route[i+2];angles[id]=(Math.atan2(b.y-a.y,b.x-a.x)+Math.atan2(c.y-b.y,c.x-b.x))*90/Math.PI;});return angles;}

export function mirrorFrontSign(index,id){
 const scene=LAB_SCENES[index],previous=id?scene.mirrors[id-1]:scene.source;
 const mirror=scene.mirrors[id],angle=surfaceAngle(solutionAngles(index)[id])*Math.PI/180;
 return -Math.sin(angle)*(mirror.x-previous.x)+Math.cos(angle)*(mirror.y-previous.y)<0?1:-1;
}
