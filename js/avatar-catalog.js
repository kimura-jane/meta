import {AVATAR_BASE,normalizeAvatarUrl,DEFAULT_AVATAR_ID} from './avatar-roster.js?v=20-20261208';
export {DEFAULT_AVATAR_ID} from './avatar-roster.js?v=20-20261208';
const specs=[
  ['12444.png', 'テリア（大きめ）', 'terrier', {fur:0x946436, back:0x4f4030, chibi:true}],
  ['12555.png', 'テリア（すらっと）', 'terrier', {fur:0xa47546, back:0x58493a}],
  ['IMG_1677.png', '緑のパーカー', 'person', {skin:0xf1c7aa, hair:0x762db1, shirt:0x56b617, pants:0x242225, shoes:0xe8e8dc, style:'hoodie', tailored:'green'}],
  ['IMG_1861.png', '銀髪のパンダフード', 'person', {skin:0xffd0c9, hair:0xc4b9d6, shirt:0xded6f1, pants:0x31283e, shoes:0x31283e, style:'panda', cute:true}],
  ['IMG_1889.png', '白いパンダパーカー', 'person', {skin:0xf2ceb8, hair:0xbebcc2, shirt:0xeeede5, pants:0x28262a, shoes:0xeeede5, style:'panda'}],
  ['IMG_2958.png', '白いドレス', 'person', {skin:0xf1c7aa, hair:0x211e23, shirt:0xf2e8d0, pants:0xf2e8d0, shoes:0xd1b899, style:'dress', tailored:'gown'}],
  ['IMG_3264.model', '青いスポーツウェア', 'resident', {"skin":8738365,"hair":3155233,"shirt":2646189,"pants":2373465,"shoes":3091241,"style":"sport","accent":7651019,"body":1.05,"hairStyle":"short","glasses":"sun"}],
  ['onigiriya_kanatake_512.png', 'おにぎり屋かなたけ', 'rice', {}],
  ['city_30m_a.model', '黒いパーカー', 'resident', {"skin":12815977,"hair":3681575,"shirt":2631722,"inner":15328476,"pants":6710603,"shoes":2237478,"style":"hoodie","body":1.05,"hairStyle":"short","beard":true,"cap":true,"glasses":"sun"}],
  ['city_30m_b.model', 'チェックシャツ', 'resident', {"skin":14725516,"hair":3614494,"shirt":8797492,"inner":15261649,"pants":3625324,"shoes":7492153,"style":"plaid","body":1.05,"hairStyle":"wave","beard":true}],
  ['city_30f_a.model', 'オリーブジャケット', 'resident', {"skin":15054221,"hair":13939831,"shirt":5265731,"inner":15854822,"pants":10201790,"shoes":15855335,"style":"jacket","female":true,"body":0.88,"hairStyle":"bun"}],
  ['city_30f_b.model', 'キャップとパーカー', 'resident', {"skin":13015677,"hair":9467997,"shirt":3683898,"pants":12760472,"shoes":2697515,"style":"hoodie","female":true,"body":0.91,"hairStyle":"bob","cap":true,"headphones":true,"bag":true}],
  ['city_50m_a.model', 'レザージャケット', 'resident', {"skin":13081217,"hair":7828590,"shirt":2697256,"inner":14736082,"pants":3951712,"shoes":3353639,"style":"jacket","body":1.13,"hairStyle":"short","beard":true,"glasses":"sun","mature":true}],
  ['city_50m_b.model', '柄シャツとハット', 'resident', {"skin":13015671,"hair":7827559,"shirt":12891531,"pants":6840395,"shoes":3617324,"style":"pattern","body":1.26,"hairStyle":"short","beard":true,"hat":true,"glasses":"clear","mature":true}],
  ['city_50f_a.model', 'カーディガンとストール', 'resident', {"skin":14792345,"hair":7694943,"shirt":13154725,"inner":15788250,"pants":3420727,"shoes":6836798,"style":"cardigan","female":true,"body":1.02,"hairStyle":"bob","glasses":"clear","scarf":true,"mature":true}],
  ['city_50f_b.model', 'デニムジャケット', 'resident', {"skin":14132869,"hair":7227444,"shirt":4415871,"inner":2632235,"pants":6837323,"shoes":6637109,"style":"jacket","female":true,"body":1.05,"hairStyle":"long","skirt":true,"mature":true}],
  ['fan_m_a.model', 'ライブファン・タオル', 'resident', {"skin":14726297,"hair":2630954,"shirt":2368295,"pants":6579278,"shoes":2500138,"style":"tee","body":1.3,"hairStyle":"short","glasses":"clear","towel":true,"bag":true,"fan":true}],
  ['fan_m_b.model', 'ライブファン・ヘッドホン', 'resident', {"skin":14793117,"hair":3157035,"shirt":4144709,"inner":11117734,"pants":6907728,"shoes":8484519,"style":"jacket","body":0.91,"hairStyle":"short","glasses":"clear","headphones":true,"bag":true,"badge":true}],
  ['fan_f_a.model', 'ライブファン・リボン', 'resident', {"skin":15253157,"hair":3155497,"shirt":9070495,"pants":3158068,"shoes":2697259,"style":"hoodie","female":true,"body":0.88,"hairStyle":"twin","skirt":true,"shortSkirt":true,"bag":true,"badge":true}],
  ['fan_f_b.model', 'ライブファン・淡色パーカー', 'resident', {"skin":14924710,"hair":3156010,"shirt":13153480,"pants":10656678,"shoes":15262941,"style":"hoodie","female":true,"body":0.98,"hairStyle":"bob","skirt":true,"glasses":"clear","bag":true,"badge":true}],
];
export const AVATAR_CATALOG=specs.map(([file,label,kind,config])=>({id:file.substring(0,file.lastIndexOf('.')),file,label,kind,config}));
const choices=new Map(AVATAR_CATALOG.map(choice=>[choice.id,choice]));
const urls=new Map(AVATAR_CATALOG.map(choice=>[AVATAR_BASE+choice.file+'?avatar=3d',choice]));
export function avatarUrl(id) {
  const choice=choices.get(id);
  return choice?AVATAR_BASE+choice.file+'?avatar=3d':null;
}
export function modelForAvatarUrl(url) {
  return urls.get(normalizeAvatarUrl(url)) || undefined;
}
export const DEFAULT_AVATAR_CHOICE=choices.get(DEFAULT_AVATAR_ID);
