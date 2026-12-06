import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfileStore, PROFILE_KEY } from '../js/profile.js';
const choices = new Set(['a','b']);
function memory() {const m = new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}}
test('name, avatar, color, and ID survive restart', () => {
  const storage=memory(), a=createProfileStore(choices,storage), first=a.get();
  assert.ok(a.update({name:'縄文',avatarId:'a',avatarMode:'2d',visibleNames:false,notifications:false}));
  const b=createProfileStore(choices,storage).get();
  assert.deepEqual(b,{...first,name:'縄文',avatarId:'a',avatarMode:'2d',visibleNames:false,notifications:false});
});
test('unknown avatars and injected credentials are discarded',()=>{
  const storage=memory();const a=createProfileStore(choices,storage);
  a.update({avatarId:'invalid',hostAuthed:true,password:'test'});
  assert.equal(a.get().avatarId,null); assert.equal(a.get().hostAuthed,undefined);assert.equal(a.get().password,undefined);
});
test('storage unavailable or corrupted is nonfatal',()=>{
  const storage=memory();storage.setItem(PROFILE_KEY,'invalid json');assert.ok(createProfileStore(choices,storage).get().name);
  const bad={getItem(){throw Error()},setItem(){throw Error()}};
  const a=createProfileStore(choices,bad);assert.equal(a.update({name:'test'}),false);assert.equal(a.get().name,'test');
});
