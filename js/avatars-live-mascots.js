// Original designs from the approved mascot_shapes.json preview.
export function createLiveMascot(T,choice){
 const root=new T.Group();root.userData.catalogId=choice.id;root.name='liveMascot';
 const mats=new Map(),geo=new Set();const addG=g=>(geo.add(g),g);
 const ball=addG(new T.SphereGeometry(1,24,16)),cyl=addG(new T.CylinderGeometry(1,1,1,12)),ear=addG(new T.ConeGeometry(1,2,3));
 const m=color=>{if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.82,emissive:color,emissiveIntensity:.25}));return mats.get(color)};
 function ell(parent,color,p,s,r=0,g=ball){const o=new T.Mesh(g,m(color));o.position.set(...p);o.scale.set(...s);o.rotation.z=r;parent.add(o);return o;}
 function tube(parent,color,a,b,r){const v=new T.Vector3(...b).sub(new T.Vector3(...a));const o=ell(parent,color,new T.Vector3(...a).addScaledVector(v,.5).toArray(),[r,v.length(),r],0,cyl);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
 function joint(x,y){const g=new T.Group();g.position.set(x,y,0);root.add(g);return g;}
 function curve(color,points,r){const g=addG(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),24,r,8,false));root.add(new T.Mesh(g,m(color)));}
 const id=choice.id,robot=id==='tv_robot',cat=id==='black_cat',alien=id==='alien';
 const shirt=robot?0xc7b89e:cat?0x313844:alien?0x564862:0x60766a;
 const skin=robot?0xd6a56e:cat?0x343841:alien?0x8ec4a8:0xbc8b60;
 const pants=cat?0x23252d:alien?0x3f414e:0x63574e;
 const arms=[],legs=[];
 ell(root,shirt,[0,.83,0],[.26,.32,.18]);ell(root,shirt,[0,.66,.02],[.245,.085,.18]);
 for(const s of [-1,1]){
   const arm=joint(s*.265,.98);arms.push(arm);
   if(robot){ell(arm,0x626b70,[0,-.03,0],[.09,.09,.09]);tube(arm,0xa4a9a6,[0,-.03,0],[s*.075,-.26,.015],.061);ell(arm,skin,[s*.075,-.32,.015],[.095,.09,.085]);}
   else{ell(arm,shirt,[0,-.06,0],[.105,.19,.105],-s*.18);ell(arm,shirt,[s*.035,-.22,.015],[.085,.15,.085],-s*.15);ell(arm,skin,[s*.045,-.36,.035],[.08,.09,.07]);}
   const leg=joint(s*.125,.57);legs.push(leg);
   if(robot){ell(leg,0x626b70,[0,0,0],[.083,.08,.085]);tube(leg,0xa4a9a6,[0,-.03,0],[s*.01,-.35,0],.075);}
   else ell(leg,pants,[0,-.18,0],[.115,.24,.12]);
   ell(leg,robot?0x656e70:cat?0x353b44:alien?0x62566f:0x745b49,[0,-.44,.055],[.125,.095,.18]);
   if(!robot)ell(leg,0xd1cbc0,[0,-.50,.055],[.127,.035,.182]);
 }
 if(robot){
   ell(root,0x4f5254,[0,.87,.183],[.165,.13,.025]);ell(root,0xd09a55,[0,.87,.21],[.095,.055,.012]);
   ell(root,0x666a6a,[0,1.13,0],[.11,.095,.11]);ell(root,shirt,[0,1.48,0],[.405,.30,.275]);
   ell(root,0x575c5d,[0,1.49,.252],[.344,.24,.035]);ell(root,0x26393f,[0,1.49,.279],[.301,.198,.028]);
   for(const s of [-1,1]){ell(root,0xa1e5cd,[s*.113,1.53,.309],[.03,.049,.012]);ell(root,0x7e786e,[s*.41,1.48,0],[.036,.10,.11]);tube(root,0x666d70,[s*.14,1.76,-.02],[s*.23,1.98,-.02],.018);ell(root,0xd09a55,[s*.23,1.98,-.02],[.035,.035,.035]);}
   curve(0xa1e5cd,[[-.047,1.42,.307],[0,1.405,.31],[.047,1.42,.307]],.012);
 }else if(cat){
   ell(root,0x424b59,[0,1.11,-.04],[.29,.16,.21]);ell(root,skin,[0,1.43,0],[.37,.34,.30]);ell(root,0x4a4f59,[0,1.30,.215],[.17,.105,.115]);
   ell(root,0xc8909b,[0,1.35,.311],[.045,.027,.025]);ell(root,0x181a22,[0,1.28,.318],[.04,.012,.012]);ell(root,0x495361,[0,.83,.18],[.16,.075,.029]);
   for(const s of [-1,1]){ell(root,skin,[s*.235,1.77,-.02],[.16,.23,.13],-s*.18,ear);ell(root,0xa77a88,[s*.235,1.78,.115],[.093,.14,.035],-s*.18,ear);ell(root,0xd6e99f,[s*.135,1.48,.263],[.093,.109,.044]);ell(root,0x171e21,[s*.135,1.48,.301],[.033,.075,.014]);ell(root,0xf4f5e8,[s*.153,1.519,.308],[.016,.021,.008]);ell(root,0x799d97,[s*.36,1.43,0],[.081,.135,.121]);ell(root,0x273540,[s*.40,1.43,0],[.037,.10,.09]);tube(root,0xb1c6c2,[s*.04,1.06,.172],[s*.065,.91,.198],.009);}
   curve(0x799d97,Array.from({length:15},(_,i)=>[.36*Math.cos(i*Math.PI/14),1.43+.39*Math.sin(i*Math.PI/14),-.055]),.028);
   curve(skin,[[0,.75,-.15],[.17,.66,-.29],[.36,.82,-.35],[.39,.99,-.35]],.056);ell(root,skin,[.39,.99,-.35],[.055,.06,.055]);
 }else if(alien){
   ell(root,0x776882,[0,1.12,-.025],[.25,.14,.18]);ell(root,skin,[0,1.47,-.01],[.32,.37,.29]);ell(root,skin,[0,1.30,.13],[.19,.17,.14]);ell(root,0x405d54,[0,1.28,.267],[.04,.012,.011]);ell(root,0x776882,[0,.84,.18],[.13,.055,.018]);
   for(const s of [-1,1]){ell(root,0x253238,[s*.133,1.49,.244],[.115,.144,.047],-s*.32);ell(root,0xd5e4d9,[s*.15,1.535,.281],[.025,.04,.012],-s*.32);ell(root,0x567f6a,[s*.057,1.33,.249],[.009,.013,.012]);tube(root,0xc7b8d1,[s*.065,1.07,.17],[s*.095,.94,.195],.01);ell(root,0x78b49a,[s*.26,1.36,.025],[.07,.08,.065]);}
   ell(root,0xe5bb7b,[-.115,.94,.174],[.032,.032,.016]);ell(root,0xa8d2b7,[0,1.67,.22],[.015,.015,.009]);
 }else{
   ell(root,skin,[0,1.43,0],[.35,.33,.28]);ell(root,0xb17c53,[0,1.29,.214],[.26,.19,.19]);ell(root,0x795544,[0,1.345,.382],[.14,.08,.065]);ell(root,0x795544,[0,1.2,.384],[.09,.012,.012]);ell(root,0xe5cba3,[0,.91,.19],[.095,.06,.017]);
   for(const s of [-1,1]){ell(root,0xac784f,[s*.244,1.69,-.045],[.09,.125,.075],-s*.2);ell(root,0x795544,[s*.244,1.69,.012],[.047,.07,.024],-s*.2);ell(root,0x302c28,[s*.205,1.52,.251],[.037,.048,.026]);ell(root,0xf1e7d8,[s*.20,1.535,.276],[.009,.012,.007]);ell(root,0x46362d,[s*.065,1.36,.443],[.028,.013,.01]);}
   ell(root,0xe1c7a3,[0,1.1,.08],[.17,.045,.14]);
 }
 root.userData.motion={arms,legs,strideSign:[1,-1],strideScale:.65,lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false};
 root.userData.release=()=>{geo.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());};
 return root;
}
