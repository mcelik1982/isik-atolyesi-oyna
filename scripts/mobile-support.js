export function needsLandscape(width,height){return width>0&&height>width&&Math.min(width,height)<=1024;}
export function nearestTouchHandle(candidates,point,radius){let nearest=null,distance=radius;for(const candidate of candidates){const d=Math.hypot(candidate.x-point.x,candidate.y-point.y);if(d<distance){distance=d;nearest=candidate;}}return nearest;}
export function acceptsPointer(active,event){return !active||active.pointerId===event.pointerId;}
export function mobileRenderProfile(coarse,width,pixelRatio){const mobile=coarse||width<=1024;return{width:mobile?1000:1500,height:mobile?563:844,pixelRatio:Math.min(pixelRatio||1,mobile?1.25:2),shadowSize:mobile?1024:2048};}

// Place an overlay near its anchor without covering any projected model or UI.
export function placeOverlay(anchor,size,obstacles,frame,gap=8){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const fits=p=>p.x>=gap&&p.y>=gap&&p.x+size.width<=frame.width-gap&&p.y+size.height<=frame.height-gap&&!obstacles.some(o=>p.x<o.right+gap&&p.x+size.width>o.left-gap&&p.y<o.bottom+gap&&p.y+size.height>o.top-gap);
 const preferred={x:clamp((anchor.left+anchor.right-size.width)/2,gap,frame.width-size.width-gap),y:anchor.bottom+gap};
 if(fits(preferred))return preferred;
 const candidates=[];
 for(let y=gap;y+size.height<=frame.height-gap;y+=12)for(let x=gap;x+size.width<=frame.width-gap;x+=12){const p={x,y};if(fits(p))candidates.push(p);}
 candidates.sort((a,b)=>(a.x-preferred.x)**2+(a.y-preferred.y)**2-((b.x-preferred.x)**2+(b.y-preferred.y)**2));
 return candidates[0]||null;
}
