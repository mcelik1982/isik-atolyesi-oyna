import * as T from './three.module.js';
import {GLTFLoader} from './GLTFLoader.js';
import {mobileRenderProfile} from './mobile-support.js';
export const OPTICAL_HEIGHT=70;
const W=1000,H=562.5;
const filmFramings=[
 {zoom:1.26,originX:.47},
 {zoom:1.16,originX:.83},
 {zoom:1.16,originX:.83}
];
const wideFraming={zoom:1,originX:.5};

export function filmFraming(taskIndex,secondsLeft) {
 const framing=filmFramings[taskIndex];
 if(!framing)return wideFraming;
 return {
  originX:framing.originX,
  zoom:T.MathUtils.lerp(1,framing.zoom,1-T.MathUtils.smoothstep(secondsLeft,0,1.4))
 };
}

export function configureLabCamera(camera, progress=1, framing=wideFraming) {
 const filmElevation = Math.asin(.72/1.85);
 const rise=T.MathUtils.smoothstep(progress,.12,1);
 const elevation=T.MathUtils.lerp(filmElevation,T.MathUtils.degToRad(64),rise);
 // Convert the bottom-anchored video crop into the matching 3D camera offset.
 const crop=1-1/framing.zoom;
 const pan=T.MathUtils.smoothstep(progress,0,.88);
 const targetX=T.MathUtils.lerp(420+(framing.originX-.5)*W*.72*crop,420,pan);
 const filmTargetZ=55.3125+H*1.85*((framing.originY??1)-.5)*crop-H*1.85*(framing.shiftY||0)/framing.zoom;
 const targetZ=T.MathUtils.lerp(filmTargetZ,342,pan);
 camera.zoom=T.MathUtils.lerp(framing.zoom/.72,1.17,T.MathUtils.smoothstep(progress,.28,.96));
 camera.position.set(targetX, OPTICAL_HEIGHT + 1200*Math.sin(elevation), targetZ + 1200*Math.cos(elevation));
 camera.up.set(0,1,0);
 camera.lookAt(targetX, OPTICAL_HEIGHT, targetZ);
 camera.updateProjectionMatrix();
 camera.updateMatrixWorld();
 return elevation;
}
// Keep all three arrangements on the visible mat in the original film view.
export function configureVideoCamera(camera){
 const elevation=Math.asin(.3);
 camera.zoom=1/.72;
 camera.position.set(420,OPTICAL_HEIGHT+1200*Math.sin(elevation),30+1200*Math.cos(elevation));
 camera.up.set(0,1,0);camera.lookAt(420,OPTICAL_HEIGHT,30);
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 return elevation;
}
function environment(){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext('2d');
 const walls=ctx.createLinearGradient(0,0,0,512);
 walls.addColorStop(0,'#e7ded1');
 walls.addColorStop(.37,'#b8c7d3');
 walls.addColorStop(.59,'#758ba2');
 walls.addColorStop(1,'#40454b');
 ctx.fillStyle=walls;
 ctx.fillRect(0,0,1024,512);
 // A bank of daylight windows and the warmer reflection across the workshop.
 for(const [x,y,w,h,color] of [[55,55,213,245,'#fff8d9'],[535,56,180,180,'#f2f8ff'],[807,160,112,143,'#d4e5fa']]){
  const reflection=ctx.createLinearGradient(x,y,x+w,y+h);
  reflection.addColorStop(0,'#fffdf9');
  reflection.addColorStop(1,color);
  ctx.fillStyle=reflection;
  ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#a7b5bf';
  ctx.fillRect(x+w*.49,y,4,h);
  ctx.fillRect(x,y+h*.59,w,3);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.mapping=T.EquirectangularReflectionMapping;
 texture.colorSpace=T.SRGBColorSpace;
 return texture;
}

export async function loadLabModels(url){
 const {scene}=await new GLTFLoader().loadAsync(url);
 for(const name of ['LightSource','LightLens','BatteryIndicator','Mirror','MirrorSwivel','Star','StarCard','StarFace','Worktable']){
  if(!scene.getObjectByName(name))throw new Error('3B düzenek parçası eksik: '+name);
 }
 return scene;
}

export function createLab3D(models,{transparentBackground=false,showTable=true}={}){
 const surface=document.createElement('canvas'),renderer=new T.WebGLRenderer({canvas:surface,antialias:true,alpha:transparentBackground,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 const profile=mobileRenderProfile(matchMedia('(pointer: coarse)').matches,innerWidth,devicePixelRatio);
 renderer.setPixelRatio(profile.pixelRatio);renderer.setSize(profile.width,profile.height,false);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene();if(!transparentBackground)scene.background=new T.Color('#637381');const env=environment(),pmrem=new T.PMREMGenerator(renderer),environmentMap=pmrem.fromEquirectangular(env);scene.environment=environmentMap.texture;
 const camera=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,5000);
 scene.add(new T.HemisphereLight('#f1f2ec','#6b7982',1.65));
 const sun=new T.DirectionalLight('#fff3e2',2.95);sun.position.set(-240,820,340);sun.castShadow=true;sun.shadow.mapSize.set(profile.shadowSize,profile.shadowSize);Object.assign(sun.shadow.camera,{left:-640,right:640,top:610,bottom:-610,near:1,far:2000});sun.shadow.bias=-.0004;sun.shadow.normalBias=.65;sun.shadow.radius=4;scene.add(sun);
 const fill=new T.DirectionalLight('#c8deff',.85);fill.position.set(850,400,-350);scene.add(fill);
 const windowLight=new T.SpotLight('#ffe9ce',300000,0,.92,1,2);
 windowLight.position.set(-110,550,100);
 windowLight.target.position.set(225,0,220);
 scene.add(windowLight,windowLight.target);
 scene.environmentRotation.y=.48;

 const shadowCanvas=document.createElement('canvas');
 shadowCanvas.width=shadowCanvas.height=96;
 const shadowCtx=shadowCanvas.getContext('2d');
 const feather=shadowCtx.createRadialGradient(48,48,6,48,48,48);
 feather.addColorStop(0,'#000b');feather.addColorStop(.55,'#0008');feather.addColorStop(1,'#0000');
 shadowCtx.fillStyle=feather;shadowCtx.fillRect(0,0,96,96);
 const shadowMap=new T.CanvasTexture(shadowCanvas);
 const contactMaterial=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,toneMapped:false});
 function contact(group,width,depth,x=0){
  const shadow=new T.Mesh(new T.PlaneGeometry(width,depth),contactMaterial);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.set(x,.16,0);
  shadow.raycast=()=>{};
  group.add(shadow);
 }
 function prop(name){
  const object=models.getObjectByName(name).clone();
  object.traverse(part=>{
   if(!part.isMesh)return;
   part.castShadow=true;
   part.receiveShadow=true;
  });
  scene.add(object);
  return object;
 }
 const worktable=prop('Worktable');
 worktable.visible=showTable;
 worktable.traverse(part=>{
  if(part.isMesh&&part.material.map)part.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 });
 const mirrors=Array.from({length:3},()=>{
  const group=prop('Mirror');
  contact(group,87,82);
  return {group,swivel:group.getObjectByName('MirrorSwivel')};
 });
 const source=prop('LightSource');
 const lens=source.getObjectByName('LightLens');
 lens.material.emissive.set('#ffcb78');
 const batteryIndicator=source.getObjectByName('BatteryIndicator');
 batteryIndicator.material.emissive.set('#64e6a4');
 contact(source,142,112,-53);
 const star=prop('Star');
 const card=star.getObjectByName('StarCard');
 const starMaterial=card.getObjectByName('StarFace').material;
 starMaterial.emissive.set('#ffe7a6');
 contact(star,64,61);
 const glow=new T.PointLight('#ffe6a0',0,220,1.7);
 glow.position.y=OPTICAL_HEIGHT+10;
 star.add(glow);
 const vector=new T.Vector3(),raycaster=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-OPTICAL_HEIGHT),intersection=new T.Vector3();
 // Real world-space beams share the optical centre height and use the depth
 // buffer. They cannot be painted over a stand or appear below the mirror.
 const beamGeometry=new T.CylinderGeometry(1,1,1,12),beamCore=new T.MeshBasicMaterial({color:'#fff3b5',toneMapped:false}),beamHalo=new T.MeshBasicMaterial({color:'#ffd06c',transparent:true,opacity:.16,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const beamPool=Array.from({length:17},()=>{const core=new T.Mesh(beamGeometry,beamCore),halo=new T.Mesh(beamGeometry,beamHalo);scene.add(core,halo);return{core,halo};}),up=new T.Vector3(0,1,0),direction=new T.Vector3();
 function updateBeams(points,distance){let remaining=distance;beamPool.forEach(({core,halo},i)=>{core.visible=halo.visible=i<points.length-1&&remaining>0;if(!core.visible)return;const a=points[i],b=points[i+1],length=Math.hypot(b.x-a.x,b.y-a.y),shown=Math.min(length,remaining);remaining-=length;if(shown<.001){core.visible=halo.visible=false;return;}direction.set((b.x-a.x)/length,0,(b.y-a.y)/length);for(const [m,r] of [[core,.85],[halo,2.5]]){m.position.set(a.x+direction.x*shown/2,OPTICAL_HEIGHT,a.y+direction.z*shown/2);m.quaternion.setFromUnitVectors(up,direction);m.scale.set(r,shown,r);}});}
 function setCamera(t=1,framing){return showTable?configureLabCamera(camera,t,framing):configureVideoCamera(camera);}
 function project(p,height=OPTICAL_HEIGHT){vector.set(p.x,height,p.y).project(camera);return{x:(vector.x+1)*W/2,y:(1-vector.y)*H/2};}
 function unproject(p){raycaster.setFromCamera(new T.Vector2(p.x/W*2-1,1-p.y/H*2),camera);return raycaster.ray.intersectPlane(plane,intersection)?{x:intersection.x,y:intersection.z}:null;}
 function pick(p){raycaster.setFromCamera(new T.Vector2(p.x/W*2-1,1-p.y/H*2),camera);const roots=[...mirrors.map(m=>m.group).filter(g=>g.visible),source,star];const hits=raycaster.intersectObjects(roots,true);if(!hits.length)return null;let root=hits[0].object;while(root.parent&&root.parent!==scene)root=root.parent;const index=mirrors.findIndex(m=>m.group===root);return index>=0?{type:'mirror',index}:root===source?{type:'source'}:root===star?{type:'star'}:null;}
 function render(experiment,elevation=1,intensity=0,lightPath=[],distance=Infinity,framing){const angle=setCamera(elevation,framing);mirrors.forEach((m,i)=>{m.group.visible=i<experiment.mirrors.length;if(!m.group.visible)return;const p=experiment.mirrors[i];m.group.position.set(p.x,0,p.y);m.swivel.rotation.y=-p.angle*Math.PI/180+(p.frontSign===-1?Math.PI:0);});source.position.set(experiment.source.x,0,experiment.source.y);source.rotation.y=-experiment.sourceAngle*Math.PI/180;lens.material.emissiveIntensity=experiment.lightOn?3:0;batteryIndicator.material.emissiveIntensity=experiment.lightOn?1.2:0;star.position.set(experiment.star.x,0,experiment.star.y);card.rotation.x=-.22;starMaterial.emissiveIntensity=intensity*3.8;glow.intensity=intensity*850;updateBeams(lightPath,distance);renderer.render(scene,camera);return surface;}
 setCamera(1);
 return{render,project,unproject,pick,dispose(){const resources=new Set();scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const material of [o.material].flat()){if(!material)continue;resources.add(material);for(const value of Object.values(material)){if(value?.isTexture)resources.add(value);}}});resources.forEach(resource=>resource.dispose());env.dispose();environmentMap.dispose();pmrem.dispose();renderer.dispose();}};
}
