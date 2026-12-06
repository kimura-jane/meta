// Local display preferences only. Never use this ID for authorization.
export const PROFILE_KEY = 'tateana.profile.v1';
function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i=0;i<bytes.length;i++) bytes[i] = Math.floor(Math.random()*256);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
function normalize(value, validAvatarIds) {
  const v = value && typeof value === 'object' ? value : {};
  return {
    id: typeof v.id === 'string' && /^[a-f0-9-]{32,36}$/i.test(v.id) ? v.id : newId(),
    name: typeof v.name === 'string' && v.name.trim() ? v.name.trim().slice(0, 60) : 'ゲスト' + Math.floor(Math.random() * 1000),
    avatarId: typeof v.avatarId === 'string' && validAvatarIds.has(v.avatarId) ? v.avatarId : null,
    avatarMode: v.avatarMode === '2d' ? '2d' : '3d',
    color: Number.isInteger(v.color) && v.color >= 0 && v.color <= 0xffffff ? v.color : Math.floor(Math.random() * 0x1000000),
    visibleNames: v.visibleNames !== false,
    notifications: v.notifications !== false
  };
}
export function createProfileStore(validAvatarIds, storage) {
  let saved = null;
  try { saved = JSON.parse(storage?.getItem(PROFILE_KEY) || 'null'); } catch (_) {}
  let profile = normalize(saved, validAvatarIds);
  function persist() {
    try { storage?.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (_) { return false; }
    return !!storage;
  }
  persist();
  return {
    get: () => ({ ...profile }),
    update(patch) {
      profile = normalize({ ...profile, ...patch, id: profile.id }, validAvatarIds);
      return persist();
    }
  };
}
export function getLocalProfileStorage() {
  try { return globalThis.localStorage; } catch (_) { return null; }
}
