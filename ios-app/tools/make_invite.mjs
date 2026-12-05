import {randomBytes, createHash} from 'node:crypto';
const uid = Number(process.argv[2]), role=process.argv[3], label=process.argv.slice(4).join(' ').trim();
if(!Number.isSafeInteger(uid) || uid<1 || uid>0xffffffff || !['member','host'].includes(role) || !label || label.length>40){
 console.error('Usage: node make_invite.mjs <unique Agora UID> <member|host> <nickname>');process.exit(2);
}
const id=randomBytes(12).toString('hex'), secret=randomBytes(32).toString('base64url');
console.log(JSON.stringify({id,hash:createHash('sha256').update(secret).digest('hex'),label,role,agoraUid:uid}));
console.error('Share privately with this invitee only: '+id+'.'+secret);

