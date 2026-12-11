import * as T from './vendor/three.module.js';
import {createLab,advanceLab,stepRibbon,ribbonPoints,ribbonIndices,twoBone,SCALE,WIDTH} from '../src/physics/lab-model.js';
import {buildSurfaceMeshData} from '../src/view3d/geometry.js';
const $=id=>document.getElementById(id);
try{
const canvas=$('view'),renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
const scene=new T.Scene();scene.background=new T.Color(0xe0eae3);
const camera=new T.PerspectiveCamera(40,1,.1,100);let view=0;
function setCamera(){camera.position.set(...[[0,4.8,8],[6,2.8,5],[0,1,9]][view]);camera.lookAt(0,-1.3,0)}
setCamera();scene.add(new T.HemisphereLight(0xffffff,0x829b8c,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,6,5);scene.add(sun);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
const radish=new T.Mesh(new T.BufferGeometry(),mat(0xf1f3df,{side:T.DoubleSide}));scene.add(radish);
const blade=new T.Mesh(new T.BoxGeometry(WIDTH+.45,.045,.52),mat(0xa5b5b9,{metalness:.5,roughness:.32}));scene.add(blade);
const handle=new T.Mesh(new T.CylinderGeometry(.105,.13,.7,16),mat(0x574b40));handle.rotation.z=Math.PI/2;scene.add(handle);
const ribbon=new T.Mesh(new T.BufferGeometry(),mat(0xe7efd0,{side:T.DoubleSide}));scene.add(ribbon);
const handGroup=new T.Group();scene.add(handGroup);
const skin=mat(0xc9a58b),sphereGeo=new T.SphereGeometry(1,12,8),boneGeo=new T.CylinderGeometry(1,1,1,10);
const make=(geo)=>{const m=new T.Mesh(geo,skin);handGroup.add(m);return m};
const hands=Array.from({length:2},()=>({palm:make(sphereGeo),wrist:make(boneGeo),digits:Array.from({length:5},()=>({a:make(boneGeo),b:make(boneGeo),j:make(sphereGeo),tip:make(sphereGeo)}))}));
function ball(m,p,r){m.position.set(...p);m.scale.set(r,r,r)}
function bone(m,a,b,r){const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);m.position.copy(va.add(vb).multiplyScalar(.5));m.scale.set(r,Math.max(.001,d.length()),r);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())}
function hand(i,palm,targets){const h=hands[i];h.palm.position.set(...palm);h.palm.scale.set(.28,.18,.34);bone(h.wrist,palm,[palm[0]+(i===0?-.55:.55),palm[1]+.12,palm[2]+.5],.15);
 targets.forEach((target,j)=>{const base=[palm[0]+(j-2)*.095,palm[1]-.025,palm[2]-.12];const q=twoBone(base,target,[0,1,.25],j===0?.27:.34,j===0?.24:.31),d=h.digits[j];bone(d.a,q.base,q.joint,.067);bone(d.b,q.joint,q.tip,.057);ball(d.j,q.joint,.07);ball(d.tip,q.tip,.06)})}
let s=createLab(),running=false,probeZ=2.1,probeX=0,R=null,world=null,body=null,rapierState='読み込み中',lastMesh=-1,lastRows=-1,acc=0,last=performance.now(),displayTicks=0;
function setupProbe(){if(world)world.free();world=null;body=null;probeZ=2.1;if(!R)return;world=new R.World({x:0,y:0,z:0});world.timestep=1/60;
 const fixed=world.createRigidBody(R.RigidBodyDesc.fixed().setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2}));world.createCollider(R.ColliderDesc.cylinder(WIDTH/2,1),fixed);
 body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,0,probeZ).lockRotations().setCcdEnabled(true));world.createCollider(R.ColliderDesc.cuboid((WIDTH+.45)/2,.0225,.26).setFriction(.2).setRestitution(0),body)}
function reset(){running=false;$('run').textContent='開始';s=createLab();lastMesh=-1;lastRows=-1;acc=0;setupProbe()}
function updateSurface(){const data=buildSurfaceMeshData(s.daikon,{contactAngle:Math.PI/2});const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(data.positions.map(v=>v/SCALE),3));geo.setAttribute('normal',new T.BufferAttribute(data.normals,3));geo.setIndex(new T.BufferAttribute(data.indices,1));radish.geometry.dispose();radish.geometry=geo}
function updateRibbon(){if(lastRows!==s.rows){lastRows=s.rows;ribbon.geometry.dispose();ribbon.geometry=new T.BufferGeometry();ribbon.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(s.p.length*3),3));ribbon.geometry.setIndex(ribbonIndices(s.rows))}
 const a=ribbon.geometry.attributes.position;if(a){ribbonPoints(s,$('mode').value).forEach((v,i)=>a.setXYZ(i,...v));a.needsUpdate=true;if(s.rows){ribbon.geometry.computeVertexNormals();ribbon.geometry.computeBoundingSphere()}}}
function tick(){if($('experiment').value==='cut'){if(running)advanceLab(s,1/60);stepRibbon(s,Number($('bend').value));if(s.rows>=48&&running){running=false;$('run').textContent='開始'}}
 else if(running){if($('contact').value==='rapier'){if(!body){running=false;$('run').textContent='開始';return}body.setLinvel({x:0,y:0,z:-.65},true);world.step();probeZ=body.translation().z}else probeZ-=.65/60;if(probeZ<.2){running=false;$('run').textContent='開始'}}}
function frame(now){requestAnimationFrame(frame);acc+=Math.min(.08,(now-last)/1000);last=now;while(acc>=1/60){tick();acc-=1/60}
 const probe=$('experiment').value==='probe';if(lastMesh!==s.daikon.angle){lastMesh=s.daikon.angle;updateSurface()}
 const x=probe?0:(s.stroke.strokePosition01-.5)*.3,z=probe?probeZ:s.radius+.26;blade.position.set(x,0,z);handle.position.set(x+(WIDTH+.45)/2+.35,0,z);
 ribbon.visible=!probe&&s.rows>0;updateRibbon();
 handGroup.visible=!probe&&$('hands').checked;
 if(handGroup.visible){const r=s.radius;hand(0,[-WIDTH/2-.24,.35,r+.16],Array.from({length:5},(_,i)=>[-WIDTH/2+.08+i*.085,.55-i*.12,r*.82]));const hx=handle.position.x;hand(1,[hx,.26,z+.24],Array.from({length:5},(_,i)=>[hx+(i-2)*.115,-.08,z-.02]))}
 const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),pr=renderer.getPixelRatio();if(canvas.width!==Math.floor(w*pr)||canvas.height!==Math.floor(h*pr)){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
 renderer.render(scene,camera);
 if(++displayTicks%8===1){$('status').textContent=probe?'刃の中心位置 '+probeZ.toFixed(3)+' / 円柱の接触境界 約1.26（仮単位）':'帯 '+(s.length*SCALE).toFixed(1)+' mm（ゲーム値）｜'+(s.stroke.phase==='upstroke'?'上げ・回転':'戻し・回転停止')+'｜除去体積 '+s.daikon.removedVolume.toFixed(1)+' mm³';document.body.dataset.rows=String(s.rows);document.body.dataset.probe=String(probeZ)}
}
$('run').onclick=()=>{if($('experiment').value==='probe'&&$('contact').value==='rapier'&&!body){$('status').textContent='Rapierが利用できません。衝突なしを選択できます。';return}running=!running;$('run').textContent=running?'停止':'開始'};
$('reset').onclick=reset;$('experiment').onchange=reset;$('contact').onchange=reset;$('camera').onclick=()=>{view=(view+1)%3;setCamera()};
document.body.dataset.ready='true';requestAnimationFrame(frame);
try{const mod=await import('./vendor/rapier.es.js');R=mod.default;await R.init();setupProbe();rapierState='Rapier 0.12.0 初期化成功';document.body.dataset.rapier='ready'}catch(e){rapierState='Rapier 起動失敗: '+e.message;document.body.dataset.rapier='error'}
$('engine').textContent=rapierState;
}catch(e){$('status').textContent='3D起動失敗: '+e.message;document.body.dataset.ready='error';console.error(e)}
