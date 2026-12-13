// The wire URL is an identifier, not a downloadable picture for native 3D models.
export const AVATAR_BASE='https://raw.githubusercontent.com/kimura-jane/meta/main/chara/';
export const RETAINED_FILES=["12444.png","12555.png","IMG_1677.png","IMG_1861.png","IMG_1889.png","IMG_2958.png","onigiriya_kanatake_512.png"];
export const RESIDENT_IDS=["IMG_3264","city_30m_a","city_30m_b","city_30f_a","city_30f_b","city_50m_a","city_50m_b","city_50f_a","city_50f_b","fan_m_a","fan_m_b","fan_f_a","fan_f_b"];
export const DEFAULT_AVATAR_ID='city_30m_a';
export const LIVE_MASCOT_IDS=['black_cat','tv_robot','alien','capybara'];
const files=new Set([...RETAINED_FILES,...RESIDENT_IDS.map(id=>id+'.model'),...LIVE_MASCOT_IDS.map(id=>id+'.model')]);
export function normalizeAvatarUrl(value) {
  if(typeof value!=='string'||!value.startsWith(AVATAR_BASE))return null;
  let file=value.slice(AVATAR_BASE.length).replace(/\?avatar=3d$/,'');
  // Migrate the selected old sports avatar without ever displaying its photo.
  if(file==='IMG_3264.png')file='IMG_3264.model';
  return files.has(file)?AVATAR_BASE+file+'?avatar=3d':null;
}
