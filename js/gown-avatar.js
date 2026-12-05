// Dedicated one-piece gown sculpt based on the approved front/side/back sheet.
// +Z is front. All cloth, hair and facial landmarks have real volume.
import { addAvatarReference } from './avatar-reference.js?v=avatars-9';

export function createGownAvatar(T, choice) {
  const root = new T.Group();
  root.name = 'whiteGownModel';
  root.userData.catalogId = choice.id;
  const geometry = new Set();
  const materials = new Set();
  const geo = g => (geometry.add(g),g);
  function mat(color, light=.38, roughness=.76, double=false) {
    const m = new T.MeshStandardMaterial({color, emissive:color, emissiveIntensity:light, roughness, side:double?T.DoubleSide:T.FrontSide});
    materials.add(m); return m;
  }
  const skin=mat(0xe8bca2,.38), skinShadow=mat(0xbd877b,.27);
  const ivory=mat(0xeae0cc,.55,.87), inner=mat(0xe2d3bd,.48,.88,true);
  const upper=mat(0xf5eddb,.58,.84,true), sewnEdge=mat(0xfff4df,.58,.84,true);
  const shoes=mat(0xe8d9bd,.48,.65);
  const black=mat(0x16161e,.35,.46), waveA=mat(0x211f28,.31,.50), waveB=mat(0x29252b,.29,.5);
  const eyeWhite=mat(0xf5e6da,.5), iris=mat(0x302020,.34), pupil=mat(0x120f13,.25);
  const brow=mat(0x3c2828,.33), lips=mat(0x914a48,.42,.56);
  const sphere=geo(new T.SphereGeometry(1,14,10));
  const small=geo(new T.SphereGeometry(1,9,6));

  function add(parent, g, m, name='') {
    const mesh=new T.Mesh(g,m);
    mesh.name=name;parent.add(mesh);return mesh;
  }
  function ell(parent,m,pos,scale,name='',fine=false) {
    const part=add(parent,fine?sphere:small,m,name);
    part.position.set(...pos);part.scale.set(...scale);
    return part;
  }
  function limb(parent,m,from,to,rx,rz,name='') {
    const start=new T.Vector3(...from),dir=new T.Vector3(...to).sub(start);
    const part=ell(parent,m,start.clone().addScaledVector(dir,.5).toArray(),[rx,dir.length()*.5+rx*.40,rz],name,true);
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    return part;
  }
  function grid(rows, cols, sample, reverse=false) {
    const points=[], faces=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)points.push(...sample(i/rows,j/cols));
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const a=(cols+1)*i+j, b=a+1, c=a+cols+1, d=c+1;
      if(reverse) faces.push(a,c,b,b,c,d); else faces.push(a,b,c,b,d,c);
    }
    const g=geo(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(faces);g.computeVertexNormals();
    // Weld normals at the coincident circular seam, leaving seam vertices UV-ready.
    return g;
  }
  function softenSeam(g, rows, cols) {
    const n=g.attributes.normal;
    for(let i=0;i<=rows;i++){
      const a=i*(cols+1),b=a+cols;
      const v=new T.Vector3(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
      n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
    }
    n.needsUpdate=true;
  }
  // Closed horizontal rings, with different front and back radii.
  function volume(parent,m,name,levels,cols=36,fold=()=>0) {
    const rows=levels.length-1;
    const g=grid(rows,cols,(u,v)=>{
      const [y,x,zFront,zBack,setback=0]=levels[Math.round(u*rows)];
      const angle=v*Math.PI*2, cos=Math.cos(angle), sin=Math.sin(angle);
      const delta=fold(u,angle);
      return [sin*(x+delta),y,cos*((cos>=0?zFront:zBack)+delta)+setback];
    });
    softenSeam(g,rows,cols);
    return add(parent,g,m,name);
  }

  // Floor-length slightly tapered column, not a ball gown. A waist-to-hip
  // change in depth is visible from the profile, with longer folds at the hem.
  const skirt=volume(root,ivory,'gownSkirt',[
    [.043,.207,.135,.153,-.013],[.067,.204,.134,.151,-.012],
    [.12,.199,.126,.147,-.010],[.23,.192,.124,.143,-.008],
    [.38,.185,.116,.137,-.007],[.58,.183,.111,.134,-.008],
    [.75,.186,.110,.136,-.011],[.90,.183,.117,.139,-.013],
    [1.01,.165,.107,.130,-.011],[1.13,.145,.095,.102,-.004]
  ],56,(u,t)=>(1-u)**2*(.010*Math.cos(t*11)+.004*Math.sin(t*17))+.002*Math.sin(t*5));
  const bodice=volume(root,ivory,'gownBodice',[
    [1.045,.151,.091,.106],[1.14,.145,.102,.096],[1.21,.157,.119,.092],
    [1.29,.176,.133,.101],[1.365,.188,.113,.107],
    [1.421,.171,.098,.089],[1.425,.122,.08,.072]
  ]);
  ell(root,skin,[0,1.431,-.005],[.219,.091,.105],'bareShoulders',true);
  limb(root,skin,[0,1.455,-.005],[0,1.593,.012],.061,.058,'neck');

  function ruffle(name,top,span,drop,phase,material,edgeMaterial) {
    const rows=7,cols=56;
    function at(u,v,hemInset=0){
      const a=v*Math.PI*2, f=Math.sin(a*11+phase)+.28*Math.sin(a*19-phase);
      const dr=(.068+.03*Math.abs(Math.sin(a)))*u+f*.010*u*u;
      // Lower over the chest and back, raised slightly over both shoulders.
      const y=top-drop*u+(Math.abs(Math.sin(a))-.44)*.025+f*.013*Math.sin(u*2.4)-hemInset;
      return [Math.sin(a)*(span+dr),y,Math.cos(a)*(.108+dr*.72)+.007];
    }
    const g=grid(rows,cols,(u,v)=>at(u,v));softenSeam(g,rows,cols);
    add(root,g,material,name);
    // The turned fabric hem is a second narrow surface, not a line decal.
    const edge=grid(2,cols,(u,v)=>at(.965+.035*u,v,u*.005));softenSeam(edge,2,cols);
    add(root,edge,edgeMaterial,name+'Hem');
  }
  ruffle('ruffleLower',1.411,.181,.155,1.26,inner,sewnEdge);
  ruffle('ruffleUpper',1.46,.177,.105,.12,upper,sewnEdge);

  // A narrower, tapered head and subtle jaw-to-neck transition.
  const face=volume(root,skin,'gownFace',[
    [1.581,.012,.066,.023,.020],[1.605,.046,.096,.061,.015],[1.643,.077,.101,.091,.016],
    [1.684,.094,.102,.10,.010],[1.735,.101,.104,.108,.006],
    [1.784,.097,.101,.108,.006],[1.838,.081,.088,.098,.006],
    [1.877,.047,.051,.064,.007],[1.899,.003,.004,.004,.009]
  ],40);
  for(const side of [-1,1]){
    ell(root,skin,[side*.095,1.70,.002],[.017,.032,.021],'ear');
    const x=side*.049;
    ell(root,eyeWhite,[x,1.733,.103],[.027,.010,.011],'eyeWhite');
    ell(root,iris,[x,1.732,.113],[.011,.012,.006],'iris');
    ell(root,pupil,[x,1.733,.118],[.0068,.009,.0035],'facePupil');
    const lash=ell(root,brow,[x,1.741,.111],[.028,.005,.010],'upperLash');
    lash.rotation.z=side*.104;
    const eyebrow=ell(root,brow,[side*.050,1.762,.107],[.027,.005,.009],'eyebrow');
    eyebrow.rotation.z=-side*.114;
  }
  ell(root,skin,[0,1.709,.112],[.015,.036,.015],'noseBridge');
  ell(root,skin,[0,1.682,.123],[.017,.016,.018],'noseTip');
  for(const side of [-1,1]) ell(root,skinShadow,[side*.009,1.675,.133],[.006,.0038,.0038],'nostril');
  ell(root,lips,[0,1.644,.117],[.029,.008,.008],'faceMouth');
  ell(root,skinShadow,[0,1.637,.115],[.018,.005,.004],'lipLight');

  // Skull cap wraps down at the sides/back, leaving an actual front hairline.
  const cap=grid(13,48,(u,v)=>{
    const t=v*Math.PI*2,c=Math.cos(t);
    const last=1.12+.91*((1-c)*.5)+.19*Math.abs(Math.sin(t));
    const phi=.014+u*(last-.014);
    const x=.121*Math.sin(phi)*Math.sin(t);
    const y=1.777+.149*Math.cos(phi);
    const z=.004+.134*Math.sin(phi)*c;
    return [x,y,z];
  },true);
  softenSeam(cap,13,48);
  add(root,cap,black,'centerPartCap');
  // Flat-oval locks are swept along curves to create side/profile and back waves.
  function lock(parent,m,name,points,width,depth){
    const cs=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const rows=18,cols=7;
    const g=grid(rows,cols,(u,v)=>{
      const p=cs.getPoint(u),t=cs.getTangent(u).normalize();
      const n=new T.Vector3(-t.y,t.x,0).normalize(),o=n.clone().cross(t);
      const f=.35+.65*Math.sin(Math.PI*Math.min(1,u*.86+.105));
      const taper=f*(u>.79?1-(u-.79)*3.6:1);
      const a=v*Math.PI*2;
      return p.addScaledVector(n,width*taper*Math.sin(a)).addScaledVector(o,depth*taper*Math.cos(a)).toArray();
    });
    softenSeam(g,rows,cols);
    add(parent,g,m,name);
  }
  const hair=new T.Group();hair.name='wavedHair';root.add(hair);
  for(const s of [-1,1]){
    lock(hair,black,'sidePartMass',[[s*.007,1.917,.047],[s*.088,1.88,.069],[s*.115,1.782,.044],[s*.13,1.673,.027],[s*.174,1.591,-.009],[s*.18,1.496,.031]],.047,.045);
    lock(hair,waveA,'faceFramingWave',[[s*.027,1.914,.073],[s*.087,1.875,.116],[s*.112,1.795,.108],[s*.119,1.716,.099],[s*.146,1.643,.091],[s*.133,1.55,.134],[s*.159,1.483,.105]],.028,.024);
    lock(hair,black,'longSideHair',[[s*.084,1.866,-.065],[s*.132,1.761,-.069],[s*.131,1.665,-.095],[s*.18,1.57,-.086],[s*.165,1.47,-.117],[s*.177,1.356,-.117]],.048,.033);
  }
  for(let i=-3;i<=3;i++){
    const x=i*.034, w=i%2===0?1:-1;
    lock(hair,i%3===0?waveB:i%2===0?waveA:black,'backWave',[[x*.70,1.876,-.084],[x*.88,1.78,-.126],[x*1.05,1.694,-.122],[x*1.30+w*.019,1.595,-.148],[x*1.31-w*.021,1.471,-.152],[x*1.2+w*.017,1.35+Math.abs(i)*.014,-.132]],.034,.029);
  }

  const arms=[],legs=[];
  for(const s of [-1,1]){
    const arm=new T.Group();arm.name=s<0?'leftArm':'rightArm';arm.position.set(s*.203,1.43,-.005);root.add(arm);arms.push(arm);
    limb(arm,skin,[0,0,0],[s*.067,-.241,.005],.043,.042,'upperArm');
    limb(arm,skin,[s*.067,-.227,.005],[s*.126,-.447,.023],.029,.031,'forearm');
    ell(arm,skin,[s*.130,-.478,.031],[.030,.052,.018],'hand');
    ell(arm,skin,[s*.114,-.467,.044],[.012,.027,.016],'thumb');
    const leg=new T.Group();leg.position.set(s*.071,.861,-.003);root.add(leg);legs.push(leg);
    limb(leg,skin,[0,-.04,0],[s*.005,-.728,0],.063,.055,'leg');
    ell(leg,shoes,[s*.006,-.802,.047],[.061,.051,.116],'ivoryShoe');
    ell(leg,inner,[s*.005,-.837,.045],[.060,.019,.111],'shoeSole');
  }
  root.userData.motion={arms,legs,armBase:[0,0],strideSign:[1,-1],lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
  root.userData.motion.strideScale=.58;
  root.userData.pose=(stride)=>{
    skirt.rotation.x=stride*.033;
    skirt.rotation.z=stride*.028;
    hair.rotation.z=-stride*.033;
  };
  root.userData.release=()=>{geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());};
  addAvatarReference(T,root,choice,{face},{});
  return root;
}
