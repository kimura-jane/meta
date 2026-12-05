import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyRemoteAudioPolicy, setIncomingMute, hideChatFrom, isChatHidden, clearHiddenChat} from '../../js/room-safety.js';

test('mute covers all three receive paths and future remote users without changing mic state', () => {
  const web = {_webAudioGain: {gain: {value: 1}}};
  const element = {_audioElement: {muted: false}};
  const changes = [];
  const fallback = {audioTrack: {setVolume: value => changes.push(value)}};
  setIncomingMute(true, [web, element, fallback]);
  assert.equal(web._webAudioGain.gain.value, 0);
  assert.equal(element._audioElement.muted, true);
  assert.deepEqual(changes, [0]);
  const later = {_audioElement: {muted: false}};
  applyRemoteAudioPolicy(later);
  assert.equal(later._audioElement.muted, true);
  setIncomingMute(false, [web, element, fallback]);
  assert.equal(web._webAudioGain.gain.value, 1);
  assert.equal(element._audioElement.muted, false);
  assert.deepEqual(changes, [0,100]);
});

test('hide is reversible and scoped to the chosen sender', () => {
  hideChatFrom('one');
  assert.equal(isChatHidden('one'), true);
  assert.equal(isChatHidden('two'), false);
  clearHiddenChat();
  assert.equal(isChatHidden('one'), false);
});
