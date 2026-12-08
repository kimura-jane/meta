// Original low-poly residents. Geometry only: no celebrity photos, game assets,
// licensed characters, logos or projected source artwork. Front is positive Z.
export function createResidentAvatar(T, choice) {
  const c=choice.config, root=new T.Group();
  root.name='residentModel';root.userData.catalogId=choice.id;
  const mats=new Map(), geometries=new Set();
  const geo=g=>(geometries.add(g),g);
  const sphere=geo(new T.SphereGeometry(1,16,12));
  const small=geo(new T.SphereGeometry(1,10,8));
  const box=geo(new T.BoxGeometry(2,2,2));
  const tube=geo(new T.CylinderGeometry(1,1,2,16));
  const ring=geo(new T.TorusGeometry(1,.10,6,20));
  const black=0x2c2528, ivory=0xf2eae0;
  function material(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.87,emissive:color,emissiveIntensity:.18}));return mats.get(color);}
  function part(parent,color,p,s,g=sphere){const m=new T.Mesh(g,material(color));m.position.set(...p);m.scale.set(...s);parent.add(m);return m;}
  function link(parent,color,a,b,w,d=w){const start=new T.Vector3(...a),end=new T.Vector3(...b),diff=end.clone().sub(start);const m=part(parent,color,start.addScaledVector(diff,.5).toArray(),[w,diff.length()/2+.014,d]);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize());return m;}
  function pivot(x,y,z=0){const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;}
  function contour(parent,color,rings,depth){const g=geo(new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),20));return part(parent,color,[0,0,0],[1,1,depth],g);}
  const w=(c.female?.177:.205)*c.body, hip=(c.female?.18:.164)*c.body, depth=.125*c.body;
  const arms=[],legs=[];
  contour(root,c.shirt,[[0,.88],[hip,.88],[hip,.97],[w*.83,1.12],[w,1.36],[w*.83,1.45],[.075,1.49],[0,1.49]],.70);
  part(root,c.pants,[0,.88,0],[hip,.11,depth]);
  const coat=['jacket','plaid','cardigan'].includes(c.style);
  if(coat){
    part(root,c.inner||ivory,[0,1.22,depth*.98],[w*.45,.24,.021]);
    for(const s of [-1,1]){
      const lapel=part(root,c.shirt,[s*w*.43,1.345,depth*.98],[w*.27,.14,.027],box);lapel.rotation.z=s*.18;
      link(root,c.shirt,[s*w*.47,.95,depth*.70],[s*w*.48,1.30,depth*.97],w*.34,.04);
      part(root,c.shirt,[s*w*.60,1.06,depth*.83],[.042,.018,.013],box);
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
  part(root,c.skin,[0,1.51,0],[.067,.083,.066],tube);
  const hy=1.69,hx=c.female?.106:.114;
  part(root,c.skin,[0,hy,.015],[hx,.145,.105]);
  part(root,c.skin,[0,hy-.070,.034],[hx*.80,.079,.088]);
  part(root,c.hair,[0,hy+.065,-.023],[hx*1.05,.112,.108]);
  for(const s of [-1,1]){
    part(root,c.skin,[s*hx*.99,hy-.013,.009],[.023,.039,.024],small);
    part(root,ivory,[s*.040,hy+.005,.110],[.022,.012,.009],small);
    part(root,0x3b302d,[s*.040,hy+.005,.119],[.009,.010,.005],small);
    const brow=part(root,c.hair,[s*.040,hy+.033,.110],[.023,.006,.007],small);brow.rotation.z=-s*.10;
    if(c.mature){
      const crease=part(root,0x916f60,[s*.064,hy-.037,.099],[.013,.003,.004],small);crease.rotation.z=s*.35;
    }
  }
  part(root,c.skin,[0,hy-.030,.119],[.020,.027,.022],small);
  part(root,0x8d554e,[0,hy-.075,.107],[.033,.007,.008],small);
  if(c.beard){
    part(root,c.hair,[0,hy-.105,.083],[.072,.043,.035],small);
    for(const s of [-1,1])link(root,c.hair,[s*.081,hy-.035,.065],[s*.037,hy-.112,.083],.020,.018);
    part(root,c.hair,[0,hy-.061,.119],[.038,.010,.010],small);
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.030;const lock=part(root,c.hair,[x,hy+.093+(i%2)*.009,.057],[.035,.054,.054],small);lock.rotation.z=-.18+i*.04;
  }
  if(c.hairStyle==='wave')for(const s of [-1,1])for(let i=0;i<3;i++)part(root,c.hair,[s*(.09+i*.006),hy+.035-i*.025,-.037],[.045,.058,.059],small);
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
    contour(root,c.pants,[[0,c.shortSkirt?.60:.22],[c.shortSkirt?.23:.26,c.shortSkirt?.60:.22],[hip,.88],[hip,.92],[0,.92]],.75);
    for(let i=0;i<10;i++){const a=i*Math.PI/5;link(root,c.pants,[Math.sin(a)*hip,.86,Math.cos(a)*hip*.75],[Math.sin(a)*.24,c.shortSkirt?.62:.24,Math.cos(a)*.18],.012,.012);}
  }
  for(const s of [-1,1]){
    const arm=pivot(s*w*.93,1.39);
    arm.rotation.z=s*.13;
    const elbow=[s*.036,-.21,0],wrist=[s*.050,-.43,.018];
    const short=['tee','sport','pattern'].includes(c.style);
    link(arm,c.shirt,[0,0,0],short?[s*.020,-.13,0]:elbow,.063*c.body,.064*c.body);
    link(arm,short?c.skin:c.shirt,short?[s*.020,-.13,0]:elbow,wrist,.043*c.body,.046*c.body);
    part(arm,c.skin,[s*.052,-.465,.024],[.039,.057,.027],small);
    if(c.towel&&s===-1)part(arm,0x7460ac,[s*.045,-.385,.020],[.043,.017,.032],tube);
    arms.push(arm);
    const leg=pivot(s*hip*.51,.88);
    const thigh=c.skirt?c.skin:c.pants;
    link(leg,thigh,[0,.016,0],[0,-.39,0],.079*c.body,.078*c.body);
    link(leg,c.skirt&&c.shortSkirt?0x303034:c.skirt?c.skin:c.pants,[0,-.38,0],[0,-.78,0],.064*c.body,.066*c.body);
    if(c.style==='sport')link(leg,0x344454,[0,-.59,0],[0,-.79,0],.067,.068);
    part(leg,c.shoes,[0,-.80,.047],[.078,.048,.125]);
    part(leg,0xc4beb4,[0,-.844,.049],[.079,.018,.126]);
    legs.push(leg);
  }
  root.userData.motion={arms,legs,armBase:arms.map(a=>a.rotation.x),strideSign:[1,-1],strideScale:.85,lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
  root.userData.release=()=>{geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());};
  return root;
}
