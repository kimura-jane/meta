// Original articulated residents. Geometry only: no celebrity photos, game assets,
// licensed characters, logos or projected source artwork. Front is positive Z.
export function createResidentAvatar(T, choice) {
  const c=choice.config, root=new T.Group();
  root.name='residentModel';root.userData.catalogId=choice.id;
  const mats=new Map(), geometries=new Set();
  const geo=g=>(geometries.add(g),g);
  const sphere=geo(new T.SphereGeometry(1,24,16));
  const small=geo(new T.SphereGeometry(1,12,8));
  const box=geo(new T.BoxGeometry(2,2,2));
  const tube=geo(new T.CylinderGeometry(1,1,2,16));
  const ring=geo(new T.TorusGeometry(1,.10,6,20));
  const black=0x2c2528, ivory=0xf2eae0;
  const skeletons=[];
  function material(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.88,emissive:color,emissiveIntensity:.10}));return mats.get(color);}
  function part(parent,color,p,s,g=sphere){const m=new T.Mesh(g,material(color));m.position.set(...p);m.scale.set(...s);parent.add(m);return m;}
  function link(parent,color,a,b,w,d=w){const start=new T.Vector3(...a),end=new T.Vector3(...b),diff=end.clone().sub(start);const m=part(parent,color,start.addScaledVector(diff,.5).toArray(),[w,diff.length()/2+.014,d]);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize());return m;}

  function contour(parent,color,rings,depth){const g=geo(new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),20));return part(parent,color,[0,0,0],[1,1,depth],g);}
  // Smooth elliptical cross sections, not overlapping balls for clothing.
  // [height, half-width, front-depth, back-depth, centerX, centerZ].
  function loftGeometry(rows,{steps=24,fold=0,detail=null}={}){
    const pos=[],uv=[],index=[];
    rows.forEach(([y,w,f,b=w,x=0,z=0],j)=>{
      for(let i=0;i<=steps;i++){
        const a=i/steps*Math.PI*2,co=Math.cos(a),si=Math.sin(a);
        const dr=fold*(Math.sin(a*7+j*.91)+.38*Math.sin(a*11-j*.67))*Math.sin(Math.PI*j/Math.max(1,rows.length-1));
        const px=x+si*(w+dr),pz=z+co*((co>=0?f:b)+dr);
        const offset=detail?detail(px,y,pz,co):0;
        pos.push(px,y,pz+offset);uv.push(i/steps,j/Math.max(1,rows.length-1));
      }
    });
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<steps;i++){
      const a=j*(steps+1)+i,b=a+steps+1;
      index.push(a,a+1,b,a+1,b+1,b);
    }
    const g=geo(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
    const n=g.attributes.normal;
    for(let j=0;j<rows.length;j++){
      const a=j*(steps+1),b=a+steps;
      const v=new T.Vector3(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
      n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
    }
    return g;
  }
  function loft(parent,color,rows,options){
    const m=new T.Mesh(loftGeometry(rows,options),material(color));parent.add(m);return m;
  }
  function thread(parent,color,points,radius=.005){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const g=geo(new T.TubeGeometry(curve,Math.max(8,points.length*3),radius,6,false));
    const m=new T.Mesh(g,material(color));parent.add(m);return m;
  }
  function tint(color,f){const t=new T.Color(color);t.multiplyScalar(f);return t.getHex();}
  const w=(c.female?.180:.209)*c.body, hip=(c.female?.184:.169)*c.body, depth=.137*c.body;
  const arms=[],legs=[];
  const waist=w*(c.female?.69:.82), chest=w*.92;
  const torso=loft(root,c.shirt,[
    [.875,.001,.001,.001],[.887,hip*.95,depth*.76,depth*.81],
    [.925,hip,depth*.83,depth*.87],[1.00,waist,depth*.82,depth*.85],
    [1.095,waist*.98,depth*.83,depth*.86],[1.19,chest*.94,depth*.96,depth*.89],
    [1.285,chest,depth*1.05,depth*.91],[1.38,w,depth*.90,depth*.91],
    [1.435,w*.82,depth*.70,depth*.75],[1.475,.075,.069,.071],
    [1.482,.001,.001,.001]
  ],{steps:32,fold:.003});
  torso.name='tailoredTorso';
  loft(root,c.pants,[[.81,hip*.87,depth*.76,depth*.89],[.89,hip,depth*.80,depth*.92],[.96,hip*.89,depth*.79,depth*.79],[.965,.001,.001,.001]],{steps:24});
  if(!c.skirt)loft(root,tint(c.pants,.74),[[.904,hip*.98,depth*.84,depth*.93],[.923,hip*.99,depth*.84,depth*.93]],{steps:24});
  const trim=tint(c.shirt,.67);
  if(c.style!=='hoodie')thread(root,trim,[[-.069,1.46,.046],[-.049,1.418,.090],[0,1.401,.106],[.049,1.418,.090],[.069,1.46,.046]],.007);
  for(const s of [-1,1]){
    thread(root,trim,[[s*.072,1.46,.025],[s*w*.60,1.435,.010],[s*w*.90,1.385,.005]],.004);
    thread(root,trim,[[s*hip*.92,.93,.018],[s*waist,1.095,.012],[s*w*.92,1.31,.006]],.003);
  }
  const coat=['jacket','plaid','cardigan'].includes(c.style);
  if(coat){
    // Recessed inner garment panel follows the chest rather than a floating block.
    const g=geo(new T.BufferGeometry());
    const v=[],ix=[];
    for(let j=0;j<7;j++){
      const y=.94+j*.08,r=w*(.26+j*.018),z=depth*(.91+.16*Math.sin(j/6*Math.PI))+.005;
      v.push(-r,y,z-.016,0,y,z,r,y,z-.016);
    }
    for(let j=0;j<6;j++)for(let i=0;i<2;i++){const a=j*3+i;ix.push(a,a+1,a+3,a+1,a+4,a+3);}
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();
    root.add(new T.Mesh(g,material(c.inner||ivory)));
    for(const s of [-1,1]){
      thread(root,tint(c.shirt,.64),[[s*.069,1.466,.073],[s*w*.48,1.38,depth*.93],[s*w*.30,1.25,depth*1.07],[s*w*.29,.94,depth*.89]],.008);
      thread(root,tint(c.shirt,1.13),[[s*w*.45,1.07,depth*.89],[s*w*.73,1.10,depth*.72]],.007);
      if(s===1)for(let j=0;j<5;j++)part(root,0x766c5d,[s*w*.24,.99+j*.07,depth*.98],[.008,.008,.004],small);
    }
  }
  if(c.style==='hoodie'){
    part(root,c.shirt,[0,1.455,-.082],[.135,.105,.092]);
    part(root,c.inner||c.shirt,[0,1.41,.088],[.087,.034,.037]);
    part(root,c.shirt,[0,1.045,depth*.95],[w*.55,.064,.021]);
    for(const s of [-1,1])link(root,ivory,[s*.032,1.40,.129],[s*.045,1.25,.14],.006,.006);
  }
  if(c.style==='plaid'){
    for(let j=0;j<5;j++)for(const s of [-1,1]){
      part(root,0x462e30,[s*w*.59,1.00+j*.075,depth*.94],[w*.36,.011,.016],box);
    }
    for(const s of [-1,1])for(const x of [.53,.78])link(root,0x5e3030,[s*w*x,1.01,depth*.86],[s*w*x,1.39,depth*.80],.009,.009);
  }
  if(c.style==='pattern'){
    for(let i=0;i<20;i++){const x=Math.sin(i*4.1)*w*.72,y=1.00+(i%7)*.059;
      part(root,i%2?0xe2d6ab:0x82795b,[x,y,depth*(.98-Math.abs(x)/w*.25)],[.022,.013,.012],small).rotation.z=i*.8;}
  }
  if(c.style==='sport'){
    for(const s of [-1,1])link(root,c.accent,[s*w*.75,.99,.085],[s*w*.82,1.40,.07],.012,.012);
  }
  const hy=1.685+(c.female?-.014:0),hx=(c.female?.105:.111)*(c.mature?1.04:1);
  loft(root,c.skin,[[1.449,.073,.062,.067],[1.50,.062,.056,.063],[hy-.13,.056,.055,.061]],{steps:24});
  const faceRows=[
    [hy-.141,.018,.040,.036,0,.033],[hy-.123,hx*.48,.066,.055,0,.018],
    [hy-.094,hx*.74,.083,.068,0,.010],[hy-.057,hx*.88,.094,.083],
    [hy-.018,hx,.100,.094],[hy+.025,hx,.098,.101],
    [hy+.061,hx*.94,.099,.105],[hy+.095,hx*.82,.091,.102],
    [hy+.122,hx*.60,.070,.076],[hy+.142,.005,.008,.008]
  ];
  const face=loft(root,c.skin,faceRows,{steps:40,detail:(x,y,z,co)=>{
    if(co<.50)return 0;
    const gauss=(cx,cy,wx,wy)=>Math.exp(-(((x-cx)/wx)**2+((y-cy)/wy)**2));
    return (.019*gauss(0,hy-.026,.024,.045)+.012*gauss(0,hy-.066,.042,.018)
      +.009*gauss(-hx*.66,hy-.030,.035,.028)+.009*gauss(hx*.66,hy-.030,.035,.028)
      -.010*gauss(-.041,hy+.012,.027,.021)-.010*gauss(.041,hy+.012,.027,.021))*co;
  }});face.name='sculptedFace';
  // Hair cap wraps the back and sides of the sculpted head.
  const capRows=[[hy-.092,hx*.83,.004,.103],[hy-.035,hx*1.03,.010,.120],[hy+.040,hx*1.08,.020,.124],[hy+.088,hx*1.00,.090,.118],[hy+.130,hx*.79,.078,.091],[hy+.161,.035,.036,.042],[hy+.169,.001,.001,.001]];
  loft(root,c.hair,capRows.map(r=>[...r,0,-.010]),{steps:32,fold:.0015});
  for(const s of [-1,1]){
    part(root,c.skin,[s*hx*.99,hy-.013,.009],[.023,.039,.024],small);
    const ex=s*.042,ey=hy+.009,ez=.095;
    part(root,ivory,[ex,ey,ez],[.024,.010,.013],small);
    part(root,c.female?0x614b3b:0x514337,[ex,ey,ez+.012],[.009,.009,.005],small);
    part(root,0x211e20,[ex,ey,ez+.016],[.0045,.0058,.003],small);
    part(root,0xf5eee1,[ex-.003,ey+.003,ez+.019],[.0025,.0025,.0015],small);
    thread(root,tint(c.skin,.62),[[ex-.024,ey,ez+.002],[ex-.012,ey+.009,ez+.011],[ex+.010,ey+.010,ez+.012],[ex+.024,ey,ez+.002]],.0028);
    thread(root,tint(c.skin,.78),[[ex-.024,ey,ez+.002],[ex,ey-.009,ez+.010],[ex+.024,ey,ez+.002]],.0021);
    thread(root,c.hair,[[ex-.022,ey+.025,ez],[ex,ey+.032,ez+.004],[ex+.023,ey+.025,ez]],.0038);
    if(c.mature){
      const crease=part(root,0x916f60,[s*.064,hy-.037,.099],[.013,.003,.004],small);crease.rotation.z=s*.35;
    }
  }
  part(root,c.skin,[0,hy-.037,.116],[.016,.015,.020],small);
  for(const s of [-1,1])part(root,tint(c.skin,.59),[s*.010,hy-.045,.124],[.004,.0025,.003],small);
  thread(root,tint(c.skin,.58),[[-.025,hy-.078,.101],[-.010,hy-.073,.116],[0,hy-.075,.118],[.010,hy-.073,.116],[.025,hy-.078,.101]],.003);
  part(root,tint(c.skin,.88),[0,hy-.083,.111],[.019,.004,.007],small);
  if(c.beard){
    part(root,c.hair,[0,hy-.105,.083],[.072,.043,.035],small);
    for(const s of [-1,1])link(root,c.hair,[s*.081,hy-.035,.065],[s*.037,hy-.112,.083],.020,.018);
    part(root,c.hair,[0,hy-.061,.119],[.038,.010,.010],small);
  }
  // Swept locks with taper and deliberate parting, without spherical beads.
  for(let i=0;i<10;i++){
    const t=(i-4.5)/5,x=t*hx*.88;
    const sweep=c.hairStyle==='wave'?.036:c.hairStyle==='short'?.022:-.010;
    const pts=[[x*.58,hy+.151,-.012],[x,hy+.135,.057],[x+sweep*.55,hy+.108,.088],[x+sweep,hy+.070+Math.abs(t)*.017,.092]];
    thread(root,i%3===0?tint(c.hair,1.16):c.hair,pts,.013+(i%3)*.002);
  }
  if(c.hairStyle==='wave')for(const s of [-1,1])for(let i=0;i<3;i++)
    thread(root,c.hair,[[s*.065,hy+.145,-.025],[s*(.105+i*.006),hy+.087,-.025],[s*.118,hy+.007-i*.025,-.048],[s*.095,hy-.058-i*.009,-.066]],.025);
  if(['bob','long','twin'].includes(c.hairStyle)){
    const len=c.hairStyle==='long'?.28:c.hairStyle==='twin'?.22:.13;
    for(const s of [-1,1]){
      link(root,c.hair,[s*.087,hy+.078,-.036],[s*.12,hy-len,-.044],.052,.063);
      if(c.hairStyle==='twin'){
        part(root,0xe2a1cb,[s*.123,hy+.035,-.006],[.040,.023,.028],small);
        link(root,c.hair,[s*.13,hy+.03,-.02],[s*.19,hy-.24,-.037],.046,.048);
      }
    }
  }
  if(c.hairStyle==='bun')part(root,c.hair,[0,hy+.171,-.035],[.066,.075,.071]);
  if(c.cap||c.hat){
    const hatColor=c.hat?0xc4b389:0x333237;
    part(root,hatColor,[0,hy+.113,-.012],[.126,.080,.119]);
    part(root,hatColor,[0,hy+.082,c.hat?0:.100],[c.hat?.176:.112,.016,c.hat?.161:.111],small);
    if(c.hat)part(root,0x64513a,[0,hy+.093,-.006],[.127,.017,.121],tube);
  }
  if(c.glasses){
    for(const s of [-1,1]){
      const frame=part(root,black,[s*.043,hy+.004,.130],[.036,.025,.012],ring);frame.rotation.z=.06*s;
      if(c.glasses==='sun')part(root,0x292b2e,[s*.043,hy+.004,.135],[.031,.020,.007],small);
      link(root,black,[s*.075,hy+.005,.121],[s*.111,hy+.006,.020],.005,.005);
    }
    part(root,black,[0,hy+.012,.132],[.014,.005,.006],box);
  }
  if(c.headphones){
    for(const s of [-1,1])part(root,black,[s*.077,1.45,.105],[.037,.045,.025],small);
    const band=part(root,black,[0,1.46,.065],[.091,.053,.079],ring);band.rotation.x=Math.PI/2;
  }
  if(c.scarf||c.towel){
    const color=c.towel?0x9372ae:0x7d5a80;
    part(root,color,[0,1.465,.023],[.103,.041,.095],tube);
    for(const s of [-1,1])part(root,color,[s*.071,1.305,.139],[.035,.16,.015],box).rotation.z=s*.05;
  }
  if(c.bag){
    const bag=0x373438;
    part(root,bag,[.17,1.00,-.075],[.10,.135,.083]);
    link(root,bag,[-.15,1.45,.078],[.19,1.02,.127],.017,.012);
    if(c.badge)for(let i=0;i<4;i++)part(root,[0xd8b5d2,0xe3caa2,0x9aaecb,0xc4ced0][i],[.15+(i%2)*.044,1.08-Math.floor(i/2)*.046,-.001],[.016,.016,.008],small);
  }
  if(c.fan)for(let i=0;i<3;i++)part(root,0x9c78c7,[(i-1)*.034,1.22,.142],[.013,.013,.008],box);
  if(c.skirt){
    const hem=c.shortSkirt?.57:.19, flare=c.shortSkirt?.24:.255;
    loft(root,c.pants,[[hem,.001,.001,.001],[hem+.006,flare,flare*.76,flare*.76],[hem+.055,flare*.95,flare*.72,flare*.72],[.76,hip*1.12,depth*.90,depth*.94],[.88,hip,depth*.86,depth*.93],[.92,hip*.92,depth*.84,depth*.90]],{steps:36,fold:.007});
    for(let i=0;i<10;i++){const a=i*Math.PI/5;link(root,c.pants,[Math.sin(a)*hip,.86,Math.cos(a)*hip*.75],[Math.sin(a)*.24,c.shortSkirt?.62:.24,Math.cos(a)*.18],.012,.012);}
  }
  // Each limb has a two-bone skeleton with skin weights blended across the
  // actual elbow/knee. Hands and shoes follow the lower bone.
  const elbows=[],knees=[];
  function limb(name,x,y,length,side){
    const group=new T.Group();group.position.set(x,y,0);root.add(group);
    const upper=new T.Bone(),lower=new T.Bone();
    upper.name=name+'_upper';lower.name=name+'_lower';lower.position.y=-length;
    upper.add(lower);group.add(upper);
    group.updateMatrixWorld(true);
    const skeleton=new T.Skeleton([upper,lower]);skeletons.push(skeleton);
    function skin(color,rows,opts={}){
      const g=loftGeometry(rows,opts);
      const positions=g.attributes.position,indices=[],weights=[];
      const width=opts.blend??.065;
      for(let i=0;i<positions.count;i++){
        const y=positions.getY(i);
        const t=T.MathUtils.smoothstep(-y,length-width,length+width);
        indices.push(0,1,0,0);weights.push(1-t,t,0,0);
      }
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      const mesh=new T.SkinnedMesh(g,material(color));mesh.name=name+'_skin';
      // Three.js cannot infer animated bounding volumes; keep the local
      // model visible while its joint positions change.
      mesh.frustumCulled=false;group.add(mesh);root.updateMatrixWorld(true);mesh.bind(skeleton);
      return mesh;
    }
    return {group,upper,lower,skin};
  }
  for(const side of [-1,1]){
    const body=c.body, name=side===-1?'left':'right';
    const short=['tee','sport','pattern'].includes(c.style),el=.229;
    const arm=limb(name+'_arm',side*w*.89,1.378,el,side);
    const aw=.064*body;
    if(short){
      arm.skin(c.shirt,[[-.153,.001,.001,.001],[-.15,aw*.92,aw*.85,aw*.85],[-.10,aw,aw,aw],[-.045,aw*1.1,aw,aw],[.035,aw*.72,aw*.72,aw*.72],[.049,.001,.001,.001]],{steps:20,fold:.0015});
      arm.skin(c.skin,[[-.439,.033,.032,.030],[-.397,.039,.037,.035],[-.30,.048*body,.043,.044],[-.23,.047*body,.043,.041],[-.16,.050*body,.047,.046],[-.115,.051*body,.047,.046]],{steps:20});
    }else{
      arm.skin(c.shirt,[[-.439,.040,.039,.040],[-.420,.046,.046,.044],[-.36,.049*body,.047,.048],[-.29,.055*body,.052,.052],[-.23,.054*body,.052,.052],[-.17,.064*body,.057,.058],[-.09,aw,aw,aw],[.01,aw*1.08,aw,aw],[.049,.001,.001,.001]],{steps:24,fold:.0025});
    }
    const handY=-.439+el;
    part(arm.lower,c.skin,[0,handY-.033,.006],[.033,.047,.024],small);
    for(let i=0;i<4;i++)part(arm.lower,c.skin,[(i-1.5)*.013,handY-.072+Math.abs(i-1.5)*.005,.009],[.007,.024,.010],small);
    const thumb=part(arm.lower,c.skin,[-side*.033,handY-.033,.019],[.011,.027,.012],small);thumb.rotation.z=-side*.34;
    arm.upper.rotation.z=side*.10;
    arms.push(arm.upper);elbows.push(arm.lower);
    const kn=.415;
    const leg=limb(name+'_leg',side*hip*.49,.871,kn,side);
    const pants=c.skirt?(c.shortSkirt?0x303034:c.skin):c.pants;
    const lw=.080*body*(c.style==='hoodie'?1.04:1), ankle=.052*body;
    leg.skin(pants,[[-.80,ankle,ankle*.93,ankle],[-.76,ankle*1.1,ankle*.99,ankle*1.05],[-.66,lw*.83,lw*.76,lw*.88],[-.53,lw*.87,lw*.80,lw*.91],[-.415,lw*.83,lw*.80,lw*.80],[-.34,lw*.88,lw*.83,lw*.86],[-.23,lw*.97,lw*.91,lw*.98],[-.10,lw*1.09,lw*.94,lw*1.03],[.03,lw*1.08,lw,lw*1.06],[.055,.001,.001,.001]],{steps:24,fold:c.skirt?.0005:.0025,blend:.085});
    const footY=-.80+kn;
    part(leg.lower,c.shoes,[0,footY-.011,.045],[.076,.050,.127],sphere);
    part(leg.lower,0xaaa49a,[0,footY-.054,.047],[.077,.017,.128],sphere);
    for(let i=0;i<3;i++)part(leg.lower,tint(c.shoes,1.4),[0,footY+.027,.040+i*.019],[.038,.004,.005],small);
    legs.push(leg.upper);knees.push(leg.lower);
  }
  root.userData.pose=(stride)=>{
    const m=root.userData.motion;
    const activity=Math.min(1,m.swing*2.2);
    for(let i=0;i<2;i++){
      const opposite=i===0?-1:1;
      elbows[i].rotation.x=-.09-.30*activity-Math.max(0,stride*opposite*.35);
      knees[i].rotation.x=.055+Math.max(0,-stride*(i===0?1:-1))*1.15;
    }
  };
  root.userData.motion={arms,legs,armBase:arms.map(a=>a.rotation.x),strideSign:[1,-1],strideScale:c.skirt?.48:.75,lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
  root.userData.rigVersion=2;
  root.userData.release=()=>{skeletons.forEach(s=>s.dispose());geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());};
  return root;
}
