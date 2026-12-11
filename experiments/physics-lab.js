import * as T from './vendor/three.module.js';
import {createLab,advanceLab,stepRibbon,ribbonPoints,ribbonIndices,labKnifePose,labHands,labDiagnostics,handContactAudit,ribbonHandContact,SCALE,WIDTH,MAX_ROWS} from '../src/physics/lab-model.js';
import {buildSurfaceMeshData} from '../src/view3d/geometry.js';
const $=id=>document.getElementById(id);
try{
const canvas=$('view'),renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
const scene=new T.Scene();scene.background=new T.Color(0xe0eae3);
const camera=new T.PerspectiveCamera(40,1,.1,100);let view=0;
const views=['持ち手目線','側面','大根の軸方向'];
function setCamera(){camera.position.set(...[[.45,5.4,7.2],[.5,1.5,9],[9,2.2,.3]][view]);camera.lookAt(.35,-.65,.5);$('camera').textContent='視点：'+views[view]}
setCamera();scene.add(new T.HemisphereLight(0xffffff,0x829b8c,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,6,5);scene.add(sun);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
const radish=new T.Mesh(new T.BufferGeometry(),mat(0xf1f3df,{side:T.DoubleSide}));scene.add(radish);
const blade=new T.Mesh(new T.BoxGeometry(WIDTH+.45,.045,.52),mat(0xa5b5b9,{metalness:.5,roughness:.32}));scene.add(blade);
const handle=new T.Mesh(new T.CylinderGeometry(.105,.13,.7,16),mat(0x574b40));handle.rotation.z=Math.PI/2;scene.add(handle);
const knifeGeo=new T.BufferGeometry(),knifePos=new T.BufferAttribute(new Float32Array(12),3);knifeGeo.setAttribute('position',knifePos);knifeGeo.setIndex([0,1,2,0,2,3]);
const cutBlade=new T.Mesh(knifeGeo,mat(0xc5ced1,{metalness:.45,roughness:.27,side:T.DoubleSide}));scene.add(cutBlade);
const edgeGeo=new T.BufferGeometry(),edgePos=new T.BufferAttribute(new Float32Array(6),3);edgeGeo.setAttribute('position',edgePos);
const edgeLine=new T.Line(edgeGeo,new T.LineBasicMaterial({color:0x52666b}));scene.add(edgeLine);
const cutHandle=new T.Mesh(new T.CapsuleGeometry(.16,.93,8,16),mat(0x574b40));cutHandle.rotation.z=Math.PI/2;scene.add(cutHandle);
const ribbon=new T.Mesh(new T.BufferGeometry(),mat(0xe7efd0,{side:T.DoubleSide}));scene.add(ribbon);
const handGroup=new T.Group();scene.add(handGroup);
const skin=mat(0xd6ac92),sphereGeo=new T.SphereGeometry(1,20,12),boneGeo=new T.CylinderGeometry(1,1,1,16);
const make=(geo)=>{const m=new T.Mesh(geo,skin);handGroup.add(m);return m};
const hands=Array.from({length:2},()=>({palm:make(sphereGeo),wrist:make(boneGeo),wristJoint:make(sphereGeo),digits:Array.from({length:5},()=>({bones:Array.from({length:3},()=>make(boneGeo)),joints:Array.from({length:4},()=>make(sphereGeo))}))}));
function ball(m,p,r){m.position.set(...p);m.scale.set(r,r,r)}
function bone(m,a,b,r){const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);m.position.copy(va.add(vb).multiplyScalar(.5));m.scale.set(r,Math.max(.001,d.length()),r);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())}
function hand(i,pose){const h=hands[i],p=pose.palm;h.palm.position.set(...p);h.palm.scale.set(i===0?.43:.53,.27,.34);bone(h.wrist,p,pose.wrist,.23);ball(h.wristJoint,pose.wrist,.23);
 pose.digits.forEach((digit,j)=>{const d=h.digits[j],r=j===0?.12:.10;digit.points.forEach((v,k)=>{ball(d.joints[k],v,r*(1-k*.12));if(k<3)bone(d.bones[k],v,digit.points[k+1],r*(1-k*.12))})})}
let s=createLab(),running=false,probeZ=2.1,probeX=0,R=null,world=null,body=null,rapierState='読み込み中',lastMesh=-1,lastRows=-1,acc=0,last=performance.now(),displayTicks=0;
function setupProbe(){if(world)world.free();world=null;body=null;probeZ=2.1;if(!R)return;world=new R.World({x:0,y:0,z:0});world.timestep=1/60;
 const fixed=world.createRigidBody(R.RigidBodyDesc.fixed().setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2}));world.createCollider(R.ColliderDesc.cylinder(WIDTH/2,1),fixed);
 body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,0,probeZ).lockRotations().setCcdEnabled(true));world.createCollider(R.ColliderDesc.cuboid((WIDTH+.45)/2,.0225,.26).setFriction(.2).setRestitution(0),body)}
function reset(){running=false;$('run').textContent='開始';s=createLab();lastMesh=-1;lastRows=-1;acc=0;setupProbe()}
function updateSurface(){const data=buildSurfaceMeshData(s.daikon,{contactAngle:Math.PI/2});const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(data.positions.map(v=>v/SCALE),3));geo.setAttribute('normal',new T.BufferAttribute(data.normals,3));geo.setIndex(new T.BufferAttribute(data.indices,1));radish.geometry.dispose();radish.geometry=geo}
function updateRibbon(){if(lastRows!==s.rows){lastRows=s.rows;ribbon.geometry.dispose();ribbon.geometry=new T.BufferGeometry();ribbon.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(s.p.length*3),3));ribbon.geometry.setIndex(ribbonIndices(s.rows))}
 const a=ribbon.geometry.attributes.position;if(a){ribbonPoints(s,$('mode').value).forEach((v,i)=>a.setXYZ(i,...v));a.needsUpdate=true;if(s.rows){ribbon.geometry.computeVertexNormals();ribbon.geometry.computeBoundingSphere()}}}
function cutTick(){if(s.rows>=MAX_ROWS)return;advanceLab(s,1/60,{depthMm:Number($('depth').value)});stepRibbon(s,Number($('bend').value),1/60,$('mode').value==='xpbd'?'xpbd':'pbd');if($('handContact').checked)ribbonHandContact(s);if(s.rows>=MAX_ROWS){running=false;$('run').textContent='開始'}}
function tick(){if($('experiment').value==='cut'){if(running)cutTick()}
 else if(running){if($('contact').value==='rapier'){if(!body){running=false;$('run').textContent='開始';return}body.setLinvel({x:0,y:0,z:-.65},true);world.step();probeZ=body.translation().z}else probeZ-=.65/60;if(probeZ<.2){running=false;$('run').textContent='開始'}}}
function frame(now){requestAnimationFrame(frame);acc+=Math.min(.08,(now-last)/1000)*($('experiment').value==='cut'?Number($('speed').value):1);last=now;while(acc>=1/60){tick();acc-=1/60}
 const probe=$('experiment').value==='probe';if(lastMesh!==s.daikon.angle){lastMesh=s.daikon.angle;updateSurface()}
 blade.visible=handle.visible=probe;cutBlade.visible=cutHandle.visible=edgeLine.visible=!probe;
 if(probe){blade.position.set(0,0,probeZ);handle.position.set((WIDTH+.45)/2+.35,0,probeZ)}
 else{const k=labKnifePose(s);[k.edgeStart,k.edgeEnd,k.faceEnd,k.faceStart].forEach((p,i)=>knifePos.setXYZ(i,...p));knifePos.needsUpdate=true;knifeGeo.computeVertexNormals();knifeGeo.computeBoundingSphere();[k.edgeStart,k.edgeEnd].forEach((p,i)=>edgePos.setXYZ(i,...p));edgePos.needsUpdate=true;edgeGeo.computeBoundingSphere();cutHandle.position.set(...k.handleCenter);
 if($('hands').checked)labHands(s,k).forEach((h,i)=>hand(i,h))}
 ribbon.visible=!probe&&s.rows>0;updateRibbon();
 handGroup.visible=!probe&&$('hands').checked;
 const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),pr=renderer.getPixelRatio();if(canvas.width!==Math.floor(w*pr)||canvas.height!==Math.floor(h*pr)){renderer.setSize(w,h,false);camera.aspect=w/h;camera.zoom=Math.min(1,camera.aspect/1.15);camera.updateProjectionMatrix()}
 renderer.render(scene,camera);
 if(++displayTicks%8===1){$('status').textContent=probe?'刃の中心位置 '+probeZ.toFixed(3)+' / 円柱の接触境界 約1.26（仮単位）':'帯 '+(s.length*SCALE).toFixed(1)+' mm（ゲーム値）｜'+(s.stroke.phase==='upstroke'?'上げ・回転':'戻し・回転停止')+'｜除去体積 '+s.daikon.removedVolume.toFixed(1)+' mm³'+(s.rows>=MAX_ROWS?'｜表示上限・初期化して再試行':'');const d=labDiagnostics(s,$('mode').value),audit=handContactAudit(s);$('diagnostics').textContent=probe?'独立した剛体比較':('帯根元のずれ '+(d.rootError*SCALE).toFixed(3)+' mm｜最大拘束誤差 '+(d.maxStretch*100).toFixed(1)+'%｜指の未到達 '+d.unreachable+'/10（仮モデル）｜指の貫通近似 '+(audit.penetration*SCALE).toFixed(1)+' mm｜過屈曲 '+audit.limitViolations);document.body.dataset.rootError=String(d.rootError);document.body.dataset.coverage=String(d.edgeCoverage);if(!probe){const k=labKnifePose(s),points=[k.edgeStart,k.edgeEnd,k.handleEnd,...labHands(s,k).flatMap(h=>[h.palm,h.wrist,...h.digits.flatMap(d=>d.points)])];document.body.dataset.handFrame=String(points.every(p=>{const v=new T.Vector3(...p).project(camera);return Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<1}))}document.body.dataset.rows=String(s.rows);document.body.dataset.probe=String(probeZ)}
}
$('run').onclick=()=>{if($('experiment').value==='probe'&&$('contact').value==='rapier'&&!body){$('status').textContent='Rapierが利用できません。衝突なしを選択できます。';return}running=!running;$('run').textContent=running?'停止':'開始'};
$('step').onclick=()=>{if($('experiment').value!=='cut')return;running=false;$('run').textContent='開始';cutTick()};$('reset').onclick=reset;$('experiment').onchange=()=>{reset();$('step').disabled=$('experiment').value==='probe'};$('contact').onchange=reset;$('camera').onclick=()=>{view=(view+1)%3;setCamera()};
document.body.dataset.ready='true';requestAnimationFrame(frame);
try{const mod=await import('./vendor/rapier.es.js');R=mod.default;await R.init();setupProbe();rapierState='Rapier 0.12.0 初期化成功';document.body.dataset.rapier='ready'}catch(e){rapierState='Rapier 起動失敗: '+e.message;document.body.dataset.rapier='error'}
$('engine').textContent=rapierState;
}catch(e){$('status').textContent='3D起動失敗: '+e.message;document.body.dataset.ready='error';console.error(e)}
