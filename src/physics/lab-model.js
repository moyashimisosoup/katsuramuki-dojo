// APP-022 isolated experimental model. Game units: 35 mm = 1 scene unit.
import {createDaikon,cutSweep,surfaceRadius} from './surface.js';
import {createStrokeCycleState,advanceStrokeCycle} from './stroke-cycle.js';
export const SCALE=35, WIDTH=50/SCALE, COLS=6, STEP=.12, MAX_ROWS=48;
export const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), norm=a=>Math.hypot(...a);
const unit=a=>mul(a,1/(norm(a)||1));
export function twoBone(base,target,pole,a,b){
 const d=sub(target,base),len=norm(d),u=len>1e-9?mul(d,1/len):[1,0,0];
 const reach=Math.max(Math.abs(a-b)+1e-6,Math.min(a+b-1e-6,len));
 let v=sub(pole,mul(u,dot(pole,u)));
 if(norm(v)<1e-8){const axis=Math.abs(u[1])<.9?[0,1,0]:[0,0,1];v=sub(axis,mul(u,dot(axis,u)))}
 const along=(a*a-b*b+reach*reach)/(2*reach);
 return {base:base.slice(),joint:add(base,add(mul(u,along),mul(unit(v),Math.sqrt(Math.max(0,a*a-along*along))))),tip:add(base,mul(u,reach)),reachable:Math.abs(reach-len)<1e-5};
}
export function createLab(){return {daikon:createDaikon({angularBins:96,axialBins:4}),stroke:createStrokeCycleState(),radius:1,length:0,rows:0,p:[],old:[],links:[]}}
export function rootPoint(x,r){return [-WIDTH/2+WIDTH*x/COLS,0,r]}
function rebuildLinks(s){s.links=[];const stride=COLS+1;
 const link=(a,b,d,k)=>s.links.push([a,b,d,k]);
 for(let y=0;y<=s.rows;y++)for(let x=0;x<=COLS;x++){
  const i=y*stride+x;
  if(x<COLS)link(i,i+1,WIDTH/COLS,1);
  if(y<s.rows)link(i,i+stride,STEP,1);
  if(y+2<=s.rows)link(i,i+2*stride,STEP*2,2);
  if(x<COLS&&y<s.rows){const d=Math.hypot(WIDTH/COLS,STEP);link(i,i+stride+1,d,1);link(i+1,i+stride,d,1)}
 }}
export function growRibbon(s,length){
 const desired=Math.min(MAX_ROWS,Math.floor(length/STEP+1e-8));
 if(desired<=s.rows)return;
 const stride=COLS+1;
 if(!s.p.length){s.p=Array.from({length:stride},(_,x)=>rootPoint(x,s.radius));s.old=s.p.map(v=>v.slice())}
 // Insert newly cut material at the blade, not at the free end.
 while(s.rows<desired){const previous=s.p.slice(0,stride).map(v=>add(v,[0,-STEP*.55,STEP*.835]));
  const prevOld=previous.map(v=>v.slice());s.p.splice(stride,0,...previous);s.old.splice(stride,0,...prevOld);s.rows++}
 rebuildLinks(s);
}
export function advanceLab(s,dt){
 const next=advanceStrokeCycle(s.stroke,dt);s.stroke=next.state;
 for(const seg of next.segments){if(!seg.cuttingCandidate||seg.deltaAngleRad<=0)continue;
  const d=s.daikon,old=surfaceRadius(d,d.angle,d.config.width/2);
  const radius=Math.max(d.config.minRadius,old-.6);
  const events=cutSweep(d,{deltaAngle:seg.deltaAngleRad,bladeRadiusStart:radius,bladeRadiusEnd:radius});
  s.radius=radius/SCALE;
  s.length+=events.filter(e=>e.type==='ribbon').reduce((sum,e)=>sum+e.length/SCALE,0);
 }
 growRibbon(s,s.length);
}
export function stepRibbon(s,bend=.45,dt=1/60){
 if(!s.rows)return;
 for(let x=0;x<=COLS;x++){s.p[x]=rootPoint(x,s.radius);s.old[x]=s.p[x].slice()}
 for(let i=COLS+1;i<s.p.length;i++){const v=s.p[i],vel=mul(sub(v,s.old[i]),.985);s.old[i]=v.slice();s.p[i]=add(add(v,vel),[0,-9.8*dt*dt,0])}
 for(let k=0;k<10;k++){
  for(const [a,b,d,type] of s.links){const v=sub(s.p[b],s.p[a]),len=norm(v),wa=a>COLS?1:0,wb=b>COLS?1:0;if(len<1e-9||!wa&&!wb)continue;
   const corr=mul(v,(len-d)/len*(type===2?bend:1)/(wa+wb));if(wa)s.p[a]=add(s.p[a],corr);if(wb)s.p[b]=sub(s.p[b],corr)}
  // Approximate contact with local cylindrical surface; not a full mesh collision.
  for(let i=COLS+1;i<s.p.length;i++){const v=s.p[i],rr=Math.hypot(v[1],v[2]);if(Math.abs(v[0])<=WIDTH/2&&rr<s.radius+.015){if(rr<1e-9){v[2]=s.radius+.015}else{v[1]*=(s.radius+.015)/rr;v[2]*=(s.radius+.015)/rr}}}
 }
}
export function ribbonPoints(s,mode){return s.p.map((v,i)=>{if(mode==='pbd')return v;const y=Math.floor(i/(COLS+1)),x=i%(COLS+1),d=y*STEP;return add(rootPoint(x,s.radius),[0,-d*.88,s.radius*0+.55*(1-Math.exp(-d))])})}
export function ribbonIndices(rows){const out=[];for(let y=0;y<rows;y++)for(let x=0;x<COLS;x++){const a=y*(COLS+1)+x,b=a+1,c=a+COLS+1;out.push(a,c,b,b,c,c+1)}return out}
