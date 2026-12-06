import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../js/native-room.js',import.meta.url),'utf8').replaceAll('export ','');
function load(globalThis){return new Function('globalThis',code+'\nreturn {hasNativeRoom,nativeRoomCall,NativeRoomSocket}')(globalThis)}
test('ordinary browsers do not activate the bridge',()=>{
  assert.equal(load({}).hasNativeRoom,false);
  assert.equal(load({webkit:{messageHandlers:{tateanaNative:{postMessage(){}}}}}).hasNativeRoom,false);
});
test('native transport opens, forwards messages, and ignores stale events',async()=>{
  const calls=[];
  const context={__tateanaNativeRoom:1,webkit:{messageHandlers:{tateanaNative:{async postMessage(data){calls.push(data);return true}}}}};
  const {NativeRoomSocket}=load(context);
  const a=new NativeRoomSocket('wss://example.invalid');let opens=0,messages=[],closes=0;
  a.onopen=()=>opens++;a.onmessage=e=>messages.push(e.data);a.onclose=()=>closes++;
  assert.equal(a.readyState,0);
  context.__tateanaSocketEvent({id:a.id,type:'open'});
  assert.equal(a.readyState,1);assert.equal(opens,1);
  context.__tateanaSocketEvent({id:a.id,type:'message',data:'hello'});
  a.send('world');a.close();
  context.__tateanaSocketEvent({id:a.id,type:'close',code:1000});
  context.__tateanaSocketEvent({id:a.id,type:'message',data:'stale'});
  assert.deepEqual(messages,['hello']);assert.equal(closes,1);assert.equal(a.readyState,3);
  assert.deepEqual(calls.map(c=>c.action),['open','send','close']);
});
