import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {AVATAR_CATALOG,avatarUrl,modelForAvatarUrl,DEFAULT_AVATAR_ID} from '../js/avatar-catalog.js';
import {createCatalogModel} from '../js/catalog-models.js';
import {normalizeAvatarUrl,AVATAR_BASE} from '../js/avatar-roster.js';
test('24 allowed models, including four approved mascots',()=>{
  assert.equal(AVATAR_CATALOG.length,24);
  assert.equal(new Set(AVATAR_CATALOG.map(a=>a.id)).size,24);
  assert.deepEqual(AVATAR_CATALOG.slice(0,8).map(a=>a.id),['12444','12555','IMG_1677','IMG_1861','IMG_1889','IMG_2958','IMG_3264','onigiriya_kanatake_512']);
  assert.equal(AVATAR_CATALOG.filter(a=>a.kind==='resident').length,13);
  for(const a of AVATAR_CATALOG){
    const url=avatarUrl(a.id,'2d');
    assert.ok(url.endsWith('?avatar=3d'));
    assert.equal(normalizeAvatarUrl(url),url);
    assert.equal(modelForAvatarUrl(url).id,a.id);
    const model=createCatalogModel(THREE,a);
    assert.equal(model.userData.catalogId,a.id);
    assert.ok(model.userData.motion.legs.length>0,a.id+' needs walking joints');
    assert.ok(Array.isArray(model.userData.motion.arms),a.id+' needs motion schema');
    if(a.kind==='terrier')assert.equal(model.userData.motion.legs.length,4);
    else assert.ok(model.userData.motion.arms.length>0,a.id+' needs arm joints');
    let meshCount=0;model.traverse(o=>{if(o.isMesh)meshCount++;});assert.ok(meshCount>4);
    const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    assert.ok(Number.isFinite(size.y)&&size.y>.5&&size.y<4,a.id);
    model.userData.release();
  }
  assert.ok(avatarUrl(DEFAULT_AVATAR_ID));
  for(const id of ['IMG_3327','IMG_3898','IMG_3901','dogu-3d'])assert.equal(avatarUrl(id),null);
  assert.equal(normalizeAvatarUrl(AVATAR_BASE+'IMG_3264.png'),avatarUrl('IMG_3264'));
  assert.equal(normalizeAvatarUrl(AVATAR_BASE+'IMG_3898.png'),null);
  assert.equal(normalizeAvatarUrl('https://example.com/image.png'),null);
});

test('resident meshes have blended skin weights and articulated knees/elbows',()=>{
  for(const a of AVATAR_CATALOG.filter(a=>a.kind==='resident')){
    const model=createCatalogModel(THREE,a);
    assert.equal(model.userData.rigVersion,2);
    let skins=0,triangles=0,blended=0;
    model.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3;
      if(!o.isSkinnedMesh)return;
      skins++;assert.equal(o.skeleton.bones.length,2,a.id);
      const weights=g.attributes.skinWeight;
      for(let i=0;i<weights.count;i++){
        const x=weights.getX(i),y=weights.getY(i);
        assert.ok(Math.abs(x+y-1)<1e-5&&x>=0&&y>=0,a.id);
        if(x>.01&&y>.01)blended++;
      }
    });
    assert.ok(skins>=4&&blended>0,a.id);
    assert.ok(triangles<95000,a.id+' triangle budget '+triangles);
    const m=model.userData.motion;m.swing=.5;model.userData.pose(.4);
    assert.ok(m.legs[0].children[0].isBone);
    assert.ok(m.arms[0].children[0].rotation.x<-.1);
    assert.ok(m.legs[1].children[0].rotation.x>.1);
    model.updateMatrixWorld(true);model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
    model.userData.release();
  }
});

test('former older resident slots now use younger adult designs, with saved IDs preserved',()=>{
  const ids=["city_50m_a","city_50m_b","city_50f_a","city_50f_b"];
  for(const id of ids){const a=AVATAR_CATALOG.find(a=>a.id===id);assert.ok(a);assert.equal(a.config.mature,undefined);assert.equal(a.config.beard,undefined);assert.equal(modelForAvatarUrl(avatarUrl(id)).id,id);}
});

test('four approved mascot models have walk joints and normalized wire IDs',()=>{for(const id of ['black_cat','tv_robot','alien','capybara']){const choice=modelForAvatarUrl(avatarUrl(id));assert.equal(choice.kind,'live-mascot');const m=createCatalogModel(THREE,choice);assert.equal(m.userData.motion.arms.length,2);assert.equal(m.userData.motion.legs.length,2);m.userData.release();}});
