import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const host=document.querySelector('#viewport'),status=document.querySelector('#status');
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setClearColor(0x363739);
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
host.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.01,40),turntable=new T.Group();
scene.add(turntable);scene.add(new T.HemisphereLight(0xfff4ea,0x8e91a0,2.1));
for(const [color,intensity,x,y,z] of [[0xfff1e3,2.4,3,5,4],[0xe3edff,1.1,-3,3,2],[0xffffff,1.4,1,4,-3]]){
  const light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light);
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const sources={ethan:'./models/ethan_casual.glb',mei:'./models/mei_casual.glb'};
const modular=new Set(['Outfit_original','Skin_original','Outfit_formal','Skin_formal','Top_shirt','Top_tee','Trousers','Shoes','Skin_shirt','Skin_tee']);
let revision=0,model=null,mixer=null,actions={},action=null,motion='Idle',zoom=false;
function dispose(obj){const gs=new Set(),ms=new Set(),ts=new Set();obj.traverse(o=>{if(!o.isMesh)return;gs.add(o.geometry);for(const m of [].concat(o.material)){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);}o.skeleton?.dispose();});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());}
function play(){const next=actions[motion.toLowerCase()]||actions.idle;if(!next||next===action)return;next.reset().fadeIn(.22).play();action?.fadeOut(.22);action=next;}
function frameCamera(){const aspect=host.clientWidth/Math.max(1,host.clientHeight);camera.aspect=aspect;camera.updateProjectionMatrix();const fit=Math.max(1,.68/aspect);camera.position.set(0,zoom?1.58:1.06,zoom?1.0:3.25*fit);camera.lookAt(0,zoom?1.56:.91,0);}
new ResizeObserver(()=>{renderer.setSize(host.clientWidth,host.clientHeight,false);frameCamera();}).observe(host);
async function load(id){
  const current=++revision;status.textContent='3Dモデル読み込み中';status.dataset.ready='false';delete status.dataset.error;
  try{
    const gltf=await loader.loadAsync(sources[id]);
    if(current!==revision){dispose(gltf.scene);return;}
    if(model){mixer.stopAllAction();turntable.remove(model);dispose(model);}
    const group=new T.Group();group.add(gltf.scene);
    gltf.scene.traverse(o=>{if(!o.isMesh)return;const n=(o.name&&!/^mesh_\d|_\d+$/.test(o.name)?o.name:o.parent?.name??o.name).replace(/\.\d+$/,'');if(modular.has(n))o.visible=n==='Outfit_original'||n==='Skin_original';});
    // Bounds exclude alternate hidden outfits.
    const box=new T.Box3();gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverseVisible(o=>{if(o.isMesh){if(o.isSkinnedMesh)o.computeBoundingBox();else o.geometry.computeBoundingBox();box.union((o.isSkinnedMesh?o.boundingBox:o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld));}});
    const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
    if(!Number.isFinite(size.y)||size.y<=0)throw Error('Invalid model bounds');
    const scale=1.80/size.y;gltf.scene.scale.multiplyScalar(scale);
    gltf.scene.position.x-=center.x*scale;gltf.scene.position.y-=box.min.y*scale;gltf.scene.position.z-=center.z*scale;
    model=group;turntable.add(model);turntable.rotation.y=0;
    mixer=new T.AnimationMixer(gltf.scene);actions={};action=null;
    for(const clip of gltf.animations)actions[clip.name.toLowerCase()]=mixer.clipAction(clip);
    play();frameCamera();
    let skins=0;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skins++;});
    if(!skins||!actions.idle||!actions.walk)throw Error('Model lacks rig or required motions');
    status.textContent='表示完了';status.dataset.ready='true';status.dataset.skins=String(skins);
  }catch(e){if(current===revision){status.textContent='読み込みに失敗しました';status.dataset.ready='false';status.dataset.error=String(e);status.textContent+='：'+String(e.message||e);}console.error(e);}
}
let drag=null;renderer.domElement.addEventListener('pointerdown',e=>{drag=e.clientX;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(drag!==null){turntable.rotation.y+=(e.clientX-drag)*.012;drag=e.clientX;}});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(evt,()=>drag=null);
document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-model]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)));load(b.dataset.model);});
document.querySelectorAll('[data-motion]').forEach(b=>b.onclick=()=>{motion=b.dataset.motion;document.querySelectorAll('[data-motion]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)));play();});
document.querySelector('#zoom').onclick=e=>{zoom=!zoom;e.currentTarget.setAttribute('aria-pressed',String(zoom));frameCamera();};
const clock=new T.Clock();renderer.setAnimationLoop(()=>{mixer?.update(Math.min(clock.getDelta(),.05));renderer.render(scene,camera);});
const initial=new URLSearchParams(location.search).get('model')==='mei'?'mei':'ethan';
document.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===initial)));
load(initial);
