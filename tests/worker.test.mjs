import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { randomBytes } from 'node:crypto';

const base = 'ws://127.0.0.1:8787/parties/main/main-stage';
const origin = 'https://kimura-jane.github.io';
const delay = ms => new Promise(r => setTimeout(r, ms));

function connect(name, pageOrigin = origin, safetyToken = randomBytes(32).toString('hex')) {
  const ws = new WebSocket(base + '?name=' + encodeURIComponent(name), { origin: pageOrigin });
  const queue = [];
  ws.on('message', data => queue.push(JSON.parse(data.toString())));
  ws.on('open',()=>ws.send(JSON.stringify({type:'requestInit',userName:name,safetyToken})));
  ws.on('error', () => {});
  return {
    ws, queue,
    send(type, extra = {}) { ws.send(JSON.stringify({ type, ...extra })); },
    async next(type, predicate = () => true) {
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const i = queue.findIndex(m => m.type === type && predicate(m));
        if (i >= 0) return queue.splice(i, 1)[0];
        if (ws.readyState === WebSocket.CLOSED) throw new Error('Socket closed waiting for ' + type);
        await delay(20);
      }
      throw new Error('Timeout: ' + type);
    }
  };
}

test('public access, host auth, chat, motion, stage permissions, private room', async () => {
  const health = await fetch('http://127.0.0.1:8787/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).protocol, 1);
  const a = connect('host-test'), b = connect('guest-test', 'https://meta-bf3.pages.dev');
  let c;
  try {
    const ai = await a.next('initMin'), bi = await b.next('initMin');
    assert.notEqual(ai.yourId, bi.yourId);
    await a.next('init'); await b.next('init');
    b.send('hostAuth', { password: 'wrong-test-password' });
    assert.equal((await b.next('hostAuthResult')).ok, false);
    b.send('announce', { message: 'unauthorized' });
    assert.equal((await b.next('error')).code, 'NOT_HOST');
    a.send('hostAuth', { password: 'local-test-host' });
    assert.equal((await a.next('hostAuthResult')).ok, true);
    b.send('chat',{message:'死 ね'});
    assert.equal((await b.next('error')).code,'CONTENT_REJECTED');
    b.send('chat', { message: 'chat-test', name: 'forged-name' });
    const chat = await a.next('chat');
    assert.equal(chat.message, 'chat-test');
    assert.equal(chat.name, 'guest-test');
    b.send('reportUser',{targetId:ai.yourId,reason:'harassment'});
    await b.next('reportAccepted');
    const reports=await a.next('safetyState',s=>s.reports.length>0);
    assert.equal(reports.reports[0].reason,'harassment');
    a.send('resolveReport',{reportId:reports.reports[0].id});
    await a.next('safetyState',s=>s.reports.length===0);
    for(const id of ['black_cat','tv_robot','alien','capybara']){
      const imageUrl='https://raw.githubusercontent.com/kimura-jane/meta/main/chara/'+id+'.model?avatar=3d';
      b.send('avatarChange',{imageUrl});
      assert.equal((await a.next('avatarChange',m=>m.imageUrl===imageUrl)).imageUrl,imageUrl);
    }
    b.send('position', { x: 1, y: 0, z: 2 });
    assert.equal((await a.next('position')).x, 1);
    b.send('requestSpeak');
    const req = await a.next('speakRequest');
    a.send('approveSpeak', { userId: req.userId });
    await b.next('speakApproved');
    a.send('kickSpeaker', { userId: req.userId });
    await b.next('kicked');
    a.send('setSecretMode', { value: true });
    await b.next('secretModeChanged', m => m.value === true);
    assert.equal((await b.next('initMin')).authRequired, true);
    c = connect('locked-test');
    assert.equal((await c.next('initMin')).authRequired, true);
    b.send('chat', { message: 'blocked-test' });
    await delay(200);
    assert.ok(!a.queue.some(m => m.type === 'chat' && m.message === 'blocked-test'));
    c.send('auth', { password: 'local-test-room' });
    await c.next('authOk');
    c.send('requestInit', { userName: 'locked-test' });
    await c.next('init');
    a.send('disableSecretMode');
    await c.next('secretModeChanged', m => m.value === false);
  } finally {
    for (const client of [a,b,c]) if (client) client.ws.terminate();
  }
});

test('installation block persists after reconnect; only hosts can ban',async()=>{
 const token=randomBytes(32).toString('hex');
 const h=connect('moderator'),g=connect('guest',origin,token);let retry;
 try {
  const hi=await h.next('initMin'),gi=await g.next('initMin');
  await h.next('init');const init=await g.next('init');const key=init.users[gi.yourId].safetyId;
  h.send('hostAuth',{password:'local-test-host'});await h.next('hostAuthResult');
  g.send('banUser',{safetyId:key});assert.equal((await g.next('error')).code,'NOT_HOST');
  h.send('banUser',{safetyId:key});await g.next('error',e=>e.code==='BANNED');
  await h.next('safetyState',s=>s.bans.some(b=>b[0]===key));
  retry=connect('renamed',origin,token);
  await retry.next('error',e=>e.code==='BANNED');
  h.send('unbanUser',{safetyId:key});await h.next('safetyState',s=>!s.bans.some(b=>b[0]===key));
 }finally{for(const c of [h,g,retry])if(c)c.ws.terminate();}
});
