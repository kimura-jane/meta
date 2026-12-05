import { DOGU_ID, DOGU_URL } from './dogu-avatar.js?v=avatars-7';

const base = 'https://raw.githubusercontent.com/kimura-jane/meta/main/chara/';
const specs = [
  ['12444.png', 'テリア（大きめ）', 'terrier', {fur:0x946436, back:0x4f4030, chibi:true}],
  ['12555.png', 'テリア（すらっと）', 'terrier', {fur:0xa47546, back:0x58493a}],
  ['IMG_1677.png', '緑のパーカー', 'person', {skin:0xf1c7aa, hair:0x762db1, shirt:0x56b617, pants:0x242225, shoes:0xe8e8dc, style:'hoodie', tailored:'green'}],
  ['IMG_1861.png', '銀髪のパンダフード', 'person', {skin:0xffd0c9, hair:0xc4b9d6, shirt:0xded6f1, pants:0x31283e, shoes:0x31283e, style:'panda', cute:true}],
  ['IMG_1889.png', '白いパンダパーカー', 'person', {skin:0xf2ceb8, hair:0xbebcc2, shirt:0xeeede5, pants:0x28262a, shoes:0xeeede5, style:'panda'}],
  ['IMG_2958.png', '白いドレス', 'person', {skin:0xf1c7aa, hair:0x211e23, shirt:0xf2e8d0, pants:0xf2e8d0, shoes:0xd1b899, style:'dress', tailored:'gown'}],
  ['IMG_3264.png', '青ユニフォームとサングラス', 'person', {skin:0x84513d, hair:0x261e27, shirt:0x1249ae, pants:0x1647a4, socks:0xb52039, shoes:0xc12940, style:'sport', accent:0xe23c57, pattern:'fleck', glasses:true, tailored:'cobalt'}],
  ['IMG_3267.png', '赤いユニフォーム 10', 'person', {skin:0x59362a, hair:0x2a2120, shirt:0xa4182b, pants:0x202124, socks:0x222024, shoes:0x7b4c38, style:'sport', accent:0xfbc264, number:10, buzz:true}],
  ['IMG_3269.png', 'ロケットと黄色のヒーロー', 'rocket', {}],
  ['IMG_3325.png', 'ネイビーのスーツ（腕を広げる）', 'person', {skin:0xdca98c, hair:0x3e3230, shirt:0x262637, pants:0x303045, shoes:0x211d1e, style:'suit', accent:0xc5a58d, pose:'open', glasses:true}],
  ['IMG_3326.png', 'ブルーのスーツ（手を振る）', 'person', {skin:0xdca98c, hair:0x332d2d, shirt:0x28374c, pants:0x2c3f65, shoes:0x282631, style:'suit', accent:0x74a3d6, pose:'wave', glasses:true}],
  ['IMG_3327.webp', '赤いユニフォーム 5', 'person', {skin:0xffd7b8, hair:0xb49b69, shirt:0xe23c40, pants:0xc93242, socks:0xf5dadd, shoes:0xe8ebf0, style:'sport', accent:0xffece7, number:5, cute:true}],
  ['IMG_3328.webp', 'ピンクの魔人', 'genie', {}],
  ['IMG_7483.png', '赤と金のアーマー', 'armor', {}],
  ['onigiriya_kanatake_512.png', 'おにぎり屋かなたけ', 'rice', {}],
  ['IMG_3898.png', '緑髪のサッカー選手', 'person', {skin:0xe3a886, hair:0x6bbe53, shirt:0x752abf, pants:0xdfedee, socks:0xecf2dc, shoes:0x33b3b2, style:'sport', accent:0x2be2dc, pattern:'bands', ball:true, cute:true, twin:true}],
  ['IMG_3899.png', '紺ユニフォーム 10', 'person', {skin:0xd4a68c, hair:0x553b2b, shirt:0x1c2c48, pants:0x1a2844, socks:0x202d4c, shoes:0x49b3ba, style:'sport', accent:0xec4866, number:10, ball:true, pony:true}],
  ['IMG_3900.png', '青迷彩ユニフォーム', 'person', {skin:0xe1ad8e, hair:0x45332b, shirt:0x2364ba, pants:0x183856, socks:0x2598dc, shoes:0xece7de, style:'sport', accent:0x5cbaec, pattern:'fleck', ball:true, long:true}],
  ['IMG_3901.png', '青白ストライプの選手', 'person', {skin:0xdaab88, hair:0x28252a, shirt:0x1654b1, pants:0x1951a0, socks:0xf4f0e3, shoes:0xe4e8f1, style:'sport', accent:0xf5efea, pattern:'stripes', ball:true, tailored:'striped'}],
  ['IMG_3902.jpeg', 'ピンクのドットキャラ', 'pixel', {}]
];

export const AVATAR_CATALOG = specs.map(([file, label, kind, config]) => ({
  id: file.substring(0,file.lastIndexOf('.')), file, label, kind, config
}));
export const DOGU_CHOICE = {id:DOGU_ID,file:'dogu-3d.svg',label:'土偶',kind:'dogu',config:{}};
const choices = new Map(AVATAR_CATALOG.map(choice => [choice.id, choice]));
const urls = new Map(AVATAR_CATALOG.map(choice => [base+choice.file+'?avatar=3d', choice]));
urls.set(DOGU_URL, DOGU_CHOICE);

export function avatarUrl(id, mode) {
  if (id === DOGU_ID) return DOGU_URL;
  const choice = choices.get(id);
  return choice ? base+choice.file+(mode==='3d'?'?avatar=3d':'') : null;
}
export function modelForAvatarUrl(url) {
  // Only locally curated choices may instantiate a model. The image URL is
  // still an ordinary link, so old clients retain the original 2D picture.
  return urls.get(url);
}
