import {createCatalogModel} from './catalog-models.js?v=design-v2-20261213';
// One renderer, one mesh at a time. The canvases are actual renders of the
// same factory used in the venue; never the original source pictures.
export function renderAvatarPreviews(T, entries, onComplete=()=>{}) {
  let cancelled=false, renderer, current=null;
  function release(){
    if(current){current.userData.release?.();current=null;}
    if(renderer){renderer.dispose();renderer.forceContextLoss();renderer=null;}
  }
  const cancel=()=>{cancelled=true;release();};
  async function run(){
    let success=true;
    try {
      if(cancelled)return;
      renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
      renderer.setSize(176,176,false);renderer.setPixelRatio(1);
      renderer.setClearColor(0x000000,0);
      const scene=new T.Scene();
      scene.add(new T.HemisphereLight(0xffffff,0x77727b,1.65));
      const key=new T.DirectionalLight(0xffefdf,2.0);key.position.set(3,5,4);scene.add(key);
      const fill=new T.DirectionalLight(0xd8e6ff,.65);fill.position.set(-3,2,-2);scene.add(fill);
      const camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
      for(const {choice,canvas} of entries){
        if(cancelled)return;
        try {
          const model=current=createCatalogModel(T,choice);
          scene.add(model);
          // Render right away; refresh with the actual mesh's reference
          // texture when available, with a bounded wait.
          function draw(){
            if(cancelled||!renderer)return;
            const bounds=new T.Box3().setFromObject(model);
            const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
            const half=Math.max(size.y,size.x,size.z)*.59;
            camera.left=-half;camera.right=half;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
            camera.position.copy(center).add(new T.Vector3(.75,.20,4));camera.lookAt(center);
            renderer.render(scene,camera);
            const ctx=canvas.getContext('2d');
            if(!ctx)throw new Error('Canvas unavailable');
            ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
            canvas.dataset.rendered='true';
          }
          draw();
          if(model.userData.referencePromise){
            await Promise.race([model.userData.referencePromise,new Promise(r=>setTimeout(r,1200))]);
            if(cancelled)return;
            draw();
          }
          scene.remove(model);model.userData.release?.();current=null;
        }catch(e){
          success=false;canvas.dataset.rendered='false';canvas.setAttribute('aria-label','3Dプレビューを表示できません');
          if(current){scene.remove(current);current.userData.release?.();current=null;}
          console.warn('Avatar preview:',choice.id,e);
        }
        // Let touch input and the room render between thumbnails.
        await new Promise(r=>setTimeout(r,0));
      }
    }catch(e){success=false;console.warn('Avatar previews unavailable',e);}
    finally{release();if(!cancelled)onComplete(success);}
  }
  // Defer even a synchronous WebGL failure until the caller stores cancel.
  queueMicrotask(run);
  return cancel;
}
