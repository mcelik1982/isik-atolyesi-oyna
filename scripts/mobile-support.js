export function needsLandscape(width,height){return width>0&&height>width&&Math.min(width,height)<=1024;}
export function nearestTouchHandle(candidates,point,radius){let nearest=null,distance=radius;for(const candidate of candidates){const d=Math.hypot(candidate.x-point.x,candidate.y-point.y);if(d<distance){distance=d;nearest=candidate;}}return nearest;}
export function acceptsPointer(active,event){return !active||active.pointerId===event.pointerId;}
export function mobileRenderProfile(coarse,width,pixelRatio){const mobile=coarse||width<=1024;return{width:mobile?1000:1500,height:mobile?563:844,pixelRatio:Math.min(pixelRatio||1,mobile?1.25:2),shadowSize:mobile?1024:2048};}
