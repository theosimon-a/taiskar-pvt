/* Pure world-free UI geometry. Coordinates are viewport pixels. */
(function(root){'use strict';const gap=10,limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 function clamp(r,b){const width=Math.min(Math.max(1,r.width),Math.max(1,b.right-b.left)),height=Math.min(Math.max(1,r.height),Math.max(1,b.bottom-b.top));return{x:limit(r.x,b.left,b.right-width),y:limit(r.y,b.top,b.bottom-height),width,height};}
 function overlaps(a,b,padding=gap){return a.x<b.x+b.width+padding&&a.x+a.width+padding>b.x&&a.y<b.y+b.height+padding&&a.y+a.height+padding>b.y;}
 function place(rect,b,obstacles=[]){const r=clamp(rect,b),xs=new Set([r.x,b.left,b.right-r.width]),ys=new Set([r.y,b.top,b.bottom-r.height]);for(const o of obstacles){xs.add(o.x-r.width-gap);xs.add(o.x+o.width+gap);ys.add(o.y-r.height-gap);ys.add(o.y+o.height+gap);}let best=null,score=Infinity;for(const x of xs)for(const y of ys){const p=clamp({...r,x,y},b);if(obstacles.some(o=>overlaps(p,o)))continue;const d=(p.x-r.x)**2+(p.y-r.y)**2;if(d<score){best=p;score=d;}}return best;}
 function snap(r,b){r=clamp(r,b);if(r.x-b.left<12)r.x=b.left;if(b.right-r.x-r.width<12)r.x=b.right-r.width;if(r.y-b.top<12)r.y=b.top;if(b.bottom-r.y-r.height<12)r.y=b.bottom-r.height;return r;}
 root.PVT_WINDOW_LAYOUT=Object.freeze({clamp,place,overlaps,snap,gap});
})(globalThis);
