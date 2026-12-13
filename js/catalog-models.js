import {createLiveMascot} from './avatars-live-mascots.js?v=design-v2';
import { createDogu } from './dogu-avatar.js?v=rig-20261208';
import {createResidentAvatar} from './avatars-residents.js?v=rig-20261208';
import { addAvatarReference } from './avatar-reference.js?v=avatars-9';
import { createGownAvatar } from './gown-avatar.js?v=avatars-9';
import { createTerrierAvatar } from './avatars-terriers.js?v=avatars-9';
import { createAthleteAvatar } from './avatars-athletes.js?v=avatars-9';
import { createPeopleAvatar } from './avatars-people.js?v=avatars-9';
import { createMascotAvatar } from './avatars-mascots.js?v=avatars-9';
import { createFantasyAvatar } from './avatars-fantasy.js?v=avatars-9';

const dedicated = new Map([
  ['IMG_2958', createGownAvatar],
  ...['12444', '12555'].map(id=>[id,createTerrierAvatar]),
  ...['IMG_3264','IMG_3267','IMG_3898','IMG_3899','IMG_3900','IMG_3901'].map(id=>[id,createAthleteAvatar]),
  ...['IMG_1677','IMG_1861','IMG_1889','IMG_3325','IMG_3326','IMG_3327'].map(id=>[id,createPeopleAvatar]),
  ...['IMG_3269','onigiriya_kanatake_512','IMG_3902'].map(id=>[id,createMascotAvatar]),
  ...['IMG_3328','IMG_7483'].map(id=>[id,createFantasyAvatar])
]);


export function createCatalogModel(T, choice) {
  if(choice.kind==='live-mascot') return createLiveMascot(T,choice);
  if(choice.kind==='resident') return createResidentAvatar(T,choice);
  const builder = dedicated.get(choice.id);
  if (builder) return builder(T, choice);
  if (choice.kind==='dogu') {
    const model=createDogu(T);
    model.userData.catalogId=choice.id;
    return model;
  }
  const root=new T.Group();
  root.name='catalogModel';
  root.userData.catalogId=choice.id;
  const parts={ arms:[], legs:[], strideSign:[] };
  const reference={}, replaceParts={};
  const ref=(key,m)=>{reference[key]=m;return m;};
  function photoOver(key, action) {
    const n=root.children.length;
    action();
    (replaceParts[key] ??= []).push(...root.children.slice(n));
  }
  const mats=new Map();
  const geos={
    orb:new T.SphereGeometry(1,12,9),
    detail:new T.SphereGeometry(1,8,5),
    block:new T.BoxGeometry(2,2,2),
    cone:new T.ConeGeometry(1,2,5),
    tube:new T.CylinderGeometry(1,1,2,12),
    ring:new T.TorusGeometry(1,0.14,5,12),
    poly:new T.IcosahedronGeometry(1,1)
  };
  const extras=[];
  const white=0xfff3e4, black=0x231d24, red=0xee4050;
  const mesh=(p,c,x,y,z,a,b,d,shape='orb')=>{
    if (!choice.config.tailored && shape==='orb' && Math.min(a,b,d)<.047) shape='detail';
    if(!mats.has(c)) mats.set(c,new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.34,roughness:0.88}));
    const m=new T.Mesh(typeof shape==='string'?geos[shape]:shape,mats.get(c));
    m.position.set(x,y,z);m.scale.set(a,b,d);p.add(m);return m;
  };
  const joint=(x,y,z=0)=>{ const p=new T.Group();p.position.set(x,y,z);root.add(p);return p; };
  const cone=(p,c,x,y,z,a,b,d,rz=0,rx=0)=>{const m=mesh(p,c,x,y,z,a,b,d,'cone');m.rotation.set(rx,0,rz);return m;};
  function eyes(p,x,y,z,r=0.035,col=black) {
    for (const sign of [-1,1]) {
      mesh(p,white,x+sign*r*1.7,y,z,r*.85,r*.78,r*.24);
      mesh(p,col,x+sign*r*1.7,y,z+r*.15,r*.53,r*.63,r*.25);
    }
  }
  function tinyLegs(pants, shoes, y=.47, x=.18) {
    for (const s of [-1,1]) {
      const leg=joint(x*s,y);
      mesh(leg,pants,0,-y*.42,0,.098,y*.45,.10);
      mesh(leg,shoes,0,-y+.067,.042,.105,.067,.151);
      parts.legs.push(leg);parts.strideSign.push(-s);
    }
  }
  function digits(value, color) {
    const patterns={0:'abcfed',1:'bc',5:'afgcd'};
    const slots={a:[0,.078,.022,.009],g:[0,0,.022,.009],d:[0,-.078,.022,.009],f:[-.027,.039,.008,.035],b:[.027,.039,.008,.035],e:[-.027,-.039,.008,.035],c:[.027,-.039,.008,.035]};
    [...String(value)].forEach((n,i,a)=>{
      const x=(i-(a.length-1)/2)*.076;
      for (const side of [1,-1]) {
        for (const seg of patterns[n]||'') {
          const [off,y,w,h]=slots[seg];
          mesh(root,color,(x+off)*side,1.22+y,side*.202,w,h,.009,'block');
        }
      }
    });
  }
  function contour(parent,color,rings,depth,z=0) {
    const g=new T.LatheGeometry(rings.map(([radius,y])=>new T.Vector2(radius,y)),24);
    extras.push(g);
    return mesh(parent,color,0,0,z,1,1,depth,g);
  }
  function section(parent,color,from,to,width,depth) {
    const a=new T.Vector3(...from),b=new T.Vector3(...to);
    const center=a.clone().lerp(b,.5);
    const m=mesh(parent,color,center.x,center.y,center.z,width,a.distanceTo(b)*.5+width*.48,depth);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
    return m;
  }
  function tailoredGarment(c, style) {
    if(style==='gown') {
      // Fitted bodice, exposed collarbone and a long skirt with shallow pleats.
      mesh(root,c.skin,0,1.375,.01,.205,.17,.097);
      ref('coat',contour(root,c.shirt,[[0,.895],[.119,.9],[.143,1.10],[.17,1.24],[.189,1.34],[.128,1.39],[0,1.39]],.625,.006));
      const skirt=contour(root,0xefe2ca,[[0,.038],[.27,.038],[.257,.096],[.218,.3],[.205,.59],[.195,.74],[.145,.96],[.142,1.08],[0,1.08]],.72);
      const p=skirt.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        const angle=Math.atan2(z,x);
        const fold=1+(.027+.048*Math.max(0,1-y*1.1))*Math.cos(angle*11)+.023*Math.cos(angle*7);
        p.setXYZ(i,x*fold,y+(y<.10&&Math.hypot(x,z)>.16?.016*Math.sin(angle*6):0),z*fold);
      }
      skirt.geometry.computeVertexNormals();
      for(const side of [-1,1]){
        const strap=mesh(root,0xf2ead9,side*.133,1.402,.079,.036,.09,.026);
        strap.rotation.z=side*.35;
      }
      return;
    }
    const width=style==='green'?.86:style==='striped'?1.08:1.01;
    const shirt=contour(root,c.shirt,[[0,.87],[.183,.889],[.191,1.018],[.222,1.23],[.228,1.375],[.179,1.44],[.09,1.47],[0,1.47]],.71);
    shirt.scale.x=width;
    ref('coat',shirt);
    const collar=mesh(root,style==='green'?0x249e0d:style==='cobalt'?0xc23356:0xf0ece0,0,1.465,.021,.103,.05,.085,'tube');
    collar.rotation.x=.06;
  }
  function tailoredHair(c,style,hy,hd) {
    if(style==='cobalt') {
      for(const [x,y,z,sz] of [[-.15,1.92,.018,.065],[.13,1.95,.009,.067],[.023,2.044,-.027,.083],[-.10,1.98,-.047,.051]]){
        mesh(root,0x201d24,x,y,z,sz,sz*.94,sz*.94,'poly');
      }
      mesh(root,0x51454c,0,hy+hd*.52,.06,hd*.94,.029,hd*.58);
      return;
    }
    if(style==='gown') {
      for(const side of [-1,1]){
        section(root,0x17171e,[side*.101,1.84,.07],[side*.19,1.56,.073],.062,.082);
        section(root,0x1e1b21,[side*.177,1.69,-.02],[side*.174,1.37,.045],.077,.072);
        section(root,0x221e23,[side*.145,1.56,-.075],[side*.188,1.28,-.024],.059,.063);
      }
    }
    mesh(root,c.hair,0,hy+hd*.61,hd*.245,hd*.97,hd*.59,hd*.72);
    const colors=style==='green'?[0x9a38d0,0x7430ac,0x571b84]:[0x252229,0x332d31,0x1b1b20];
    for(let i=0;i<5;i++) {
      const x=(i-2)*hd*.354;
      const end=[x+hd*(style==='striped'?.18:-.10),hy+hd*(.57-(i%3)*.13),hd*.78];
      section(root,colors[i%colors.length],[x*.65,hy+hd*(1.03+(i%2)*.10),hd*.17],end,hd*.20,hd*.20);
    }
  }
  function tailoredLegs(c,style) {
    for(const side of [-1,1]){
      const leg=joint(side*(style==='green'?.112:.125),.855);
      if(style==='green') {
        section(leg,0x29282a,[0,-.055,0],[side*.012,-.37,.025],.106,.106);
        section(leg,0x353438,[side*.012,-.36,.025],[side*.018,-.719,.005],.087,.095);
        mesh(leg,0x403d3e,side*.071,-.272,.053,.038,.103,.059,'poly');
        mesh(leg,0x272629,side*.014,-.451,.075,.075,.047,.029);
      } else {
        section(leg,c.pants,[0,-.045,0],[side*.021,-.294,.005],.112,.105);
        mesh(leg,style==='cobalt'?0xe63258:0xcfdae7,side*.021,-.29,.01,.109,.027,.103,'tube');
        section(leg,c.skin,[side*.021,-.284,.005],[side*.036,-.5,.028],.081,.081);
        section(leg,c.socks,[side*.026,-.46,.014],[side*.039,-.748,.008],.078,.083);
        mesh(leg,style==='cobalt'?0x163db4:0xffffff,side*.026,-.475,.013,.078,.025,.084,'tube');
        if(style==='striped'&&side===1) {
          for(const x of [.001,.056]){
            const ink=0xf5f4e9;
            mesh(leg,ink,x,-.18,.102,.022,.008,.007,'block');
            mesh(leg,ink,x+.016,-.205,.103,.007,.020,.007,'block');
            mesh(leg,ink,x,-.229,.102,.022,.008,.007,'block');
            mesh(leg,ink,x-.016,-.251,.102,.007,.017,.007,'block');
            mesh(leg,ink,x,-.272,.101,.023,.007,.007,'block');
          }
        }
      }
      const sneaker=style==='green'?0xe3e8dd:style==='cobalt'?0x9e2836:0x252d48;
      mesh(leg,sneaker,side*.022,-.774,.063,.101,.066,.165);
      mesh(leg,style==='green'?0xffffff:0xb3b9c2,side*.022,-.823,.078,.102,.027,.161);
      const lace=mesh(leg,style==='green'?0x8ccc36:0xe8e4db,side*.022,-.72,.081,.062,.013,.048);
      lace.rotation.x=-.19;
      parts.legs.push(leg);parts.strideSign.push(-side);
    }
  }
  function tailoredArms(c,style) {
    for(const side of [-1,1]){
      const arm=joint(side*(style==='green'?.173:.216),1.384);
      // Authored elbow bends keep the reference silhouettes in the idle pose.
      const elbow=[side*.071,-.265,.01];
      let hand=[side*.068,-.51,.028];
      if(style==='gown') hand=[-side*.105,-.105,.168];
      if(style==='green') hand=[-side*.057,-.48,.118];
      if(style==='cobalt'&&side<0) hand=[.16,.239,.134];
      const shoulder=[0,-.01,0];
      const cuff=shoulder.map((x,i)=>x+(elbow[i]-x)*(style==='green'?1:.55));
      section(arm,c.shirt,shoulder,cuff,style==='green'?.092:.086,.084);
      if(style==='gown'){
        for(let j=0;j<4;j++)mesh(arm,j%2?0xeadbc3:0xf8eed8,side*.05,-.11-j*.028,.03+Math.cos(j)*.046,.073,.052,.044);
      }
      if(style!=='green'&&style!=='gown')mesh(arm,style==='striped'?0xe7eae4:0xda335a,cuff[0],cuff[1],cuff[2],.082,.027,.076,'tube');
      section(arm,style==='green'?c.shirt:c.skin,cuff,elbow,.063,.069);
      section(arm,style==='green'?c.shirt:c.skin,elbow,hand,.052,.063);
      mesh(arm,c.skin,...hand,.049,.071,.041);
      parts.arms.push(arm);
    }
  }
  function finishPerson(c,hy,hd) {
    const id=choice.id;
    const paint=(color,x,y,z,w,h,d,shape='orb')=>mesh(root,color,x,y,z,w,h,d,shape);
    const coat=(color,points,depth)=>contour(root,color,points,depth);
    if(id==='IMG_1861'||id==='IMG_1889') {
      const anime=id==='IMG_1861';
      const silk=anime?0xc8b0db:0xc1b9bd;
      const trim=anime?0xf292bf:0xc7b8bc;
      for(const side of [-1,1]){
        // Curled hair falls past the shoulders, with the anime version fuller.
        section(root,silk,[side*hd*.94,1.72,-.025],[side*(anime?.355:.24),1.25,-.095],anime?.096:.065,.080);
        section(root,anime?0x9180a8:0x8e8791,[side*(anime?.357:.24),1.28,-.10],[side*(anime?.40:.255),anime?.97:1.17,-.018],anime?.087:.053,.067);
        if(anime){
          section(root,trim,[side*.34,1.24,-.046],[side*.427,1.02,-.025],.024,.032);
          paint(0xf5cfdd,side*.125,1.36,.143,.071,.035,.035,'poly');
          const bow=paint(0xd9b0e4,side*.054,1.411,.165,.051,.034,.015);
          bow.rotation.z=side*.49;
        } else {
          const arm=parts.arms[side===-1?0:1];
          mesh(arm,0x343038,0,-.267,.025,.081,.049,.073,'tube');
          if(side<0) {
            arm.rotation.z=-.78;
            arm.rotation.x=-.93;
          }
        }
      }
      if(anime)paint(0xf3d999,0,1.39,.188,.030,.034,.025,'poly');
      for(let n=0;n<16;n++) {
        const a=n*Math.PI/8;
        paint(trim,.343*Math.cos(a),.623,.25*Math.sin(a),.037,.039,.025);
        if(anime) paint(white,.341*Math.cos(a+.1),.69,.252*Math.sin(a+.1),.019,.019,.018,'block').rotation.z=.785;
      }
    }

    if(id==='IMG_3325'||id==='IMG_3326') {
      const wave=id==='IMG_3326';
      const jacket=wave?0x213553:0x22232f;
      // Separate blazer panels, seams and cuffs keep the two suits distinct at room scale.
      for(const side of [-1,1]){
        const panel=paint(jacket,side*.117,1.064,.081,.111,.209,.101,'poly');
        panel.rotation.z=side*(wave?.05:.13);
        const hem=paint(jacket,side*.145,.957,.006,.092,.094,.124,'poly');
        hem.rotation.z=side*.16;
        const arm=parts.arms[side===-1?0:1];
        mesh(arm,white,0,-.343,.013,.064,.049,.064,'tube');
        if(wave){
          const leg=parts.legs[side===-1?0:1];
          mesh(leg,0x304969,0,-.49,0,.09,.254,.106,'poly');
        }
      }
      for(const y of [.978,1.041,1.105])paint(wave?0xc4c8cd:0x655958,0,y,.183,.012,.012,.012,'poly');
      paint(0x2f3144,.084,1.243,.164,.035,.014,.012,'block');
      if(wave) {
        for(let i=0;i<3;i++){
          const hand=parts.arms[0];
          mesh(hand,c.skin,.013+i*.02,-.453,.02,.012,.045,.015);
        }
      }
    }

    if(id==='IMG_3267'||id==='IMG_3327'||id==='IMG_3898'||id==='IMG_3899'||id==='IMG_3900'){
      const female=id==='IMG_3899'||id==='IMG_3900';
      const anime=id==='IMG_3327'||id==='IMG_3898';
      const trim=id==='IMG_3267'?0xe7bd50:id==='IMG_3327'?0x252434:id==='IMG_3898'?0x4ce0db:id==='IMG_3899'?0xeb3659:0x68bbf1;
      mesh(root,trim,0,1.461,.027,anime?.105:.091,.026,.089,'tube');
      for(const side of [-1,1]){
        const arm=parts.arms[side===-1?0:1];
        mesh(arm,c.shirt,0,-.093,0,.096,.125,.093,'poly');
        mesh(arm,trim,0,-.195,0,.084,.022,.084,'tube');
        if(female){arm.rotation.z=side*(id==='IMG_3900'?.43:.32);arm.rotation.x=side*.12;}
        const leg=parts.legs[side===-1?0:1];
        mesh(leg,trim,0,-.263,.012,.113,.020,.115,'tube');
        if(id==='IMG_3900'||id==='IMG_3898') for(const y of [-.55,-.65])mesh(leg,trim,0,y,.011,.091,.022,.091,'tube');
        if(id==='IMG_3267')mesh(leg,0x624630,0,-.82,.058,.106,.039,.147,'poly');
      }
      if(id==='IMG_3267'){
        for(const side of [-1,1]) {
          const pip=paint(0xcea951,side*.139,1.369,.105,.033,.085,.018,'block');
          pip.rotation.z=-side*.48;
        }
        mesh(root,0x392925,0,1.593,.097,.082,.073,.062,'poly');
      } else if(id==='IMG_3327') {
        mesh(root,0x3b3033,0,hy+hd*.63,-.018,hd*.99,hd*.56,hd*.91);
        for(let n=0;n<5;n++){
          const x=(n-2)*hd*.39;
          section(root,n%3?0xc6a75e:0x826743,[x*.81,hy+hd*.90,hd*.12],[x+.021,hy+hd*(n%2?.19:.43),hd*.69],hd*.19,hd*.19);
        }
      } else if(id==='IMG_3898') {
        for(const side of [-1,1]){
          cone(root,0x66b949,side*.192,1.937,-.013,.075,.128,.082,-side*.33);
          cone(root,0xb8d679,side*.205,1.939,.042,.033,.084,.035,-side*.32);
        }
        paint(0xec9c54,0,hy+hd*.55,.176,.103,.035,.057,'poly');
      } else if(id==='IMG_3899'){
        const pony=root.children.find(o=>Math.abs(o.position.x-.15)<.001&&Math.abs(o.position.y-1.67)<.001);
        if(pony){pony.scale.y*=1.25;pony.rotation.z=.93;pony.position.x=.235;}
        paint(0xf7f0ed,.104,1.373,.145,.035,.025,.016,'block');
        paint(0xb72b47,.104,1.373,.163,.012,.011,.007);
        section(root,0xe74156,[.025,1.362,.145],[.025,.997,.166],.010,.015);
      } else if(id==='IMG_3900'){
        section(root,0xe9d985,[-.118,hy+hd*.64,.074],[.122,hy+hd*.61,.071],.018,.027);
        const tail=section(root,0x47342f,[.12,1.73,-.08],[.26,1.46,-.157],.072,.083);
        tail.rotation.z+=.3;
      }
    }
  }
  function person(c) {
    const style=c.tailored;
    const hd=c.cute ? .246 : style==='gown' ? .159 : style==='green' ? .159 : style==='striped' ? .168 : .177;
    const hy=c.cute ? 1.70 : 1.727;
    const sport=c.style==='sport', skirt=c.style==='panda'||c.style==='dress';
    if(style) tailoredGarment(c,style);
    else ref('coat',mesh(root,c.shirt,0,1.18,0,.235,.31,.173));
    if(style!=='gown') mesh(root,c.pants,0,.89,0,style==='green'?.169:.212,.141,.147);
    mesh(root,c.skin,0,1.51,0,.083,.105,.082,'tube');
    mesh(root,c.skin,0,hy,.027,hd,hd*1.15,hd*.80);
    mesh(root,c.hair,0,hy+hd*.29,-.021,hd*1.035,hd*(c.buzz ? .66 : .90),hd*.88);
    // Keep the front of the face uncovered while preserving the hair silhouette.
    ref('face',mesh(root,c.skin,0,hy-.033,hd*.37,hd*.83,hd*.86,hd*.65));
    if (style) tailoredHair(c,style,hy,hd);
    else if (!c.buzz) {
      const fringe=mesh(root,c.hair,hd*.16,hy+hd*.73,hd*.51,hd*.89,hd*.36,hd*.43);
      fringe.rotation.z=-.21;
    }
    // Keep facial landmarks as real geometry even after the artwork loads.
    // Place them just outside the face surface so they also read at room scale.
    const feature=(name,color,x,y,z,w,h,d)=>{
      const part=mesh(root,color,x,y,z,w,h,d);
      part.name=name;
      return part;
    };
    const eyeY=hy+hd*.09;
    const eyeSpacing=hd*(c.cute ? .38 : .34);
    const eyeW=hd*(c.cute ? .23 : .19);
    if(!c.glasses) {
      for(const side of [-1,1]){
        const x=side*eyeSpacing;
        const iris=c.twin?0x3d5e36:black;
        feature('faceEyeWhite',c.cute?white:0xe8d7c8,x,eyeY,hd*1.005,eyeW,hd*.102,hd*.064);
        feature('facePupil',iris,x,eyeY,hd*1.063,eyeW*.60,hd*.117,hd*.031);
        const brow=feature('faceBrow',c.hair,x,eyeY+hd*.183,hd*.994,eyeW,hd*.038,hd*.041);
        brow.rotation.z=-side*.08;
      }
    }
    feature('faceNose',c.skin,0,hy-hd*.26,hd*1.017,hd*.12,hd*.137,hd*.13);
    feature('faceMouth',c.skin < 0xa06050 ? 0x321b22 : 0x774349,0,hy-hd*.55,hd*.997,hd*.213,hd*.048,hd*.043);
    for(const s of [-1,1]){
      mesh(root,c.skin,s*hd*.96,hy-.016,0,.033,.057,.034);
      if (c.long||c.style==='panda'||(c.style==='dress'&&!style)) {
        const t=mesh(root,c.hair,s*hd*.83,1.47,-.055,.096,.32,.105);
        t.rotation.z = s*.19;
      }
      if (c.twin) mesh(root,c.hair,s*.19,1.86,-.03,.115,.135,.106);
      if (c.glasses) {
        const lens=mesh(root,black,s*hd*.34,eyeY,hd*1.04,.064,.032,.023,'block');
        lens.name='facePupil';
        mesh(root,0xa6b7c3,s*hd*.34+.012,eyeY+.006,hd*1.18,.032,.015,.004,'block');
      }
    }
    if(c.pony) {
      const tail=mesh(root,c.hair,.15,1.67,-.22,.103,.29,.097);
      tail.rotation.z=.55;
    }
    const markStart=root.children.length;
    if (c.style==='hoodie') {
      mesh(root,c.shirt,0,1.41,-.101,.182,.145,.112);
      mesh(root,0xadcf22,0,1.09,.159,.125,.07,.018);
      for(let i=0;i<5;i++)mesh(root,0xc5d530,Math.sin(i*3)*.14,1.13+i*.041,.16,.035,.03,.012,'poly');
    } else if (c.style==='panda') {
      mesh(root,c.shirt,0,1.85,-.069,.254,.169,.223);
      for(const s of [-1,1]){
        mesh(root,black,s*.185,1.984,-.04,.072,.075,.062);
        mesh(root,black,s*.065,1.924,.122,.024,.034,.018);
      }
      mesh(root,black,0,1.17,.163,.065,.05,.026);
      mesh(root,white,0,1.17,.18,.033,.029,.023);
    } else if(c.style==='suit') {
      mesh(root,white,0,1.282,.17,.083,.166,.014,'block');
      mesh(root,c.accent,0,1.27,.195,.027,.119,.015,'block');
      for(const s of [-1,1]){
        const lapel=mesh(root,c.pants,s*.105,1.292,.165,.036,.13,.025,'block');
        lapel.rotation.z=s*.25;
      }
    } else if(sport) {
      for(const sign of [-1,1]) {
        if(c.pattern==='stripes')for(const x of [-.12,0,.12])mesh(root,c.accent,x,1.19,sign*.155,.029,.216,.019,'block');
        if(c.pattern==='bands')for(const y of [1.11,1.21,1.31])mesh(root,c.accent,0,y,sign*.161,.172,.019,.018,'block').rotation.z=.17;
        if(c.pattern==='fleck')for(let i=0;i<7;i++)mesh(root,c.accent,Math.sin(i*3.3)*.16,1.02+i*.051,sign*.158,.041,.019,.015,'block').rotation.z=(i%3-1)*.48;
      }
      if(c.number) digits(c.number,c.style==='sport'&&c.accent===0xec4866?white:c.accent);
    }
    replaceParts.coat=root.children.slice(markStart).filter(m=>m.position.z>=.13 && m.position.y<=1.50);
    if(style){
      if(style==='gown') tinyLegs(c.pants,c.shoes,.74,.092);
      else tailoredLegs(c,style);
      tailoredArms(c,style);
    } else tinyLegs(c.pants,c.shoes,.86,.118);
    for(const leg of parts.legs){
      if(sport&&!style){
        mesh(leg,c.skin,0,-.37,0,.092,.15,.104);
        mesh(leg,c.socks,0,-.62,0,.089,.15,.1,'tube');
        mesh(leg,c.pants,0,-.166,0,.108,.192,.116,'block');
      }
    }
    if(skirt&&!style) {
      const length=c.style === 'dress' ? .48 : .21;
      const gown=new T.CylinderGeometry(.21,.37,length*2,14,1);
      extras.push(gown);
      mesh(root,c.style==='dress'?c.shirt:c.pants,0,1.02-length,0,1,1,.72,gown);
      if(c.style==='panda') {
        for(let i=0;i<12;i++){const angle=i*Math.PI/6;mesh(root,white,Math.cos(angle)*.347,.64,Math.sin(angle)*.256,.024,.024,.018);}
      }
    }
    if(!style) for(const s of [-1,1]){
      const arm=joint(s*.219,1.39);
      arm.rotation.z=s*(c.pose==='open'?1.31:c.pose==='wave'&&s<0?2.05:c.style === 'dress' ? .29 : .16);
      mesh(arm,c.shirt,0,-.14,0,.087,.182,.092);
      mesh(arm,c.style==='suit'||c.style==='panda'||c.style==='hoodie'?c.shirt:c.skin,0,-.29,.01,.068,.107,.074);
      mesh(arm,c.skin,0,-.397,.019,.064,.089,.068);
      if(sport) mesh(arm,c.accent,0,-.225,.019,.076,.036,.079,'tube');
      parts.arms.push(arm);
    }
    finishPerson(c,hy,hd);
    if(c.ball) {
      // Ball is attached to the character's side and cannot collide with the venue.
      const ball=joint(.34,.19,.22);
      mesh(ball,white,0,0,0,.177,.177,.177,'poly');
      const ink=choice.id==='IMG_3899'?0xf28cad:choice.id==='IMG_3900'?0x87acc1:0x3d5662;
      for(const [x,y,z] of [[0,.145,.085],[.1,.02,.12],[-.09,-.03,.13],[0,0,-.153]])mesh(ball,ink,x,y,z,.043,.044,.033,'poly');
    }
  }
  function terrier(c){
    const {fur,back,chibi}=c;
    mesh(root,back,0,.75,-.14,c.chibi ? .32 : .255,.24,c.chibi ? .40 : .49,'poly');
    ref('coat',mesh(root,fur,0,.79,.145,.26,.29,.22,'poly'));
    const scale=chibi?1.13:1;
    ref('face',mesh(root,fur,0,1.14,.27,.31*scale,.31*scale,.29,'poly'));
    mesh(root,0xa97138,0,1.018,.50,.204,.139,.108,'poly');
    mesh(root,black,0,1.065,.603,.078,.051,.042,'poly');
    for(const s of [-1,1]){
      cone(root,fur,s*.24,1.43,.18,.123,.235,.12,-s*.34);
      cone(root,0x69462e,s*.244,1.44,.242,.077,.157,.071,-s*.34);
      mesh(root,black,s*.115,1.19,.525,.053,.052,.043);
      cone(root,0xaa7846,s*.189,1.245,.456,.085,.16,.094,s*.41,2.63);
      cone(root,0x7c5631,s*.152,1.006,.56,.094,.12,.065,s*.28,2.85);
      for(const z of [-.37,.19]){
        const leg=joint(s*.193,.66,z);
        mesh(leg,fur,0,-.26,0,.09,.34,.102,'poly');
        mesh(leg,fur,0,-.585,.05,.108,.075,.134,'poly');
        parts.legs.push(leg);parts.strideSign.push(s*Math.sign(z));
      }
    }
    const tail=mesh(root,fur,0,.94,-.57,.068,.25,.079,'poly');tail.rotation.x=-.52;
    for(const side of [-1,1]){
      cone(root,chibi?0xc39356:0xb38243,side*.104,1.395,.438,.118,.148,.078,side*.38,2.67);
      for(let i=0;i<3;i++)cone(root,i%2?0x9c682e:fur,side*(.134+i*.031),1.027-i*.05,.504-i*.029,.087,.137,.078,side*.46,2.90);
      cone(root,0x705133,side*.244,1.468,.252,.062,.154,.057,-side*.37);
      mesh(root,chibi?0x805332:0xa17448,side*.17,.81,-.215,.12,.14,.254,'poly').rotation.z=side*.17;
    }
    mesh(root,chibi?0xaf793f:0x89592b,0,.974,.529,.123,.075,.075,'poly');
  }
  function rocket(){
    const gold=0xffcb29,deep=0xe9a615;
    mesh(root,0xe24e21,-.16,1.03,-.21,.23,.64,.273);
    cone(root,0xf04620,-.16,1.67,-.21,.225,.23,.228);
    ref('coat',mesh(root,0x32415b,0,.76,.1,.31,.36,.237));
    mesh(root,gold,0,1.35,.09,.45,.42,.38);
    for(const s of [-1,1]){
      mesh(root,deep,s*.178,1.44,.437,.139,.125,.043,'block');
      mesh(root,white,s*.178,1.44,.48,.093,.084,.02,'block');
      mesh(root,black,s*.158,1.44,.505,.045,.074,.012,'block');
      const arm=joint(s*.293,.87,.06);
      mesh(arm,gold,0,-.12,0,.104,.162,.092);
      parts.arms.push(arm);
    }
    mesh(root,black,.015,1.20,.435,.14,.052,.042);
    mesh(root,red,.09,1.174,.466,.049,.038,.02);
    mesh(root,gold,0,.688,.351,.31,.055,.039);
    mesh(root,deep,0,.689,.4,.082,.073,.027,'ring');
    tinyLegs(deep,gold,.44,.145);
    for(const side of [-1,1]){
      const stabilizer=cone(root,0xf46626,-.16+side*.153,.72,-.271,.122,.187,.106,-side*.36,Math.PI);
      stabilizer.scale.z=.094;
      mesh(root,0xffc31e,side*.253,1.46,.25,.058,.064,.164,'block');
    }
    mesh(root,0xffbb26,-.16,1.08,-.428,.225,.095,.065,'block');
    mesh(root,0xf03442,.112,1.17,.472,.052,.027,.02).rotation.z=.26;
  }
  function rice(){
    const outline=new T.Shape();
    outline.moveTo(-.5,.43); outline.quadraticCurveTo(-.61,.57,-.47,.8);
    outline.lineTo(-.12,1.58);outline.quadraticCurveTo(0,1.78,.12,1.58);
    outline.lineTo(.47,.8);outline.quadraticCurveTo(.61,.57,.5,.43);
    outline.quadraticCurveTo(0,.31,-.5,.43);
    const rounded=new T.ExtrudeGeometry(outline,{depth:.33,bevelEnabled:true,bevelThickness:.085,bevelSize:.085,bevelSegments:3,curveSegments:8});
    rounded.translate(0,0,-.165);extras.push(rounded);
    ref('badge',mesh(root,white,0,0,0,1,1,1,rounded));
    mesh(root,0x3b4534,0,.48,-.027,.53,.13,.22,'block');
    photoOver('badge',()=>{
      eyes(root,0,1.14,.262,.055);
      mesh(root,black,0,1.03,.258,.15,.022,.026);
      for (const sign of [-1,1]) mesh(root,red,sign*.049,.86,.254,.067,.072,.025);
      cone(root,red,0,.795,.255,.094,.071,.03,Math.PI);
    });
    for(const side of [-1,1]){
      const arm=joint(side*.5,.79);
      mesh(arm,black,0,-.08,0,.042,.14,.043);
      parts.arms.push(arm);
    }
    tinyLegs(black,black,.42,.21);
    // Nori wraps the lower rear instead of leaving a blank white reverse.
    mesh(root,0x2d342b,0,.505,-.196,.456,.098,.053,'block');
    for(const side of [-1,1]){
      const edge=section(root,0x3d3730,[side*.49,.46,.245],[side*.33,1.01,.249],.022,.018);
      edge.rotation.z+=side*.19;
    }
  }
  function armor(){
    const metal=0x8c1420, gold=0xdbaa57, shadow=0x4d1822, lit=0xabf5ff;
    ref('coat',mesh(root,metal,0,1.19,0,.24,.33,.168,'poly'));
    ref('face',mesh(root,gold,0,1.726,0,.17,.208,.146,'poly'));
    mesh(root,metal,0,1.81,-.067,.171,.139,.135,'poly');
    mesh(root,lit,0,1.29,.181,.07,.068,.023,'poly');
    mesh(root,shadow,0,1.614,.111,.113,.033,.029,'block');
    for (const s of [-1,1]){
      mesh(root,lit,s*.06,1.749,.147,.044,.019,.019,'block');
      const arm=joint(s*.225,1.37);
      mesh(arm,metal,0,-.15,0,.092,.19,.098,'poly');
      mesh(arm,gold,0,-.295,.009,.071,.112,.078,'poly');
      mesh(arm,metal,0,-.407,0,.075,.071,.075,'poly');
      parts.arms.push(arm);
    }
    tinyLegs(metal,shadow,.89,.115);
    for(const l of parts.legs){
      mesh(l,gold,0,-.37,.076,.075,.26,.039,'poly');
      mesh(l,metal,0,-.54,.067,.091,.087,.084,'poly');
    }
    for(const side of [-1,1]){
      const plate=mesh(root,gold,side*.127,1.302,.111,.098,.097,.092,'poly');
      plate.rotation.z=side*.33;
      mesh(root,metal,side*.232,1.353,.017,.101,.104,.115,'poly');
      mesh(root,gold,side*.131,1.653,.061,.049,.094,.079,'poly');
    }
    mesh(root,0xaf8654,0,1.97,-.017,.036,.067,.039,'poly');
  }
  function genie(){
    const pink=0xe390a8,purple=0x663b87,gold=0xd8a635;
    mesh(root,0xefebdd,0,.78,0,.40,.47,.286);
    for(const s of [-1,1])mesh(root,0xc9c7d2,s*.20,.75,.17,.06,.315,.068);
    mesh(root,purple,0,1.22,-.129,.44,.47,.18);
    ref('coat',mesh(root,pink,0,1.25,.012,.34,.31,.206));
    ref('face',mesh(root,pink,0,1.66,.024,.23,.22,.191));
    const loop=mesh(root,pink,.05,1.90,-.014,.047,.152,.045);loop.rotation.z=.50;
    eyes(root,0,1.665,.221,.033);
    mesh(root,0x472633,0,1.555,.208,.067,.024,.036);
    mesh(root,black,0,1.032,.07,.366,.102,.216);
    mesh(root,gold,0,1.034,.302,.111,.078,.032,'block');
    for(const s of [-1,1]){
      const arm=joint(s*.315,1.34);
      mesh(arm,pink,0,-.19,0,.107,.216,.096);
      mesh(arm,gold,0,-.315,0,.11,.075,.103,'tube');
      parts.arms.push(arm);
    }
    tinyLegs(white,gold,.47,.21);
    // Deep trouser folds and a draped purple cape, seen on the original.
    for(let i=0;i<9;i++){
      const x=(i-4)*.065;
      section(root,i%2===0?0xf4efe1:0xd6d0ca,[x,.984,.202],[x*.69,.53,.159],.033,.047);
    }
    for(const side of [-1,1]){
      const cape=section(root,0x714ea1,[side*.205,1.382,-.200],[side*.363,.504,-.255],.121,.057);
      cape.rotation.z+=side*.10;
      mesh(root,0xe4b443,side*.206,.234,.031,.102,.09,.112,'poly');
      section(root,0x27202f,[side*.041,1.063,.338],[side*.012,1.015,.338],.014,.011);
      section(root,0x27202f,[side*.046,1.076,.338],[side*.061,1.001,.338],.012,.011);
    }
  }
  function pixel(){
    const pink=0xe68cad,rose=0xc9538d,green=0x2f6c43,brown=0xa17145;
    ref('face',mesh(root,pink,0,1.47,0,.40,.401,.27,'block'));
    mesh(root,rose,0,1.80,-.02,.32,.085,.267,'block');
    mesh(root,rose,0,1.23,.04,.315,.08,.254,'block');
    ref('coat',mesh(root,brown,0,.86,0,.305,.34,.177,'block'));
    mesh(root,0xf4d9b4,0,.971,.18,.135,.103,.018,'block');
    for(const s of [-1,1]){
      photoOver('face',()=>{
        mesh(root,green,s*.194,1.50,.30,.178,.149,.047,'block');
        mesh(root,white,s*.194,1.50,.356,.11,.105,.019,'block');
        mesh(root,black,s*.166,1.50,.379,.055,.098,.019,'block');
      });
      const arm=joint(s*.32,1.07);
      mesh(arm,brown,0,-.14,0,.105,.19,.11,'block');
      parts.arms.push(arm);
    }
    photoOver('face',()=>{
      mesh(root,green,0,1.515,.343,.094,.035,.053,'block');
      mesh(root,black,0,1.285,.309,.093,.034,.026,'block');
    });
    for(const side of [-1,1]){
      const leg=joint(side*.167,.53);
      mesh(leg,brown,0,-.233,-.003,.107,.24,.127,'block');
      mesh(leg,0x7e5131,0,-.463,.052,.107,.064,.176,'block');
      parts.legs.push(leg);parts.strideSign.push(-side);
      mesh(root,0xf6a6c3,side*.324,1.746,.188,.083,.078,.136,'block');
      mesh(root,0xca6692,side*.186,1.86,.031,.125,.063,.211,'block');
      mesh(root,0xd69ba9,side*.249,1.208,.176,.067,.064,.109,'block');
    }
    mesh(root,0xe2bf8e,0,.945,-.183,.129,.097,.014,'block');
  }
  ({person,terrier,rocket,rice,armor,genie,pixel})[choice.kind](choice.config);
  parts.armBase=parts.arms.map(p=>p.rotation.x);
  Object.assign(parts,{lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false});
  root.userData.motion=parts;
  root.userData.release=()=>{Object.values(geos).forEach(g=>g.dispose());extras.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());};
  addAvatarReference(T,root,choice,reference,replaceParts);
  return root;
}
