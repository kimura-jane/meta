import test from 'node:test';
import assert from 'node:assert/strict';
import sdk from 'agora-token/src/AccessToken2.js';
import {configuration,mint,authorize,TTL} from './issuer.mjs';
const env={AGORA_APP_ID:'a'.repeat(32),AGORA_APP_CERTIFICATE:'b'.repeat(32),IOS_AGORA_CHANNEL:'ios-test-channel',IOS_VOICE_ISSUER_SECRET:'c'.repeat(32),AGORA_COHOST_AUTH_VERIFIED:'1'};
test('requires co-host check and authenticates issuer credentials',()=>{
 assert.throws(()=>configuration({...env,AGORA_COHOST_AUTH_VERIFIED:'0'}));
 const conf=configuration(env);
 assert.ok(authorize(conf,'Bearer '+env.IOS_VOICE_ISSUER_SECRET));
 assert.ok(!authorize(conf,'Bearer '+'z'.repeat(32)));
});
test('Agora token is signed for a specific UID/channel and allows audio publish only for speakers',()=>{
 const conf=configuration(env);
 for(const [role,expected] of [['listener',[1]],['speaker',[1,2]]]){
   const grant=mint(conf,{uid:101,channel:conf.channel,role});
   const t=new sdk.AccessToken2();
   assert.ok(t.from_string(grant.token));assert.equal(t.expire,TTL);
   const rtc=t.services[0];
   assert.equal(String(rtc.__uid),'101');assert.equal(String(rtc.__channel_name),conf.channel);
   assert.deepEqual(Object.keys(rtc.__privileges).map(Number),expected);
 }
 assert.throws(()=>mint(conf,{uid:0,channel:conf.channel,role:'listener'}));
 assert.throws(()=>mint(conf,{uid:101,channel:'different',role:'speaker'}));
});
