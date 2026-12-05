import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import sdk from 'agora-token/src/AccessToken2.js';
const {AccessToken2,ServiceRtc}=sdk;
export const TTL=300;

export function configuration(env=process.env) {
  const {AGORA_APP_ID:appId, AGORA_APP_CERTIFICATE:certificate, IOS_AGORA_CHANNEL:channel,
    IOS_VOICE_ISSUER_SECRET:key, AGORA_COHOST_AUTH_VERIFIED:verified}=env;
  if(![appId,certificate].every(v=>typeof v==='string' && /^[a-f0-9]{32}$/i.test(v)) ||
     typeof channel!=='string' || !/^ios-[A-Za-z0-9_-]{8,55}$/.test(channel) ||
     typeof key!=='string' || key.length<32 || verified!=='1'){
    throw new Error('Dedicated Agora and server-only credentials must be verified before starting.');
  }
  return {appId,certificate,channel,key};
}

export function authorize(config,value='') {
  const a=Buffer.from(value),b=Buffer.from('Bearer '+config.key);
  return a.length===b.length && timingSafeEqual(a,b);
}

export function mint(config,{role,uid,channel}) {
  if(channel!==config.channel || !Number.isSafeInteger(uid) || uid<1 || uid>0xffffffff ||
     !['listener','speaker'].includes(role)) throw new Error('Unsupported voice grant');
  const token=new AccessToken2(config.appId,config.certificate,0,TTL);
  const service=new ServiceRtc(channel,uid);
  service.add_privilege(ServiceRtc.kPrivilegeJoinChannel,TTL);
  if(role==='speaker') service.add_privilege(ServiceRtc.kPrivilegePublishAudioStream,TTL);
  token.add_service(service);
  return {appId:config.appId,channel,uid,role,token:token.build(),ttl:TTL};
}

export function server(config) {
  return createServer(async (req,res)=>{
    function finish(code, body) {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(body));
    }
    if(req.method!=='POST' || req.url!=='/issue') return finish(404,{error:'not_found'});
    if(!authorize(config,req.headers.authorization)) return finish(401,{error:'unauthorized'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return finish(415,{error:'expected_json'});
    let payload='';
    try {
      for await(const chunk of req){
        payload+=chunk;
        if(payload.length>1024){finish(413,{error:'invalid_request'});return;}
      }
      finish(200,mint(config,JSON.parse(payload)));
    } catch { finish(400,{error:'invalid_request'}); }
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  server(configuration()).listen(Number(process.env.PORT || '8080'),'0.0.0.0');
}
