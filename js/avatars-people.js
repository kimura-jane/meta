import { addAvatarReference } from './avatar-reference.js?v=avatars-9';

const W=0xf3eee7,B=0x15141b;
const TAU=2*Math.PI;

// Original silhouettes, not one proportional body with palette swaps. Surface
// colors on the front complement the independently built profile/back meshes.
export function createPeopleAvatar(T,choice){
  const root=new T.Group();root.name='peopleModel';root.userData.catalogId=choice.id;
  const arms=[],legs=[],materials=new Map(),geometries=new Set(),instanced=[],surface={};
  const geo=g=>(geometries.add(g),g);
  const sphere=geo(new T.SphereGeometry(1,12,8));
  const detail=geo(new T.SphereGeometry(1,8,5));
  const box=geo(new T.BoxGeometry(2,2,2));
  const prism=geo(new T.IcosahedronGeometry(1,0));
  function material(color,roughness=.78){
    const key=color+':'+roughness;
    if(!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.39,roughness}));
    return materials.get(key);
  }
  function body(g,col,p=root,name='',roughness){
    const m=new T.Mesh(g,material(col,roughness));m.name=name;p.add(m);return m;
  }
  function bead(p,col,xyz,dim,name='',shape='small'){
    const m=body(shape==='round'?sphere:shape==='box'?box:shape==='prism'?prism:detail,col,p,name);
    m.position.set(...xyz);m.scale.set(...dim);return m;
  }
  function fixed(col,xyz,dim,name='',shape){return bead(root,col,xyz,dim,name,shape);}
  function pivot(xyz){const p=new T.Group();p.position.set(...xyz);root.add(p);return p;}
  function rings(p,col,rows,n=28,name='',ripple=0){
    const pos=[],ind=[];
    for(let i=0;i<rows.length;i++){
      const [y,w,f,b=f,d=0]=rows[i];
      for(let j=0;j<=n;j++){
        const a=j*TAU/n,c=Math.cos(a), r=Math.sin(a*13+i*.21)*ripple;
        pos.push(Math.sin(a)*(w+r),y, c*((c>=0?f:b)+r*.52)+d);
      }
    }
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const a=i*(n+1)+j,b=a+1,c=a+n+1,d=c+1;ind.push(a,b,c,b,d,c);
    }
    const g=geo(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ind);g.computeVertexNormals();
    const normals=g.attributes.normal;
    for(let i=0;i<rows.length;i++){
      const a=i*(n+1),b=a+n;
      const v=new T.Vector3(normals.getX(a)+normals.getX(b),normals.getY(a)+normals.getY(b),normals.getZ(a)+normals.getZ(b)).normalize();
      normals.setXYZ(a,v.x,v.y,v.z);normals.setXYZ(b,v.x,v.y,v.z);
    }
    return body(g,col,p,name);
  }
  function link(p,col,a,b,w,d,name=''){
    const from=new T.Vector3(...a), to=new T.Vector3(...b), dir=to.clone().sub(from);
    const m=bead(p,col,from.clone().lerp(to,.5).toArray(),[w,dir.length()*.62,d],name,'round');
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;
  }
  function curve(p,col,points,w,d=w,steps=14,name='',taper=true){
    const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),n=6,pos=[],tri=[];
    for(let i=0;i<=steps;i++){
      const u=i/steps, c=path.getPoint(u), t=path.getTangent(u).normalize();
      const h=new T.Vector3(-t.y,t.x,0);
      if(h.lengthSq()<.00001)h.set(1,0,0);
      h.normalize();const e=h.clone().cross(t).normalize();
      const f=taper ? Math.max(.11,Math.sin(Math.PI*(u*.93+.035))**.65) : 1;
      for(let j=0;j<=n;j++){
        const a=j*TAU/n;
        pos.push(...c.clone().addScaledVector(h,Math.sin(a)*w*f).addScaledVector(e,Math.cos(a)*d*f).toArray());
      }
    }
    for(let i=0;i<steps;i++)for(let j=0;j<n;j++){
      const a=i*(n+1)+j,b=a+1,c=a+n+1,d=c+1;tri.push(a,b,c,b,d,c);
    }
    const g=geo(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(tri);g.computeVertexNormals();
    return body(g,col,p,name);
  }
  function head(c){
    const {y,x,h,d,skin,hair,eye,style='live'}=c, doll=style==='anime'||style==='sprite', suit=style==='suit';
    const ey=y+h*.08, ex=x*(doll ? .445:.435);
    const levels=[[-1,.08,.46,.55],[-.84,.53,.76,.63],[-.60,.76,.87,.77],[-.27,.95,.91,.93],[.04,1,.864,1],[.26,.96,.85,.99],[.54,.89,.84,.85],[.81,.64,.68,.67],[1,.035,.045,.09]];
    surface.face=rings(root,skin,levels.map(([z,a,f,b])=>[y+z*h,a*x,f*d,b*d]),32,'sculptedHead');
    if(hair!=null)fixed(hair,[0,y+h*.63,-d*.15],[x*1.025,h*.57,d*1.03],'scalp','round');
    for(const s of [-1,1]){
      fixed(skin,[s*x*.936,y-h*.05,-d*.04],[x*.21,h*.22,d*.23],'ear','round');
      const size=x*(style==='sprite' ? .31:style==='anime' ? .305:style==='toon' ? .26:.22);
      if(suit){
        const black=0x171517;
        fixed(black,[s*ex,ey,d*1.02],[size*1.37,h*.185,d*.061],'spectacleFrame','box');
        fixed(0x6b6263,[s*ex,ey,d*1.079],[size*1.17,h*.133,d*.028],'clearLens','box');
        const shine=fixed(0x938d82,[s*ex-.005,ey+.008,d*1.105],[size*.38,.004,.0015],'lensGlint','box');shine.rotation.z=.35;
        curve(root,black,[[s*ex*1.46,ey,d*.98],[s*x*.96,ey+.012,d*.66],[s*x*.965,y-h*.015,0]],.006,.006,7,'templeBar',false);
      }
      fixed(0xf3e5d9,[s*ex,ey,d*(suit?1.112:.923)],[size,h*(doll ? .135:.096),d*.071],'eyeWhite');
      fixed(eye??0x493328,[s*ex,ey,d*(suit?1.149:.98)],[size*(doll ? .61:.50),h*(doll ? .132:.105),d*.055],'iris');
      fixed(0x191421,[s*ex,ey,d*(suit?1.188:1.009)],[size*.30,h*.076,d*.038],'pupil');
      if(doll||style==='toon')fixed(W,[s*ex-.008,ey+.008,d*1.039],[size*.22,.006,.003],'eyeCatchlight');
      const brow=curve(root,hair??0x422d37,[[s*(ex-size*.88),ey+h*.23,d*.88],[s*ex,ey+h*.267,d*.95],[s*(ex+size*.92),ey+h*.23,d*.90]],.0054,.004,8,'brow',true);
      if(style==='anime')fixed(0xea9cb0,[s*x*.68,y-h*.235,d*.831],[x*.20,h*.075,d*.041],'pinkCheeks');
    }
    if(suit)fixed(0x171517,[0,ey,d*1.029],[ex*.40,.008,.009],'glassesBridge','box');
    link(root,skin,[0,y+h*.037,d*.89],[0,y-h*.285,d*1.059],x*.115,d*.164,'noseBridge');
    fixed(skin,[0,y-h*.30,d*1.085],[x*.147,h*.087,d*.16],'noseTip');
    const my=y-h*(style==='anime' ? .53:.53), mw=x*(style==='toon' ? .43:style==='suit' ? .44:.32);
    if(style==='toon'||suit){
      curve(root,0x7e4c4e,[[-mw,my+.012,d*.881],[0,my-.008,d*.959],[mw,my+.012,d*.881]],.009,.007,10,'smile',true);
      curve(root,0xf4e8df,[[-mw*.75,my+.011,d*.958],[0,my+.001,d*1.014],[mw*.75,my+.011,d*.958]],.007,.0057,10,'teeth',true);
    }else if(style==='anime'){
      fixed(0x86535c,[0,my,d*.94],[mw*.70,.018,.006],'openSmile');
      fixed(0xe894a5,[0,my-.008,d*.946],[mw*.45,.007,.005],'tongue');
    }else curve(root,0x89545a,[[-mw,my,d*.875],[0,my+.002,d*.978],[mw,my,d*.875]],.006,.006,9,'lips',true);
    return ey;
  }
  function dressedShoe(g,col,sole,x,y,z,w,l,lace=0){
    const m=bead(g,col,[x,y,z],[w,.047,l],'shoe','round');
    bead(g,sole,[x,y-.033,z+.003],[w*1.01,.017,l*.99],'outerSole');
    if(lace)for(let i=0;i<3;i++){
      const q=bead(g,lace,[x,y+.031-i*.003,z+.012+i*.017],[w*.57,.004,.005],'lace');
      q.rotation.y=(i%2 ? .25:-.26);
    }
    return m;
  }
  function limbs(p,seg,colors,widths){
    for(let i=0;i<seg.length-1;i++)link(p,colors[i],seg[i],seg[i+1],widths[i],widths[i]*.78);
  }
  function hand(p,skin,xyz,spread=false,flip=1){
    const [x,y,z]=xyz;
    bead(p,skin,xyz,[.043,.055,.027],'hand','round');
    if(spread){
      for(let i=0;i<4;i++){
        const dx=(i-1.5)*.023;
        link(p,skin,[x+dx*.79,y+.022,z+.009],[x+dx*1.54,y+.088-Math.abs(i-1.4)*.012,z+.010],.010,.010,'raisedFinger');
      }
      link(p,skin,[x+.028*flip,y-.004,z+.007],[x+.065*flip,y+.034,z+.014],.014,.012,'raisedThumb');
    }else bead(p,skin,[x-.026*flip,y-.013,z+.017],[.019,.033,.019],'thumb');
  }
  function panda(p,x,y,z,s,angle=0,bow=false){
    const g=new T.Group();g.position.set(x,y,z);g.rotation.z=angle;g.scale.setScalar(s);p.add(g);
    bead(g,0xf3eee7,[0,0,0],[.106,.091,.065],'panda head');
    for(const sign of [-1,1]){
      bead(g,B,[sign*.075,.062,0],[.037,.041,.041],'panda ear');
      bead(g,0x211d25,[sign*.044,.01,.052],[.030,.033,.025],'panda eye patch').rotation.z=sign*.31;
      bead(g,W,[sign*.042,.017,.073],[.010,.012,.006],'panda eye spot');
      bead(g,B,[sign*.041,.017,.079],[.005,.007,.004],'panda eye');
    }
    bead(g,B,[0,-.026,.066],[.020,.012,.009],'panda nose');
    if(bow)for(const s of [-1,1])bead(g,0xe7c35c,[s*.027,.095,.037],[.025,.017,.009],'panda ribbon').rotation.z=s*.35;
    return g;
  }
  function accentNumber5(p,y,z,size,back=false){
    // Faceted jersey numeral, independent of successful reference loading.
    const c=0xfff8e7,f=back?-1:1;
    for(const [a,b,w,h] of [[0,.044,.035,.008],[-.03,.022,.006,.020],[-.002,0,.027,.007],[.027,-.020,.007,.020],[-.004,-.042,.029,.008]]){
      bead(p,c,[a*size*f,y+b*size,z],[w*size,h*size,.003],'jersey 5','box');
    }
  }

  function lime(){
    const skin=0xf0c6a2,top=0x64bf16,ink=0x272625,y=1.735,h=.158,x=.112,d=.108;
    const shirt=rings(root,top,[[.818,.124,.100,.101],[.853,.158,.124,.126],[.896,.163,.128,.132],[.994,.164,.126,.111],[1.15,.155,.119,.112],[1.31,.174,.105,.102],[1.416,.153,.078,.086],[1.47,.089,.059,.078],[1.487,.025,.041,.038]],32,'gathered neon hoodie');
    surface.coat=shirt;
    fixed(0x46a420,[0,1.445,-.071],[.145,.106,.106],'folded hood','round').rotation.x=-.29;
    fixed(skin,[0,1.512,0],[.050,.104,.061],'neck','round');
    curve(root,0x4a9e22,[[-.08,1.437,.033],[0,1.425,.09],[.08,1.437,.033]],.016,.014,11,'raised hood opening',false);
    curve(root,0xa0d238,[[-.105,.993,.099],[-.055,.96,.129],[.042,.961,.129],[.100,1.002,.106]],.010,.009,10,'kangaroo pocket seam',false);
    for(const [a,b,c,w] of [[-.079,1.18,.114,.054],[.061,1.305,.098,.047],[-.11,1.264,.087,.035],[.092,1.06,.102,.067],[.009,.985,.128,.058],[.131,.91,.081,.037],[-.055,1.016,-.104,.053],[.059,1.231,-.104,.062]]){
      const patch=fixed(b>1.12?0x9dd829:0x94cf25,[a,b,c],[w,.056,.013],'camo section','prism');patch.rotation.z=a*5;
    }
    const emblem=fixed(0x18371a,[.090,1.28,.097],[.031,.026,.009],'round chest emblem');
    for(let i=0;i<3;i++)fixed(0xa7d644,[.09,1.271+i*.010,.105],[.025,.002,.002],'emblem trim');
    head({y,x,h,d,skin,hair:0x572087,eye:0xbba826,style:'toon'});
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const r=i/5;
        curve(root,[0xa477dd,0x7e34bb,0x652193,0x6d29a7,0x522481,0x572484][i],[[s*.006,1.874+i*.003,.006+r*.010],[s*(.040+i*.006),1.899+r*.016,.054],[s*(.078+i*.010),1.867-r*.014,.103],[s*(.114+i*.006),1.805-r*.009,.091],[s*(.103+i*.007),1.73+r*.028,.069]],.024-r*.003,.020,14,'swept purple lock');
      }
      curve(root,0x552481,[[s*.034,1.868,-.088],[s*.104,1.80,-.104],[s*.123,1.745,-.069],[s*.099,1.71,-.036]],.037,.034,12,'rear hair');
      const arm=pivot([s*.149,1.374,-.023]);arms.push(arm);
      const a=[0,0,0], b=[s*.056,-.210,.009], c=[s*.065,-.374,.061], e=[s*.023,-.445,.104];
      limbs(arm,[a,b,c,e],[top,top,0x57b224],[.077,.059,.047]);
      link(arm,0x409c24,[s*.033,-.422,.089],e,.048,.040,'knit cuff');
      bead(arm,skin,[s*.018,-.458,.119],[.024,.037,.024],'hand in pocket');
      const leg=pivot([s*.081,.877,-.018]);legs.push(leg);
      link(leg,ink,[0,.055,0],[s*.047,-.386,.004],.100,.099,'cargo thigh');
      link(leg,0x2e2d2c,[s*.045,-.348,.006],[s*.053,-.725,-.016],.078,.076,'cargo shin');
      bead(leg,0x252425,[s*.087,-.231,.040],[.045,.100,.063],'cargo pocket','box').rotation.z=s*.08;
      for(const z of [-.46,-.58,-.68])bead(leg,0x414042,[s*.052,z,.037],[.070,.017,.040],'cargo crease').rotation.z=s*.11;
      bead(leg,0xe9e6dd,[s*.057,-.747,-.005],[.061,.086,.079],'high top ankle');
      const shoe=dressedShoe(leg,0xf6f3e8,0xdcd8d5,s*.059,-.822,.050,.071,.138,0xd9d8cb);
      shoe.rotation.y=s*.11;
      bead(leg,0xa4cf44,[s*.111,-.79,.074],[.012,.026,.069],'green shoe stripe').rotation.x=-.22;
    }
  }

  function pandaPair(isAnime){
    const skin=isAnime?0xf2c7bf:0xe5bbb0, h=isAnime ? .227:.155, y=isAnime?1.704:1.758, x=isAnime ? .177:.114,d=isAnime ? .132:.109;
    const fabric=isAnime?0xe0daf0:0xe6e5dc, hem=isAnime?0xa79cc6:0xd7d6cd;
    const steel=isAnime?0xb3a9c6:0xb0a7b4;
    const yHip=isAnime ? .795:.958, yShoulder=isAnime?1.405:1.453;
    fixed(skin,[0,y-h*.925,0],[isAnime ? .052:.044,.08,.060],'neck','round');
    const sweater=rings(root,fabric,[[yHip,.083,.1,.105],[yHip+.04,isAnime ? .246:.163,.151,.135],[yHip+.105,isAnime ? .249:.171,isAnime ? .178:.158,.15],[yShoulder-.15,isAnime ? .206:.172,.141,.121],[yShoulder,isAnime ? .205:.164,.116,.108],[yShoulder+.075,.095,.075,.073]],32,'panda hoodie');
    // Panda styling is modeled as closed volumes so it stays legible in dim rooms.
    if(isAnime)surface.coat=sweater;
    rings(root,hem,[[yHip+.019,isAnime ? .226:.145,.155,.135],[yHip+.046,isAnime ? .232:.158,.158,.144],[yHip+.067,isAnime ? .237:.163,.166,.151]],30,'ribbed sweatshirt hem');
    fixed(hem,[0,yShoulder+.052,-.017],[isAnime ? .151:.122,.071,.119],'hood neckline','round');
    curve(root,0x22202a,[[-.061,yShoulder+.064,.092],[-.075,yShoulder-.068,.139],[-.071,yShoulder-.194,.149]],.009,.008,10,'black drawstring',false);
    curve(root,0x22202a,[[.067,yShoulder+.070,.084],[.083,yShoulder-.102,.133],[.063,yShoulder-.213,.151]],.008,.007,10,'black drawstring',false);
    const logo=panda(root,0,yShoulder-(isAnime ? .266:.227),isAnime ? .160:.152,isAnime ? .80:.75);
    logo.scale.z*=.36;
    curve(root,hem,[[-.091,yHip+.165,.143],[-.057,yHip+.201,.16],[0,yHip+.209,.178],[.047,yHip+.199,.171],[.097,yHip+.166,.139]],.009,.006,14,'hoodie pocket',false);
    // Original is a cropped anime bust; its inferred legs are shorter than the photographed costume.
    const skirtFront=isAnime ? .200:.144,skirtW=isAnime ? .314:.210;
    rings(root,isAnime?0xe0a9cd:0xc6bfd2,[[yHip-.26,skirtW*.94,skirtFront,.15],[yHip-.229,skirtW,skirtFront+.014,.167],[yHip-.185,skirtW*.92,skirtFront*.95,.154],[yHip-.14,skirtW*.81,skirtFront*.86,.146]],54,'underskirt ruffles',isAnime ? .012:.009);
    rings(root,0x242129,[[yHip-.214,skirtW,skirtFront,.166],[yHip-.154,skirtW*.94,skirtFront*.957,.157],[yHip-.081,skirtW*.87,skirtFront*.89,.139],[yHip-.016,skirtW*.69,skirtFront*.76,.128],[yHip+.025,skirtW*.64,skirtFront*.7,.118]],52,'polka-dot pleated skirt',.007);
    // Instance the raised dots as one draw call in the busy costume.
    const dots=new T.InstancedMesh(detail,material(0xf5e8ed),30);
    const dotMatrix=new T.Matrix4(), dotPos=new T.Vector3(), dotScale=new T.Vector3(.012,.012,.009);
    const dotQuat=new T.Quaternion(), up=new T.Vector3(0,1,0);
    for(let j=0;j<2;j++)for(let i=0;i<15;i++){
      const a=i*TAU/15+j*.18,w=skirtW*(j ? .872 : .962),deep=(Math.cos(a)>0?skirtFront:.164)*(j ? .89 : .975);
      dotPos.set(Math.sin(a)*w,yHip-(j ? .091 : .166),Math.cos(a)*deep);
      dotQuat.setFromAxisAngle(up,a);
      dots.setMatrixAt(j*15+i,dotMatrix.compose(dotPos,dotQuat,dotScale));
    }
    dots.name='skirt polka dots';dots.computeBoundingSphere();root.add(dots);instanced.push(dots);
    const chokerY=y-h-(isAnime ? .018:.034);
    rings(root,0x27232a,[[chokerY-.024,.048,.051],[chokerY+.005,.049,.053]],24,'black choker');
    fixed(isAnime?0xd6a0c9:0xd7c2bd,[0,chokerY-.015,.059],[.023,.025,.011],'choker cameo');
    head({y,x,h,d,skin,hair:0xa7a5b8,eye:isAnime?0x5c3a89:0x564457,style:isAnime?'anime':'live'});
    // Hood cap is a real loft with a trimmed-out front opening for the face.
    // Multiple overlapping band surfaces meeting ears avoid a hat-like ball silhouette.
    for(const s of [-1,1]){
      curve(root,fabric,[[s*.004,y+h*1.23,.027],[s*x*.52,y+h*1.24,.060],[s*x*1.045,y+h*.93,.072],[s*x*1.14,y+h*.35,.031],[s*x*1.15,y-h*.12,.011],[s*x*1.05,y-h*.67,-.016]],isAnime ? .067:.043,isAnime ? .053:.036,18,'panda hood rim',false);
      fixed(B,[s*x*.81,y+h*1.29,-.001],[isAnime ? .062:.047,isAnime ? .075:.055,isAnime ? .056:.041],'black hood ear','round');
      fixed(B,[s*x*.41,y+h*1.052,isAnime ? .113:.101],[isAnime ? .036:.028,isAnime ? .040:.029,.020],'hood eye spot').rotation.z=s*.34;
      fixed(W,[s*x*.41-.005,y+h*1.088,isAnime ? .129:.119],[.008,.009,.003],'hood eye glint');
      panda(root,s*x*1.04,y+h*.78,isAnime ? .099:.095,isAnime ? .48:.39,s*.14);
      const thin=isAnime ? .043:.029;
      curve(root,steel,[[s*x*.79,y+h*.77,-.023],[s*x*1.23,y+h*.54,-.079],[s*x*1.30,y-h*.17,-.096],[s*x*(isAnime?1.68:1.24),y-h*.67,-.083],[s*x*(isAnime?1.62:1.36),y-h*1.21,-.016],[s*x*(isAnime?2.04:1.13),y-h*1.72,.037]],isAnime ? .097:.061,isAnime ? .043:.033,20,'long twin tail',false);
      curve(root,isAnime?0x9f84b9:0x9a8eaa,[[s*x*1.08,y+h*.54,.029],[s*x*1.36,y-h*.22,.021],[s*x*1.34,y-h*.82,.061],[s*x*1.61,y-h*1.34,.056],[s*x*(isAnime?2.12:1.30),y-h*1.81,.024]],thin,.027,18,'wave end');
      for(let i=0;i<(isAnime?4:5);i++){
        const tx=.011+i*x*.162;
        curve(root,i%2===0?0xcac1d2:steel,[[s*tx*.7,y+h*.83,.083],[s*tx,y+h*.65,d*.92],[s*(tx+.018),y+h*.45,d*1.03],[s*(tx+.021),y+h*(.21+i*.04),d*.994]],isAnime ? .023:.017,.013,11,'silver bangs');
      }
      const arm=pivot([s*(isAnime ? .174:.143),yShoulder-.022,0]);arms.push(arm);
      if(isAnime){
        const a=[0,0,0],b=[s*.074,-.159,.027],c=[s*.167,-.305,.046],e=[s*.201,-.309,.049];
        limbs(arm,[a,b,c,e],[fabric,0xc4bad9,hem],[.105,.095,.059]);
        bead(arm,skin,e,[.048,.024,.027],'short arm hand').rotation.z=-s*.22;
      }else if(s<0){
        const a=[0,0,0],b=[-.101,-.126,.025],c=[-.118,.009,.096],e=[-.109,.078,.107];
        limbs(arm,[a,b,c],[fabric,fabric],[.076,.061]);
        hand(arm,skin,e,false,-1);panda(arm,-.101,-.095,.104,.46,.17,true);
      }else{
        const a=[0,0,0],b=[.069,-.182,.019],c=[.151,-.201,.104],e=[.192,-.161,.127];
        limbs(arm,[a,b,c],[fabric,fabric],[.071,.070]);
        hand(arm,skin,e);panda(arm,.175,-.162,.129,.61,-.23,true);
      }
      const leg=pivot([s*(isAnime ? .091:.088),yHip-.168,0]);legs.push(leg);
      const elbowY=isAnime?-.272:-.298, shinEnd=-(leg.position.y-.112);
      const xEnd=s*(isAnime ? .032:.044);
      link(leg,isAnime?0xf2bfd1:skin,[0,.033,0],[xEnd*.48,elbowY,.009],isAnime ? .069:.075,.070,'thigh');
      // Separated socks/boots remain legible under the skirt.
      link(leg,isAnime?0xe6e0eb:0x211e29,[xEnd*.43,isAnime?-.170:-.129,.005],[xEnd,shinEnd,-.016],isAnime ? .052:.052,.056,'stocking');
      if(isAnime)for(let i=0;i<2;i++)bead(leg,0xca9bbb,[xEnd*.46,-.195-i*.034,.039],[.058,.010,.026],'sock stripe');
      else bead(leg,0x282332,[xEnd*.46,-.147,.003],[.070,.035,.066],'stocking band');
      const sh=isAnime?0x6c547e:0xf5efdf;
      dressedShoe(leg,sh,isAnime?0x584360:0xe3ded4,xEnd,-leg.position.y+.050,.040,isAnime ? .062:.065,isAnime ? .103:.115,isAnime?0xc1b2d0:0xe2dbd3);
      if(isAnime)bead(leg,0xeee0ef,[xEnd,-leg.position.y+.084,.085],[.040,.014,.028],'mary-jane strap');
    }
    fixed(fabric,[0,y+h*1.19,-.077],[isAnime ? .151:.129,isAnime ? .078:.058,.121],'hood crown','round');
    fixed(fabric,[0,y+h*.39,-.100],[isAnime ? .161:.134,isAnime ? .175:.147,.092],'hood shell back','round');
    fixed(B,[0,y+h*1.033,isAnime ? .132:.124],[.014,.013,.009],'hood nose');
    fixed(steel,[0,y+h*.59,-.143],[isAnime ? .149:.103,.30,.058],'hair falls behind hood','round');
  }

  function suits(wave){
    const skin=0xd5a58b, navy=wave?0x37455c:0x394052, pants=wave?0x344f76:0x273b58;
    const y=1.802,x=wave ? .131:.129,h=.151,d=.113;
    const waist=wave ? .930:.891;
    const coat=rings(root,navy,[[waist-.085,.181,.105,.110],[waist-.042,.229,.146,.139],[waist+.087,.204,.142,.123],[1.195,.207,.144,.130],[1.348,.211,.123,.128],[1.448,.225,.097,.121],[1.488,.177,.080,.091],[1.53,.084,.062,.066]],32,'structured navy blazer');
    const shirtCol=0xe7e8e5;
    surface.coat=coat;
    fixed(skin,[0,1.616,-.007],[.069,.087,.063],'neck','round');
    head({y,x,h,d,skin,hair:0x2d272b,eye:0x573e32,style:'suit'});
    curve(root,0x433633,[[.098,1.865,-.014],[.081,1.933,.038],[-.021,1.939,.058],[-.084,1.908,.067],[-.116,1.873,.029]],.025,.024,16,'combed short hair');
    curve(root,0x51413a,[[.079,1.933,.018],[.012,1.946,.046],[-.072,1.922,.046]],.013,.014,11,'combed highlight');
    // Jacket is structured and open. The tie pattern runs all the way to the vest edge.
    const insert=bead(root,shirtCol,[0,1.268,.136],[.074,.254,.020],'dress shirt','round');
    insert.rotation.x=-.10;
    for(const s of [-1,1]){
      curve(root,navy,[[s*.132,1.461,.131],[s*.091,1.369,.166],[s*.088,1.261,.172],[s*.088,1.066,.162]],.033,.019,14,'lapel',false);
      const c=bead(root,0xeef0e8,[s*.025,1.478,.091],[.023,.062,.008],'shirt collar','prism');c.rotation.z=s*.41;
      for(let i=0;i<2;i++){
        const pkt=bead(root,wave?0x4b596e:0x31303d,[s*.16,1.082-i*.039,.126],[.051,.010,.010],'lower pocket flap','box');pkt.rotation.z=s*.079;
      }
      for(const yy of [1.12,1.23,1.34])bead(root,wave?0xa89468:0x90795f,[s*.126,yy,.134],[.011,.013,.007],'brass buttons');
      const leg=pivot([s*.098,waist-.038,-.007]);legs.push(leg);
      link(leg,pants,[0,.045,0],[s*.014,-.408,0],.106,.106,'relaxed trouser thigh');
      link(leg,pants,[s*.014,-.365,0],[s*.036,-.741,-.009],.092,.083,'straight trouser leg');
      curve(leg,wave?0x435e80:0x314967,[[s*.024,-.111,.105],[s*.036,-.352,.101],[s*.042,-.601,.071],[s*.052,-.754,.052]],.011,.008,13,'crease on trousers',false);
      for(let i=0;i<3;i++)bead(leg,wave?0x415777:0x384963,[s*.043,-leg.position.y+.132+i*.045,.036],[.078,.018,.046],'trouser hem fold').rotation.z=s*.11;
      dressedShoe(leg,0xdebfa8,0x7d6b61,s*.043,-leg.position.y+.052,.046,.087,.126);
      const arm=pivot([s*.204,1.443,-.005]);arms.push(arm);
      const u=[0,0,0];
      if(!wave){
        const e=[s*.238,-.081,.024], w=[s*.423,.026,.048], f=[s*.45,.038,.060];
        limbs(arm,[u,e,w],[navy,navy],[.091,.069]);
        link(arm,shirtCol,[s*.399,.016,.043],w,.059,.054,'white wrist cuff');
        hand(arm,skin,f,false,s);arm.rotation.z=s*.015;
        if(s===1){
          const cloth=rings(arm,0x199dc4,[[-.238,.054,.025,.011],[-.142,.047,.022,.023],[-.033,.032,.017,.022],[.024,.016,.012,.012]],22,'blue held cloth',.006);
          cloth.position.set(.496,.036,.049);cloth.rotation.z=.27;
        }
      }else if(s<0){
        const e=[-.124,-.121,.049],w=[-.162,.226,.088],f=[-.168,.274,.097];
        limbs(arm,[u,e,w],[navy,navy],[.083,.069]);
        link(arm,shirtCol,[-.160,.18,.078],w,.053,.049,'shirt cuff');
        hand(arm,skin,f,true,1);
      }else {
        const e=[.051,-.240,.009],w=[.070,-.46,.037],f=[.077,-.486,.045];
        limbs(arm,[u,e,w],[navy,navy],[.084,.071]);
        hand(arm,skin,f);
        const held=bead(arm,0x31303b,[.087,-.499,.072],[.023,.086,.027],'microphone','round');held.rotation.z=.14;
        bead(arm,0x56525a,[.079,-.431,.072],[.035,.038,.036],'microphone grille','round');
      }
    }
    curve(root,wave?0x3e659e:0x394457,[[0,1.50,.115],[0,1.411,.148],[0,1.265,.169],[.003,1.087,.163],[.005,1.051,.160]],.026,.008,17,'patterned necktie',false);
    for(let i=0;i<6;i++){
      const y=1.115+i*.052;bead(root,i%2===0?0x416998:0x839bb8,[.002,y,.176],[.022,.015,.006],'tie pattern','box').rotation.z=-.38;
    }
  }

  function jersey(){
    const skin=0xeaccad,red=0xcc343e,dark=0x252026,y=1.765,x=.115,h=.169,d=.104;
    const torso=rings(root,red,[[.854,.079,.061],[.888,.137,.084,.084],[.912,.157,.105,.098],[1.021,.15,.110,.100],[1.195,.166,.105,.095],[1.352,.169,.096,.092],[1.438,.149,.080,.081],[1.486,.074,.062,.063]],34,'red no.5 jersey');
    surface.coat=torso;
    fixed(skin,[0,1.516,0],[.050,.094,.056],'neck','round');
    head({y,x,h,d,skin,hair:0x242426,eye:0x98977f,style:'sprite'});
    curve(root,dark,[[-.054,1.45,.081],[0,1.413,.095],[.055,1.45,.081]],.013,.011,10,'black v-neck',false);
    accentNumber5(root,1.14,.113,1,false);
    accentNumber5(root,1.17,-.102,1.14,true);
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const q=i/4;
        curve(root,i%2?0xa9894a:0xc0a166,[[s*(.029+i*.014),1.907-i*.004,.016],[s*(.059+i*.010),1.884-i*.005,.068],[s*(.093+i*.006),1.798-i*.009,.080],[s*(.099+i*.005),1.695-i*.009,.060],[s*(.106+i*.004),1.645+i*.009,.021]],.023-q*.005,.016,16,'blond ends of bob');
      }
      curve(root,0x363033,[[s*.024,1.924,-.014],[s*.085,1.901,-.054],[s*.112,1.828,-.093],[s*.112,1.699,-.081],[s*.086,1.633,-.026]],.038,.037,18,'dark bob back');
      curve(root,dark,[[s*.132,1.423,.066],[s*.158,1.298,.096],[s*.138,1.115,.086],[s*.124,.934,.078]],.010,.011,15,'black jersey side piping',false);
      const arm=pivot([s*.143,1.402,0]);arms.push(arm);
      const a=[0,0,0],e=[s*.053,-.220,.008],w=[s*.066,-.446,.015],f=[s*.066,-.48,.025];
      link(arm,red,a,[s*.03,-.128,.005],.064,.062,'jersey sleeve');
      link(arm,dark,[s*.028,-.113,.006],[s*.032,-.144,.006],.060,.057,'sleeve stripe');
      link(arm,skin,[s*.034,-.14,.006],e,.048,.049,'upper arm');
      link(arm,skin,e,w,.041,.038,'forearm');
      hand(arm,skin,f,false,s);
      const leg=pivot([s*.075,.894,0]);legs.push(leg);
      link(leg,red,[0,.09,0],[s*.014,-.167,0],.086,.085,'shorts');
      curve(leg,dark,[[s*.075,.055,.044],[s*.078,-.083,.045],[s*.083,-.185,.017]],.011,.010,9,'shorts stripe',false);
      link(leg,skin,[s*.017,-.149,.002],[s*.009,-.433,.009],.067,.069,'bare thigh');
      link(leg,skin,[s*.009,-.389,.006],[s*.016,-.746,-.003],.056,.060,'bare shin');
      link(leg,0xf6eedf,[s*.016,-.722,-.006],[s*.018,-.803,-.012],.048,.052,'crew sock');
      bead(leg,0xd53c43,[s*.018,-.770,.021],[.046,.015,.025],'red sneaker collar');
      dressedShoe(leg,0xf2efeb,0xd2c5c0,s*.018,-.844,.052,.070,.122,0xe0d4d4);
      bead(leg,0xa3303a,[s*.032,-.817,.068],[.064,.012,.054],'sneaker red trim').rotation.y=s*.22;
    }
  }
  switch(choice.id){
    case 'IMG_1677': lime();break;
    case 'IMG_1861': pandaPair(true);break;
    case 'IMG_1889': pandaPair(false);break;
    case 'IMG_3325': suits(false);break;
    case 'IMG_3326': suits(true);break;
    case 'IMG_3327': jersey();break;
    default:throw new Error('Unsupported people avatar: '+choice.id);
  }
  const modestStride=choice.id==='IMG_1861' ? .58:choice.id==='IMG_1889' ? .66:choice.id==='IMG_3326' ? .63:1;
  root.userData.motion={arms,legs,armBase:arms.map(a=>a.rotation.x),strideSign:[1,-1],strideScale:modestStride,lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
  root.userData.release=()=>{instanced.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());};
  // Keep the sculpted face and eye geometry unobscured. Original garment artwork
  // is a progressively loaded mesh texture, never a floating plane.
  delete surface.face;
  addAvatarReference(T,root,choice,surface,{});
  return root;
}
