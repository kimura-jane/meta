// Reference rectangles (left, top, right, bottom), normalized to the original
// avatar files. The picture is shaded on the real mesh, not drawn on a card.
const detailRects = {
  '12444': { face:[.29,.252,.592,.555], coat:[.34,.541,.586,.749] },
  '12555': { face:[.326,.27,.607,.576], coat:[.402,.572,.628,.755] },
  IMG_1677: { face:[.437,.095,.556,.225], coat:[.412,.231,.603,.512] },
  IMG_1861: { face:[.373,.224,.608,.434], coat:[.302,.478,.711,.784] },
  IMG_1889: { face:[.455,.158,.587,.296], coat:[.424,.323,.614,.55] },
  IMG_2958: { face:[.456,.140,.530,.237] },
  IMG_3264: { face:[.429,.114,.583,.226], coat:[.379,.23,.635,.494] },
  IMG_3267: { face:[.443,.064,.559,.221], coat:[.372,.224,.651,.534] },
  IMG_3269: { coat:[.482,.588,.739,.774] },
  IMG_3325: { face:[.414,.226,.552,.392], coat:[.36,.353,.613,.545] },
  IMG_3326: { face:[.468,.289,.579,.413], coat:[.433,.37,.656,.582] },
  IMG_3327: { face:[.374,.091,.616,.219], coat:[.266,.207,.722,.448] },
  IMG_3328: { face:[.365,.168,.55,.312], coat:[.324,.32,.596,.464] },
  IMG_7483: { face:[.448,.121,.552,.267], coat:[.376,.27,.625,.471] },
  onigiriya_kanatake_512: { badge:[.303,.335,.707,.723] },
  IMG_3898: { face:[.294,.199,.699,.390], coat:[.385,.402,.635,.555] },
  IMG_3899: { face:[.388,.04,.54,.183], coat:[.255,.18,.726,.47] },
  IMG_3900: { face:[.477,.095,.633,.233], coat:[.409,.225,.667,.502] },
  IMG_3901: { face:[.30,.076,.54,.209], coat:[.273,.206,.671,.517] },
  IMG_3902: { face:[.112,.071,.886,.569], coat:[.196,.593,.81,.782] }
};

function mapProjected(T, mesh, texture, rect, strength, boost) {
  const [l,t,r,b] = rect;
  const g = mesh.geometry.clone();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const w = max.x - min.x, h = max.y - min.y;
  const position = g.attributes.position;
  const uv = new Float32Array(position.count * 2);
  const referenceUv = new Float32Array(position.count * 2);
  for (let i=0;i<position.count;i++) {
    const x=(position.getX(i)-min.x)/w, y=(position.getY(i)-min.y)/h;
    uv[i*2]=l+(r-l)*x;
    uv[i*2+1]=1-b+(b-t)*y;
    referenceUv[i*2]=x;
    referenceUv[i*2+1]=y;
  }
  g.setAttribute('uv', new T.BufferAttribute(uv,2));
  g.setAttribute('referenceUv', new T.BufferAttribute(referenceUv,2));
  const mat=mesh.material.clone();
  mat.map=texture;
  mat.customProgramCacheKey=()=> 'avatar-reference-projection';
  mat.onBeforeCompile= shader => {
    shader.uniforms.referenceStrength={value:strength};
    shader.uniforms.referenceBoost={value:boost};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec2 referenceUv; varying vec2 vRefArea; varying float vRefFront;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvRefArea = referenceUv; vRefFront = normal.z;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 vRefArea; varying float vRefFront; uniform float referenceStrength; uniform float referenceBoost;')
      .replace('#include <map_fragment>',`
        vec4 referenceColor = texture2D(map, vMapUv);
        float edge = min(min(vRefArea.x, 1.0 - vRefArea.x), min(vRefArea.y, 1.0 - vRefArea.y));
        float blend = smoothstep(0.12, 0.62, vRefFront) * smoothstep(0.035, 0.18, edge);
        float referenceMask = blend * referenceColor.a * referenceStrength;
        diffuseColor.rgb = mix(diffuseColor.rgb, referenceColor.rgb, referenceMask);
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance = mix(totalEmissiveRadiance, referenceColor.rgb * referenceBoost, referenceMask * step(0.01,referenceBoost));
      `);
  };
  mesh.geometry=g;
  mesh.material=mat;
  return () => { g.dispose(); mat.dispose(); };
}

export function addAvatarReference(T, model, choice, surfaces, hide) {
  const rects=detailRects[choice.id];
  if (!rects || typeof document==='undefined' || !globalThis.window?.Image) return;
  const refUrl=new URL(`../chara/${choice.file}`, import.meta.url);
  const cleanup=[];
  let disposed=false;
  const release=model.userData.release;
  model.userData.release=()=>{
    disposed=true;
    for (const dispose of cleanup) dispose();
    release();
  };
  // Render immediately using model colors; the reference is a progressive detail.
  model.userData.referencePromise=new Promise(resolve=>{
  new T.ImageLoader().load(refUrl.href, source=>{
    try {
    if(disposed) return;
    const w=source.naturalWidth, h=source.naturalHeight;
    if(!w || !h) return;
    const maxSize=512, scale=Math.min(1,maxSize/Math.max(w,h));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx) return;
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    const tex=new T.CanvasTexture(canvas);
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=2;
    cleanup.push(()=>tex.dispose());
    for(const [key,rect] of Object.entries(rects)) {
      if(!surfaces[key]) continue;
      const strength = choice.kind === 'terrier' ? .59 : key === 'coat' ? .90 : choice.kind === 'person' ? .55 : .98;
      const boost=choice.config?.tailored ? (key==='coat' ? .68 : .36)
        : key==='coat' ? .51 : .37;
      cleanup.push(mapProjected(T,surfaces[key],tex,rect,strength,boost));
      for(const part of hide[key]||[]) part.visible=false;
    }
    model.userData.referenceReady=true;
    } finally { resolve(); }
  },undefined,()=>resolve());
  });
}
