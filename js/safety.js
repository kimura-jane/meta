// Shared text checks; the Worker repeats these checks independently of the UI.
const rejected = /殺すぞ|殺してやる|死ね|しね|自殺しろ|レイプする|ぶっ殺|kill yourself|killyourself|kys|fuckyou|nigger|faggot/iu;
export function allowedText(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) return false;
  const normalized = value.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\p{Cc}\p{Z}\p{P}\p{S}]/gu, '');
  return !rejected.test(normalized);
}
export function newSafetyToken() {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('');
}
export function safetyToken() {
  try {
    const key = 'tateana.safety-token.v1';
    let value = localStorage.getItem(key);
    if (!/^[a-f0-9]{64}$/.test(value || '')) {
      value = newSafetyToken();
      localStorage.setItem(key, value);
    }
    return value;
  } catch (_) { return newSafetyToken(); }
}
