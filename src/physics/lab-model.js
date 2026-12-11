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
export function advanceLab(s,dt,{depthMm=.6}={}){
 if(!Number.isFinite(depthMm)||depthMm<.1||depthMm>1.5)throw new RangeError('Experimental depth outside bounds');
 const next=advanceStrokeCycle(s.stroke,dt);s.stroke=next.state;
 for(const seg of next.segments){if(!seg.cuttingCandidate||seg.deltaAngleRad<=0)continue;
  const d=s.daikon,old=surfaceRadius(d,d.angle,d.config.width/2);
  const radius=Math.max(d.config.minRadius,old-depthMm);
  const events=cutSweep(d,{deltaAngle:seg.deltaAngleRad,bladeRadiusStart:radius,bladeRadiusEnd:radius});
  s.radius=radius/SCALE;
  s.length+=events.filter(e=>e.type==='ribbon').reduce((sum,e)=>sum+e.length/SCALE,0);
 }
 growRibbon(s,s.length);
}
export function stepRibbon(s,bend=.45,dt=1/60,solver='pbd'){
 if(!['pbd','xpbd'].includes(solver))throw new RangeError('Unknown solver');
 const lambda=new Float64Array(s.links.length);
 if(!s.rows)return;
 for(let x=0;x<=COLS;x++){s.p[x]=rootPoint(x,s.radius);s.old[x]=s.p[x].slice()}
 for(let i=COLS+1;i<s.p.length;i++){const v=s.p[i],vel=mul(sub(v,s.old[i]),.985);s.old[i]=v.slice();s.p[i]=add(add(v,vel),[0,-9.8*dt*dt,0])}
 for(let k=0;k<10;k++){
  for(let j=0;j<s.links.length;j++){const [a,b,d,type]=s.links[j];const v=sub(s.p[b],s.p[a]),len=norm(v),wa=a>COLS?1:0,wb=b>COLS?1:0;if(len<1e-9||!wa&&!wb)continue;
   if(type===2&&bend===0)continue;
   let correction;
   if(solver==='xpbd'){const compliance=type===2?2e-5*(1-bend)/Math.max(.01,bend):1e-8;const alpha=compliance/(dt*dt);const dl=(-(len-d)-alpha*lambda[j])/(wa+wb+alpha);lambda[j]+=dl;correction=-dl/len}
   else correction=(len-d)/len*(type===2?bend:1)/(wa+wb);
   const corr=mul(v,correction);if(wa)s.p[a]=add(s.p[a],corr);if(wb)s.p[b]=sub(s.p[b],corr)}
  // Approximate contact with local cylindrical surface; not a full mesh collision.
  for(let i=COLS+1;i<s.p.length;i++){const v=s.p[i],rr=Math.hypot(v[1],v[2]);if(Math.abs(v[0])<=WIDTH/2&&rr<s.radius+.015){if(rr<1e-9){v[2]=s.radius+.015}else{v[1]*=(s.radius+.015)/rr;v[2]*=(s.radius+.015)/rr}}}
 }
}
export function ribbonPoints(s,mode){return s.p.map((v,i)=>{if(mode!=='static')return v;const y=Math.floor(i/(COLS+1)),x=i%(COLS+1),d=y*STEP;return add(rootPoint(x,s.radius),[0,-d*.88,s.radius*0+.55*(1-Math.exp(-d))])})}
export function ribbonIndices(rows){const out=[];for(let y=0;y<rows;y++)for(let x=0;x<COLS;x++){const a=y*(COLS+1)+x,b=a+1,c=a+COLS+1;out.push(a,c,b,b,c,c+1)}return out}

// Single schematic frame for blade, handle, ribbon and hands. Positive Z is
// the observer/cook side. X is the cylinder axis. No photo-derived dimensions.
export function labKnifePose(s){
 const shift=(s.stroke.strokePosition01-.5)*.30,r=s.radius,half=WIDTH/2+.22;
 const edgeStart=[-half+shift,0,r],edgeEnd=[half+shift,0,r];
 const faceStart=add(edgeStart,[0,.76,.12]),faceEnd=add(edgeEnd,[0,.76,.12]);
 const handleStart=faceEnd.slice(),handleEnd=add(handleStart,[1.25,0,0]);
 return {edgeStart,edgeEnd,faceStart,faceEnd,handleStart,handleEnd,handleCenter:mul(add(handleStart,handleEnd),.5),shift};
}
const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)];
// A two-link solution plus a short distal phalanx. The target is a virtual
// contact marker; unreachable targets are reported, never silently certified.
function finger(base,tip,pole,lengths,distalDirection){
 const distal=unit(distalDirection),goal=sub(tip,mul(distal,lengths[2]));
 const q=twoBone(base,goal,pole,lengths[0],lengths[1]);
 return {points:[base,q.joint,q.tip,add(q.tip,mul(distal,lengths[2]))],target:tip,reachable:q.reachable};
}
export function labHands(s,knife=labKnifePose(s)){
 const r=s.radius,lp=[-WIDTH/2-.38,-.52,.32],rp=add(knife.handleCenter,[0,.10,.29]);
 const leftDigits=[];
 // Thumb is separate from the four finger fan. The other fingers support
 // the lower/far side of the cylinder; no force or skin collision model.
 const lt=polar(-WIDTH/2+.17,r+.055,1.20);
 leftDigits.push(finger(add(lp,[.18,.23,.12]),lt,[0,1,.4],[.48,.36,.24],[.7,.4,.1]));
 for(let i=0;i<4;i++){
  const x=-WIDTH/2+.12+i*.18,a=3.55+i*.13;
  const tip=polar(x,r+.055,a),base=add(lp,[.03+i*.16,-.10,-.10]);
  leftDigits.push(finger(base,tip,[0,-1,-.5],[.57,.45,.25],[.15,.8,-.6]));
 }
 const rightDigits=[];
 const thumbTip=add(knife.faceEnd,[-.12,-.16,.09]);
 rightDigits.push(finger(add(rp,[-.43,.05,.04]),thumbTip,[0,1,1],[.40,.32,.22],[-1,-.2,-.1]));
 // Four fingers wrap around the handle, whose axis is X.
 for(let i=0;i<4;i++){
  const x=knife.handleStart[0]+.20+i*.26,y=knife.handleStart[1],z=knife.handleStart[2];
  const base=[x,y+.24,z+.26],tip=[x,y+.04,z-.18];
  rightDigits.push(finger(base,tip,[0,-1,.05],[.36,.30,.20],[0,.9,.3]));
 }
 return [{side:'left',palm:lp,wrist:add(lp,[-.65,-.16,.42]),digits:leftDigits},
 {side:'right',palm:rp,wrist:add(rp,[.68,-.08,.45]),digits:rightDigits}];
}
export function labDiagnostics(s,mode='pbd'){
 const k=labKnifePose(s),p=ribbonPoints(s,mode);
 let rootError=0,maxStretch=0,maxPenetration=0;
 if(s.rows){for(let x=0;x<=COLS;x++)rootError=Math.max(rootError,norm(sub(p[x],rootPoint(x,s.radius))));
 for(const [a,b,d,type] of s.links)if(type===1)maxStretch=Math.max(maxStretch,Math.abs(norm(sub(p[a],p[b]))/d-1));
 for(const v of p.slice(COLS+1))if(Math.abs(v[0])<=WIDTH/2)maxPenetration=Math.max(maxPenetration,s.radius-Math.hypot(v[1],v[2]));}
 const hands=labHands(s,k),unreachable=hands.flatMap(h=>h.digits).filter(d=>!d.reachable).length;
 return {rootError,maxStretch,maxPenetration,unreachable,edgeCoverage:k.edgeStart[0]<=-WIDTH/2&&k.edgeEnd[0]>=WIDTH/2};
}

 // Experimental contact metrics. Sample bone centerlines, not skin meshes.
export function handContactAudit(s,hands=labHands(s)){
 let penetration=0,limitViolations=0;
 for(const h of hands)for(const d of h.digits){
  for(let j=0;j<3;j++)for(let n=0;n<=8;n++){
   const p=add(d.points[j],mul(sub(d.points[j+1],d.points[j]),n/8));
   if(Math.abs(p[0])<=WIDTH/2)penetration=Math.max(penetration,s.radius+.07-Math.hypot(p[1],p[2]));
  }
  for(let j=1;j<3;j++){const a=unit(sub(d.points[j],d.points[j-1])),b=unit(sub(d.points[j+1],d.points[j]));const angle=Math.acos(Math.max(-1,Math.min(1,dot(a,b))));if(angle>Math.PI*.75)limitViolations++}
 }
 return {penetration,limitViolations};
}
export function projectCapsule(p,a,b,r){
 const ab=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),ab)/(dot(ab,ab)||1)));
 const center=add(a,mul(ab,t)),v=sub(p,center),len=norm(v);
 if(len>=r)return p;
 return add(center,mul(len>1e-9?unit(v):[0,0,1],r));
}
export function ribbonHandContact(s,hands=labHands(s)){
 if(!s.rows)return;
 const capsules=hands.flatMap(h=>h.digits.flatMap(d=>d.points.slice(0,3).map((a,j)=>[a,d.points[j+1],.11])));
 for(let i=COLS+1;i<s.p.length;i++){
  let p=s.p[i];
  for(const [a,b,r] of capsules)p=projectCapsule(p,a,b,r);
  const rr=Math.hypot(p[1],p[2]);if(Math.abs(p[0])<=WIDTH/2&&rr<s.radius+.015)p=rr>1e-9?[p[0],p[1]*(s.radius+.015)/rr,p[2]*(s.radius+.015)/rr]:[p[0],0,s.radius+.015];
  s.p[i]=p;
 }
}
