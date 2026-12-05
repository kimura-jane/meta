// Sculpted from chara/12444.png and chara/12555.png. The standing photo
// shows the near flank; the opposite flank and rear are reconstructed.
export function createTerrierAvatar(T, choice) {
  const compact=choice.id==='12444';
  const root=new T.Group();
  root.name=compact?'terrierCompactModel':'terrierLongModel';
  root.userData.catalogId=choice.id;
  const geos=new Set(),mats=new Set();
  const geo=g=>(geos.add(g),g);
  function material(color,light=.44,rough=.92) {
    const m=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:light,flatShading:true,roughness:rough});
    mats.add(m);return m;
  }
  const ochre=material(compact?0x9c692e:0xa57238);
  const warm=material(compact?0x835326:0x956034);
  const caramel=material(0xb7803a);
  const light=material(0xcb9953);
  const dark=material(0x65401d);
  const chestShade=material(0x705035);
  const saddle=material(compact?0x312e27:0x282c26,.48);
  const saddleEdge=material(0x454334,.43);
  const earInside=material(0x322319,.48);
  const shadow=material(0x1d1b18,.40);
  const nose=material(0x151719,.48,.60);
  const glint=material(0x4d514b,.54,.5);
  const fine=geo(new T.IcosahedronGeometry(1,2));
  const rough=geo(new T.IcosahedronGeometry(1,1));
  const tiny=geo(new T.SphereGeometry(1,8,6));
  function obj(parent,g,m,name=''){
    const o=new T.Mesh(g,m);o.name=name;parent.add(o);return o;
  }
  function oval(parent,m,pos,scale,name='',g=rough){
    const o=obj(parent,g,m,name);o.position.set(...pos);o.scale.set(...scale);return o;
  }
  function link(parent,m,a,b,rx,rz,name=''){
    const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v),len=d.length();
    const o=oval(parent,m,v.addScaledVector(d,.5).toArray(),[rx,len*.60,rz],name);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
  }

  function facetedRing(parent,matsByFace,levels,segments,name){
    const p=[],indices=[],tier=levels.length-1;
    const bins=matsByFace.map(()=>[]);
    levels.forEach(([z,y,w,h])=>{
      for(let j=0;j<segments;j++){
        const t=j*Math.PI*2/segments;
        p.push(Math.sin(t)*w,y+Math.cos(t)*h,z);
      }
    });
    const g=geo(new T.BufferGeometry());
    for(let k=0;k<tier;k++)for(let j=0;j<segments;j++){
      const a=k*segments+j,b=k*segments+(j+1)%segments,c=a+segments,d=b+segments;
      const idx=matsByFace.length===1?0:Math.cos((j+.5)*Math.PI*2/segments)>.12?((j+k*2)%5===0?1:0):((j+k)%4===0?3:2);
      bins[idx].push(a,c,b,b,c,d);
    }
    // Close both ends so rear and profile never show holes.
    for(const k of [0,tier]){
      const [z,y]=levels[k],p0=p.length/3;
      p.push(0,y,z);
      for(let j=0;j<segments;j++){
        const a=k*segments+j,b=k*segments+(j+1)%segments;
        if(k===0)bins[0].push(p0,a,b);else bins[0].push(p0,b,a);
      }
    }
    bins.forEach((bin,index)=>{
      if(bin.length){g.addGroup(indices.length,bin.length,index);indices.push(...bin);}
    });
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(indices);g.computeVertexNormals();
    return obj(parent,g,matsByFace,name);
  }
  const yLeg=compact?.58:.72;
  const bodyY=compact?.73:.885;
  const fore=compact?.18:.20,rear=compact?-.52:-.675;
  const flank=compact?.253:.195;
  // Long dogs have a narrower deep loin; compact dogs' chest and belly round out.
  facetedRing(root,[saddle,saddleEdge,chestShade,warm],[
    [rear-.12,bodyY+.006,flank*.36,.137],[rear-.042,bodyY,flank*.84,.211],
    [rear+.077,bodyY-.018,flank*.95,compact?.257:.213],
    [rear+.22,bodyY-.028,flank*.85,compact?.267:.17],
    [-.055,bodyY-.035,flank*.89,compact?.29:.203],
    [.121,bodyY-.012,flank,compact?.290:.245],
    [.284,bodyY+.024,flank*.79,.207],[.355,bodyY+.024,flank*.48,.144]
  ],16,'blackSaddleAndFlanks');
  oval(root,ochre,[0,bodyY-.034,.245],[flank*.90,.204,.186],'tanChest',fine);
  oval(root,warm,[0,bodyY+.199,.183],[flank*.71,.25,.183],'neckRuff',fine);

  const tail=new T.Group();tail.name='curledTail';tail.position.set(0,bodyY+.124,rear-.011);root.add(tail);
  link(tail,saddle,[0,0,0],[0,.051,-.153],.068,.059);
  link(tail,warm,[0,.035,-.131],[.014,.188,-.27],.046,.047);
  link(tail,ochre,[.013,.167,-.252],[.031,.316,-.237],.026,.03);
  link(tail,dark,[.027,.288,-.242],[.028,.359,-.198],.015,.016);

  const head=new T.Group(); head.name='terrierHead';
  const hy=compact?1.275:1.356;
  head.position.set(0,hy,.31);root.add(head);
  oval(head,ochre,[0,.039,-.045],[compact?.332:.298,compact?.307:.298,.284],'skull',fine);
  oval(head,warm,[0,-.145,.085],[compact?.273:.245,.207,.202],'jaw',fine);

  function shard(parent,m,a,b,w,d,name=''){
    const start=new T.Vector3(...a), end=new T.Vector3(...b);
    const mid=start.clone().lerp(end,.35),t=end.clone().sub(start).normalize();
    const n=new T.Vector3(t.y,-t.x,0).normalize(),o=n.clone().cross(t).normalize();
    const p=[start.clone().addScaledVector(n,w*.67),mid.clone().addScaledVector(n,w).addScaledVector(o,d*.50),end,mid.clone().addScaledVector(n,-w).addScaledVector(o,d*.50),start.clone().addScaledVector(n,-w*.67),mid.clone().addScaledVector(o,-d)];
    const g=geo(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(p.flatMap(v=>v.toArray()),3));
    g.setIndex([0,1,5,1,2,5,2,3,5,3,4,5,4,0,5,0,4,3,0,3,1,1,3,2]);
    g.computeVertexNormals();return obj(parent,g,m,name);
  }

  for(const side of [-1,1]){
    const x=side*(compact?.233:.218);
    // Broad triangular upright ears with a visible wedge thickness in side view.
    const earOuter=shard(head,caramel,[x,.170,-.076],[side*(compact?.429:.420),.507,-.075],.134,.111,'outerEar');
    earOuter.rotation.y=side*.045;
    shard(head,earInside,[x+side*.021,.206,.010],[side*.409,.470,-.019],.102,.033,'innerEar');
    shard(head,dark,[x+side*.016,.207,.043],[side*.382,.441,.007],.064,.019,'earFold');
    // Large shadowed dark eyes, without a cartoon white rim.
    const eyeX=side*(compact?.133:.127);
    oval(head,dark,[eyeX,.018,.216],[.105,.100,.050],'eyeSocket',fine);
    oval(head,shadow,[eyeX,.017,.248],[.074,.083,.036],'dogEye',fine);
    oval(head,nose,[eyeX,.02,.272],[.058,.065,.025],'dogPupil',tiny);
    oval(head,glint,[eyeX-side*.010,.046,.294],[.014,.011,.006],'eyeCatchlight',tiny);
    // Swept angular fringe, including the bearded cheek/muzzle silhouette.
    for(let i=0;i<4;i++) {
      const c=i%2===0?light:caramel;
      shard(head,c,[side*(.035+i*.049),.272-i*.022,.102+i*.012],
        [side*(.117+i*.063),.090-i*.055,.285-i*.038],.074-i*.007,.055,'sweptFringe');
    }
    for(let i=0;i<3;i++){
      const x0=side*(.182+i*.022);
      shard(head,i%2===0?ochre:warm,[x0,-.067+i*.017,.206-i*.015],
        [side*(.272+i*.023),-.237+i*.021,.187-i*.011],.071,.066,'cheekFur');
    }
    oval(head,caramel,[side*.104,-.127,.276],[.133,.116,.091],'muzzleCheek',fine);
    shard(head,warm,[side*.102,-.158,.286],[side*.155,-.260,.235],.068,.052,'muzzleBeard');
  }
  shard(head,light,[0,.336,.159],[0,.104,.277],.066,.045,'centralPart');
  shard(head,caramel,[0,.317,.154],[.086,.201,.213],.072,.061,'crownTexture');
  oval(head,dark,[0,-.175,.316],[.121,.024,.026],'mouthSeam');
  oval(head,nose,[0,-.096,.374],[.078,.054,.051],'blackNose',fine);
  for(const s of [-1,1]) oval(head,shadow,[s*.032,-.104,.413],[.024,.016,.015],'nostril',tiny);

  const legs=[],strideSign=[];
  for(const side of [-1,1]){
    for(const hind of [false,true]){
      const leg=new T.Group();
      leg.name=(hind?'hind':'front')+(side<0?'Left':'Right');
      leg.position.set(side*(compact?.164:.148),yLeg,hind?rear+.065:fore);root.add(leg);
      const knee=hind?[side*.018,-yLeg*.40,-.079]:[side*.018,-yLeg*.46,.024];
      const foot=hind?[side*.043,-yLeg+.068,-.086]:[side*.027,-yLeg+.065,.022];
      oval(leg,hind?saddleEdge:ochre,[0,.032,0],[hind?.126:.113,.170,.128],'muscle',fine);
      link(leg,hind?warm:ochre,[0,.08,0],knee,hind?.095:.089,.101,'topLeg');
      link(leg,warm,knee,foot,compact?.070:.057,.074,'lowerLeg');
      oval(leg,ochre,[foot[0],-yLeg+.049,foot[2]+.018],[compact?.098:.083,.050,.088],'paw',fine);
      for(const dx of [-.041,0,.041])oval(leg,dx===0?caramel:warm,[foot[0]+dx,-yLeg+.034,foot[2]+.075],[.024,.032,.031],'toe');
      legs.push(leg);strideSign.push(side*(hind?-1:1));
    }
  }
  root.userData.motion={arms:[],legs,strideSign,lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false,strideScale:.73};
  root.userData.pose=stride=>{
    tail.rotation.y=stride*.40;
    head.rotation.x=Math.abs(stride)*.078;
  };
  root.userData.release=()=>{geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());};
  return root;
}
