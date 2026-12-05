// Solid, independently sculpted models based on the two full-body originals.
// All dimensions are in avatar-world units, with the front facing +Z.
export function createFantasyAvatar(T, choice) {
  const root = new T.Group();
  const geometries = new Set(), materials = new Set();
  const arms = [], legs = [];
  const V = (x,y,z) => new T.Vector3(x,y,z);
  function mat(color, emissiveIntensity=.21, metalness=0, roughness=.66) {
    const m=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity,metalness,roughness});
    materials.add(m);return m;
  }
  function mesh(p,g,m,x=0,y=0,z=0) {
    geometries.add(g);const b=new T.Mesh(g,m);b.position.set(x,y,z);p.add(b);return b;
  }
  function group(p,x,y,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
  const balls=new Map();
  function ball(p,m,x,y,z,a,b,c,n=14) {
    if(!balls.has(n)) balls.set(n,new T.SphereGeometry(1,n,Math.max(7,n>>1)));
    const q=mesh(p,balls.get(n),m,x,y,z);q.scale.set(a,b,c);return q;
  }
  function grid(p,m,cols,rows,point,reverse=false){
    const a=[],idx=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)a.push(...point(i/cols,j/rows,j));
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const v=j*(cols+1)+i,w=v+cols+1;
      idx.push(...(reverse?[v,v+1,w,v+1,w+1,w]:[v,w,v+1,v+1,w,w+1]));
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();
    return mesh(p,g,m);
  }
  // Closed, variable-section body; the puffy trouser folds alter actual vertices.
  function loft(p,m,rings,{sides=24,pleats=0,start=0,end=Math.PI*2}={}){
    return grid(p,m,sides,rings.length-1,(u,v,j)=>{
      const [y,rx,rz,x=0,z=0,f=0]=rings[j], a=start+(end-start)*u;
      const k=1+f*(Math.sin(a*pleats+j*.39)*.68+Math.cos(a*(pleats-3)-j*.32)*.32);
      return [x+Math.sin(a)*rx*k,y,z+Math.cos(a)*rz*k];
    },rings[0][0]<rings[rings.length-1][0]);
  }
  function line(p,m,points,r=.007,segments=Math.max(6,points.length*3),detail=5){
    const curve=new T.CatmullRomCurve3(points.map(q=>V(...q)));
    return mesh(p,new T.TubeGeometry(curve,segments,r,detail,false),m);
  }
  function tapered(p,m,points,radii,segments=24,sides=10){
    const curve=new T.CatmullRomCurve3(points.map(q=>V(...q)));
    const frames=curve.computeFrenetFrames(segments,false);
    return grid(p,m,sides,segments,(u,t,j)=>{
      const n=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(n));
      const r=T.MathUtils.lerp(radii[i],radii[i+1],n-i),a=u*Math.PI*2;
      return curve.getPointAt(t).addScaledVector(frames.normals[j],r*Math.cos(a))
        .addScaledVector(frames.binormals[j],r*Math.sin(a)).toArray();
    },true);
  }
  function prism(p,m,outline,z,depth=.018){
    const shape=new T.Shape();
    outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
    return mesh(p,new T.ExtrudeGeometry(shape,{steps:1,depth,bevelEnabled:true,bevelSegments:1,bevelSize:.007,bevelThickness:.005,curveSegments:4}),m,0,0,z);
  }
  if(choice.id==='IMG_3328'){
    const pink=mat(0xf5a39d,.43), facePink=mat(0xffb2ac,.42), shadowPink=mat(0xda7f7a,.25);
    const silk=mat(0xe6e9e4,.41), pleat=mat(0x8a9293,.23), navy=mat(0x1d2228,.31);
    const gold=mat(0xffd52f,.32,.2,.4), trim=mat(0xdfa325,.27,.12);
    const purple=mat(0x8552af,.28), lining=mat(0x583979,.31), fold=mat(0xb581d0,.27);
    const ink=mat(0x39222b,.23), blush=mat(0xd47879,.31);

    // Full wrap cape, shoulders to asymmetric, scalloped rear hem.
    purple.side=T.DoubleSide;
    grid(root,purple,30,14,(u,t)=>{
      const theta=(u-.5)*Math.PI*1.34, ex=Math.sin(theta), ez=Math.cos(theta);
      const wave=Math.sin(theta*8+.4)*.028+Math.cos(theta*14)*.014;
      const rx=.42+t*.26+Math.sin(Math.PI*t)*.055;
      const rz=.19+t*.10;
      return [ex*rx+(t*t)*.026,1.68-t*(1.40+.09*ex)+Math.sin(theta*10)*.024*t*t,
        -.066-rz*ez-(.03+wave)*t-.045*Math.sin(t*Math.PI)];
    });
    for(const theta of [-1.68,-1.22,-.76,-.40,.43,.75,1.25,1.73]){
      line(root,lining,[0,.32,.64,.96].map(t=>[Math.sin(theta)*(.42+t*.26+Math.sin(Math.PI*t)*.055)+t*t*.026,1.68-t*(1.40+.09*Math.sin(theta)),-.071-(.19+t*.10)*Math.cos(theta)-.033*t-.045*Math.sin(t*Math.PI)]),.006,10);
    }

    // Midriff and independently rounded, gold-edged cropped black vest.
    ball(root,pink,0,1.275,.012,.495,.273,.287,24);
    loft(root,navy,[[1.345,.448,.256,0,.015],[1.42,.453,.237],[1.55,.422,.205],[1.66,.348,.163],[1.716,.19,.117]],{sides:30});
    loft(root,gold,[[1.345,.450,.257,0,.016],[1.362,.451,.258,0,.016]],{sides:30,start:.43,end:Math.PI*2-.43});
    // Pink insert down the front opening, with gold edging.
    ball(root,pink,0,1.435,.209,.112,.186,.061);
    for(const s of [-1,1]) line(root,gold,[[s*.087,1.614,.178],[s*.078,1.563,.224],[s*.083,1.433,.264],[s*.14,1.374,.266]],.009);
    line(root,shadowPink,[[-.127,1.382,.286],[-.06,1.397,.291],[.02,1.396,.295],[.112,1.381,.288]],.006,12);

    for(const s of [-1,1]){
      const leg=group(root,s*.228,1.173,0);legs.push(leg);
      loft(leg,silk,[
        [0,.095,.12,0,0,.04],[-.06,.222,.236,0,0,.06],[-.18,.274,.267,s*.029,.005,.09],
        [-.35,.299,.278,s*.038,.005,.10],[-.48,.276,.262,s*.042,.006,.13],
        [-.61,.223,.207,s*.033,.015,.12],[-.69,.172,.148,s*.017,.012,.09],
        [-.725,.124,.116,s*.009,.002,.08],[-.75,.086,.075,0,0,.06],[-.755,0,0],
      ],{sides:42,pleats:11});
      for(const a0 of [-1.03,-.46,.29,.90,1.40]){
        const a=a0*s;
        line(leg,pleat,[[Math.sin(a)*.17,-.084,Math.cos(a)*.229],[Math.sin(a+.05)*.245+s*.03,-.238,Math.cos(a+.05)*.269],[Math.sin(a+.11)*.248+s*.03,-.44,Math.cos(a+.11)*.255],[Math.sin(a+.22)*.176+s*.016,-.646,Math.cos(a+.22)*.174]],.0055,12);
      }
      loft(leg,navy,[[-.91,.087,.081],[-.86,.106,.093],[-.742,.104,.089],[-.700,.084,.084]],{sides:18});
      loft(leg,gold,[[-1.126,.094,.116,s*.008,.05],[-1.05,.103,.138,s*.006,.057],[-.985,.103,.10],[-.886,.105,.102],[-.87,.092,.092]],{sides:19});
      const toe=ball(leg,gold,s*.026,-1.108,.101,.111,.057,.186);
      toe.rotation.y=s*.28; toe.rotation.x=-.08;
      for(let i=0;i<2;i++)line(leg,trim,[[s*.095,-1.073-i*.012,.134+i*.025],[s*.021,-1.060-i*.013,.157+i*.023],[-s*.043,-1.076-i*.010,.174+i*.025]],.005,8);
    }

    loft(root,navy,[[1.114,.435,.236],[1.15,.469,.260],[1.239,.467,.277]],{sides:34});
    prism(root,gold,[[-.147,1.208],[.126,1.215],[.157,1.114],[.108,1.077],[0,1.066],[-.114,1.09],[-.166,1.131]],.26,.031);
    line(root,ink,[[-.098,1.151,.298],[-.079,1.121,.302],[-.058,1.135,.302],[-.036,1.181,.303],[0,1.137,.306],[.034,1.183,.305],[.055,1.135,.303],[.088,1.126,.303],[.098,1.151,.300]],.009,27,6);

    for(const s of [-1,1]){
      const arm=group(root,s*.399,1.603,.019);arms.push(arm);
      const up=ball(arm,pink,s*.061,-.170,0,.113,.219,.111,18);up.rotation.z=s*.26;
      const lower=ball(arm,pink,s*.126,-.348,.016,.103,.130,.102);lower.rotation.z=s*.16;
      loft(arm,gold,[[-.516,.106,.098,s*.142,.03],[-.505,.116,.107,s*.144,.024],[-.368,.119,.108,s*.130,.02],[-.354,.104,.100,s*.127,.018]],{sides:20});
      loft(arm,trim,[[-.508,.117,.108,s*.144,.024],[-.492,.117,.109,s*.142,.025]],{sides:20});
      ball(arm,gold,s*.149,-.555,.033,.104,.075,.079);
      for(let i=0;i<3;i++) ball(arm,gold,s*(.104+i*.039),-.608+Math.abs(i-1)*.009,.063,.026,.035,.025,10);
      const th=ball(arm,gold,s*.061,-.564,.076,.027,.056,.032,10);th.rotation.z=-s*.40;
      for(let i=0;i<3;i++)line(arm,shadowPink,[[s*(.141+i*.013),-.130-i*.056,.055],[s*(.151+i*.017),-.151-i*.056,.052]],.007,5);
      line(arm,shadowPink,[[s*.079,-.309,.103],[s*.114,-.321,.113],[s*.145,-.318,.090]],.005,9);
    }
    for(const s of [-1,1]){
      const shawl=ball(root,purple,s*.222,1.637,.113,.231,.075,.160,18);shawl.rotation.z=s*.19;
      for(let i=0;i<3;i++){
        line(root,i===0?fold:lining,[[s*.038,1.595+i*.018,.247],[s*.151,1.615+i*.024,.251],
          [s*.266,1.652+i*.017,.227],[s*.381,1.650+i*.015,.174]],.006,11);
      }
    }
    ball(root,purple,0,1.615,.256,.054,.055,.042);
    const tie=[[[.023,1.602],[.112,1.582],[.167,1.518],[.178,1.355],[.118,1.451],[.064,1.471]],
      [[-.019,1.604],[-.089,1.589],[-.169,1.543],[-.204,1.393],[-.141,1.473],[-.085,1.487]]];
    for(const points of tie)prism(root,purple,points,.248,.029);
    for(const s of [-1,1])line(root,lining,[[s*.035,1.598,.283],[s*.076,1.556,.286],[s*.107,1.515,.286]],.007,10);

    loft(root,facePink,[[1.639,0,0,0,.077],[1.655,.107,.088,0,.075],[1.680,.184,.141,0,.073],
      [1.741,.225,.174,0,.078],[1.817,.236,.174,0,.080],[1.885,.221,.160,0,.066],
      [1.951,.193,.134,.004,.054],[2.009,.151,.116,.010,.035],[2.043,.087,.090,.021,.021],[2.060,0,0,.030,.020]],{sides:32});
    for(const s of [-1,1]){
      ball(root,pink,s*.220,1.835,.055,.055,.076,.060);
      line(root,shadowPink,[[s*.254,1.855,.087],[s*.249,1.870,.104],[s*.236,1.836,.108],[s*.245,1.817,.101]],.011);
      ball(root,facePink,s*.119,1.770,.194,.111,.082,.043,16);
      line(root,ink,[[s*.023,1.853,.249],[s*.062,1.873,.241],[s*.112,1.877,.233],[s*.159,1.856,.211]],.0075,13);
      line(root,ink,[[s*.019,1.872,.243],[s*.043,1.908,.227],[s*.074,1.918,.218]],.0065,10);
      line(root,shadowPink,[[s*.059,1.883,.235],[s*.095,1.895,.224],[s*.133,1.894,.213]],.005,8);
    }
    ball(root,facePink,0,1.842,.244,.037,.025,.025);
    line(root,ink,[[-.052,1.831,.246],[-.022,1.822,.259],[.010,1.822,.260],[.053,1.836,.246]],.0055,11);
    ball(root,blush,0,1.784,.253,.025,.012,.006,10);
    tapered(root,pink,[[.020,2.004,.015],[.091,2.102,-.007],[.174,2.172,-.048],[.263,2.172,-.066],
      [.333,2.126,-.065],[.369,2.065,-.044],[.381,2.026,-.027]],[.086,.073,.042,.025,.017,.010,.006],34,12);
  } else if(choice.id==='IMG_7483'){
    const red=mat(0xa5110f,.39,.19,.32), glaze=mat(0xc52516,.32,.22,.27);
    const seam=mat(0x6b110c,.30,.14,.42);
    const silver=mat(0xb0a17b,.47,.35,.39), edge=mat(0xc7bb97,.40,.39,.30), dark=mat(0x4e493e,.27,.33,.42);
    const honey=mat(0xffe4a4,.61,.20,.29), pupil=mat(0x2d261f,.20,.1);
    // Glossed old molded shell: the three wide cream-silver chest bands
    // curve through the back instead of forming a flat bib.
    const torso=[
      [.915,0,0,0,0],[.970,.119,.109,0,.003],[1.04,.176,.125],[1.15,.185,.133],[1.28,.180,.130],
      [1.42,.194,.133],[1.54,.222,.155,0,.004],[1.65,.258,.160,0,.006],
      [1.755,.249,.149,0,.009],[1.802,.175,.117,0,.005],[1.815,.111,.102]
    ];
    loft(root,red,torso,{sides:38});
    function contour(y){
      let i=torso.findIndex(q=>q[0]>y);if(i<1)i=torso.length-1;
      const a=torso[i-1],b=torso[i],t=(y-a[0])/(b[0]-a[0]);
      return [T.MathUtils.lerp(a[1],b[1],t),T.MathUtils.lerp(a[2],b[2],t),T.MathUtils.lerp(a[4]||0,b[4]||0,t)];
    }
    function torsoBand(m,base,top){
      const f=(a,t)=>{const y=T.MathUtils.lerp(base(a),top(a),t),[rx,rz,z]=contour(y);return [Math.sin(a)*(rx+.005),y,z+Math.cos(a)*(rz+.005)];};
      grid(root,m,48,9,(u,t)=>f((u-.5)*Math.PI*2,t),true);
    }
    const dip=a=>Math.pow(Math.max(0,Math.cos(a)),35);
    torsoBand(silver,a=>1.437-.059*dip(a),a=>1.609-.044*dip(a));
    torsoBand(silver,a=>1.745-.022*Math.abs(Math.sin(a*2)),a=>1.812-.038*Math.abs(Math.sin(a)));
    ball(root,edge,0,1.727,.164,.025,.010,.011,12);
    ball(root,dark,0,1.733,.173,.009,.005,.003,10);
    line(root,seam,[[-.159,1.382,.069],[-.091,1.369,.121],[0,1.361,.135],[.091,1.369,.121],[.159,1.382,.069]],.004,18);
    loft(root,red,[[1.785,.099,.093],[1.818,.100,.092],[1.866,.096,.094],[1.911,.088,.079]],{sides:23});
    grid(root,silver,32,4,(u,t)=>{
      const a=(u-.5)*Math.PI*2, y=1.812+.044*t-.026*dip(a);
      return [Math.sin(a)*.101,y,Math.cos(a)*.096];
    },true);

    for(const s of [-1,1]){
      const arm=group(root,s*.226,1.728,.004);arms.push(arm);
      arm.rotation.z=s*.287;
      loft(arm,red,[[.030,0,0],[.009,.066,.073],[-.037,.086,.081],[-.118,.080,.075],[-.158,.073,.072],[-.26,.067,.064],[-.326,.062,.055],[-.38,.057,.052],[-.455,.045,.042],[-.58,.033,.034]],{sides:21});
      const cap=ball(arm,glaze,0,-.044,.007,.088,.077,.083,16);cap.rotation.z=s*.10;
      loft(arm,silver,[[-.125,.081,.076],[-.165,.075,.074],[-.242,.072,.068],[-.288,.066,.064],[-.324,.063,.059]],{sides:20});
      loft(arm,silver,[[-.362,.061,.056],[-.378,.060,.054]],{sides:20});
      loft(arm,silver,[[-.404,.058,.053],[-.441,.052,.048],[-.496,.039,.043],[-.560,.036,.039],[-.57,.036,.039]],{sides:20});
      ball(arm,silver,0,-.593,.011,.046,.068,.050,16);
      const thumb=ball(arm,edge,-s*.033,-.578,.036,.020,.032,.024,12);thumb.rotation.z=-s*.43;
      for(let i=0;i<3;i++){
        const x=s*(-.022+i*.021);
        line(arm,dark,[[x,-.629,.051],[x,-.641,.048]],.003,5);
      }
      const leg=group(root,s*.092,1.14,-.003);legs.push(leg);
      loft(leg,red,[[.117,0,0],[.087,.091,.096],[.009,.101,.117],[-.139,.098,.115],[-.28,.094,.101],
        [-.415,.077,.085],[-.533,.068,.079],[-.613,.067,.073],[-.705,.062,.070],[-.83,.055,.061],
        [-.947,.050,.055],[-1.076,.053,.057,s*.003,.008],[-1.111,.066,.091,s*.004,.038],[-1.141,.055,.081,s*.006,.043],[-1.145,0,0,s*.006,.044]],{sides:24});
      // The red thigh tapers into the central seam; silver pear-shaped
      // knee panels and pointed double chevrons follow the actual contours.
      const legContour=[[-.748,.061,.069],[-.649,.065,.071],[-.578,.068,.076],[-.489,.071,.082],[-.402,.080,.087],[-.280,.094,.102],[-.16,.098,.113],[-.10,.101,.115]];
      function legPanel(m,bottom,top){
        grid(leg,m,24,10,(u,t)=>{
          const a=(u-.5)*Math.PI*1.61,y=T.MathUtils.lerp(bottom(a),top(a),t);
          let i=legContour.findIndex(q=>q[0]>y);if(i<1)i=legContour.length-1;
          const q=legContour[i-1],r=legContour[i],k=(y-q[0])/(r[0]-q[0]);
          return [Math.sin(a)*(T.MathUtils.lerp(q[1],r[1],k)+.004),y,Math.cos(a)*(T.MathUtils.lerp(q[2],r[2],k)+.005)];
        },true);
      }
      legPanel(silver,a=>-.556+.062*Math.abs(Math.sin(a*.68)),a=>-.404+.256*Math.pow(Math.max(0,Math.cos(a-s*.64)),11));
      legPanel(edge,a=>-.693+.101*Math.abs(Math.sin(a*.7)),a=>-.591+.053*Math.abs(Math.sin(a*.73)));
      const foot=ball(leg,red,s*.006,-1.098,.062,.059,.045,.105,18);foot.rotation.y=s*.1;
    }

    loft(root,silver,[[1.866,0,0,0,.011],[1.883,.063,.063,0,.013],[1.905,.089,.079,0,.017],
      [1.935,.107,.090,0,.011],[1.983,.113,.106,0,.004],[2.029,.114,.104,0,.003],[2.074,.099,.089,0,-.006],
      [2.116,.078,.069,0,-.014],[2.153,.045,.048,0,-.015],[2.172,0,0,0,-.014]],{sides:30});
    for(const s of [-1,1]){
      ball(root,edge,s*.106,1.982,-.003,.027,.041,.038,12);
      const eye=ball(root,honey,s*.049,2.030,.089,.043,.027,.027,16);
      eye.rotation.y=s*.30;eye.rotation.z=-s*.17;
      const bead=ball(root,pupil,s*.041,2.043,.113,.005,.005,.005,10);
      bead.rotation.y=s*.30;
      line(root,dark,[[s*.015,2.032,.097],[s*.043,2.058,.096],[s*.076,2.057,.077],[s*.093,2.034,.067]],.004,11);
      line(root,dark,[[s*.091,1.976,.058],[s*.066,1.949,.088],[s*.052,1.925,.089]],.004,9);
    }
    tapered(root,glaze,[[0,2.189,-.019],[0,2.147,.016],[0,2.107,.050],[0,2.063,.075],[0,2.015,.098],[0,1.982,.106]],[.011,.013,.012,.012,.010,.008],19,8);
    ball(root,edge,0,1.967,.101,.022,.021,.023,12);
    line(root,dark,[[-.030,1.940,.096],[-.016,1.943,.110],[0,1.941,.114],[.016,1.943,.111],[.030,1.939,.096]],.006,12);
    ball(root,edge,0,1.925,.098,.032,.009,.017,12);
  }
  root.userData.catalogId=choice.id;
  root.userData.motion={arms,legs,armBase:arms.map(a=>a.rotation.x),strideSign:[1,-1],lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
  root.userData.release=()=>{
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    geometries.clear();materials.clear();
  };
  return root;
}
