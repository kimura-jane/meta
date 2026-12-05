import test from 'node:test';
import assert from 'node:assert/strict';
import Server from '../../party/server.ts';
import {DAY, hashSecret} from '../../party/moderation.ts';

const descriptors = [['host00000001','管理者','host',100],['member000001','参加者A','member',101],['member000002','参加者B','member',102]];
const secret=(i)=>'LOCAL_TEST_ONLY_' + String(i).repeat(38);
const roster=await Promise.all(descriptors.map(async ([id,label,role,agoraUid],i)=>({id,label,role,agoraUid,hash:await hashSecret(secret(i))})));
const fixture={IOS_STAGING_INVITE_ONLY:'1',IOS_INVITES_JSON:JSON.stringify(roster),IOS_CHAT_FILTER_TERMS:'TEST-FILTER',IOS_REPORT_RETENTION_DAYS:'30'};
function setup(env=fixture,initial=new Map()){
  const clients = new Map();
  const alarms=[];
  const storage={
    get: async k=>initial.get(k),
    put: async (k,v)=>{initial.set(k,structuredClone(v));},
    delete: async k=>initial.delete(k),
    list: async ({prefix,limit=Infinity})=>new Map([...initial].filter(([k])=>k.startsWith(prefix)).slice(0,limit)),
    setAlarm: async t=>alarms.push(t)
  };
  const server=new Server({env,storage,getConnections:()=>clients.values()});
  function open(id){
    const inbox=[],closed=[];
    const connection={id,send:m=>inbox.push(JSON.parse(m)),close:(...a)=>closed.push(a)};
    clients.set(id,connection);
    server.onConnect(connection,{request:{url:'https://stage.example.org/party/ios-example'}});
    const send=(type,fields={})=>server.onMessage(JSON.stringify({type,...fields}),connection);
    const last=type=>inbox.findLast(x=>x.type===type);
    const auth=(i,host=false)=>send(host?'hostAuth':'auth',{password:descriptors[i][0]+'.'+secret(i)});
    return {inbox,closed,send,last,auth,close:()=>{clients.delete(id);server.onClose(connection);}};
  }
  return {server,open,storage,initial,alarms};
}
test('staging rejects missing or invalid roster and ordinary room default remains unchanged',async()=>{
  const missing=setup({IOS_STAGING_INVITE_ONLY:'1'}).open('visitor');
  assert.equal(missing.closed[0][0],1011);
  assert.equal(setup({}).open('public').last('initMin').authRequired,false);
  const s=setup(),y=s.open('visitor');
  assert.equal(y.last('initMin').authRequired,true);
  await y.send('requestInit');assert.equal(y.last('init'),undefined);
  await y.auth(1,true);assert.equal(y.last('hostAuthResult').ok,false);
  await y.auth(1);assert.equal(y.last('moderationIdentity').id,descriptors[1][0]);
  const h=s.open('host');await h.auth(0,true);
  await h.send('disableSecretMode');assert.equal(s.server.secretMode,true);
});
test('reports acknowledge only saved data, are host-visible only, update status, and expire',async()=>{
  const s=setup(), h=s.open('h'),a=s.open('a'),b=s.open('b');
  await Promise.all([h.auth(0,true),a.auth(1),b.auth(2)]);
  await a.send('moderationReport',{subjectId:descriptors[2][0],category:'privacy',note:'test case'});
  const id=a.last('moderationReceipt').id;
  const record=s.initial.get('moderation:reports:'+id);
  assert.equal(record.subjectId,descriptors[2][0]);
  assert.equal(record.expiresAt-record.createdAt,30*DAY);
  assert.equal(s.alarms.at(-1),record.expiresAt);
  await b.send('moderationQueue');assert.equal(b.last('moderationQueue'),undefined);
  await h.send('moderationQueue');assert.equal(h.last('moderationQueue').reports[0].id,id);
  await h.send('moderationMark',{id,status:'resolved'});
  assert.equal(s.initial.get('moderation:reports:'+id).status,'resolved');
  s.initial.get('moderation:reports:'+id).expiresAt=Date.now()-1;
  await s.server.onAlarm();assert.equal(s.initial.has('moderation:reports:'+id),false);
});
test('stable block survives reconnect and maps to the target Agora UID',async()=>{
  const s=setup();let a=s.open('a');const b=s.open('b');
  await a.auth(1);await b.auth(2);
  await a.send('moderationBlock',{subjectId:descriptors[2][0],blocked:true});
  assert.deepEqual(a.last('moderationBlocks').blockedAgora,[102]);
  a.close();a=s.open('reconnected');await a.auth(1);
  assert.deepEqual(a.last('moderationIdentity').blockedAgora,[102]);
  assert.equal(a.last('init').users.b,undefined);
  await b.send('chat',{message:'hello',name:'spoof'});assert.equal(a.last('chat'),undefined);
  await a.send('moderationBlock',{subjectId:descriptors[2][0],blocked:false});
  await b.send('chat',{message:'hello',name:'spoof'});
  assert.equal(a.last('chat').name,descriptors[2][1]);
  await b.send('chat',{message:'ＴＥＳＴ－ＦＩＬＴＥＲ'});assert.equal(b.last('moderationError').code,'CHAT_FILTERED');
});
test('audio grant needs a verified speaker role and an isolated issuer',async()=>{
  const env={...fixture,IOS_VOICE_ISSUER_URL:'https://issuer.example.org/issue',IOS_VOICE_ISSUER_SECRET:'local-test-only-credential-xxyyzz-aa', IOS_AGORA_CHANNEL:'ios-test-audio'};
  const s=setup(env),a=s.open('a'),host=s.open('h');await a.auth(1);await host.auth(0,true);
  const prior=globalThis.fetch;
  const records=[];
  globalThis.fetch=async(url,opt)=>{
    const v=JSON.parse(opt.body);records.push(v);
    return new Response(JSON.stringify({...v,appId:'a'.repeat(32),token:'006'+ 'a'.repeat(80),ttl:300}),{status:200});
  };
  try {
    await a.send('stagingVoiceToken',{role:'speaker',requestId:crypto.randomUUID()});assert.equal(records.length,0);
    await a.send('stagingVoiceToken',{role:'listener',requestId:crypto.randomUUID()});assert.deepEqual(records[0],{uid:101,role:'listener',channel:env.IOS_AGORA_CHANNEL});
    await a.send('requestSpeak');await host.send('approveSpeak',{userId:'a'});
    await a.send('stagingVoiceToken',{role:'speaker',requestId:crypto.randomUUID()});
    assert.equal(a.last('stagingVoiceGrant').role,'speaker');
    await host.send('kickSpeaker',{userId:'a'});
    await a.send('stagingVoiceToken',{role:'speaker',requestId:crypto.randomUUID()});
    assert.equal(records.length,2);assert.ok(a.last('stagingVoiceDenied'));
  } finally {globalThis.fetch=prior;}
});
