// ============================================
// connection.js - PartyKit接続（Agora RTC/Live切り替え対応版）
// ============================================

import {
  debugLog,
  addSpeakerIndicator,
  removeSpeakerIndicator
} from './utils.js?v=cf-migration-20261206';

import { setHostAuthResult } from './settings.js?v=venue-polish-20261207';
import { safetyToken } from './safety.js?v=1';
const installationToken = safetyToken();
const people = new Map();
const identities = new Map();
let blocked = {};
try { const value=JSON.parse(localStorage.getItem('tateana.blocked.v1')||'{}'); if(value && typeof value==='object'&&!Array.isArray(value)) blocked=value; } catch (_) {}
let safetyState={reports:[],bans:[]};
export function isBlockedConnection(id) { const key=identities.get(String(id)); return !!key && Object.hasOwn(blocked,key); }
export function safetySnapshot() { return {people:[...people.values()],blocked:{...blocked},...safetyState}; }
function safetyChanged() { callbacks.onSafetyChange?.(); }
function rememberPerson(id,name,safetyId) {
  if (!id || id===myServerConnectionId) return;
  if (typeof safetyId==='string' && /^[a-f0-9]{64}$/.test(safetyId)) identities.set(String(id),safetyId);
  people.set(id,{id,name:name||'ゲスト',safetyId:identities.get(String(id))});
}
function applyAudioBlock(user) {
  const muted=isBlockedConnection(user.uid);
  try { if(user._webAudioGain) user._webAudioGain.gain.value=muted?0:80; } catch (_) {}
  try { if(user._audioElement) user._audioElement.muted=muted; } catch (_) {}
  try { user.audioTrack?.setVolume(muted?0:100); } catch (_) {}
}
export function setUserBlocked(id,name,value) {
  if (!/^[a-f0-9]{64}$/.test(id||'')) return false;
  const next={...blocked};
  if(value) next[id]=name||'ゲスト'; else delete next[id];
  try { localStorage.setItem('tateana.blocked.v1',JSON.stringify(next)); } catch (_) { return false; }
  blocked=next;
  remoteUsers.forEach(applyAudioBlock);
  safetyChanged();
  return true;
}
export function safetyAction(type,fields={}) { return safeSend({type,...fields}); }


// --------------------------------------------
// 設定
// --------------------------------------------
const REALTIME_HOST = 'jomon-meta.la-kofu.workers.dev';
const ROOM_ID = 'main-stage';

// Agora設定
const AGORA_APP_ID = 'be3dfbd19aea4850bb9564c05248f3f9';
const AGORA_CHANNEL = 'metaverse_room';

// Agoraモード設定（'rtc' または 'live'）- デフォルトはrtc
let agoraMode = localStorage.getItem('agoraMode') || 'rtc';

// 絵文字カテゴリ
const EMOJI_CATEGORIES = {
  cheer: ['🙌', '👏', '🔥', '🩷', '❤️', '❤️‍🔥'],
  celebrate: ['🎉', '🎊', '🎁', '✨', '🥇'],
  funny: ['💩', '🧠', '💢', '🐼', '👼'],
  sports: ['⚾️', '🏀', '⚽️', '🏇'],
  food: ['🍙', '🍌', '🍻', '🍾']
};

// --------------------------------------------
// 状態
// --------------------------------------------
let socket = null;
let connected = false;
let myServerConnectionId = null;
let currentUserName = '';

let isSpeaker = false;
let isMicMuted = false;

let speakerCount = 0;
let speakRequests = [];
let currentSpeakers = [];

let hostAuthed = false;
let hostAuthPending = false;

let secretMode = false;
let isAuthed = false;
let isHost = false;

// Agora関連
let agoraClient = null;
let localAudioTrack = null;
let remoteUsers = new Map();
let isAgoraJoinedAsListener = false;
let audioUnlocked = false;
let audioStatus = 'idle';
let audioRole = 'none';
let audioMode = null;
let audioRevision = 0;
let audioTarget = '';
let audioQueue = Promise.resolve();
let micChanging = false;

// Web Audio API用
let audioContext = null;

// ピン留め
let pinnedComment = null;

// beforeunload重複登録防止
let beforeUnloadRegistered = false;

// デバッグパネル
let debugPanel = null;
let debugModeDisplay = null;
let debugEnabled = false;

function canAccessContent() {
  return !secretMode || isAuthed;
}

// コールバック
let callbacks = {
  onUserJoin: null,
  onUserLeave: null,
  onPosition: null,
  onReaction: null,
  onAvatarChange: null,
  onNameChange: null,
  onSpeakApproved: null,
  onSpeakerJoined: null,
  onSpeakerLeft: null,
  onConnectedChange: null,
  onSpeakRequestsUpdate: null,
  onCurrentSpeakersUpdate: null,
  onAnnounce: null,
  onBackgroundChange: null,
  onBrightnessChange: null,
  onChat: null,
  onKicked: null,
  remoteAvatars: null,
  onInitMin: null,
  onRoomInitialized: null,
  onAuthOk: null,
  onAuthNg: null,
  onSecretModeChanged: null,
  onHostAuthResult: null,
  onMyIdChanged: null,
  onEmojiThrow: null,
  onPinnedComment: null,
  onAgoraModeChange: null,
  onAudioStateChange: null
};

export function setCallbacks(cbs) {
  callbacks = { ...callbacks, ...(cbs || {}) };
}

export function getState() {
  return {
    connected,
    isSpeaker,
    isMicMuted,
    audioStatus,
    micChanging,
    speakerCount,
    myServerConnectionId,
    speakRequests,
    currentSpeakers,
    hostAuthed,
    secretMode,
    isAuthed,
    isHost,
    pinnedComment,
    agoraMode
  };
}

export function getMyConnectionId() {
  return myServerConnectionId;
}

export function getEmojiCategories() {
  return EMOJI_CATEGORIES;
}

// --------------------------------------------
// 主催者用デバッグパネル（右上配置・表示切替可能）
// --------------------------------------------
function createDebugPanel() {
  if (debugPanel) return;
  
  debugPanel = document.createElement('div');
  debugPanel.id = 'host-debug-panel';
  debugPanel.style.cssText = `
    position: fixed;
    top: 100px;
    right: 10px;
    width: 200px;
    max-height: 250px;
    background: rgba(0, 0, 0, 0.9);
    color: #0f0;
    font-family: monospace;
    font-size: 9px;
    padding: 8px;
    border-radius: 8px;
    overflow-y: auto;
    z-index: 10000;
    display: none;
    border: 1px solid #0f0;
    pointer-events: none;
  `;
  
  // モード表示エリア
  debugModeDisplay = document.createElement('div');
  debugModeDisplay.style.cssText = `
    background: #333;
    padding: 4px 8px;
    margin-bottom: 6px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: bold;
    text-align: center;
  `;
  updateModeDisplay();
  debugPanel.appendChild(debugModeDisplay);
  
  document.body.appendChild(debugPanel);
}

function updateModeDisplay() {
  if (!debugModeDisplay) return;
  const modeText = agoraMode === 'rtc' ? '📞 通話' : '📡 配信';
  const color = agoraMode === 'rtc' ? '#0ff' : '#f0f';
  debugModeDisplay.innerHTML = `<span style="color:${color}">${modeText}</span>`;
}

// デバッグ表示ON/OFF（settings.jsから呼ばれる）
export function setDebugEnabled(enabled) {
  debugEnabled = enabled;
  if (!debugPanel) createDebugPanel();
  
  if (enabled && hostAuthed) {
    debugPanel.style.display = 'block';
    updateModeDisplay();
  } else {
    debugPanel.style.display = 'none';
  }
}

export function getDebugEnabled() {
  return debugEnabled;
}

function showDebugPanel() {
  if (!debugPanel) createDebugPanel();
  if (debugEnabled && hostAuthed) {
    debugPanel.style.display = 'block';
    updateModeDisplay();
  }
}

function hideDebugPanel() {
  if (debugPanel) debugPanel.style.display = 'none';
}

function hostDebugLog(message, type = 'info') {
  console.log(`[${type}] ${message}`);
  
  if (!debugEnabled || !hostAuthed || !debugPanel) return;
  
  const colors = {
    info: '#0ff',
    success: '#0f0',
    warn: '#ff0',
    error: '#f00'
  };
  
  const line = document.createElement('div');
  line.style.color = colors[type] || '#fff';
  line.style.borderBottom = '1px solid #333';
  line.style.padding = '2px 0';
  line.style.wordBreak = 'break-all';
  
  const time = new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  line.textContent = `${time} ${message}`;
  
  debugPanel.appendChild(line);
  debugPanel.scrollTop = debugPanel.scrollHeight;
  
  while (debugPanel.children.length > 51) {
    debugPanel.removeChild(debugPanel.children[1]);
  }
}

// --------------------------------------------
// Agoraモード切り替え
// --------------------------------------------
export function getAgoraMode() {
  return agoraMode;
}

export function setAgoraMode(mode) {
  if (mode !== 'rtc' && mode !== 'live') {
    hostDebugLog(`無効なモード: ${mode}`, 'error');
    return false;
  }
  
  const oldMode = agoraMode;
  if (oldMode === mode) {
    return true;
  }
  
  agoraMode = mode;
  localStorage.setItem('agoraMode', mode);
  
  updateModeDisplay();
  hostDebugLog(`モード: ${oldMode} → ${mode}`, 'success');
  
  if (callbacks.onAgoraModeChange) {
    callbacks.onAgoraModeChange(mode);
  }
  
  syncAgoraAudio();
  
  return true;
}

export function toggleAgoraMode() {
  const newMode = agoraMode === 'rtc' ? 'live' : 'rtc';
  return setAgoraMode(newMode);
}

// --------------------------------------------
// WebSocket URL
// --------------------------------------------
function buildWsUrl(userName) {
  const base = `wss://${REALTIME_HOST}`;
  const room = encodeURIComponent(ROOM_ID);
  const name = encodeURIComponent(userName);
  return `${base}/parties/main/${room}?name=${name}`;
}

// --------------------------------------------
// 再接続制御
// --------------------------------------------
let reconnectTimer = null;
let reconnectAttempt = 0;
let wantReconnect = true;

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect() {
  if (!wantReconnect) return;
  if (reconnectTimer) return;

  const base = 800;
  const max = 8000;
  const jitter = Math.floor(Math.random() * 250);
  const delay = Math.min(max, base * Math.pow(2, Math.min(5, reconnectAttempt))) + jitter;
  reconnectAttempt++;

  hostDebugLog(`再接続: ${delay}ms`, 'warn');

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectToPartyKit(currentUserName);
  }, delay);
}

// --------------------------------------------
// 送信ヘルパー
// --------------------------------------------
function safeSend(obj) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(obj));
    return true;
  }
  hostDebugLog(`送信失敗: 未接続`, 'warn');
  return false;
}

// --------------------------------------------
// iOS音声アンロック（超シンプル版）
// --------------------------------------------
async function unlockAudioForIOS() {
  hostDebugLog('音声アンロック開始', 'info');
  
  try {
    // AudioContextの初期化のみ
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }
    
    // 無音を鳴らすだけ
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    gainNode.gain.value = 0;
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.001);
    
    hostDebugLog('音声アンロック完了', 'success');
    return true;
    
  } catch (e) {
    hostDebugLog(`アンロック失敗: ${e.message}`, 'error');
    return false;
  }
}

// --------------------------------------------
// 音声再生オーバーレイ制御
// --------------------------------------------
function showAudioUnlockOverlay() {
  const overlay = document.getElementById('audio-unlock-overlay');
  if (!overlay) return;
  overlay.style.cssText = '';
  overlay.classList.add('show');
}

function hideAudioUnlockOverlay() {
  const overlay = document.getElementById('audio-unlock-overlay');
  if (!overlay) return;
  overlay.style.cssText = '';
  overlay.classList.remove('show');
}

let overlayInitialized = false;

function initAudioUnlockOverlay() {
  if (overlayInitialized) return;
  
  const overlay = document.getElementById('audio-unlock-overlay');
  if (!overlay) {
    hostDebugLog('オーバーレイ要素が見つからない', 'error');
    return;
  }
  
  overlayInitialized = true;
  overlay.classList.remove('show');
  
  const handleTap = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    
    hostDebugLog('タップ検出!', 'success');
    
    const unlockSocket = socket;
    const unlocked = await unlockAudioForIOS();
    if (!connected || socket !== unlockSocket || !unlocked) return;
    audioUnlocked = true;
    hideAudioUnlockOverlay();
    
    if (speakerCount > 0 && !isSpeaker && !isAgoraJoinedAsListener) {
      hostDebugLog('視聴者参加開始', 'info');
      syncAgoraAudio();
    }
  };
  
  overlay.querySelector('.audio-unlock-content')?.addEventListener('click', handleTap);
  
  hostDebugLog('オーバーレイ初期化完了', 'success');
}

// --------------------------------------------
// beforeunload設定
// --------------------------------------------
function setupBeforeUnload() {
  if (beforeUnloadRegistered) return;
  beforeUnloadRegistered = true;
  
  window.addEventListener('beforeunload', () => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'leave' }));
      socket.close(1000, 'page unload');
    }
  });
}

// --------------------------------------------
// PartyKit接続
// --------------------------------------------
export function connectToPartyKit(userName) {
  clearPendingPosition();
  connected = false;
  resetSpeakerSession();
  syncAgoraAudio();
  currentUserName = userName || 'ゲスト';

  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    try { socket.close(1000, 'reconnect'); } catch (_) {}
  }
  socket = null;

  wantReconnect = true;
  clearReconnectTimer();

  isAuthed = false;
  secretMode = false;
  isHost = false;
  hostAuthed = false;
  hostAuthPending = false;
  myServerConnectionId = null;
  people.clear();
  safetyState={reports:[],bans:[]};
  audioUnlocked = false;

  const wsUrl = buildWsUrl(currentUserName);
  hostDebugLog(`接続開始`, 'info');

  try {
    socket = new WebSocket(wsUrl);
  } catch (e) {
    hostDebugLog(`WS作成エラー`, 'error');
    scheduleReconnect();
    return;
  }

  const connection = socket;
  socket.onopen = () => {
    if (socket !== connection) return;
    connected = true;
    reconnectAttempt = 0;
    hostDebugLog('接続成功', 'success');
    if (callbacks.onConnectedChange) callbacks.onConnectedChange(true);

    createDebugPanel();
    initAudioUnlockOverlay();
    setupBeforeUnload();

    safeSend({ type: 'requestInit', userName: currentUserName, safetyToken: installationToken });
  };

  socket.onmessage = (event) => {
    if (socket !== connection) return;
    try {
      const data = JSON.parse(event.data);
      if (data.type !== 'position') {
        hostDebugLog(`受信: ${data.type}`, 'info');
      }
      handleServerMessage(data);
    } catch (e) {
      hostDebugLog(`解析エラー`, 'error');
    }
  };

  socket.onclose = (ev) => {
    if (socket !== connection) return;
    hostDebugLog(`切断 code=${ev.code}`, 'warn');

    connected = false;
    clearPendingPosition();
    if (callbacks.onConnectedChange) callbacks.onConnectedChange(false);

    isAuthed = false;
    secretMode = false;
    isHost = false;
    hostAuthed = false;
    hostAuthPending = false;

    hideDebugPanel();
    resetSpeakerSession();
    syncAgoraAudio();

    setHostAuthResult(false, '接続が切れたため主催者状態を解除しました');

    people.clear(); safetyState={reports:[],bans:[]}; safetyChanged();
    if (ev.code === 1000 || ev.code === 1001 || ev.code === 4003) return;
    scheduleReconnect();
  };

  socket.onerror = () => {
    hostDebugLog(`WSエラー`, 'error');
  };
}

export function disconnectPartyKit() {
  clearPendingPosition();
  wantReconnect = false;
  clearReconnectTimer();
  if (socket) {
    try { socket.close(1000, 'manual'); } catch (_) {}
  }
  socket = null;
  connected = false;
  resetSpeakerSession();
  syncAgoraAudio();
  hideDebugPanel();
  if (callbacks.onConnectedChange) callbacks.onConnectedChange(false);
}

// --------------------------------------------
// サーバ受信
// --------------------------------------------
function handleServerMessage(data) {
  switch (data.type) {
    case 'initMin': {
      const oldId = myServerConnectionId;
      myServerConnectionId = data.yourId;

      secretMode = !!data.secretMode;
      isHost = !!data.isHost;
      if (data.isAuthed !== undefined) isAuthed = !!data.isAuthed;

      if (!canAccessContent()) resetSpeakerSession();
      syncAgoraAudio();
      hostDebugLog(`initMin: ID取得`, 'success');

      if (callbacks.onMyIdChanged && oldId !== myServerConnectionId) {
        callbacks.onMyIdChanged(oldId, myServerConnectionId);
      }

      if (callbacks.onInitMin) {
        callbacks.onInitMin({
          secretMode,
          isHost,
          isAuthed,
          authRequired: data.authRequired !== undefined ? !!data.authRequired : secretMode
        });
      }
      break;
    }

    case 'init': {
      const oldId = myServerConnectionId;
      myServerConnectionId = data.yourId;

      if (data.secretMode !== undefined) secretMode = !!data.secretMode;
      if (data.isHost !== undefined) isHost = !!data.isHost;
      if (data.isAuthed !== undefined) isAuthed = !!data.isAuthed;

      const userCount = Object.keys(data.users || {}).length;
      hostDebugLog(`init: ${userCount}人`, 'success');

      if (callbacks.onMyIdChanged && oldId !== myServerConnectionId) {
        callbacks.onMyIdChanged(oldId, myServerConnectionId);
      }

      Object.entries(data.users || {}).forEach(([odUserId, user]) => {
        if (odUserId === myServerConnectionId) return;

        rememberPerson(odUserId,user.name||user.userName,user.safetyId);
        if (callbacks.onUserJoin) callbacks.onUserJoin(odUserId, user.name || user.userName || 'ゲスト');

        if (callbacks.onPosition && user.x !== undefined && user.z !== undefined) {
          setTimeout(() => callbacks.onPosition(odUserId, user.x, user.y ?? 0, user.z), 100);
        }

        if (callbacks.onAvatarChange && user.avatarUrl) {
          setTimeout(() => callbacks.onAvatarChange(odUserId, user.avatarUrl), 200);
        }
      });

      safetyChanged();
      updateSpeakerList(data.speakers || []);

      if (data.speakRequests) {
        speakRequests = data.speakRequests;
        if (callbacks.onSpeakRequestsUpdate) callbacks.onSpeakRequestsUpdate(speakRequests);
      }

      if (data.brightness !== undefined && callbacks.onBrightnessChange) {
        callbacks.onBrightnessChange(data.brightness);
      }

      if (data.backgroundUrl && callbacks.onBackgroundChange) {
        callbacks.onBackgroundChange(data.backgroundUrl);
      }

      if (data.pinnedComment) {
        pinnedComment = data.pinnedComment;
        if (callbacks.onPinnedComment) callbacks.onPinnedComment(pinnedComment);
      }

      if (callbacks.onRoomInitialized) callbacks.onRoomInitialized();
      checkAndShowAudioOverlay();

      break;
    }

    case 'authOk': {
      isAuthed = true;
      hostDebugLog('入室認証OK', 'success');
      if (callbacks.onAuthOk) callbacks.onAuthOk();
      safeSend({ type: 'requestInit', userName: currentUserName, safetyToken: installationToken });
      break;
    }

    case 'authNg': {
      isAuthed = false;
      if (!canAccessContent()) resetSpeakerSession();
      syncAgoraAudio();
      hostDebugLog('入室認証NG', 'warn');
      if (callbacks.onAuthNg) callbacks.onAuthNg();
      break;
    }

    case 'secretModeChanged': {
      secretMode = !!data.value;
      if (data.isAuthed !== undefined) isAuthed = !!data.isAuthed;
      else if (secretMode) isAuthed = isHost;
      if (!canAccessContent()) resetSpeakerSession();
      syncAgoraAudio();

      hostDebugLog(`secretMode: ${secretMode}`, 'info');
      if (callbacks.onSecretModeChanged) callbacks.onSecretModeChanged(secretMode);

      safeSend({ type: 'requestInit', userName: currentUserName, safetyToken: installationToken });
      break;
    }

    case 'hostAuthResult': {
      const ok = !!data.ok;
      const reason = data.reason || '';
      hostAuthed = ok;
      hostAuthPending = false;

      if (data.isHost !== undefined) isHost = !!data.isHost;
      if (data.isAuthed !== undefined) isAuthed = !!data.isAuthed;

      setHostAuthResult(ok, reason);
      hostDebugLog(`hostAuth: ${ok ? 'OK' : 'NG'}`, ok ? 'success' : 'warn');

      if (ok) {
        showDebugPanel();
      } else {
        hideDebugPanel();
      }

      if (callbacks.onHostAuthResult) {
        callbacks.onHostAuthResult({ ok, reason, isHost, isAuthed });
      }

      if (callbacks.onInitMin) {
        callbacks.onInitMin({
          secretMode,
          isHost,
          isAuthed,
          authRequired: secretMode
        });
      }

      break;
    }

    case 'userJoin': {
      if (!canAccessContent()) return;
      const joinUserId = data.odUserId || data.userId || data.user?.id;
      const joinUserName = data.userName || data.user?.name || 'ゲスト';
      if (joinUserId && joinUserId !== myServerConnectionId && callbacks.onUserJoin) {
        rememberPerson(joinUserId,joinUserName,data.safetyId);
        callbacks.onUserJoin(joinUserId, joinUserName);
        safetyChanged();
      }
      break;
    }

    case 'userLeave': {
      if (!canAccessContent()) return;
      const leaveUserId = data.odUserId || data.userId;
      people.delete(leaveUserId); safetyChanged();
      if (callbacks.onUserLeave) callbacks.onUserLeave(leaveUserId);
      if (data.speakers) updateSpeakerList(data.speakers);
      speakRequests = speakRequests.filter((r) => r.userId !== leaveUserId);
      if (callbacks.onSpeakRequestsUpdate) callbacks.onSpeakRequestsUpdate(speakRequests);
      break;
    }

    case 'position': {
      if (!canAccessContent()) return;
      const posUserId = data.odUserId || data.userId;
      if (callbacks.onPosition) callbacks.onPosition(posUserId, data.x, data.y ?? 0, data.z);
      break;
    }

    case 'avatarChange': {
      if (!canAccessContent()) return;
      const avatarUserId = data.odUserId || data.userId;
      if (callbacks.onAvatarChange) callbacks.onAvatarChange(avatarUserId, data.imageUrl);
      break;
    }

    case 'nameChange': {
      if (!canAccessContent()) return;
      const nameUserId = data.odUserId || data.userId;
      if(people.has(nameUserId)) people.get(nameUserId).name=data.name;
      if (callbacks.onNameChange) callbacks.onNameChange(nameUserId, data.name);
      safetyChanged();
      break;
    }

    case 'reaction': {
      if (!canAccessContent()) return;
      const reactUserId = data.odUserId || data.userId;
      if (callbacks.onReaction) callbacks.onReaction(reactUserId, data.reaction, data.color);
      break;
    }

    case 'chat': {
      if (!canAccessContent()) return;
      if (callbacks.onChat) {
        const senderId = data.senderId || data.odUserId || data.userId;
        if (!isBlockedConnection(senderId)) callbacks.onChat(senderId, data.name, data.message);
      }
      break;
    }

    case 'emojiThrow': {
      if (!canAccessContent()) return;
      if (callbacks.onEmojiThrow) {
        if (!isBlockedConnection(data.senderId)) callbacks.onEmojiThrow(data.emoji, data.senderId, data.senderName);
      }
      break;
    }

    case 'pinComment': {
      if (!canAccessContent()) return;
      pinnedComment = data.comment;
      if (callbacks.onPinnedComment) callbacks.onPinnedComment(pinnedComment);
      break;
    }

    case 'unpinComment': {
      if (!canAccessContent()) return;
      pinnedComment = null;
      if (callbacks.onPinnedComment) callbacks.onPinnedComment(null);
      break;
    }

    case 'speakRequest': {
      if (!canAccessContent()) return;
      const reqUserId = data.userId || data.odUserId;
      const reqUserName = data.userName || 'ゲスト';

      if (!speakRequests.find((r) => r.userId === reqUserId)) {
        speakRequests.push({ userId: reqUserId, userName: reqUserName });
      }
      if (callbacks.onSpeakRequestsUpdate) callbacks.onSpeakRequestsUpdate(speakRequests);
      break;
    }

    case 'speakRequestsUpdate': {
      if (!canAccessContent()) return;
      speakRequests = data.requests || [];
      if (callbacks.onSpeakRequestsUpdate) callbacks.onSpeakRequestsUpdate(speakRequests);
      break;
    }

    case 'speakRequestSent': {
      hostDebugLog('登壇リクエスト送信', 'success');
      break;
    }

    case 'speakApproved': {
      if (!canAccessContent()) return;
      hostDebugLog('登壇承認', 'success');

      if (!isSpeaker) isMicMuted = false;
      isSpeaker = true;

      if (!currentSpeakers.find((s) => s.userId === myServerConnectionId)) {
        currentSpeakers.push({ userId: myServerConnectionId, userName: currentUserName });
      }

      speakerCount = currentSpeakers.length;
      updateSpeakerButton();
      updateSpeakerCountUI();

      if (callbacks.onCurrentSpeakersUpdate) callbacks.onCurrentSpeakersUpdate(currentSpeakers);

      syncAgoraAudio();

      hideAudioUnlockOverlay();

      if (callbacks.onSpeakApproved) callbacks.onSpeakApproved();
      break;
    }

    case 'speakDenied': {
      if (!canAccessContent()) return;
      hostDebugLog(`speakDenied`, 'warn');
      if (callbacks.onChat) callbacks.onChat('system', 'システム', data.reason || '登壇リクエストが却下されました');
      break;
    }

    case 'speakerJoined': {
      if (!canAccessContent()) return;
      const speakerJoinedId = data.odUserId || data.userId;
      const speakerJoinedName = data.userName || 'ゲスト';

      hostDebugLog(`登壇者: ${speakerJoinedName}`, 'info');

      if (!currentSpeakers.find((s) => s.userId === speakerJoinedId)) {
        currentSpeakers.push({ userId: speakerJoinedId, userName: speakerJoinedName });
      }

      if (data.speakers) updateSpeakerList(data.speakers);
      if (callbacks.onSpeakerJoined) callbacks.onSpeakerJoined(speakerJoinedId, speakerJoinedName);
      if (callbacks.onCurrentSpeakersUpdate) callbacks.onCurrentSpeakersUpdate(currentSpeakers);

      checkAndShowAudioOverlay();
      break;
    }

    case 'speakerLeft': {
      if (!canAccessContent()) return;
      const leftUserId = data.odUserId || data.userId;

      hostDebugLog(`登壇者退出`, 'info');

      currentSpeakers = currentSpeakers.filter((s) => s.userId !== leftUserId);

      if (data.speakers) updateSpeakerList(data.speakers);
      if (callbacks.onSpeakerLeft) callbacks.onSpeakerLeft(leftUserId);
      if (callbacks.onCurrentSpeakersUpdate) callbacks.onCurrentSpeakersUpdate(currentSpeakers);

      checkAndShowAudioOverlay();
      break;
    }

    case 'announce': {
      if (!canAccessContent()) return;
      if (callbacks.onAnnounce) callbacks.onAnnounce(data.message);
      break;
    }

    case 'backgroundChange': {
      if (!canAccessContent()) return;
      if (callbacks.onBackgroundChange) callbacks.onBackgroundChange(data.url);
      break;
    }

    case 'brightnessChange': {
      if (!canAccessContent()) return;
      if (callbacks.onBrightnessChange) callbacks.onBrightnessChange(data.value);
      break;
    }

    case 'kicked': {
      if (!canAccessContent()) return;
      hostDebugLog('強制降壇', 'warn');
      stopSpeaking(false);
      if (callbacks.onKicked) callbacks.onKicked();
      if (callbacks.onChat) callbacks.onChat('system', 'システム', '主催者により登壇を終了しました');
      break;
    }

    case 'safetyState': { if (isHost) { safetyState={reports:data.reports||[],bans:data.bans||[]}; safetyChanged(); } break; }
    case 'reportAccepted': { callbacks.onSafetyNotice?.('通報を受け付けました'); break; }
    case 'error': {
      const messages={CONTENT_REJECTED:'不適切な内容は送信できません',CHAT_RATE:'少し間隔を空けて送信してください',REPORT_LIMIT:'通報できません。時間をおいて再度お試しください',BANNED:'主催者により利用が停止されています',UPDATE_REQUIRED:'新しいバージョンに更新してください'};
      if(messages[data.code]) callbacks.onSafetyNotice?.(messages[data.code]);
      hostDebugLog(`エラー: ${data.code || data.message}`, 'error');
      break;
    }

    default: {
      break;
    }
  }
}

// --------------------------------------------
// 音声オーバーレイ表示チェック
// --------------------------------------------
function checkAndShowAudioOverlay() {
  if (connected && canAccessContent() && speakerCount > 0 && !isSpeaker && !audioUnlocked) {
    showAudioUnlockOverlay();
  } else {
    hideAudioUnlockOverlay();
  }
  syncAgoraAudio();
}

// --------------------------------------------
// 登壇者数UIを更新
// --------------------------------------------
function updateSpeakerCountUI() {
  const el = document.getElementById('speaker-count');
  if (el) el.textContent = speakerCount;
}

// --------------------------------------------
// 登壇者リスト更新
// --------------------------------------------
function updateSpeakerList(speakers) {
  const speakersArray = Array.isArray(speakers) ? speakers : [];

  if (isSpeaker && !speakersArray.includes(myServerConnectionId)) {
    speakersArray.push(myServerConnectionId);
  }

  speakerCount = speakersArray.length;
  updateSpeakerButton();
  updateSpeakerCountUI();

  currentSpeakers = speakersArray.map((id) => {
    const existing = currentSpeakers.find((s) => s.userId === id);
    if (existing) return existing;

    if (id === myServerConnectionId) return { userId: id, userName: currentUserName };
    const userData = callbacks.remoteAvatars?.get(id);
    return { userId: id, userName: userData?.userName || 'ゲスト' };
  });

  if (callbacks.onCurrentSpeakersUpdate) callbacks.onCurrentSpeakersUpdate(currentSpeakers);

  if (callbacks.remoteAvatars) {
    callbacks.remoteAvatars.forEach((userData, odUserId) => {
      if (userData && userData.avatar) {
        if (speakersArray.includes(odUserId)) addSpeakerIndicator(userData.avatar);
        else removeSpeakerIndicator(userData.avatar);
      }
    });
  }

  syncAgoraAudio();
}

// --------------------------------------------
// Agora共通イベントリスナー設定（音量80倍増幅）
// --------------------------------------------
function setupAgoraEventListeners(client) {
  if (!client) return;

  client.on('user-published', async (user, mediaType) => {
    if (mediaType === 'audio' && agoraClient === client) {
      try { await client.subscribe(user, mediaType); } catch (_) { return; }
      if (agoraClient !== client) return;
      hostDebugLog(`購読: ${user.uid}`, 'success');
      
      remoteUsers.set(user.uid, user);
      const audioTrack = user.audioTrack;
      applyAudioBlock(user);
      if (audioTrack) {
        let playedViaWebAudio = false;
        
        try {
          if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
          }
          
          if (audioContext.state === 'suspended') {
            await audioContext.resume();
          }
          
          if (agoraClient !== client || remoteUsers.get(user.uid) !== user) return;
          const mediaStreamTrack = audioTrack.getMediaStreamTrack();
          if (mediaStreamTrack) {
            const mediaStream = new MediaStream([mediaStreamTrack]);
            const source = audioContext.createMediaStreamSource(mediaStream);
            
            const gainNode = audioContext.createGain();
            gainNode.gain.value = isBlockedConnection(user.uid) ? 0 : 80.0;
            
            source.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            user._webAudioSource = source;
            user._webAudioGain = gainNode;
            
            playedViaWebAudio = true;
            hostDebugLog(`WebAudio(80x): ${user.uid}`, 'success');
          }
        } catch (e) {
          hostDebugLog(`WebAudio失敗`, 'warn');
        }
        
        if (!playedViaWebAudio) {
          try {
            const mediaStreamTrack = audioTrack.getMediaStreamTrack();
            if (mediaStreamTrack) {
              const mediaStream = new MediaStream([mediaStreamTrack]);
              
              const audioEl = document.createElement('audio');
              audioEl.srcObject = mediaStream;
              audioEl.setAttribute('playsinline', 'true');
              audioEl.setAttribute('autoplay', 'true');
              audioEl.volume = 1.0;
              audioEl.muted = isBlockedConnection(user.uid);
              audioEl.style.display = 'none';
              document.body.appendChild(audioEl);
              
              user._audioElement = audioEl;
              await audioEl.play();
              if (agoraClient !== client || remoteUsers.get(user.uid) !== user) { audioEl.pause(); audioEl.srcObject = null; audioEl.remove(); return; }
              
              hostDebugLog(`Audio要素: ${user.uid}`, 'success');
            }
          } catch (e2) {
            if (agoraClient !== client || remoteUsers.get(user.uid) !== user) return;
            applyAudioBlock(user);
            audioTrack.play();
            hostDebugLog(`デフォルト: ${user.uid}`, 'info');
          }
        }
      }
      
    }
  });

  client.on('user-unpublished', (user, mediaType) => {
    if (mediaType === 'audio') {
      if (user._webAudioSource) {
        try { user._webAudioSource.disconnect(); } catch (_) {}
        user._webAudioSource = null;
      }
      if (user._webAudioGain) {
        try { user._webAudioGain.disconnect(); } catch (_) {}
        user._webAudioGain = null;
      }
      if (user._audioElement) {
        try {
          user._audioElement.pause();
          user._audioElement.srcObject = null;
          user._audioElement.remove();
        } catch (_) {}
        user._audioElement = null;
      }
      
      if (agoraClient === client) remoteUsers.delete(user.uid);
    }
  });

  client.on('user-left', (user) => {
    if (user._webAudioSource) {
      try { user._webAudioSource.disconnect(); } catch (_) {}
    }
    if (user._webAudioGain) {
      try { user._webAudioGain.disconnect(); } catch (_) {}
    }
    if (user._audioElement) {
      try {
        user._audioElement.pause();
        user._audioElement.srcObject = null;
        user._audioElement.remove();
      } catch (_) {}
    }
    
    if (agoraClient === client) remoteUsers.delete(user.uid);
  });
}

// --------------------------------------------
// Agora音声通話（登壇者用）
// --------------------------------------------
// All Agora transitions share one queue. A completed old leave cannot clear a new client.
function notifyAudioState() {
  if (callbacks.onAudioStateChange) callbacks.onAudioStateChange(getState());
}

function desiredAudioRole() {
  if (!connected || !canAccessContent()) return 'none';
  if (isSpeaker) return 'speaker';
  return speakerCount > 0 && audioUnlocked ? 'listener' : 'none';
}

function resetSpeakerSession() {
  const wasSpeaker = isSpeaker;
  isSpeaker = false;
  isMicMuted = false;
  speakerCount = 0;
  currentSpeakers = [];
  updateSpeakerButton();
  updateSpeakerCountUI();
  if (wasSpeaker && callbacks.onSpeakerLeft) callbacks.onSpeakerLeft(myServerConnectionId);
}

async function releaseAgora() {
  const client = agoraClient;
  const track = localAudioTrack;
  // Detach globals before awaiting SDK operations; stale callbacks are ignored.
  agoraClient = null;
  localAudioTrack = null;
  audioRole = 'none';
  audioMode = null;
  isAgoraJoinedAsListener = false;
  if (track) {
    try { track.stop(); } catch (_) {}
    try { track.close(); } catch (_) {}
  }
  remoteUsers.forEach(user => {
    try { user._webAudioSource?.disconnect(); } catch (_) {}
    try { user._webAudioGain?.disconnect(); } catch (_) {}
    try { if (user._audioElement) { user._audioElement.pause(); user._audioElement.srcObject = null; user._audioElement.remove(); } } catch (_) {}
  });
  remoteUsers.clear();
  if (client) {
    try { await client.leave(); } catch (e) { hostDebugLog('退出エラー', 'warn'); }
    try { client.removeAllListeners(); } catch (_) {}
  }
}

function syncAgoraAudio(force = false) {
  const role = desiredAudioRole();
  const mode = agoraMode;
  const target = role + ':' + mode;
  if (!force && audioTarget === target) return audioQueue;
  audioTarget = target;
  const revision = ++audioRevision;
  const stillWanted = () => revision === audioRevision && desiredAudioRole() === role && agoraMode === mode;
  if (role === 'speaker') {
    audioStatus = 'connecting';
    notifyAudioState();
  } else {
    audioStatus = 'idle';
    notifyAudioState();
  }
  // Release an active microphone immediately when the user leaves the stage.
  if (role !== 'speaker' && localAudioTrack) {
    try { localAudioTrack.close(); } catch (_) {}
    localAudioTrack = null;
  }
  audioQueue = audioQueue.catch(() => {}).then(async () => {
    if (!stillWanted()) return;
    if (!force && agoraClient && audioRole === role && audioMode === mode && (role !== 'speaker' || localAudioTrack)) {
      audioStatus = role === 'speaker' ? 'ready' : 'idle';
      notifyAudioState();
      return;
    }
    await releaseAgora();
    if (!stillWanted() || role === 'none') return;
    try {
      const AgoraRTC = window.AgoraRTC;
      if (!AgoraRTC) throw new Error('SDK未読み込み');
      const client = AgoraRTC.createClient({ mode, codec: 'vp8' });
      agoraClient = client;
      setupAgoraEventListeners(client);
      if (mode === 'live') await client.setClientRole(role === 'speaker' ? 'host' : 'audience');
      if (!stillWanted()) { await releaseAgora(); return; }
      await client.join(AGORA_APP_ID, AGORA_CHANNEL, null, String(myServerConnectionId));
      if (!stillWanted()) { await releaseAgora(); return; }
      if (role === 'speaker') {
        const track = await AgoraRTC.createMicrophoneAudioTrack({
          encoderConfig: 'high_quality_stereo', ANS: false, AEC: false, AGC: false
        });
        localAudioTrack = track;
        if (!stillWanted()) { await releaseAgora(); return; }
        await client.publish([track]);
        if (!stillWanted()) { await releaseAgora(); return; }
        if (isMicMuted) await track.setEnabled(false);
        if (!stillWanted()) { await releaseAgora(); return; }
      }
      audioRole = role;
      audioMode = mode;
      isAgoraJoinedAsListener = role === 'listener';
      audioStatus = role === 'speaker' ? 'ready' : 'idle';
      hostDebugLog(role === 'speaker' ? '配信開始' : '視聴者参加成功', 'success');
      notifyAudioState();
    } catch (e) {
      await releaseAgora();
      if (!stillWanted()) return;
      hostDebugLog('音声接続エラー: ' + (e?.message || 'unknown'), 'error');
      audioStatus = role === 'speaker' ? 'error' : 'idle';
      if (role === 'listener') {
        audioUnlocked = false;
        audioTarget = '';
        showAudioUnlockOverlay();
      }
      notifyAudioState();
    }
  });
  return audioQueue;
}

// --------------------------------------------
// 音声通話
// --------------------------------------------
export function requestSpeak() {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  if (!canAccessContent()) return;

  if (isSpeaker) {
    stopSpeaking();
    return;
  }

  // A request is a user gesture: unlock playback for listening after stepping down.
  const requestSocket = socket;
  if (!audioUnlocked) void unlockAudioForIOS().then(ok => {
    if (ok && connected && socket === requestSocket) {
      audioUnlocked = true;
      checkAndShowAudioOverlay();
    }
  });
  socket.send(JSON.stringify({ type: 'requestSpeak' }));
}

export function stopSpeaking(notifyServer = true) {
  if (isSpeaker) {
    currentSpeakers = currentSpeakers.filter((s) => s.userId !== myServerConnectionId);
    speakerCount = Math.max(0, currentSpeakers.length);
    updateSpeakerCountUI();
    if (callbacks.onCurrentSpeakersUpdate) callbacks.onCurrentSpeakersUpdate(currentSpeakers);
  }

  isSpeaker = false;
  isMicMuted = false;
  updateSpeakerButton();

  checkAndShowAudioOverlay();

  if (notifyServer && socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'stopSpeak' }));
  }

  if (callbacks.onSpeakerLeft) callbacks.onSpeakerLeft(myServerConnectionId);
}

function updateSpeakerButton() {
  const btn = document.getElementById('request-stage-btn');
  if (btn) {
    btn.classList.toggle('hidden', isSpeaker);
    btn.disabled = !connected || !canAccessContent() || isSpeaker;
    btn.textContent = '登壇';
  }
}

export async function toggleMic() {
  if (!connected || !canAccessContent() || !isSpeaker || micChanging) return false;
  if (audioStatus === 'error') {
    await syncAgoraAudio(true);
    return audioStatus === 'ready' && !isMicMuted;
  }
  if (audioStatus !== 'ready' || !localAudioTrack) return false;
  const revision = audioRevision;
  const track = localAudioTrack;
  const newEnabled = isMicMuted;
  micChanging = true;
  notifyAudioState();
  const operation = audioQueue.catch(() => {}).then(async () => {
    if (revision !== audioRevision || !isSpeaker || localAudioTrack !== track) return false;
    try {
      await track.setEnabled(newEnabled);
      if (revision !== audioRevision || !isSpeaker || localAudioTrack !== track) return false;
      isMicMuted = !newEnabled;
      return newEnabled;
    } catch (_) {
      if (revision === audioRevision && isSpeaker) {
        audioStatus = 'error';
        hostDebugLog('マイク切替エラー', 'error');
      }
      return false;
    }
  });
  audioQueue = operation.finally(() => {
    micChanging = false;
    notifyAudioState();
  });
  return audioQueue;
}

// --------------------------------------------
// 絵文字投げ
// --------------------------------------------
export function sendEmojiThrow(emoji) {
  if (!canAccessContent()) return;
  safeSend({ 
    type: 'emojiThrow', 
    emoji,
    senderId: myServerConnectionId,
    senderName: currentUserName
  });
}

// --------------------------------------------
// ピン留め
// --------------------------------------------
export function pinComment(senderId, senderName, message) {
  if (!hostAuthed) return;
  safeSend({
    type: 'pinComment',
    comment: { senderId, senderName, message }
  });
}

export function unpinComment() {
  if (!hostAuthed) return;
  safeSend({ type: 'unpinComment' });
}

// --------------------------------------------
// 送信（共通）
// --------------------------------------------
export function sendAuth(password) {
  if (!password) return false;
  return safeSend({ type: 'auth', password });
}

export function disableSecretMode() {
  if (!hostAuthed) return false;
  return safeSend({ type: 'disableSecretMode' });
}

export function setSecretMode(value) {
  if (!hostAuthed) return false;
  return safeSend({ type: 'setSecretMode', value: !!value });
}

let positionTimer = null;
let pendingPosition = null;
let lastPositionSent = -Infinity;
const POSITION_INTERVAL = 50; // 20 Hz; the final position is always sent.
function clearPendingPosition() {
  if (positionTimer !== null) clearTimeout(positionTimer);
  positionTimer = null;
  pendingPosition = null;
  lastPositionSent = -Infinity;
}
function flushPosition() {
  positionTimer = null;
  const next = pendingPosition;
  pendingPosition = null;
  if (!next || next.socket !== socket || !connected || !canAccessContent()) return;
  if (safeSend(next.data)) lastPositionSent = performance.now();
}
export function sendPosition(x, y, z) {
  if (!connected || !canAccessContent()) return;
  pendingPosition = { socket, data: { type: 'position', x, y, z } };
  const wait = POSITION_INTERVAL - (performance.now() - lastPositionSent);
  if (wait <= 0) {
    if (positionTimer !== null) clearTimeout(positionTimer);
    flushPosition();
  } else if (positionTimer === null) {
    positionTimer = setTimeout(flushPosition, wait);
  }
}

export function sendReaction(reaction, color) {
  if (!canAccessContent()) return;
  safeSend({ type: 'reaction', reaction, color });
}

export function sendChat(message) {
  if (!canAccessContent()) return false;
  return safeSend({
    type: 'chat',
    name: currentUserName,
    message: message,
    senderId: myServerConnectionId
  });
}

export function sendNameChange(newName) {
  currentUserName = newName;
  if (!canAccessContent()) return;
  safeSend({ type: 'nameChange', name: newName });
}

export function sendAvatarChange(imageUrl) {
  if (!canAccessContent()) return;
  safeSend({ type: 'avatarChange', imageUrl });
}

export function sendBackgroundChange(url) {
  if (!canAccessContent()) return;
  safeSend({ type: 'backgroundChange', url });
}

export function sendBrightness(value) {
  if (!canAccessContent()) return;
  safeSend({ type: 'brightnessChange', value });
}

export function sendAnnounce(message) {
  if (!canAccessContent()) return;
  safeSend({ type: 'announce', message });
}

// --------------------------------------------
// 主催者機能
// --------------------------------------------
export function hostLogin(password) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    setHostAuthResult(false, '未接続です');
    return false;
  }
  if (!password) {
    setHostAuthResult(false, 'パスワードが空です');
    return false;
  }
  if (hostAuthPending) return true;

  hostAuthPending = true;
  try {
    if (safeSend({ type: 'hostAuth', password })) return true;
  } catch (_) {
    // The socket may close between checking readyState and sending.
  }
  hostAuthPending = false;
  setHostAuthResult(false, '未接続です');
  return false;
}

export function hostLogout() {
  hostAuthed = false;
  hostAuthPending = false;
  isHost = false;
  hideDebugPanel();
  setHostAuthResult(false, 'ログアウトしました');
  safetyState={reports:[],bans:[]};
  safetyChanged();
  safeSend({ type: 'hostLogout' });
}

// --------------------------------------------
// 主催者操作
// --------------------------------------------
export function approveSpeak(userId) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  if (!hostAuthed) return;
  safeSend({ type: 'approveSpeak', userId });
}

export function denySpeak(userId) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  if (!hostAuthed) return;
  safeSend({ type: 'denySpeak', userId });
}

export function kickSpeaker(userId) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  if (!hostAuthed) return;
  safeSend({ type: 'kickSpeaker', userId });
}

export function getSpeakRequests() {
  return [...speakRequests];
}

export function getCurrentSpeakers() {
  return [...currentSpeakers];
}
