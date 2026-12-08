import * as T from './three.module.js';
import {GLTFLoader} from './GLTFLoader.js';
import {mobileRenderProfile} from './mobile-support.js';
export const OPTICAL_HEIGHT=70;
export function flashlightProfile(distance,bounces=0){
 const travel=Math.max(0,distance);
 return{radius:Math.min(24,4.2+travel*.035),strength:Math.pow(.82,Math.max(0,bounces))/(1+travel/900)};
}
export function configureMirrorCamera(camera,origin,normal,reflected=camera.clone()){
 const n=normal.clone().normalize(),position=camera.getWorldPosition(new T.Vector3());
 const side=n.dot(position.clone().sub(origin));
 reflected.copy(camera,false);
 reflected.position.copy(position).addScaledVector(n,-2*side);
 const direction=camera.getWorldDirection(new T.Vector3()).reflect(n);
 reflected.up.set(0,1,0).applyQuaternion(camera.getWorldQuaternion(new T.Quaternion())).reflect(n);
 reflected.lookAt(reflected.position.clone().add(direction));
 reflected.updateMatrixWorld();
 return side>0;
}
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
export const TASK_MAT_DEPTH=(H-(W-803*1.12))/(1.12*Math.sin(Math.PI*50/180));
export function configureTaskCamera(camera){
 const elevation=T.MathUtils.degToRad(50);
 camera.zoom=1.12;
 // Center the mat itself so its top and bottom margins match.
 camera.position.set(420,-1.9+1200*Math.sin(elevation),290+1200*Math.cos(elevation));
 camera.up.set(0,1,0);camera.lookAt(420,-1.9,290);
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

export function createLab3D(models,{transparentBackground=false,showTable=true,taskView=false}={}){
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
 // Fit the table surround and mat to the frame without moving the props.
 if(taskView){
  worktable.getObjectByName(T.PropertyBinding.sanitizeNodeName('Yuvarlatılmış çelik tabla')).scale.y=1.6;
  // Match the visible mat height to its width, leaving the same pixel margin on every side.
  worktable.getObjectByName(T.PropertyBinding.sanitizeNodeName('Yuvarlak köşeli kauçuk mat')).scale.y=TASK_MAT_DEPTH/433;
 }
 worktable.visible=showTable;
 worktable.traverse(part=>{
  if(part.isMesh&&part.material.map)part.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 });
 const mirrors=Array.from({length:3},()=>{
  const group=prop('Mirror');
  contact(group,87,82);
  return {group,swivel:group.getObjectByName('MirrorSwivel')};
 });
 const reflectionTargets=[],reflectionSurfaces=[];
 const mirrorShape=new T.Shape(),halfW=28.8,halfH=42.8,corner=3.7;
 mirrorShape.moveTo(-halfW+corner,-halfH);mirrorShape.lineTo(halfW-corner,-halfH);mirrorShape.quadraticCurveTo(halfW,-halfH,halfW,-halfH+corner);mirrorShape.lineTo(halfW,halfH-corner);mirrorShape.quadraticCurveTo(halfW,halfH,halfW-corner,halfH);mirrorShape.lineTo(-halfW+corner,halfH);mirrorShape.quadraticCurveTo(-halfW,halfH,-halfW,halfH-corner);mirrorShape.lineTo(-halfW,-halfH+corner);mirrorShape.quadraticCurveTo(-halfW,-halfH,-halfW+corner,-halfH);
 const reflectiveGeometry=new T.ShapeGeometry(mirrorShape,8);
 for(const mirror of mirrors){
  const size=profile.width<=1000?1024:2048;
  const target=new T.WebGLRenderTarget(size,Math.round(size*H/W),{depthBuffer:true,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const matrix=new T.Matrix4();
  const material=new T.ShaderMaterial({name:'Canlı ön yüz yansıması',side:T.FrontSide,
   uniforms:{reflection:{value:target.texture},projection:{value:matrix}},
   vertexShader:`uniform mat4 projection;varying vec4 reflectedUv;void main(){reflectedUv=projection*vec4(position,1.0);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`uniform sampler2D reflection;varying vec4 reflectedUv;void main(){vec3 image=texture2DProj(reflection,reflectedUv).rgb;gl_FragColor=vec4(mix(vec3(.52,.59,.62),image,.99),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
  const surface=new T.Mesh(reflectiveGeometry,material);surface.name='Canlı ayna yüzeyi';surface.position.z=.49;surface.raycast=()=>{};
  const glass=mirror.group.getObjectByName(T.PropertyBinding.sanitizeNodeName('Ön ayna camı'));
  if(!glass)throw new Error('Aynanın ön camı bulunamadı.');
  glass.add(surface);
  Object.assign(mirror,{reflection:surface,reflectionTarget:target,reflectionMatrix:matrix,reflectionCamera:camera.clone()});
  reflectionTargets.push(target);reflectionSurfaces.push(surface);
 }
 let lastReflection=-Infinity,lastReflectionKey='';
 const reflectionOrigin=new T.Vector3(),reflectionNormal=new T.Vector3();
 function updateReflections(experiment,intensity,distance){
  const key=[camera.position.x,camera.position.y,camera.position.z,camera.zoom,experiment.source.x,experiment.source.y,experiment.sourceAngle,experiment.star.x,experiment.star.y,experiment.lightOn,Math.round(intensity*50),Number.isFinite(distance)?Math.round(distance/20):0,...experiment.mirrors.flatMap(m=>[m.x,m.y,m.angle,m.frontSign])].join(',');
  const now=performance.now();if(key===lastReflectionKey||now-lastReflection<(profile.width<=1000?66:33))return;lastReflection=now;lastReflectionKey=key;
  scene.updateMatrixWorld(true);
  const savedTarget=renderer.getRenderTarget(),savedBackground=scene.background,savedClipping=renderer.clippingPlanes,savedShadow=renderer.shadowMap.autoUpdate,savedTable=worktable.visible,savedBackgroundIntensity=scene.backgroundIntensity;
  reflectionSurfaces.forEach(surface=>surface.visible=false);
  scene.background=env;scene.backgroundIntensity=.45;worktable.visible=true;renderer.shadowMap.autoUpdate=false;
  try{
   for(const mirror of mirrors){
    if(!mirror.group.visible)continue;
    mirror.reflection.getWorldPosition(reflectionOrigin);reflectionNormal.set(0,0,1).transformDirection(mirror.reflection.matrixWorld);
    if(!configureMirrorCamera(camera,reflectionOrigin,reflectionNormal,mirror.reflectionCamera))continue;
    const clip=new T.Plane().setFromNormalAndCoplanarPoint(reflectionNormal,reflectionOrigin);clip.constant-=.08;
    renderer.clippingPlanes=[clip];mirror.group.visible=false;
    mirror.reflectionMatrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirror.reflectionCamera.projectionMatrix).multiply(mirror.reflectionCamera.matrixWorldInverse).multiply(mirror.reflection.matrixWorld);
    try{renderer.setRenderTarget(mirror.reflectionTarget);renderer.clear();renderer.render(scene,mirror.reflectionCamera);}finally{mirror.group.visible=true;}
   }
  }finally{
   renderer.setRenderTarget(savedTarget);scene.background=savedBackground;scene.backgroundIntensity=savedBackgroundIntensity;renderer.clippingPlanes=savedClipping;renderer.shadowMap.autoUpdate=savedShadow;worktable.visible=savedTable;reflectionSurfaces.forEach(surface=>surface.visible=true);
  }
 }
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
 const beamGeometry=new T.CylinderGeometry(1,1,1,24,1,true),floorGeometry=new T.PlaneGeometry(1,1);
 const up=new T.Vector3(0,1,0),direction=new T.Vector3(),floorRotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
 const beamPool=Array.from({length:17},()=>{
  const beam=new T.Mesh(beamGeometry,new T.ShaderMaterial({name:'Yumuşak fener demeti',transparent:true,depthWrite:false,blending:T.NormalBlending,toneMapped:false,
   uniforms:{beamLength:{value:1},radii:{value:new T.Vector2(4.2,4.2)},strength:{value:0},endPlane:{value:new T.Vector4(0,0,0,1)},color:{value:new T.Color('#ffe2a5')}},
   vertexShader:`uniform float beamLength;uniform vec2 radii;varying vec2 beamUv;varying vec3 facingNormal;varying vec3 viewDirection;varying vec3 worldPoint;void main(){beamUv=uv;vec3 p=position;p.xz*=mix(radii.x,radii.y,uv.y);p.y*=beamLength;vec4 view=modelViewMatrix*vec4(p,1.0);facingNormal=normalize(normalMatrix*normal);viewDirection=-view.xyz;worldPoint=(modelMatrix*vec4(p,1.0)).xyz;gl_Position=projectionMatrix*view;}`,
   fragmentShader:`uniform float strength;uniform vec4 endPlane;uniform vec3 color;varying vec2 beamUv;varying vec3 facingNormal;varying vec3 viewDirection;varying vec3 worldPoint;void main(){if(dot(endPlane.xyz,worldPoint)+endPlane.w<0.0)discard;float facing=max(0.0,dot(normalize(facingNormal),normalize(viewDirection)));float soft=pow(facing,1.7);float along=mix(1.0,.55,beamUv.y);gl_FragColor=vec4(color,.39*strength*soft*along);
    #include <colorspace_fragment>
   }`}));
  const floor=new T.Mesh(floorGeometry,new T.ShaderMaterial({name:'Hafif masa ışığı',transparent:true,depthWrite:false,toneMapped:false,
   uniforms:{strength:{value:0},color:{value:new T.Color('#ffe1a1')}},
   vertexShader:`varying vec2 spillUv;varying vec3 worldPoint;void main(){spillUv=uv;worldPoint=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`uniform float strength;uniform vec3 color;varying vec2 spillUv;varying vec3 worldPoint;void main(){if(worldPoint.z<140.0||worldPoint.z>490.0||worldPoint.x<78.0||worldPoint.x>780.0)discard;float across=exp(-pow((spillUv.x-.5)*3.8,2.0));float edges=smoothstep(0.0,.16,spillUv.x)*smoothstep(0.0,.16,1.0-spillUv.x);float along=smoothstep(0.0,.14,spillUv.y)*smoothstep(0.0,.22,1.0-spillUv.y);gl_FragColor=vec4(color,.065*strength*across*edges*along);
    #include <colorspace_fragment>
   }`}));
  beam.raycast=floor.raycast=()=>{};scene.add(beam,floor);return{beam,floor};
 });
 function updateBeams(points,distance,experiment){
  let remaining=distance,travelled=0;
  beamPool.forEach(({beam,floor},i)=>{
   beam.visible=floor.visible=i<points.length-1&&remaining>0;if(!beam.visible)return;
   const a=points[i],b=points[i+1],length=Math.hypot(b.x-a.x,b.y-a.y),shown=Math.min(length,remaining);remaining-=length;
   if(shown<.001){beam.visible=floor.visible=false;return;}
   direction.set((b.x-a.x)/length,0,(b.y-a.y)/length);
   const start=flashlightProfile(travelled,i),end=flashlightProfile(travelled+shown,i),uniforms=beam.material.uniforms;
   uniforms.beamLength.value=shown;uniforms.radii.value.set(start.radius,end.radius);uniforms.strength.value=start.strength;
   uniforms.endPlane.value.set(0,0,0,1);
   if(shown>=length-.01){
    const mirror=experiment.mirrors.find(m=>{const angle=m.angle*Math.PI/180,dx=b.x-m.x,dz=b.y-m.y;return Math.abs(-Math.sin(angle)*dx+Math.cos(angle)*dz)<1&&Math.hypot(dx,dz)<30;});
    if(mirror){const angle=mirror.angle*Math.PI/180;let nx=-Math.sin(angle),nz=Math.cos(angle);if(nx*(a.x-b.x)+nz*(a.y-b.y)<0){nx=-nx;nz=-nz;}uniforms.endPlane.value.set(nx,0,nz,-nx*b.x-nz*b.y+.05);}
   }
   beam.position.set(a.x+direction.x*shown/2,OPTICAL_HEIGHT,a.y+direction.z*shown/2);beam.quaternion.setFromUnitVectors(up,direction);
   floor.position.set(beam.position.x,.24,beam.position.z);floor.quaternion.setFromAxisAngle(up,Math.atan2(-direction.x,-direction.z)).multiply(floorRotation);floor.scale.set(26+(start.radius+end.radius)*1.5,shown,1);floor.material.uniforms.strength.value=start.strength;
   travelled+=shown;
  });
 }
 function setCamera(t=1,framing){return taskView?configureTaskCamera(camera):showTable?configureLabCamera(camera,t,framing):configureVideoCamera(camera);}
 function project(p,height=OPTICAL_HEIGHT){vector.set(p.x,height,p.y).project(camera);return{x:(vector.x+1)*W/2,y:(1-vector.y)*H/2};}
 function objectBounds(){
  const roots=[{object:source,type:'source'},{object:star,type:'star'},...mirrors.filter(m=>m.group.visible).map(m=>({object:m.group,type:'mirror'}))];
  return roots.map(({object,type})=>{
   const box=new T.Box3();object.traverse(part=>{if(!part.isMesh||part.material===contactMaterial)return;if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();box.union(part.geometry.boundingBox.clone().applyMatrix4(part.matrixWorld));});
   const result={type,left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){vector.set(x,y,z).project(camera);const px=(vector.x+1)*W/2,py=(1-vector.y)*H/2;result.left=Math.min(result.left,px);result.right=Math.max(result.right,px);result.top=Math.min(result.top,py);result.bottom=Math.max(result.bottom,py);}
   return result;
  });
 }
 function unproject(p){raycaster.setFromCamera(new T.Vector2(p.x/W*2-1,1-p.y/H*2),camera);return raycaster.ray.intersectPlane(plane,intersection)?{x:intersection.x,y:intersection.z}:null;}
 function pick(p){raycaster.setFromCamera(new T.Vector2(p.x/W*2-1,1-p.y/H*2),camera);const roots=[...mirrors.map(m=>m.group).filter(g=>g.visible),source,star];const hits=raycaster.intersectObjects(roots,true);if(!hits.length)return null;let root=hits[0].object;while(root.parent&&root.parent!==scene)root=root.parent;const index=mirrors.findIndex(m=>m.group===root);return index>=0?{type:'mirror',index}:root===source?{type:'source'}:root===star?{type:'star'}:null;}
 function render(experiment,elevation=1,intensity=0,lightPath=[],distance=Infinity,framing){const angle=setCamera(elevation,framing);mirrors.forEach((m,i)=>{m.group.visible=i<experiment.mirrors.length;if(!m.group.visible)return;const p=experiment.mirrors[i];m.group.position.set(p.x,0,p.y);m.swivel.rotation.y=-p.angle*Math.PI/180+(p.frontSign===-1?Math.PI:0);});source.position.set(experiment.source.x,0,experiment.source.y);source.rotation.y=-experiment.sourceAngle*Math.PI/180;lens.material.emissiveIntensity=experiment.lightOn?3:0;batteryIndicator.material.emissiveIntensity=experiment.lightOn?1.2:0;star.position.set(experiment.star.x,0,experiment.star.y);card.rotation.x=-.22;starMaterial.emissiveIntensity=intensity*3.8;glow.intensity=intensity*850;updateBeams(lightPath,distance,experiment);updateReflections(experiment,intensity,distance);renderer.render(scene,camera);return surface;}
 setCamera(1);
 return{render,project,unproject,pick,objectBounds,dispose(){const resources=new Set();scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const material of [o.material].flat()){if(!material)continue;resources.add(material);for(const value of Object.values(material)){if(value?.isTexture)resources.add(value);}}});resources.forEach(resource=>resource.dispose());reflectionTargets.forEach(target=>target.dispose());env.dispose();environmentMap.dispose();pmrem.dispose();renderer.dispose();}};
}
