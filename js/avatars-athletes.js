import { addAvatarReference } from './avatar-reference.js?v=avatars-9';

// Per-image measurements and traits from the six original front-view assets.
// Side and rear are sculpted continuations, not source photographs.
const athletes = {
  IMG_3264: { height:2.02, shoulder:.253, waist:.178, hip:.192, chest:.151, head:.102, headY:1.793, neck:.072, inseam:.894, shorts:.352, stance:.134, arm:.488, skin:0xa1735c, kit:0x1751aa, short:0x12509f, sock:0xb3263e, boot:0xb9243c, trim:0xe53065, hair:0x262124, eye:0x332422, variation:'cobalt' },
  IMG_3267: { height:2.0, shoulder:.258, waist:.189, hip:.215, chest:.151, head:.109, headY:1.814, neck:.083, inseam:.921, shorts:.364, stance:.128, arm:.509, skin:0x65473b, kit:0xa62535, short:0x202027, sock:0x232328, boot:0x80513b, trim:0xfae1a1, hair:0x332a28, eye:0x32201c, variation:'red' },
  IMG_3898: { height:1.79, shoulder:.130, waist:.097, hip:.150, chest:.099, head:.222, headY:1.477, neck:.044, inseam:.749, shorts:.196, stance:.105, arm:.359, skin:0xdca47b, kit:0x55215f, short:0xe0dce1, sock:0xe6efe4, boot:0x259e9c, trim:0x50d9d4, hair:0x59a643, eye:0x73a748, variation:'green' },
  IMG_3899: { height:1.96, shoulder:.201, waist:.158, hip:.202, chest:.122, head:.093, headY:1.784, neck:.061, inseam:.881, shorts:.35, stance:.155, arm:.452, skin:0xca9877, kit:0x1a2945, short:0x202843, sock:0x232f4c, boot:0x50b7c5, trim:0xe54373, hair:0x655046, eye:0x4e352c, variation:'ten' },
  IMG_3900: { height:1.91, shoulder:.195, waist:.149, hip:.186, chest:.122, head:.093, headY:1.754, neck:.058, inseam:.866, shorts:.308, stance:.145, arm:.447, skin:0xdaa484, kit:0x2068ac, short:0x222e4f, sock:0x2a99db, boot:0xe9eee5, trim:0x5dc3ef, hair:0x292122, eye:0x392620, variation:'camo' },
  IMG_3901: { height:2.03, shoulder:.234, waist:.183, hip:.198, chest:.142, head:.104, headY:1.831, neck:.068, inseam:.954, shorts:.313, stance:.128, arm:.492, skin:0xc29171, kit:0xe6eced, short:0x1653a5, sock:0xe6eae9, boot:0x1e2742, trim:0x1c57ac, hair:0x211e20, eye:0x33241f, variation:'stripe' },
};
export const ATHLETE_IDS = Object.keys(athletes);

export function createAthleteAvatar(T, choice) {
  const spec=athletes[choice.id];
  if(!spec) throw new RangeError('Unknown athlete avatar: '+choice.id);
  const {variation:v, headY:hy, head:h, shoulder:s, chest:d, inseam:ins}=spec;
  const model=new T.Group();
  model.name='athleteModel';
  model.userData.catalogId=choice.id;
  const geos=new Set(), mats=new Map();
  const geometry=g=>(geos.add(g),g);
  const orb=geometry(new T.SphereGeometry(1,12,8));
  const small=geometry(new T.SphereGeometry(1,8,6));
  const block=geometry(new T.BoxGeometry(2,2,2));
  const poly=geometry(new T.IcosahedronGeometry(1,1));
  const facet=geometry(new T.IcosahedronGeometry(1,0));
  function material(color, roughness=.85){
    const k=color+':'+roughness;
    if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.40,roughness}));
    return mats.get(k);
  }
  function add(g,m,pos=[0,0,0],scales=[1,1,1],parent=model,name=''){
    const a=new T.Mesh(g,m);a.name=name;
    a.position.set(...pos);a.scale.set(...scales);parent.add(a);return a;
  }
  function ell(col,pos,scales,parent=model,g=orb,name=''){return add(g,material(col),pos,scales,parent,name);}
  function group(pos,parent=model){
    const g=new T.Group();g.position.set(...pos);parent.add(g);return g;
  }
  function legibleCurve(col, pts, radius, parent=model, segments=12){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    return add(geometry(new T.TubeGeometry(curve,segments,radius,5,false)),material(col),undefined,undefined,parent);
  }
  function segment(col,a,b,width,depth,parent=model,g=orb){
    const p=new T.Vector3(...a), diff=new T.Vector3(...b).sub(p);
    const o=ell(col,p.addScaledVector(diff,.5).toArray(),[width,diff.length()*.5+width*.28,depth],parent,g);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize());return o;
  }
  // Elliptical open ring sections, with front and rear cross-section radii.
  // Normals are welded across the seam so the cloth has continuous shading.
  function loft(col,rings,parent=model,n=24,name='',wave=.0){
    const xyz=[],idx=[];
    rings.forEach(([y,w,front,back,z=0],j)=>{
      for(let k=0;k<=n;k++){
        const a=k/n*Math.PI*2, c=Math.cos(a), delta=Math.sin(a*7+j*.7)*wave;
        xyz.push(Math.sin(a)*(w+delta), y, c*((c>=0?front:back)+delta)+z);
      }
    });
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){
      const a=j*(n+1)+k,b=a+1,c=a+n+1;
      idx.push(a,b,c,b,c+1,c);
    }
    const g=geometry(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);
    g.computeVertexNormals();
    const norm=g.attributes.normal;
    for(let j=0;j<rings.length;j++){
      const a=j*(n+1),b=a+n;
      const v=new T.Vector3(norm.getX(a)+norm.getX(b),norm.getY(a)+norm.getY(b),norm.getZ(a)+norm.getZ(b)).normalize();
      norm.setXYZ(a,v.x,v.y,v.z);norm.setXYZ(b,v.x,v.y,v.z);
    }
    return add(g,material(col),undefined,undefined,parent,name);
  }

  const chibi=v==='green';
  const shirtBase=ins+.016, collar=hy-(chibi?.30:.19);
  const sf=collar-shirtBase;
  const garment=loft(spec.kit,[
    [shirtBase,.001,.001,.001], [shirtBase+.016,spec.hip*.89,d*.69,d*.77],
    [shirtBase+sf*.21,spec.waist,d*.71,d*.76],
    [shirtBase+sf*.47,s*.75,d*.87,d*.80],
    [shirtBase+sf*.70,s*.86,d,d*.89],
    [shirtBase+sf*.86,s*.90,d*.84,d*.90], [collar,s*.36,d*.57,d*.62],
    [collar+.013,.001,.001,.001]
  ],model,32,'athleticShirt',.003);
  const neckBottom=collar-.009, neckTop=hy-(chibi?.198:.102);
  loft(spec.skin,[
    [neckBottom,spec.neck*.95,spec.neck*.83,spec.neck*.85,-.009],
    [neckTop,spec.neck*.84,spec.neck*.83,spec.neck*.8,-.013]
  ],model,16,'neck');
  if(!chibi){
    const rim=v==='stripe'?0x2466ba:v==='red'?0x311e2b:v==='cobalt'?0xf2395f:v==='ten'?0x3966a5:0x1a4c83;
    for(const side of [-1,1])legibleCurve(rim,[[0,collar-.067,d*.75],[side*.047,collar-.027,d*.73],[side*.074,collar+.005,d*.32],[side*.062,collar+.003,-d*.27],[0,collar,-d*.57]],.0115,model,8);
  }
  loft(spec.short,[
    [ins-.056,spec.hip*.88,d*.69,d*.70],[ins+.045,spec.hip*.92,d*.67,d*.74]
  ],model,24,'shortsWaist');
  if(v==='green')loft(0x55bbd1,[[ins+.004,spec.hip*.95,d*.75,d*.73],[ins+.028,spec.hip*.92,d*.75,d*.75]],model,24,'aquaWaistTrim');

  // Garment reverse estimated from the front cut and the visible palette.
  function ribbon(color, points, width){return legibleCurve(color,points,width,model,10);}
  const hideCoat=[];
  if(v==='stripe'){
    for(const side of [1,-1]){
      for(const x of [-.112,-.037,.041,.114]){
        const curve=ribbon(0x1958b2,[[x*.97,shirtBase+.032,d*.62*side],[x*.91,shirtBase+sf*.24,d*.70*side],[x*.96,shirtBase+sf*.51,d*.89*side],[x*1.06,shirtBase+sf*.78,d*.90*side],[x*.81,collar-.021,d*.65*side]],.0185);
        curve.scale.z=1.10;
        if(side===1)hideCoat.push(curve);
      }
    }
  }else if(v==='green'){
    for(const side of [-1,1]){
      const color=side>0?0xde5ea3:0x4fb7d1;
      const line=ribbon(color,[[-.110,shirtBase+.070,.076*side],[0,shirtBase+.091,.102*side],[.108,shirtBase+.134,.076*side]],.016);
      if(side>0)hideCoat.push(line);
      const line2=ribbon(0x59d5da,[[-.108,shirtBase+.045,.077*side],[0,shirtBase+.063,.103*side],[.105,shirtBase+.103,.081*side]],.012);
      if(side>0)hideCoat.push(line2);
    }
  }else if(v==='cobalt'||v==='camo'){
    const paint=v==='cobalt'?[0xcc2866,0x276cbf,0x4e93d5]:[0x66b9e8,0x062f66,0x348de4,0xf2ece2];
    for(const side of [-1,1])for(let color=0;color<paint.length;color++){
      // Batch identical geometric patches by side and color without changing
      // their profiles; one batch can still hide when front textile art loads.
      const count=Array.from({length:18},(_,i)=>i).filter(i=>i%paint.length===color);
      const tiles=new T.InstancedMesh(facet,material(paint[color]),count.length);
      tiles.name='jerseyPanels'; model.add(tiles);
      const transform=new T.Object3D();
      count.forEach((i,instance)=>{
        const x=Math.sin(i*4.13)*s*.56, y=shirtBase+.066+sf*.77*(i/18), z=(d*(.83-Math.abs(x)*1.50))*side;
        transform.position.set(x,y,z);
        transform.scale.set(.025+(i%3)*.01,.014+(i%4)*.006,.016);
        transform.rotation.z=(i%5-2)*.6;
        transform.updateMatrix();
        tiles.setMatrixAt(instance,transform.matrix);
      });
      tiles.instanceMatrix.needsUpdate=true;
      if(side>0)hideCoat.push(tiles);
    }
  }else if(v==='ten'){
    for(const side of [-1,1]){
      const stripe=ribbon(0xe64c86,[[0,shirtBase+.04,d*.72*side],[0,shirtBase+sf*.40,d*.86*side],[0,shirtBase+sf*.72,d*side],[0,collar-.038,d*.76*side]],.0138);
      if(side>0)hideCoat.push(stripe);
    }
  }else{
    for(const side of [-1,1]){
      ribbon(0x392129,[[side*.091,collar-.016,-.013],[side*.163,collar-.052,-.061],[side*.226,collar-.119,-.047]],.020);
      const seam=ribbon(0xc09558,[[side*.125,shirtBase+.032,.092],[side*.138,shirtBase+.140,.115],[side*.162,shirtBase+.238,.107]],.006);
      hideCoat.push(seam);
    }
  }

  // Segmented yarn digits are genuine shallow relief; actual front printing
  // from the original photo takes priority after the reference has loaded.
  const strokes={0:'abcdef',1:'bc',2:'abdeg',4:'bcfg'};
  const bars={a:[0,.043,.016,.005],b:[.016,.023,.005,.019],c:[.016,-.023,.005,.019],d:[0,-.043,.016,.005],e:[-.016,-.023,.005,.019],f:[-.016,.023,.005,.019],g:[0,0,.016,.005]};
  function digits(label,col,center,side,scale,parent=model){
    const parts=[];
    [...label].forEach((digit,i)=>{
      const x=center[0]+(i-(label.length-1)*.5)*.047*scale*side;
      for(const seg of strokes[digit]){
        const [dx,dy,w,l]=bars[seg];
        parts.push(ell(col,[x+dx*scale*side,center[1]+dy*scale,center[2]],[w*scale,l*scale,.003],parent,block,'kitNumber'));
      }
    });
    return parts;
  }
  const num=v==='red'||v==='ten'?'10':v==='camo'?'14':v==='stripe'?'22':null;
  if(num){
    const color=v==='red'?0xf0c365:v==='camo'?0xe76d79:0xf1e9e1;
    if(v!=='stripe')hideCoat.push(...digits(num,color,[0,shirtBase+sf*.64,d*1.045],1,1.1));
    digits(num,color,[0,shirtBase+sf*.58,-d*.94],-1,1.26);
  }

  // The head is a separately tapered facial volume, plus nose, eyes and ears.
  const faceWidth=chibi?1.12:1;
  const face=loft(spec.skin,[
    [hy-h*(chibi?.74:.95),h*.05,h*.12,h*.14,.037],
    [hy-h*.60,h*.62*faceWidth,h*.75,h*.54,.017],
    [hy-h*.29,h*.88*faceWidth,h*.85,h*.80,.011],
    [hy+h*.05,h*faceWidth,h*.87,h*.93,.003],
    [hy+h*.40,h*.95*faceWidth,h*.84,h*.91,-.003],
    [hy+h*.79,h*.82,h*.70,h*.76,-.008],
    [hy+h*1.12,h*.07,h*.12,h*.12,-.013]
  ],model,32,'athleteFace');
  for(const side of [-1,1]){
    ell(spec.skin,[side*h*faceWidth*.97,hy-h*.04,-.002],[h*.20,h*.30,h*.21],model,small,'ear');
    const x=side*h*(chibi?.49:.44), y=hy+h*.12;
    if(v!=='cobalt'){
      const eyeW=h*(chibi?.34:.233),eyeH=h*(chibi?.237:.075);
      ell(chibi?0x654331:spec.hair,[x,y+.001,h*.875],[eyeW*1.09,eyeH*1.12,h*.11],model,small,'eyeOutline');
      ell(0xf1e9d8,[x,y,h*.932],[eyeW,eyeH,h*.112],model,small,'eyeWhite');
      ell(spec.eye,[x,y,h*1.025],[eyeW*.64,eyeH*.93,h*.106],model,small,'iris');
      ell(0x19151b,[x,y,h*1.092],[eyeW*.34,eyeH*.71,h*.070],model,small,'facePupil');
      if(chibi)ell(0xfff9ec,[x-.012,y+.019,h*1.15],[.013,.014,.006],model,small,'catchlight');
      const brow=ell(spec.hair,[x,hy+h*(chibi?.48:.30),h*.92],[eyeW*.89,h*.046,h*.071],model,small,'brow');
      brow.rotation.z=-side*.123;
    }else{
      const lens=ell(0x14151c,[x,y,h*.977],[h*.37,h*.22,h*.12],model,orb,'facePupil');
      lens.rotation.y=side*.12;
      const glint=ell(0x6f7680,[x-.012,y+.008,h*1.101],[h*.19,h*.025,h*.032],model,small,'lensReflection');
      glint.rotation.z=-.16;
      segment(0x231f24,[x+side*.025,y,h*.949],[side*h*.99,y+.005,.025],.006,.008,model,small);
    }
  }
  if(v==='cobalt')ell(0x18151b,[0,hy+h*.146,h*1.03],[h*.25,h*.047,.008],model,small,'glassesBridge');
  ell(spec.skin,[0,hy-h*.144,h*.942],[h*.133,h*.224,h*.208],model,small,'noseBridge');
  ell(spec.skin,[0,hy-h*.263,h*1.073],[h*.153,h*.115,h*.117],model,small,'noseTip');
  const lip=v==='red'||v==='cobalt'?0x45302c:0x843c37;
  ell(lip,[0,hy-h*.44,h*.924],[h*(chibi?.259:.245),h*.058,h*.063],model,small,'faceMouth');
  if(v==='cobalt'||v==='red'){
    const beard=v==='red'?0x302426:0x3a2b28;
    for(const side of [-1,1]){
      segment(beard,[side*h*.73,hy-h*.16,h*.56],[side*h*.34,hy-h*.68,h*.68],h*.120,h*.123,model,small);
      ell(beard,[side*h*.158,hy-h*.368,h*.866],[h*.138,h*.061,h*.047],model,small,'moustache');
    }
    ell(beard,[0,hy-h*.665,h*.748],[h*.347,h*.117,h*.156],model,small,'chinBeard');
  }
  const hairGroup=group([0,0,0]);
  if(v==='cobalt'){
    ell(0x242124,[0,hy+h*.61,-.009],[h*1.02,h*.57,h*.93],hairGroup,poly,'hairTop');
    const band0=hy+h*.61;
    for(const side of [-1,1])legibleCurve(0x615757,[[0,band0+.016,h*.93],[side*.054,band0+.01,h*.88],[side*.096,band0+.006,h*.46],[side*.099,band0,-.037]],.008,hairGroup,8);
    for(const [x,y,z,r] of [[-.085,1.951,.005,.042],[.076,1.955,.003,.047],[.019,2.015,-.021,.050],[-.017,1.98,-.069,.037]]){
      ell(0x282327,[x,y,z],[r,r*.94,r*.90],hairGroup,poly,'hairKnot');
      for(let i=0;i<3;i++){
        const a=(i*2.399+y)*Math.PI;
        ell(i%2?0x2e272a:0x1c1c23,[x+Math.sin(a)*r*.49,y+r*.35,z+Math.cos(a)*r*.48],[r*.57,r*.53,r*.55],hairGroup,facet,'coiledHair');
      }
    }
  }else if(v==='green'){
    ell(0x438e3f,[0,hy+h*.48,-.050],[h*1.10,h*.78,h*.97],hairGroup,orb,'fullGreenHair');
    for(const side of [-1,1]){
      segment(0x5caf46,[side*h*.35,hy+h*.77,h*.24],[side*h*.87,hy+h*1.37,-.033],h*.33,h*.56,hairGroup,poly);
      segment(0x76c75c,[side*h*.53,hy+h*.92,h*.28],[side*h*1.08,hy+h*1.49,-.022],h*.22,h*.36,hairGroup,poly);
      for(let i=0;i<5;i++){
        const x=(.12+i*.14)*h*side;
        const y=hy+h*(.57+i*.033);
        segment(i%2?0xdfc0a1:0xf1dbb9,[x,y,h*.89], [x+side*h*.14,y+h*(.35-i*.021),h*.77],h*.069,h*.081,hairGroup,small);
      }
      ell(0xe4d0ae,[side*h*1.102,hy+h*.08,.008],[h*.09,h*.23,h*.14],hairGroup,poly,'sideTemple');
    }
  }else if(v==='red'){
    ell(0x483932,[0,hy+h*.71,-.023],[h*.93,h*.43,h*.85],hairGroup,orb,'closelyCroppedHair');
  }else{
    const capCol=v==='ten'?0x68594e:spec.hair;
    ell(capCol,[0,hy+h*.66,-.024],[h*.97,h*.56,h*.89],hairGroup,orb,'hairCrown');
    if(v==='ten'||v==='camo'){
      const tail=group([v==='ten'?.055:.024,hy+h*.37,-.073],hairGroup);
      const strands=v==='ten'?[0x6d5241,0x8b6a55,0x98765c,0x5f493d]:[0x292029,0x3b2928,0x5c3c30];
      for(let i=0;i<strands.length;i++){
        const f=i*.022;
        const l=v==='ten'?.23:.115;
        legibleCurve(strands[i],[[0,0,0],[.071+f*.3,-.025-f*.6,-.097],[l*.77+f*.45,-.061-f*.6,-.133],[l+f*.14,-.093-f*.85,-.091]],.017+(i%2)*.005,tail,11);
      }
      if(v==='camo'){
        for(const side of [-1,1])legibleCurve(0xf1d965,[[0,hy+h*.69,h*.78],[side*h*.44,hy+h*.63,h*.69],[side*h*.87,hy+h*.52,h*.37],[side*h*.90,hy+h*.44,-h*.34]],.0089,hairGroup,9);
      }
      hairGroup.userData.tail=tail;
    }else{
      for(let i=0;i<8;i++){
        const x=(i-3.5)*h*.245;
        const drift=(i-3)*.010;
        segment(i%3===0?0x383033:0x211d23,[x*.79,hy+h*(.93+(i%2)*.08),h*.24],[x+drift,hy+h*(.36+(i%3)*.08),h*.88],h*.185,h*.223,hairGroup,small);
      }
    }
  }

  const arms=[], legs=[], knees=[];
  const shoulderY=collar-(chibi?.06:.089), tall=!chibi;
  for(const sign of [-1,1]){
    const a=group([sign*s*.89,shoulderY,0]);
    const l=spec.arm;
    const width=(chibi?.040:.067)*(v==='red'?1.06:v==='ten'||v==='camo'?.87:1);
    const tints=v==='stripe'?[0xe7eded,0x2364b2]:v==='cobalt'?[0x175eb1,0xe73674]:v==='ten'?[0x254777,0x233657]:v==='camo'?[0x326daf,0x559fdd]:[spec.kit,v==='red'?0x44202b:0xe18aa1];
    a.rotation.z=sign*(chibi?.25:v==='ten'||v==='camo'?.24:.095);
    a.rotation.x=v==='camo'?sign*.19:v==='ten'?sign*.13:0;
    ell(tints[0],[0,-l*.105,0],[width*1.20,l*.23,width*1.12],a,orb,'jerseySleeve');
    loft(tints[1],[[-l*.32,width*1.04,width*.94,width*.94],[-l*.279,width*1.13,width*.99,width*.99]],a,14,'sleeveBind');
    if(v==='camo'||v==='cobalt'){
      for(let i=0;i<4;i++)ell(i%2?spec.trim:0x62b8e5,[Math.sin(i*1.39)*width*.65,-l*(.044+.052*i),width*.86],[.018,.013,.008],a,facet,'sleeveCamo').rotation.z=i*.54;
    }else if(v==='stripe'||v==='ten'){
      ell(v==='stripe'?0x214878:0xefe8df,[sign*width*.42,-l*.105,width*.95],[.016,.021,.007],a,facet,'sleevePatch');
    }
    const elbow=group([0,-l*.54,0],a);
    segment(spec.skin,[0,-l*.24,0],[0,-l*.53,0],width*.80,width*.80,a);
    segment(spec.skin,[0,0,0],[0,-l*.356,0],width*.78,width*.65,elbow);
    ell(spec.skin,[0,-l*.405,.005],[width*.56,l*.087,width*.43],elbow,small,'hand');
    for(let i=0;i<4;i++)ell(spec.skin,[(i-1.5)*width*.244,-l*.474+Math.abs(i-1)*.003,.006],[width*.147,l*.049,width*.174],elbow,small,'finger');
    const thumb=ell(spec.skin,[-sign*width*.49,-l*.394,.022],[width*.203,l*.050,width*.25],elbow,small,'thumb');
    thumb.rotation.z=sign*.49;
    if(v==='cobalt'&&sign===-1){
      // Reference's hand lifted toward the mouth, with the lowered arm
      // neutralizing as the user moves. Palm is biased toward the center line.
      const down=new T.Vector3(0,-1,0);
      const upperAim=new T.Vector3(.16,.035,.18).normalize();
      a.quaternion.setFromUnitVectors(down,upperAim);
      const elbowWorld=a.position.clone().addScaledVector(upperAim,l*.54);
      const handAim=new T.Vector3(.005,hy-h*.35,h*1.29).sub(elbowWorld).normalize()
        .applyQuaternion(a.quaternion.clone().invert());
      elbow.quaternion.setFromUnitVectors(down,handAim);
    } else {
      elbow.rotation.x=(v==='camo'||v==='stripe')?-.36:-.12;
      elbow.rotation.z=sign*(chibi?.10:.07);
    }
    arms.push(a);
    a.userData.elbow=elbow;
  }
  const armBase=arms.map(p=>p.rotation.x);
  const armRoll=arms.map(p=>p.rotation.z);
  const armYaw=arms.map(p=>p.rotation.y);
  const elbowBase=arms.map(p=>[p.userData.elbow.rotation.x,p.userData.elbow.rotation.y,p.userData.elbow.rotation.z]);

  for(const sign of [-1,1]){
    const hip=group([sign*spec.stance*.67,ins,0]);
    const spread=spec.stance*(v==='ten'?1.46:v==='camo'?1.70:1.00);
    const splay=sign*(spread-spec.stance*.67);
    const kneeY=ins*(chibi?.46:.51), cuffY=spec.shorts;
    let femurX=splay*.74, femurZ=v==='camo'?sign*.056:v==='stripe'?sign*.027:0;
    const shinLength=kneeY-.072;
    const legW=(chibi?.069:v==='red'?.091:v==='stripe'?.087:.078), legD=legW*.92;
    const pants=loft(spec.short,[
      [-cuffY,legW*1.14,legD*1.12,legD,0],
      [-cuffY+.021,legW*1.17,legD*1.15,legD*1.06,0],
      [-cuffY*.65,legW*1.28,legD*1.29,legD*1.15,0],
      [-cuffY*.22,legW*1.38,legD*1.32,legD*1.24,0],
      [.018,legW*1.24,legD*1.32,legD*1.18,0],
    ],hip,20,'shortsLeg',.0035);
    pants.position.x=femurX*.420;
    pants.rotation.z=-sign*.075;
    const trimColor=v==='camo'?0xe95471:v==='green'?0x59c2d3:v==='cobalt'?0xe25073:v==='red'?0x2e2628:v==='stripe'?0x5192db:0x35415c;
    const shortsHem=loft(trimColor,[
      [-cuffY-.002,legW*1.15,legD*1.12,legD,0],
      [-cuffY+.014,legW*1.17,legD*1.16,legD*.99,0]
    ],hip,18,'shortsHem',.002);
    shortsHem.position.x=pants.position.x;
    shortsHem.rotation.z=pants.rotation.z;
    segment(spec.skin,[femurX*.59,-cuffY+.05,0],[femurX,-(ins-kneeY),femurZ],legW*.89,legD*.94,hip);
    const kn=group([femurX,-(ins-kneeY),femurZ],hip);
    ell(spec.skin,[0,0,.005],[legW*.82,legW*.70,legD*.82],kn,orb,'knee');
    const sockBase=-shinLength+.023;
    loft(spec.sock,[
      [sockBase,.040,.051,.043], [sockBase+.042,.056,.054,.060],
      [-shinLength*.62,.064,.056,.061],[-shinLength*.39,.072,.069,.077],
      [-shinLength*.26,.071,.071,.071],[-.026,.062,.064,.071],
    ],kn,18,'sportSock',.001);
    const bands=v==='cobalt'?[0x357cc0,0x2b6bb4]:v==='camo'?[0xf15879,0x9f689e]:v==='green'?[0x5774ab,0xc7dfdd]:v==='ten'?[0xcf4671]:v==='stripe'?[0xd7ddd9]:[0x53414c];
    bands.forEach((c,i)=>{
      const yy=-.055-i*.028;
      loft(c,[[yy-.011,.0636+i*.002,.067,.072],[yy+.005,.0634+i*.002,.067,.072]],kn,16,'sockBand');
    });
    const bootY=-kneeY+.044, bootZ=.047;
    const br=tall?v==='ten'||v==='camo'?.061:.071:.064;
    ell(spec.boot,[0,bootY+.015,bootZ+.028],[br,.044,.117],kn,orb,'bootUpper');
    ell(v==='stripe'?0x1e3048:0xddd6cc,[0,bootY-.020,bootZ+.027],[br*1.025,.018,.113],kn,orb,'bootSole');
    for(let i=0;i<4;i++){
      ell(v==='stripe'?0x425079:0xf6e4de,[(i%2-.5)*.011,bootY+.051,bootZ+.022+i*.014],[br*.52-i*.007,.006,.006],kn,small,'bootLace');
    }
    if(num&&(sign>0||v==='camo'))digits(num,v==='red'?0xe5b071:0xeee5dc,[pants.position.x,-cuffY*.71,legD*1.28+.006],1,.63,hip);
    knees.push(kn);legs.push(hip);
  }

  let ball=null;
  if(chibi||v==='ten'||v==='camo'||v==='stripe'){
    const size=chibi?.145:.123;
    const palette=v==='camo'?[0x2e2a39,0xc62861]:v==='ten'?[0xf589b6,0x9edcd7]:v==='stripe'?[0xbdcf52,0x9175a2]:[0x546c72,0xe6be74];
    ball=group([chibi?-.208:v==='ten'?-.205:v==='camo'?-.260:.252,size,.144]);
    ell(0xf0eadd,[0,0,0],[size,size,size],ball,orb,'football');
    // Axial markings follow real normals on a sphere, rather than floating
    // decoration or a flat icon.
    for(const [i,dir] of [[0,[0,0,1]],[1,[.70,.45,.5]],[2,[-.73,.28,.49]],[3,[.20,-.75,.54]],[4,[.75,-.30,-.48]],[5,[-.60,.66,-.46]],[6,[0,0,-1]],[7,[.1,.95,.02]]]){
      const d0=new T.Vector3(...dir).normalize();
      const patch=ell(palette[i%2],d0.clone().multiplyScalar(size*.964).toArray(),[size*.32,size*.20,size*.069],ball,facet,'ballPanel');
      patch.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d0);
      patch.rotateZ(i*.71);
    }
  }

  model.userData.motion={arms,legs,armBase,strideSign:[-1,1],strideScale:chibi?.66:.84,lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
  model.userData.pose=(stride)=>{
    const {swing,phase}=model.userData.motion;
    const activity=Math.min(1,swing*3.0);
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1;
      const elbow=arms[i].userData.elbow;
      arms[i].rotation.z=armRoll[i]*(1-activity)+sign*.12*activity;
      arms[i].rotation.y=armYaw[i]*(1-activity);
      elbow.rotation.x=elbowBase[i][0]*(1-activity)-.25*activity;
      elbow.rotation.y=elbowBase[i][1]*(1-activity);
      elbow.rotation.z=elbowBase[i][2]*(1-activity)+sign*.10*activity;
      knees[i].rotation.x=.065+Math.max(0,stride*-sign*.65);
    }
    if(chibi){
      // Match the reference's raised boot touching the ball when stopped,
      // but ease into a regular two-foot walking cycle while moving.
      const rest=1-activity;
      knees[0].position.y=-(ins-ins*.46)+.108*rest;
      legs[0].rotation.x-=.24*rest;
      knees[0].rotation.x+=.50*rest;
      if(ball){ball.position.x=-.185-.183*activity;ball.position.z=.156-.075*activity;}
    }
    if(ball&&activity>0)ball.rotation.x=phase*.49;
    if(hairGroup.userData.tail)hairGroup.userData.tail.rotation.z=stride*.39;
  };
  model.userData.pose(0);

  model.userData.release=()=>{model.traverse(o=>{if(o.isInstancedMesh)o.dispose();});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());};
  // Preserve the individual shirt colors and printing without masking eyes,
  // eyewear or facial landmarks with a full projected photograph.
  addAvatarReference(T,model,choice,{face,coat:garment},{coat:hideCoat});
  return model;
}
