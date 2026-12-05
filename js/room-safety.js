// Per-visit safeguards for the separate iOS staging site (not account blocking).
const hiddenChat = new Set();
let incomingMuted = false;
export const isIOSStaging = () => document.querySelector('meta[name="jomon-ios-staging"]')?.content === '1';
export const isIncomingMuted = () => incomingMuted;
export const hideChatFrom = id => hiddenChat.add(id);
export const isChatHidden = id => hiddenChat.has(id);
export const clearHiddenChat = () => hiddenChat.clear();
export const hasHiddenChat = () => hiddenChat.size > 0;

export function applyRemoteAudioPolicy(user) {
  // Exactly one playback path is active; do not alter incoming or outgoing network tracks.
  if (user._webAudioGain) user._webAudioGain.gain.value = incomingMuted ? 0 : 1;
  else if (user._audioElement) user._audioElement.muted = incomingMuted;
  else user.audioTrack?.setVolume?.(incomingMuted ? 0 : 100);
}

export function setIncomingMute(muted, users) {
  incomingMuted = Boolean(muted);
  for (const user of users) applyRemoteAudioPolicy(user);
}
