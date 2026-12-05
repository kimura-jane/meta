// Dedicated meshes based on the front reference art. Profile and back surfaces
// are interpretive, not reconstructed photographs. All models face +Z.
import { addAvatarReference } from './avatar-reference.js?v=avatars-9';

export function createMascotAvatar(T, choice) {
  const root = new T.Group();
  root.name = 'mascotModel';
  root.userData.catalogId = choice.id;
  const geometries = new Set(), materials = new Map();
  const arms = [], legs = [], strideSign = [];
  const surfaces = {};
  const own = g => (geometries.add(g), g);
  const orb = own(new T.SphereGeometry(1, 18, 12));
  const pebble = own(new T.SphereGeometry(1, 10, 7));
  const cube = own(new T.BoxGeometry(2, 2, 2));
  const zRing = own(new T.TorusGeometry(1, .16, 8, 28));
  function mat(color, roughness = .65, light = .46) {
    const key = [color, roughness, light].join('/');
    if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: light, roughness
    }));
    return materials.get(key);
  }
  function mesh(g, m, pos, scale, parent = root, name = '') {
    const o = new T.Mesh(g, m);
    o.name = name; o.position.set(...pos); o.scale.set(...scale); parent.add(o);
    return o;
  }
  const ell = (m, pos, scale, parent, name, g=orb) => mesh(g,m,pos,scale,parent,name);
  const block = (m, pos, scale, parent, name) => mesh(cube,m,pos,scale,parent,name);
  function joint(pos) {
    const j = new T.Group(); j.position.set(...pos); root.add(j); return j;
  }
  function tub(m, coords, radius, parent = root, closed = false) {
    const points=coords.map(p=>new T.Vector3(...p));
    const path=new T.CatmullRomCurve3(points,closed);
    return mesh(own(new T.TubeGeometry(path, Math.max(12,points.length*4),radius,8,closed)),m,[0,0,0],[1,1,1],parent);
  }
  function extrusion(shape, depth, bevel) {
    const g=own(new T.ExtrudeGeometry(shape,{
      depth, bevelEnabled:bevel>0, bevelThickness:bevel, bevelSize:bevel, bevelSegments:3, curveSegments:10
    }));
    g.translate(0,0,-depth/2);
    return g;
  }
  function lathe(m, profile, pos, scale, name) {
    return mesh(own(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),28)),m,pos,scale,root,name);
  }

  function rocket() {
    // The oversized yellow head, square eye frames, bent smile and ruby
    // tongue are raised geometry. The red/yellow rocket is a separate object.
    const yellow=mat(0xffcb22,.48,.52), face=mat(0xffd632,.49,.55);
    const gold=mat(0xeeb015,.47,.55), seam=mat(0xc9820b,.48,.43);
    const black=mat(0x22181c,.62,.30), white=mat(0xfff4cd,.52,.61);
    const red=mat(0xc93524,.64,.45), tip=mat(0xe55736,.64,.46);
    const navy=mat(0x28353d,.64,.40), dark=mat(0x222725,.70,.30), cyan=mat(0x339eb6,.51,.47);
    lathe(yellow,[[0,.29],[.10,.30],[.24,.39],[.30,.58],[.32,.85],[.31,1.16],[.25,1.49],[.14,1.64],[0,1.68]],[-.30,.155,-.29],[1,1,.82],'rocketHull');
    lathe(tip,[[.259,0],[.247,.065],[.184,.167],[.111,.255],[.045,.313],[0,.324]],[-.34,1.615,-.29],[1,1,.82],'redNose');
    for(const s of [-1,1]){
      const fin = new T.Shape();
      fin.moveTo(0,0); fin.quadraticCurveTo(s*.18,-.074,s*.25,-.205);
      fin.quadraticCurveTo(s*.26,-.41,s*.10,-.49); fin.lineTo(0,-.28); fin.closePath();
      mesh(extrusion(fin,.11,.020),red,[-.30+s*.205,.80,-.37],[1,1,1],root,'rearFin');
      ell(seam,[-.30+s*.142,.425,-.27],[.056,.085,.072],root,'thruster',pebble);
    }
    mesh(zRing,red,[-.443,1.245,-.091],[.114,.126,.038],root,'rocketPortRim');
    ell(cyan,[-.444,1.245,-.071],[.071,.089,.031],root,'rocketPort',pebble);

    // Round head with a flatter front plane for the original eyewear silhouette.
    ell(face,[.129,1.46,.18],[.559,.531,.419],root,'yellowHead');
    surfaces.coat=ell(navy,[.137,.746,.13],[.302,.361,.237],root,'printedShirt');
    ell(dark,[.14,.43,.132],[.285,.164,.202],root,'pants');
    ell(gold,[.14,.522,.153],[.30,.061,.228],root,'belt');
    const hx=.13, hz=.639, ey=1.552;
    for(const s of [-1,1]){
      const x=hx+s*.212;
      block(gold,[x,ey,hz],[.182,.151,.053],root,'lensFrame');
      block(yellow,[x,ey,hz+.035],[.145,.116,.031],root,'glassBevel');
      block(white,[x,ey,hz+.062],[.122,.096,.016],root,'lensWhite');
      block(black,[x+.034,ey,hz+.080],[.073,.094,.0105],root,'squarePupil');
      const temple=block(gold,[hx+s*.42,ey,.484],[.023,.033,.157],root,'glassesTemple');
      temple.rotation.y=s*.24;
      const arm=joint([hx+s*.257,.847,.15]);
      ell(navy,[s*.046,-.12,-.003],[.090,.186,.088],arm,'shortSleeve');
      ell(gold,[s*.067,-.243,.024],[.081,.051,.078],arm,'cuff');
      ell(yellow,[s*.072,-.32,.030],[.090,.089,.075],arm,'hand');
      ell(yellow,[s*.025,-.321,.077],[.040,.045,.044],arm,'thumb',pebble);
      arms.push(arm);
      const leg=joint([hx+s*.142,.394,.152]);
      ell(dark,[0,-.10,0],[.137,.164,.152],leg,'trouserLeg');
      ell(yellow,[0,-.274,.041],[.151,.106,.191],leg,'yellowShoe');
      legs.push(leg);strideSign.push(-s);
    }
    block(gold,[hx,ey+.008,.679],[.071,.042,.027],root,'frameBridge');
    const smile=[[-.253,1.322,.547],[-.174,1.241,.586],[-.047,1.200,.617],[.078,1.215,.606],[.168,1.278,.575],[.207,1.351,.548]].map(([x,y,z])=>[hx+x,y,z]);
    tub(black,smile,.025);
    const tongue=ell(red,[hx+.204,1.267,.574],[.063,.074,.037],root,'tongue',pebble);
    tongue.rotation.z=.50;
    mesh(zRing,gold,[.14,.528,.389],[.078,.086,.034],root,'beltMedallion');
    ell(cyan,[.14,.528,.412],[.051,.057,.012],root,'medallionBlue',pebble);
    tub(white,[[.153,.555,.425],[.118,.552,.425],[.115,.527,.425],[.141,.506,.425],[.161,.525,.425]],.009);
  }

  function rice() {
    // The freehand mark is modeled as a gently rounded triangle, with
    // raised ink, a small asymmetric heart, and four dark line limbs.
    const snow=mat(0xfffcf0,.83,.67), ink=mat(0x242323,.78,.38);
    const seaweed=mat(0x303a2c,.92,.38), red=mat(0xe10024,.57,.50);
    const outline=new T.Shape();
    outline.moveTo(-.58,.526);outline.bezierCurveTo(-.63,.63,-.53,.84,-.38,1.046);
    outline.bezierCurveTo(-.23,1.25,-.134,1.345,.013,1.410);
    outline.bezierCurveTo(.114,1.399,.333,1.19,.50,.933);
    outline.bezierCurveTo(.63,.734,.665,.568,.54,.497);
    outline.bezierCurveTo(.367,.398,-.430,.404,-.58,.526);
    const outer=extrusion(outline,.304,.066);
    mesh(outer,snow,[0,0,0],[1,1,1],root,'roundedRice');
    const border=[[-.557,.551,.184],[-.57,.695,.179],[-.39,1.024,.180],[-.184,1.270,.182],[.012,1.404,.182],[.221,1.245,.180],[.467,.927,.18],[.583,.678,.18],[.539,.535,.184],[.304,.467,.186],[-.071,.463,.186],[-.426,.478,.185]];
    tub(ink,border,.024,root,true).name='raisedBlackOutline';
    ell(ink,[-.089,1.130,.226],[.031,.032,.014],root,'eyeA',pebble);
    ell(ink,[.093,1.104,.224],[.029,.029,.013],root,'eyeB',pebble);
    tub(ink,[[-.237,1.045,.229],[-.176,.991,.231],[-.055,.974,.234],[.102,.968,.233],[.229,.988,.231]],.025).name='smile';
    const heart=new T.Shape();
    heart.moveTo(-.004,-.141);heart.bezierCurveTo(-.061,-.086,-.230,.013,-.168,.112);
    heart.bezierCurveTo(-.132,.171,-.035,.154,.033,.073);
    heart.bezierCurveTo(.111,.129,.211,.073,.181,.004);heart.bezierCurveTo(.154,-.075,.054,-.122,-.004,-.141);
    mesh(extrusion(heart,.027,.021),red,[-.018,.739,.234],[1,1,1],root,'redRaisedHeart');
    // Inferred back treatment: a flush nori panel for visual depth, no extra labels.
    const back=new T.Shape();
    back.moveTo(-.332,.451);back.lineTo(.343,.451);back.quadraticCurveTo(.369,.553,.324,.629);
    back.quadraticCurveTo(.006,.660,-.320,.63);back.quadraticCurveTo(-.354,.544,-.332,.451);
    mesh(extrusion(back,.028,.017),seaweed,[0,0,-.177],[1,1,1],root,'noriPanel');

    for(const s of [-1,1]){
      const arm=joint([s*.49,.844,.174]);
      tub(ink,[[s*-.092,-.060,.023],[s*.034,.017,.022],[s*.180,.090,.001]],.033,arm);
      arms.push(arm);
      const leg=joint([s*.17,.485,.179]);
      tub(ink,[[0,0,.012],[s*.010,-.192,.008],[s*.025,-.351,.021],[s*.079,-.375,.045]],.037,leg);
      legs.push(leg);strideSign.push(-s);
    }
  }

  function pixel() {
    // Original pixels are interpreted as an intentionally stepped sculpt.
    // Eyes are black/white solid inserts inside actual sage-green frames.
    const darkest=mat(0x090709,.8,.26), plum=mat(0x29112f,.83,.38), pink=mat(0xe78fae,.8,.52);
    const berry=mat(0xc54469,.87,.46), blush=mat(0xf2b0c6,.76,.58), pale=mat(0xf2d2df,.75,.61);
    const green=mat(0x5f9b64,.73,.59), darkGreen=mat(0x3b7645,.81,.49), white=mat(0xfffdf4,.78,.64);
    const brown=mat(0xaa8545,.84,.52), lightBrown=mat(0xbe9655,.84,.52), darkBrown=mat(0x72552d,.84,.43);
    const rows=[
      '     pprp     ',
      '   pprrrppp   ',
      '  prrrppprrp  ',
      ' pprpPPPPprrp ',
      'prrPPkkkkPprrp',
      'prPPkkkkkkPrpp',
      'rrPkkkkkkkkPrr',
      'rpPkkkkkkkkPpr',
      'rpPkkkkkkkkPrr',
      'rrPPkkkkkkPrrp',
      'prrPPkkkkPprrp',
      ' pprrPPPPprrp ',
      '  rrpPPprrrp  ',
      '   ppprrppp   ',
      '     ppp      '
    ];
    const cell=.069, zStep=.242;
    // Adjacent x runs are merged within each row, reducing draw calls.
    const colors={p:pink,r:berry,P:pale,k:plum};
    for(let j=0;j<rows.length;j++){
      const row=rows[j];
      let i=0;
      while(i<row.length){
        const c=row[i];let end=i+1;
        while(end<row.length&&row[end]===c)end++;
        if(colors[c]) {
          const x=(i+end-14)*.5*cell, y=1.972-j*cell;
          const hx=(end-i)*cell/2+.00025,hy=cell/2+.00025;
          if(c==='k') {
            block(j%2===0?pink:berry,[x,y,-.075],[hx,hy,.168],root,'pixelBack');
            block(colors[c],[x,y,.168],[hx,hy,.073],root,'faceInner');
          } else block(colors[c],[x,y,0],[hx,hy,zStep],root,'pixelRun');
        }
        i=end;
      }
    }
    for(const s of [-1,1]){
      const x=s*.226;
      block(green,[x,1.54,.277],[.215,.167,.055],root,'greenFrame');
      block(white,[x,1.54,.328],[.151,.114,.021],root,'squareSclera');
      block(darkest,[x+.058,1.54,.350],[.079,.112,.012],root,'squarePupil');
      block(darkGreen,[s*.453,1.57,.198],[.074,.038,.106],root,'glassesArm');
      const arm=joint([s*.338,.992,.007]);
      block(lightBrown,[s*.048,-.113,0],[.097,.174,.135],arm,'squareSleeve');
      block(brown,[s*.060,-.305,.006],[.078,.084,.117],arm,'squareHand');
      arms.push(arm);
      const leg=joint([s*.133,.519,.014]);
      block(darkBrown,[s*.030,-.207,0],[.101,.223,.143],leg,'brownLeg');
      block(brown,[s*.009,-.399,.035],[.101,.098,.180],leg,'squareBoot');
      legs.push(leg);strideSign.push(-s);
    }
    block(green,[0,1.557,.291],[.074,.044,.057],root,'glassesBridge');
    block(plum,[0,1.250,.250],[.133,.042,.014],root,'pixelMouth');
    block(blush,[0,1.078,.228],[.105,.041,.026],root,'pinkTie');
    block(brown,[0,.761,0],[.305,.267,.158],root,'brownBody');
    block(darkBrown,[0,.551,0],[.241,.072,.147],root,'waist');
    block(white,[0,.899,.160],[.139,.098,.024],root,'bib');
    block(white,[0,.963,.166],[.095,.056,.024],root,'bibStep');
    block(lightBrown,[0,.816,-.161],[.234,.152,.028],root,'backPanel');
    block(pale,[-.266,1.178,-.243],[.045,.035,.011],root,'pinkPixel');
  }

  switch(choice.id) {
    case 'IMG_3269': rocket(); break;
    case 'onigiriya_kanatake_512': rice(); break;
    case 'IMG_3902': pixel(); break;
    default: throw new Error('Unknown mascot: ' + choice.id);
  }
  root.userData.motion = {
    arms, legs, strideSign, armBase:arms.map(a=>a.rotation.x),
    lastX:0,lastZ:0,heading:0,swing:0,phase:0,initialized:false,
    strideScale: choice.id === 'onigiriya_kanatake_512' ? .66 : .73
  };
  root.userData.release = () => {
    geometries.forEach(g=>g.dispose());
    materials.forEach(m=>m.dispose());
  };
  if(choice.id==='IMG_3269') addAvatarReference(T,root,choice,surfaces,{});
  return root;
}
