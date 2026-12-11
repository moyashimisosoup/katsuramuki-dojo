// Jolt API usage based on the MIT-licensed JoltPhysics.js 1.1.2
// Examples/js/example.js and soft-body-creator.js (Jorrit Rouwe).
// Independent fixed-length experiment; not a dynamic topology solver.
import * as T from './vendor/three.module.js';
import {createLab,growRibbon,stepRibbon,ribbonIndices,rootPoint,COLS,STEP,WIDTH} from '../src/physics/lab-model.js';
const $=id=>document.getElementById(id),ROWS=28,RADIUS=1.02;
const initial=(x,y)=>{const p=rootPoint(x,RADIUS);p[2]+=y*STEP;return p};
try{
 const canvas=$('view'),renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 const scene=new T.Scene();scene.background=new T.Color(0xe0eae3);const camera=new T.PerspectiveCamera(42,1,.1,100);camera.position.set(3,4,8);camera.lookAt(0,-1,1);
 scene.add(new T.HemisphereLight(0xffffff,0x829b8c,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,6,5);scene.add(sun);
 const cylinder=new T.Mesh(new T.CylinderGeometry(1,1,WIDTH,48),new T.MeshStandardMaterial({color:0xf1f3df}));cylinder.rotation.z=Math.PI/2;scene.add(cylinder);
 const geo=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array((ROWS+1)*(COLS+1)*3),3);geo.setAttribute('position',positions);geo.setIndex(ribbonIndices(ROWS));
 const ribbon=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xe4edcb,side:T.DoubleSide}));scene.add(ribbon);
 let J=null,world=null,bi=null,soft=null,vertices=null,pbd=null,running=false,elapsed=0,last=performance.now(),acc=0;
 function resetPBD(){pbd=createLab();pbd.radius=RADIUS;growRibbon(pbd,ROWS*STEP);pbd.p=pbd.p.map((_,i)=>initial(i%(COLS+1),Math.floor(i/(COLS+1))));pbd.old=pbd.p.map(v=>v.slice())}
 function resetJolt(){if(!J)return;if(soft){const id=soft.GetID();bi.RemoveBody(id);bi.DestroyBody(id);soft=null}
  const shared=new J.SoftBodySharedSettings(),v=new J.SoftBodySharedSettingsVertex();
  for(let y=0;y<=ROWS;y++)for(let x=0;x<=COLS;x++){const p=initial(x,y);v.mPosition.x=p[0];v.mPosition.y=p[1];v.mPosition.z=p[2];v.mInvMass=y===0?0:1;shared.mVertices.push_back(v)}
  J.destroy(v);const ids=ribbonIndices(ROWS);
  for(let i=0;i<ids.length;i+=3){const f=new J.SoftBodySharedSettingsFace(ids[i],ids[i+1],ids[i+2],0);shared.AddFace(f);J.destroy(f)}
  shared.CalculateEdgeLengths();const a=new J.SoftBodySharedSettingsVertexAttributes();a.mCompliance=1e-6;a.mShearCompliance=1e-6;a.mBendCompliance=1e-4;shared.CreateConstraints(a,1,J.SoftBodySharedSettings_EBendType_Dihedral);J.destroy(a);shared.Optimize();
  const pos=new J.RVec3(0,0,0),rot=new J.Quat(0,0,0,1),cs=new J.SoftBodyCreationSettings(shared,pos,rot,1);cs.mUpdatePosition=false;cs.mAllowSleeping=false;cs.mNumIterations=10;cs.mVertexRadius=.015;soft=bi.CreateSoftBody(cs);bi.AddBody(soft.GetID(),J.EActivation_Activate);J.destroy(cs);J.destroy(pos);J.destroy(rot);
  vertices=J.castObject(soft.GetMotionProperties(),J.SoftBodyMotionProperties).GetVertices();
 }
 function reset(){running=false;elapsed=0;acc=0;$('run').textContent='開始';resetPBD();resetJolt()}
 resetPBD();
 function frame(now){requestAnimationFrame(frame);acc+=Math.min(.08,(now-last)/1000);last=now;while(acc>=1/60){if(running){if($('engine').value==='jolt'&&world)world.Step(1/60,1);else if($('engine').value==='pbd')stepRibbon(pbd,.45);elapsed+=1/60}acc-=1/60}
  const useJolt=$('engine').value==='jolt'&&vertices;
  for(let i=0;i<positions.count;i++){if(useJolt){const offset=J.getPointer(vertices.at(i))+J.SoftBodyVertexTraits.prototype.mPositionOffset;const a=new Float32Array(J.HEAPF32.buffer,offset,3);positions.setXYZ(i,a[0],a[1],a[2])}else positions.setXYZ(i,...pbd.p[i])}
  positions.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),pr=renderer.getPixelRatio();if(canvas.width!==Math.floor(w*pr)||canvas.height!==Math.floor(h*pr)){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}renderer.render(scene,camera);
  const tip=positions.getY(ROWS*(COLS+1)+Math.floor(COLS/2));document.body.dataset.tip=String(tip);if(J||$('engine').value==='pbd')$('status').textContent=($('engine').value==='jolt'?'Jolt':'PBD')+'｜経過 '+elapsed.toFixed(1)+' 秒｜帯先端の高さ '+tip.toFixed(3)+'（仮単位）';
 }
 $('run').onclick=()=>{if($('engine').value==='jolt'&&!world)return;running=!running;$('run').textContent=running?'停止':'開始'};$('reset').onclick=reset;$('engine').onchange=reset;
 requestAnimationFrame(frame);
 try{const init=(await import('./vendor/jolt-physics.wasm-compat.js')).default;J=await init();const settings=new J.JoltSettings();settings.mMaxWorkerThreads=0;
  const filter=new J.ObjectLayerPairFilterTable(2);filter.EnableCollision(0,1);filter.EnableCollision(1,1);
  const bp=new J.BroadPhaseLayerInterfaceTable(2,2);bp.MapObjectToBroadPhaseLayer(0,new J.BroadPhaseLayer(0));bp.MapObjectToBroadPhaseLayer(1,new J.BroadPhaseLayer(1));
  settings.mObjectLayerPairFilter=filter;settings.mBroadPhaseLayerInterface=bp;settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(bp,2,filter,2);
  world=new J.JoltInterface(settings);J.destroy(settings);bi=world.GetPhysicsSystem().GetBodyInterface();
  const shape=new J.CylinderShape(WIDTH/2,1,.02,null),pos=new J.RVec3(0,0,0),rot=new J.Quat(0,0,Math.SQRT1_2,Math.SQRT1_2),cs=new J.BodyCreationSettings(shape,pos,rot,J.EMotionType_Static,0);const body=bi.CreateBody(cs);bi.AddBody(body.GetID(),J.EActivation_DontActivate);J.destroy(cs);J.destroy(pos);J.destroy(rot);
  resetJolt();document.body.dataset.jolt='ready';
 }catch(e){document.body.dataset.jolt='error';$('status').textContent='Jolt初期化失敗: '+e.message;J=null;world=null;vertices=null;console.error(e)}
}catch(e){$('status').textContent='3D起動失敗: '+e.message;console.error(e)}
