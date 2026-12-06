// main.js - Metaverse空間のメインスクリプト

import {
  initVenue,
  createAllVenue,
  animateVenue,
  changeStageBackground,
  setRoomBrightness
} from './venue.js?v=perf-20261206';

import {
  connectToPartyKit,
  sendPosition,
  sendReaction,
  sendChat,
  sendNameChange,
  sendAvatarChange,
  sendBackgroundChange,
  sendBrightness,
  sendAnnounce,
  requestSpeak,
  stopSpeaking,
  toggleMic,
  approveSpeak,
  denySpeak,
  kickSpeaker,
  setCallbacks,
  getState,
  getMyConnectionId,
  hostLogin,
  hostLogout,
  sendAuth,
  disableSecretMode,
  setSecretMode,
  sendEmojiThrow,
  pinComment,
  unpinComment,
  getEmojiCategories,
  isBlockedConnection, safetySnapshot, setUserBlocked, safetyAction
} from './connection.js?v=safety-20261206';

import {
  initSettings,
  getSettings,
  showNotification,
  updateSpeakRequests,
  updateCurrentSpeakers,
  setHostAuthResult,
  setSecretModeUI
} from './settings.js?v=safety-20261206';

import {
  createAvatar,
  disposeAvatar,
  setAvatarImage,
  setAvatarSpotlight,
  createPenlight,
  addChatMessage,
  debugLog
} from './utils.js?v=cf-migration-20261206';

import { updateAvatarMotion } from './dogu-avatar.js?v=avatars-9';
import { avatarUrl, AVATAR_CATALOG } from './avatar-catalog.js?v=avatars-9';
import { createProfileStore, getLocalProfileStorage } from './profile.js?v=safety-20261206';
const profileStore = createProfileStore(new Set(AVATAR_CATALOG.map(a => a.id)), getLocalProfileStorage());
const savedProfile = profileStore.get();
import { allowedText } from './safety.js?v=1';

// Three.js
let scene, camera, renderer;
let clock;

// 秘密会議（認証状態）
let secretMode = false;
let isAuthed = false;
let isHost = false;

function isContentAllowed() {
  return !secretMode || isAuthed;
}

// ピン留めコメント
let currentPinnedComment = null;

// チャットメッセージ履歴
const chatMessageHistory = [];

// 秘密会議ON/未認証時にクライアント状態を掃除
function purgeSensitiveClientState(reason = '') {
  const hasScene = !!scene;

  remoteAvatars.forEach((userData, odUserId) => {
    try { stopRemoteOtagei(odUserId); } catch (_) {}
    if (hasScene) {
      try { if (userData?.avatar) { scene.remove(userData.avatar); disposeAvatar(userData.avatar); } } catch (_) {}
      try { if (userData?.penlight) scene.remove(userData.penlight); } catch (_) {}
    }
  });
  remoteAvatars.clear();

  Array.from(nameTags.keys()).forEach((id) => removeNameTag(id));

  try { updateSpeakRequests([]); } catch (_) {}
  try { updateCurrentSpeakers([]); } catch (_) {}
  try { updateSpeakerCount(0); } catch (_) {}
  try { showSpeakerControls(false); } catch (_) {}

  try {
    isOnStage = false;
    stageMoveRevision++;
    stageMoving = false;
    resetRoomCamera();
    setAvatarSpotlight(myAvatar, false);
  } catch (_) {}

  try {
    isOtageiActive = false;
    stopOtageiAnimation();
  } catch (_) {}

  try {
    isPenlightActive = false;
    if (myPenlight) myPenlight.visible = false;
  } catch (_) {}

  try { updateUserCount(); } catch (_) {}

  try {
    const existing = document.getElementById('announcement-overlay');
    if (existing) existing.remove();
  } catch (_) {}

  try {
    currentPinnedComment = null;
    updatePinnedCommentUI(null);
  } catch (_) {}

  if (reason) debugLog(`purgeSensitiveClientState: ${reason}`, 'warn');
}

// ネームタグ（DOMオーバーレイ）
const nameTags = new Map();
let nameTagLayer = null;

let myLocalId = 'user_' + savedProfile.id;

// アバター設定
// 背景設定
const STAGE_BACKGROUNDS = [
  { name: 'デフォルト', file: 'IMG_3206.jpeg', isRoot: true },
  { name: 'IMG_0967', file: 'IMG_0967.png' },
  { name: 'IMG_3273', file: 'IMG_3273.jpeg' },
  { name: 'IMG_3274', file: 'IMG_3274.jpeg' },
  { name: 'IMG_3275', file: 'IMG_3275.jpeg' },
  { name: 'IMG_9719', file: 'IMG_9719.jpeg' },
  { name: 'IMG_3905', file: 'IMG_3905.png' },
  { name: 'IMG_3906', file: 'IMG_3906.jpeg' }
];
const STAGE_BASE_URL = 'https://raw.githubusercontent.com/kimura-jane/meta/main/stage/';
const ROOT_BASE_URL = 'https://raw.githubusercontent.com/kimura-jane/meta/main/';

// ローカルユーザー
let myUserName = savedProfile.name;
let myAvatar = null;
let myPenlight = null;
let myAvatarUrl = savedProfile.avatarId ? avatarUrl(savedProfile.avatarId, savedProfile.avatarMode) : null;

// リモートユーザー
const remoteAvatars = new Map();
const remoteOtageiAnimations = new Map();

// 状態
let isOnStage = false;
let isPenlightActive = false;
let isOtageiActive = false;
let penlightColor = '#ff00ff';
let penlightLongPressTimer = null;
let otageiAnimationId = null;
let otageiBaseY = 0;

// ステージの高さ
const STAGE_Y = 1.5;

// カメラ制御
let cameraAngleX = 0;
let cameraDistance = 6;
let cameraHeight = 4;
let stageMoveRevision = 0;
let stageMoving = false;

function resetRoomCamera() {
  cameraAngleX = isOnStage ? Math.PI : 0;
  cameraHeight = 4;
  cameraDistance = 6;
}

// ジョイスティック
let joystickActive = false;
let joystickX = 0;
let joystickY = 0;

// タッチデバイス判定
const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

// ペンライトアニメーション用
let penlightTime = 0;
// A touch screen needs less GPU fill rate than desktop Retina rendering.
const mobileRendering = isTouchDevice && (navigator.maxTouchPoints > 0);
let lastSceneRender = -Infinity;
let settingsOpen = false;
let lastAnimationFrame = 0;

// 自分のIDを取得
function getMyId() {
  return getMyConnectionId() || myLocalId;
}

// 秘密会議 UI（オーバーレイ）
let authOverlay = null;
let authOverlayMsg = null;
let authOverlayInput = null;
let authOverlayEnterBtn = null;
let hostOverlayWrap = null;
let hostOverlayInput = null;
let hostOverlayLoginBtn = null;
let authOverlayDisableBtn = null;

function ensureAuthOverlay() {
  if (authOverlay) return;

  authOverlay = document.createElement('div');
  authOverlay.id = 'secret-auth-overlay';
  authOverlay.style.cssText = `
    position: fixed;
    inset: 0;
    z-index: 20000;
    background: rgba(0,0,0,0.96);
    backdrop-filter: blur(6px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
  `;

  const card = document.createElement('div');
  card.style.cssText = `
    width: min(560px, 92vw);
    background: rgba(20,20,30,0.95);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 14px;
    padding: 18px 16px;
    box-shadow: 0 18px 60px rgba(0,0,0,0.45);
    color: #fff;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans JP", sans-serif;
  `;

  const title = document.createElement('div');
  title.textContent = '秘密会議モード';
  title.style.cssText = `font-size:18px; font-weight:800; margin-bottom:10px;`;

  const desc = document.createElement('div');
  desc.textContent = '入室パスワードを入力すると、音声・チャット・参加者情報にアクセスできます。';
  desc.style.cssText = `font-size:13px; opacity:0.9; line-height:1.5; margin-bottom:14px;`;

  authOverlayMsg = document.createElement('div');
  authOverlayMsg.textContent = '';
  authOverlayMsg.style.cssText = `font-size:13px; margin: 8px 0 10px; color:#ffb3ff; min-height: 18px;`;

  authOverlayInput = document.createElement('input');
  authOverlayInput.type = 'password';
  authOverlayInput.placeholder = '入室パスワード';
  authOverlayInput.autocomplete = 'current-password';
  authOverlayInput.autocapitalize = 'none';
  authOverlayInput.spellcheck = false;
  authOverlayInput.setAttribute('aria-label', '入室パスワード');
  authOverlayInput.style.cssText = `
    width: 100%;
    box-sizing: border-box;
    padding: 12px 12px;
    border-radius: 10px;
    border: 1px solid rgba(255,255,255,0.18);
    background: rgba(0,0,0,0.35);
    color: #fff;
    outline: none;
    font-size: 15px;
  `;

  const row = document.createElement('div');
  row.style.cssText = `display:flex; gap:10px; margin-top: 12px;`;

  authOverlayEnterBtn = document.createElement('button');
  authOverlayEnterBtn.textContent = '入室';
  authOverlayEnterBtn.style.cssText = `
    flex: 1;
    padding: 12px 10px;
    border-radius: 10px;
    border: none;
    cursor: pointer;
    font-weight: 800;
    background: linear-gradient(135deg, #ff66ff, #6633ff);
    color: white;
  `;

  authOverlayDisableBtn = document.createElement('button');
  authOverlayDisableBtn.textContent = '主催者：秘密会議を解除';
  authOverlayDisableBtn.style.cssText = `
    flex: 1;
    padding: 12px 10px;
    border-radius: 10px;
    border: 1px solid rgba(255,255,255,0.22);
    cursor: pointer;
    font-weight: 800;
    background: rgba(255,255,255,0.08);
    color: white;
    display: none;
  `;

  row.appendChild(authOverlayEnterBtn);
  row.appendChild(authOverlayDisableBtn);

  hostOverlayWrap = document.createElement('div');
  hostOverlayWrap.style.cssText = `
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid rgba(255,255,255,0.12);
  `;

  const hostTitle = document.createElement('div');
  hostTitle.textContent = '主催者ログイン';
  hostTitle.style.cssText = `font-size:13px; font-weight:800; margin-bottom:8px; opacity:0.95;`;

  hostOverlayInput = document.createElement('input');
  hostOverlayInput.type = 'password';
  hostOverlayInput.placeholder = '主催者パスワード';
  hostOverlayInput.autocomplete = 'current-password';
  hostOverlayInput.autocapitalize = 'none';
  hostOverlayInput.spellcheck = false;
  hostOverlayInput.setAttribute('aria-label', '主催者パスワード');
  hostOverlayInput.style.cssText = `
    width: 100%;
    box-sizing: border-box;
    padding: 12px 12px;
    border-radius: 10px;
    border: 1px solid rgba(255,255,255,0.18);
    background: rgba(0,0,0,0.35);
    color: #fff;
    outline: none;
    font-size: 15px;
    margin-bottom: 10px;
  `;

  hostOverlayLoginBtn = document.createElement('button');
  hostOverlayLoginBtn.textContent = '認証';
  hostOverlayLoginBtn.style.cssText = `
    width: 100%;
    padding: 12px 10px;
    border-radius: 10px;
    border: none;
    cursor: pointer;
    font-weight: 800;
    background: linear-gradient(135deg, #ffaa00, #ff5500);
    color: white;
  `;

  const foot = document.createElement('div');
  foot.style.cssText = `margin-top: 12px; font-size: 12px; opacity: 0.8; line-height: 1.45;`;
  foot.textContent = '※ 認証の合否はサーバ判定です（この端末だけで主催者化しません）';

  hostOverlayWrap.appendChild(hostTitle);
  hostOverlayWrap.appendChild(hostOverlayInput);
  hostOverlayWrap.appendChild(hostOverlayLoginBtn);

  card.appendChild(title);
  card.appendChild(desc);
  card.appendChild(authOverlayMsg);
  card.appendChild(authOverlayInput);
  card.appendChild(row);
  card.appendChild(hostOverlayWrap);
  card.appendChild(foot);

  authOverlay.appendChild(card);
  document.body.appendChild(authOverlay);

  function tryRoomAuth() {
    const pass = (authOverlayInput.value || '').trim();
    if (!pass) {
      setAuthOverlayMessage('入室パスワードを入力してください');
      return;
    }
    setAuthOverlayMessage('認証中...');
    debugLog(`[AuthOverlay] 入室認証送信`, 'info');
    if (!sendAuth(pass)) setAuthOverlayMessage('接続を確認して、もう一度入室してください');
  }

  function tryHostAuth() {
    if (hostOverlayLoginBtn.disabled) return;
    const pass = (hostOverlayInput.value || '').trim();
    if (!pass) {
      setAuthOverlayMessage('主催者パスワードを入力してください');
      return;
    }
    setAuthOverlayMessage('認証中...');
    hostOverlayLoginBtn.textContent = '認証中...';
    hostOverlayLoginBtn.disabled = true;
    debugLog(`[AuthOverlay] 主催者ログイン送信`, 'info');
    if (hostLogin(pass) === false) {
      resetHostOverlayButton();
      setAuthOverlayMessage('接続を確認して、もう一度認証してください');
    }
  }

  authOverlayEnterBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    tryRoomAuth();
  });

  authOverlayInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      tryRoomAuth();
    }
  });

  hostOverlayLoginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    tryHostAuth();
  });

  hostOverlayInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      tryHostAuth();
    }
  });

  authOverlayDisableBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      disableSecretMode();
      setAuthOverlayMessage('解除リクエストを送信しました');
    } catch (e2) {
      setAuthOverlayMessage('解除送信に失敗しました');
    }
  });
}

function setAuthOverlayMessage(text) {
  if (authOverlayMsg) authOverlayMsg.textContent = text || '';
}

function resetHostOverlayButton() {
  if (hostOverlayLoginBtn) {
    hostOverlayLoginBtn.textContent = '認証';
    hostOverlayLoginBtn.disabled = false;
  }
}

function showAuthOverlay() {
  ensureAuthOverlay();
  authOverlay.style.display = 'flex';

  if (authOverlayDisableBtn) {
    authOverlayDisableBtn.style.display = (isHost && secretMode && !isAuthed) ? 'block' : 'none';
  }

  if (hostOverlayWrap) {
    hostOverlayWrap.style.display = secretMode ? 'block' : 'none';
  }

  // Keep the current input and keyboard focus across repeated server updates.
  // On mobile, let the user choose which password field to focus.
}

function hideAuthOverlay() {
  if (!authOverlay || authOverlay.style.display === 'none') return;
  authOverlay.style.display = 'none';
  setAuthOverlayMessage('');
  if (authOverlayInput) authOverlayInput.value = '';
  if (hostOverlayInput) hostOverlayInput.value = '';
  resetHostOverlayButton();
}

function refreshSecretGateUI() {
  setSecretModeUI(secretMode);

  if (!secretMode) {
    hideAuthOverlay();
    enableContentUI(true);
    return;
  }

  if (isAuthed) {
    hideAuthOverlay();
    enableContentUI(true);
  } else {
    showAuthOverlay();
    enableContentUI(false);
  }

  try { updateNameTags(); } catch (_) {}
}

function enableContentUI(enable) {
  const stageButton = document.getElementById('request-stage-btn');
  if (stageButton) stageButton.disabled = !enable || !getState().connected || getState().isSpeaker;
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const actionBar = document.getElementById('action-buttons');
  const joystick = document.getElementById('joystick-base');
  const speakerControls = document.getElementById('speaker-controls');
  const emojiPanel = document.getElementById('emoji-panel');

  if (chatInput) chatInput.disabled = !enable;
  if (chatForm) chatForm.style.pointerEvents = enable ? 'auto' : 'none';
  if (actionBar) actionBar.style.pointerEvents = enable ? 'auto' : 'none';
  if (joystick) joystick.style.pointerEvents = enable ? 'auto' : 'none';
  if (speakerControls) speakerControls.style.pointerEvents = enable ? 'auto' : 'none';
  if (emojiPanel) emojiPanel.style.pointerEvents = enable ? 'auto' : 'none';
}

// ネームタグ Layer
function ensureNameTagLayer() {
  if (nameTagLayer) return;
  nameTagLayer = document.createElement('div');
  nameTagLayer.id = 'name-tag-layer';
  nameTagLayer.style.cssText = `
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 12000;
  `;
  document.body.appendChild(nameTagLayer);

  if (!document.getElementById('name-tag-styles')) {
    const style = document.createElement('style');
    style.id = 'name-tag-styles';
    style.textContent = `
      .name-tag {
        position: absolute;
        transform: translate(-50%, -100%);
        padding: 4px 8px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 800;
        color: white;
        background: rgba(0,0,0,0.55);
        border: 1px solid rgba(255,255,255,0.18);
        white-space: nowrap;
        text-shadow: 0 1px 2px rgba(0,0,0,0.7);
        backdrop-filter: blur(4px);
      }
      .name-tag.hidden { display: none; }
    `;
    document.head.appendChild(style);
  }
}

function upsertNameTag(odUserId, userName) {
  ensureNameTagLayer();
  const displayName = userName || 'ゲスト';
  const existing = nameTags.get(odUserId);
  if (existing) {
    if (existing.lastText !== displayName) {
      existing.el.textContent = displayName;
      existing.lastText = displayName;
    }
    return;
  }
  const el = document.createElement('div');
  el.className = 'name-tag';
  el.textContent = displayName;
  nameTagLayer.appendChild(el);
  nameTags.set(odUserId, { el, lastText: displayName });
}

function removeNameTag(odUserId) {
  const t = nameTags.get(odUserId);
  if (!t) return;
  t.el.remove();
  nameTags.delete(odUserId);
}

function updateNameTags() {
  const shouldHide = (secretMode && !isAuthed) || !getSettings().visibleNames;
  nameTags.forEach((t) => {
    t.el.classList.toggle('hidden', shouldHide);
  });
  if (shouldHide) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const headOffset = 2.2;

  function placeTag(odUserId, avatarObj) {
    const t = nameTags.get(odUserId);
    if (!t || !avatarObj) return;
    if (isBlockedConnection(odUserId)) { t.el.style.display = 'none'; return; }

    const pos = avatarObj.position.clone();
    pos.y += headOffset;
    pos.project(camera);

    const x = (pos.x * 0.5 + 0.5) * width;
    const y = (-pos.y * 0.5 + 0.5) * height;

    const behind = pos.z > 1;
    const out = x < -50 || x > width + 50 || y < -50 || y > height + 50;
    t.el.style.display = (behind || out) ? 'none' : 'block';
    if (behind || out) return;

    t.el.style.left = `${x}px`;
    t.el.style.top = `${y}px`;
  }

  if (myAvatar) placeTag(getMyId(), myAvatar);

  remoteAvatars.forEach((userData, odUserId) => {
    if (userData?.avatar) placeTag(odUserId, userData.avatar);
  });
}

// 絵文字投げ機能
const EMOJI_CATEGORIES = {
  cheer: { name: '応援', emojis: ['🙌', '👏', '🔥', '🩷', '❤️', '❤️‍🔥'] },
  celebrate: { name: 'お祝い', emojis: ['🎉', '🎊', '🎁', '✨', '🥇'] },
  funny: { name: 'おもしろ', emojis: ['💩', '🧠', '💢', '🐼', '👼'] },
  sports: { name: 'スポーツ', emojis: ['⚾️', '🏀', '⚽️', '🏇'] },
  food: { name: '飲食', emojis: ['🍙', '🍌', '🍻', '🍾'] }
};

let currentEmojiCategory = 'cheer';
let emojiPanelVisible = false;

function setupEmojiUI() {
  let panel = document.getElementById('emoji-panel');
  
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'emoji-panel';
    panel.className = 'hidden';
    document.body.appendChild(panel);
  }

  panel.innerHTML = '';

  const tabContainer = document.createElement('div');
  tabContainer.id = 'emoji-tabs';
  tabContainer.className = 'emoji-tabs';

  Object.keys(EMOJI_CATEGORIES).forEach(categoryKey => {
    const category = EMOJI_CATEGORIES[categoryKey];
    const tab = document.createElement('button');
    tab.className = `emoji-tab ${categoryKey === currentEmojiCategory ? 'active' : ''}`;
    tab.textContent = category.emojis[0];
    tab.dataset.category = categoryKey;
    tab.title = category.name;
    tab.addEventListener('click', (e) => {
      e.stopPropagation();
      currentEmojiCategory = categoryKey;
      updateEmojiGrid();
      tabContainer.querySelectorAll('.emoji-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.category === categoryKey);
      });
    });
    tabContainer.appendChild(tab);
  });

  const emojiGrid = document.createElement('div');
  emojiGrid.id = 'emoji-grid';
  emojiGrid.className = 'emoji-grid';

  panel.appendChild(tabContainer);
  panel.appendChild(emojiGrid);

  updateEmojiGrid();

  const emojiBtn = document.getElementById('emoji-btn');
  if (emojiBtn) {
    const newEmojiBtn = emojiBtn.cloneNode(true);
    emojiBtn.parentNode.replaceChild(newEmojiBtn, emojiBtn);
    
    newEmojiBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleEmojiPanel();
    });
  }

  document.addEventListener('click', (e) => {
    const panel = document.getElementById('emoji-panel');
    const emojiBtn = document.getElementById('emoji-btn');
    if (emojiPanelVisible && panel && !panel.contains(e.target) && e.target !== emojiBtn) {
      hideEmojiPanel();
    }
  });

  debugLog('Emoji UI setup complete', 'success');
}

function updateEmojiGrid() {
  const grid = document.getElementById('emoji-grid');
  if (!grid) return;

  grid.innerHTML = '';
  const emojis = EMOJI_CATEGORIES[currentEmojiCategory]?.emojis || [];

  emojis.forEach(emoji => {
    const item = document.createElement('button');
    item.className = 'emoji-item';
    item.textContent = emoji;
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      throwEmoji(emoji);
    });
    grid.appendChild(item);
  });
}

function toggleEmojiPanel() {
  emojiPanelVisible = !emojiPanelVisible;
  const panel = document.getElementById('emoji-panel');
  if (panel) {
    panel.classList.toggle('hidden', !emojiPanelVisible);
  }
  
  if (emojiPanelVisible) {
    const penlightColors = document.getElementById('penlight-colors');
    if (penlightColors) penlightColors.classList.add('hidden');
  }
}

function hideEmojiPanel() {
  emojiPanelVisible = false;
  const panel = document.getElementById('emoji-panel');
  if (panel) {
    panel.classList.add('hidden');
  }
}

function throwEmoji(emoji) {
  if (!isContentAllowed()) {
    showNotification('入室パスワードが必要です', 'warn');
    return;
  }

  showEmojiAnimation(emoji);

  try {
    sendEmojiThrow(emoji);
    debugLog(`Emoji thrown: ${emoji}`, 'info');
  } catch (e) {
    debugLog(`Emoji send error: ${e}`, 'warn');
  }
}

function showEmojiAnimation(emoji) {
  const count = 5 + Math.floor(Math.random() * 5);

  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      createFloatingEmoji(emoji);
    }, i * 50);
  }
}

function createFloatingEmoji(emoji) {
  const container = document.getElementById('emoji-animation-container') || document.body;
  
  const el = document.createElement('div');
  el.className = 'floating-emoji';
  el.textContent = emoji;
  el.style.left = `${10 + Math.random() * 80}%`;
  el.style.bottom = '0';
  container.appendChild(el);

  setTimeout(() => el.remove(), 3500);
}

// ピン留め機能
function updatePinnedCommentUI(comment) {
  const container = document.getElementById('pinned-comment');
  
  if (!container) return;

  if (comment && !isBlockedConnection(comment.senderId)) {
    container.classList.remove('hidden');
    container.innerHTML = `
      <div id="pinned-comment-content">
        <div id="pinned-comment-text">
          <span style="color: #ff99cc; font-weight: bold;">📌 ${escapeHtml(comment.userName || comment.senderName || 'ゲスト')}</span>: ${escapeHtml(comment.message)}
        </div>
        ${isHost ? '<button id="unpin-btn">×</button>' : ''}
      </div>
    `;
    
    const unpinBtn = document.getElementById('unpin-btn');
    if (unpinBtn) {
      unpinBtn.addEventListener('click', () => {
        if (currentPinnedComment) {
          try {
            unpinComment();
          } catch (e) {
            debugLog(`Unpin error: ${e}`, 'warn');
          }
        }
      });
    }
  } else {
    container.classList.add('hidden');
    container.innerHTML = '';
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function addChatMessageWithPin(userName, message, odUserId, odMsgId, isMyMessage = false) {
  if (isBlockedConnection(odUserId)) return;
  const chatMessages = document.getElementById('chat-messages');
  if (!chatMessages) return;

  const existingMsg = chatMessageHistory.find(m => m.odMsgId === odMsgId);
  if (existingMsg) {
    debugLog(`[Chat] Duplicate message skipped: ${odMsgId}`, 'warn');
    return;
  }

  const messageDiv = document.createElement('div');
  messageDiv.className = 'chat-message';
  messageDiv.dataset.odUserId = odUserId;
  messageDiv.dataset.odMsgId = odMsgId;

  const textContainer = document.createElement('span');
  textContainer.className = 'message-text';
  
  const usernameSpan = document.createElement('span');
  usernameSpan.className = 'username';
  usernameSpan.textContent = userName || 'ゲスト';
  
  textContainer.appendChild(usernameSpan);
  textContainer.appendChild(document.createTextNode(': ' + message));

  messageDiv.appendChild(textContainer);
  if (!isMyMessage && odUserId!=='system') {
    const btn=document.createElement('button');
    btn.type='button'; btn.className='pin-btn'; btn.textContent='通報';
    btn.addEventListener('click',()=>reportPerson(odUserId));
    messageDiv.appendChild(btn);
  }

  if (isHost) {
    const pinBtn = document.createElement('button');
    pinBtn.className = 'pin-btn';
    pinBtn.textContent = '固定';
    pinBtn.setAttribute('aria-label', 'コメントを固定');
    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      try {
        pinComment(odUserId, userName, message);
        showNotification('コメントをピン留めしました', 'success');
      } catch (err) {
        debugLog(`Pin error: ${err}`, 'warn');
      }
    });
    messageDiv.appendChild(pinBtn);
  }

  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  chatMessageHistory.push({ odUserId, odMsgId, userName, message });
  if (chatMessageHistory.length > 100) {
    chatMessageHistory.shift();
  }
}

function reportPerson(id) {
  const answer=window.prompt('通報理由：1 迷惑行為／2 不適切な内容／3 スパム／4 その他','1');
  const reason={'1':'harassment','2':'inappropriate','3':'spam','4':'other'}[answer];
  if (!reason) return;
  if (!safetyAction('reportUser',{targetId:id,reason})) showNotification('接続を確認してください','warn');
}
function refreshSafetyUI() {
  const state=safetySnapshot();
  remoteAvatars.forEach((u,id)=>{
    const hidden=isBlockedConnection(id);
    if(u.avatar) u.avatar.visible=!hidden;
    if(hidden){ if(u.penlight) u.penlight.visible=false; stopRemoteOtagei(id); }
  });
  document.querySelectorAll('.chat-message').forEach(el=>{if(isBlockedConnection(el.dataset.odUserId)) el.remove();});
  for(let i=chatMessageHistory.length-1;i>=0;i--) if(isBlockedConnection(chatMessageHistory[i].odUserId)) chatMessageHistory.splice(i,1);
  updatePinnedCommentUI(currentPinnedComment);
  const root=document.getElementById('safety-list'); if(!root) return;
  root.replaceChildren();
  const line=(label,actions)=>{
    const row=document.createElement('div'); row.className='safety-row';
    const span=document.createElement('span');span.textContent=label;row.append(span);
    for(const [title,action] of actions){const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=action;row.append(b);}
    root.append(row);
  };
  for(const person of state.people){
    const id=person.safetyId;if(!id)continue;
    const isBlocked=Object.hasOwn(state.blocked,id);
    line(person.name,[
      [isBlocked?'解除':'ブロック',()=>{if(!setUserBlocked(id,person.name,!isBlocked))showNotification('ブロック設定を保存できません','warn');}],
      ['通報',()=>reportPerson(person.id)],
      ...(isHost?[['利用停止',()=>{if(confirm(person.name+' の利用を停止しますか？'))safetyAction('banUser',{safetyId:id});}]]:[])
    ]);
  }
  for(const [id,name] of Object.entries(state.blocked)) if(!state.people.some(p=>p.safetyId===id)) line(name+'（ブロック中）',[['解除',()=>setUserBlocked(id,name,false)]]);
  if(isHost){
    for(const r of state.reports) line('通報：'+r.name+' / '+({harassment:'迷惑行為',inappropriate:'不適切な内容',spam:'スパム',other:'その他'}[r.reason]||r.reason)+(r.message?' / 最近の発言：'+r.message:''),[
      ['利用停止',()=>{if(confirm(r.name+' の利用を停止しますか？'))safetyAction('banUser',{safetyId:r.targetId});}],
      ['対応済み',()=>safetyAction('resolveReport',{reportId:r.id})]]);
    for(const [id,name] of state.bans) line('利用停止中：'+name,[['解除',()=>{if(confirm('利用停止を解除しますか？'))safetyAction('unbanUser',{safetyId:id});}]]);
  }
  if(!root.childNodes.length) root.textContent='参加者はいません';
}
function refreshChatPinButtons() {
  const chatMessages = document.getElementById('chat-messages');
  if (!chatMessages || !isHost) return;

  chatMessages.querySelectorAll('.chat-message').forEach(msgDiv => {
    if (msgDiv.querySelector('.pin-btn')) return;

    const odUserId = msgDiv.dataset.odUserId;
    const odMsgId = msgDiv.dataset.odMsgId;

    if (!odUserId || !odMsgId) return;

    const msgData = chatMessageHistory.find(m => m.odUserId === odUserId && m.odMsgId === odMsgId);
    if (!msgData) return;

    const pinBtn = document.createElement('button');
    pinBtn.className = 'pin-btn';
    pinBtn.textContent = '固定';
    pinBtn.setAttribute('aria-label', 'コメントを固定');
    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      try {
        pinComment(odUserId, msgData.userName, msgData.message);
        showNotification('コメントをピン留めしました', 'success');
      } catch (err) {
        debugLog(`Pin error: ${err}`, 'warn');
      }
    });
    msgDiv.appendChild(pinBtn);
  });
}

// 初期化
async function init() {
  debugLog('Initializing...');
  debugLog(`Touch device: ${isTouchDevice}`, 'info');

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000011);
  scene.fog = new THREE.Fog(0x000011, 20, 80);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 4, 10);

  renderer = new THREE.WebGLRenderer({ antialias: !mobileRendering, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileRendering ? 1.25 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = !mobileRendering;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  clock = new THREE.Clock();

  initVenue(scene, { mobile: mobileRendering });
  createAllVenue();

  const avatarColor = savedProfile.color;
  myAvatar = createAvatar(myLocalId, myUserName, avatarColor);
  myAvatar.position.set((Math.random() - 0.5) * 10, 0, 5 + Math.random() * 5);
  scene.add(myAvatar);
  if (myAvatarUrl) setAvatarImage(myAvatar, myAvatarUrl);

  upsertNameTag(myLocalId, myUserName);

  myPenlight = createPenlight(0xff00ff);
  myPenlight.visible = false;
  scene.add(myPenlight);
  debugLog('Penlight created and added to scene', 'success');

  initSettings(myUserName, {
    onPanelChange: (open) => { settingsOpen = open; lastSceneRender = -Infinity; if(open){refreshSafetyUI();if(isHost)safetyAction('safetyList');} },
    validateName: name => allowedText(name,60),
    onNameChange: (newName) => {
      const oldName = myUserName;
      myUserName = newName;
      if (myAvatar) myAvatar.userData.userName = newName;
      profileStore.update({ name: newName });
      sendNameChange(newName);
      upsertNameTag(getMyId(), newName);
      debugLog(`[Settings] 名前変更: ${oldName} -> ${newName}`, 'info');
      showNotification(`名前を「${newName}」に変更しました`, 'success');
    },
    onAvatarChange: (id, mode) => {
      const imageUrl = avatarUrl(id, mode);
      if (!imageUrl) return;
      setAvatarImage(myAvatar, imageUrl);
      // Show the face immediately after choosing a model, even after orbiting.
      // The normal movement animation takes over as soon as the player walks.
      const model = myAvatar.userData.meshAvatar;
      if (model) model.rotation.y = model.userData.motion.heading = cameraAngleX;
      myAvatarUrl = imageUrl;
      profileStore.update({ avatarId: id, avatarMode: mode });
      sendAvatarChange(imageUrl);
      showNotification(`アバターを変更しました`, 'success');
    },
    onVisibleNamesChange: (visibleNames) => { profileStore.update({ visibleNames }); },
    onNotificationsChange: (notifications) => { profileStore.update({ notifications }); },
    onBackgroundChange: (imageUrl) => {
      changeStageBackground(imageUrl);
      sendBackgroundChange(imageUrl);
      showNotification('背景を変更しました', 'success');
    },
    onBrightnessChange: (value) => {
      setRoomBrightness(value);
      sendBrightness(value);
    },
    onRequestSpeak: () => {
      requestSpeak();
      showNotification('登壇リクエストを送信しました', 'info');
    },
    onApproveSpeak: (odUserId) => {
      approveSpeak(odUserId);
      showNotification('登壇を許可しました', 'success');
    },
    onDenySpeak: (odUserId) => {
      denySpeak(odUserId);
      showNotification('登壇を却下しました', 'info');
    },
    onKickSpeaker: (odUserId) => {
      kickSpeaker(odUserId);
      showNotification('降壇させました', 'info');
    },
    onAnnounce: (message) => {
      sendAnnounce(message);
      showNotification('アナウンスを送信しました', 'success');
    },
    onResetCamera: () => {
      resetRoomCamera();
      showNotification('カメラをリセットしました', 'info');
    },
    onHostLogin: (pass) => {
      debugLog(`[Settings] onHostLogin called`, 'info');
      const p = (pass || '').trim();
      if (!p) {
        showNotification('主催者パスワードを入力してください', 'warn');
        return;
      }
      debugLog(`[Settings] hostLogin呼び出し`, 'info');
      hostLogin(p);
    },
    onHostLogout: () => {
      debugLog(`[Settings] onHostLogout called`, 'info');
      hostLogout();
    },
    onSetSecretMode: (enabled) => {
      debugLog(`[Settings] onSetSecretMode: ${enabled}`, 'info');
      if (!isHost) {
        showNotification('主催者ログインが必要です', 'warn');
        return;
      }
      setSecretMode(enabled);
    },
    onDisableSecretMode: () => {
      if (!isHost) {
        showNotification('主催者ログインが必要です', 'warn');
        return;
      }
      try {
        disableSecretMode();
        showNotification('解除リクエストを送信しました', 'info');
      } catch (_) {
        showNotification('解除送信に失敗しました', 'warn');
      }
    }
  }, savedProfile);

  setupConnection();

  setupChatUI();
  const stageButton = document.getElementById('request-stage-btn');
  stageButton?.addEventListener('click', () => {
    const state = getState();
    if (!isContentAllowed() || !state.connected || state.isSpeaker) return;
    requestSpeak();
    showNotification('登壇リクエストを送信しました', 'info');
  });
  setupActionButtons();
  setupSpeakerControls();
  setupJoystick();
  setupCameraSwipe();
  setupEmojiUI();

  window.addEventListener('resize', onWindowResize);

  animate();

  updateUserCount();
  updateSpeakerCount(0);

  debugLog('Initialization complete');
}

// 接続セットアップ
function setupConnection() {
  setCallbacks({
    onMyIdChanged: (oldId, newId) => {
      debugLog(`[Callback] MyId変更: ${oldId} -> ${newId}`, 'info');
      if (oldId) removeNameTag(oldId);
      if (myLocalId && myLocalId !== newId) removeNameTag(myLocalId);
      upsertNameTag(newId, myUserName);
    },

    onInitMin: (data) => {
      secretMode = !!data?.secretMode;
      isHost = !!data?.isHost;
      isAuthed = !!data?.isAuthed;

      if (secretMode && !isAuthed) purgeSensitiveClientState('onInitMin secretMode=ON');

      upsertNameTag(getMyId(), myUserName);

      debugLog(`[Callback] InitMin: secretMode=${secretMode} isHost=${isHost} isAuthed=${isAuthed}`, 'info');
      refreshSecretGateUI();
    },

    onRoomInitialized: () => {
      if (isContentAllowed()) {
        sendNameChange(myUserName);
        if (myAvatarUrl) sendAvatarChange(myAvatarUrl);
      }
    },

    onAuthOk: () => {
      isAuthed = true;
      setAuthOverlayMessage('');
      debugLog(`[Callback] authOk: 入室認証OK`, 'success');
      showNotification('入室パスワード認証OK', 'success');
      refreshSecretGateUI();
    },

    onAuthNg: () => {
      purgeSensitiveClientState('onAuthNg');
      setAuthOverlayMessage('パスワードが違います');
      debugLog(`[Callback] authNg: 入室認証NG`, 'warn');
      showNotification('入室パスワードが違います', 'warn');
      refreshSecretGateUI();
    },

    onHostAuthResult: (data) => {
      debugLog(`[Callback] onHostAuthResult: ok=${data?.ok} isHost=${data?.isHost} isAuthed=${data?.isAuthed}`, data?.ok ? 'success' : 'warn');
      
      if (data?.ok) {
        if (hostOverlayInput) hostOverlayInput.value = '';
        isHost = true;
        if (data.isAuthed !== undefined) isAuthed = !!data.isAuthed;
        setAuthOverlayMessage('');
        showNotification('主催者ログインOK', 'success');
      } else {
        setAuthOverlayMessage(`主催者認証NG: ${data?.reason || ''}`);
        showNotification(`主催者認証NG: ${data?.reason || ''}`, 'warn');
      }
      
      resetHostOverlayButton();
      refreshSecretGateUI();
      
      if (data?.ok) {
        refreshChatPinButtons();
      }
    },

    onSecretModeChanged: (value) => {
      secretMode = !!value;

      if (secretMode) {
        isAuthed = false;
        purgeSensitiveClientState('onSecretModeChanged -> ON');
      }

      debugLog(`[Callback] secretModeChanged: ${secretMode}`, 'info');
      refreshSecretGateUI();
      showNotification(secretMode ? '秘密会議モード ON' : '秘密会議モード OFF', 'info');
    },

    onUserJoin: (odUserId, userName) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] User joined: ${odUserId} (${userName})`);
      if (!remoteAvatars.has(odUserId)) {
        const avatarColor = Math.random() * 0xffffff;
        const avatar = createAvatar(odUserId, userName, avatarColor);
        avatar.position.set((Math.random() - 0.5) * 10, 0, 5 + Math.random() * 5);
        scene.add(avatar);
        remoteAvatars.set(odUserId, { avatar, userName, penlight: null });
        debugLog(`Remote avatar created for ${odUserId}`, 'success');
        upsertNameTag(odUserId, userName || 'ゲスト');
      }
      updateUserCount();
    },

    onUserLeave: (odUserId) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] User left: ${odUserId}`);
      const userData = remoteAvatars.get(odUserId);
      if (userData) {
        if (userData.avatar) { scene.remove(userData.avatar); disposeAvatar(userData.avatar); }
        if (userData.penlight) scene.remove(userData.penlight);
        stopRemoteOtagei(odUserId);
        remoteAvatars.delete(odUserId);
      }
      removeNameTag(odUserId);
      updateUserCount();
    },

    onPosition: (odUserId, x, y, z) => {
      if (!isContentAllowed()) return;

      const userData = remoteAvatars.get(odUserId);
      if (userData && userData.avatar) {
        userData.avatar.position.set(x, y, z);
        if (userData.penlight && userData.penlight.visible) {
          userData.penlight.position.set(x, y + 1.6, z);
        }
      }
    },

    onAvatarChange: (odUserId, imageUrl) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Avatar change: ${odUserId} -> ${imageUrl}`);
      const userData = remoteAvatars.get(odUserId);
      if (userData && userData.avatar) setAvatarImage(userData.avatar, imageUrl);
    },

    onNameChange: (odUserId, newName) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Name change: ${odUserId} -> ${newName}`);
      const userData = remoteAvatars.get(odUserId);
      if (userData) userData.userName = newName;
      upsertNameTag(odUserId, newName || 'ゲスト');
    },

    onReaction: (odUserId, reactionType, color) => {
      if (!isContentAllowed() || isBlockedConnection(odUserId)) return;

      debugLog(`[Callback] Reaction from ${odUserId}: ${reactionType}`, 'info');
      const userData = remoteAvatars.get(odUserId);
      if (userData && userData.avatar) {
        if (reactionType === 'penlight') {
          let remotePenlight = userData.penlight;
          if (!remotePenlight) {
            remotePenlight = createPenlight(color || '#ff00ff');
            userData.penlight = remotePenlight;
            scene.add(remotePenlight);
            debugLog(`Created penlight for ${odUserId}`, 'success');
          }
          remotePenlight.visible = true;
          remotePenlight.position.set(
            userData.avatar.position.x,
            userData.avatar.position.y + 1.6,
            userData.avatar.position.z
          );
          if (color) {
            const colorValue = new THREE.Color(color);
            remotePenlight.traverse((child) => {
              if (child.isMesh && child.material && child.name !== 'penlightHandle') {
                child.material.color.copy(colorValue);
              }
              if (child.isPointLight) child.color.copy(colorValue);
            });
          }
          debugLog(`Penlight shown for ${odUserId}`, 'success');
        } else if (reactionType === 'penlight_off') {
          if (userData.penlight) {
            userData.penlight.visible = false;
            debugLog(`Penlight hidden for ${odUserId}`, 'info');
          }
        } else if (reactionType === 'otagei') {
          startRemoteOtagei(odUserId, userData.avatar);
          debugLog(`Otagei started for ${odUserId}`, 'success');
        }
      }
    },

    onChat: (odUserId, userName, message, odMsgId) => {
      if (!isContentAllowed()) return;

      const myId = getMyId();
      const isMyMessage = odUserId === myId;
      const msgId = odMsgId || `${odUserId}_${Date.now()}`;
      
      addChatMessageWithPin(userName, message, odUserId, msgId, isMyMessage);
    },

    onEmojiThrow: (emoji, senderId, senderName) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Emoji throw: ${emoji} from ${senderId}`, 'info');
      const myId = getMyId();
      if (senderId !== myId) {
        showEmojiAnimation(emoji);
      }
    },

    onPinnedComment: (comment) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Pinned comment updated: ${comment ? comment.message : 'null'}`, 'info');
      currentPinnedComment = comment;
      updatePinnedCommentUI(comment);
    },

    onSafetyChange: refreshSafetyUI,
    onSafetyNotice: message => showNotification(message,'info'),
    onAudioStateChange: () => updateMicrophoneUI(),

    onSpeakApproved: () => {
      if (!isContentAllowed()) return;

      debugLog('[Callback] Speak approved!');
      isOnStage = true;
      resetRoomCamera();
      if (isOtageiActive) {
        isOtageiActive = false;
        stopOtageiAnimation();
      }
      moveToStage();
      showSpeakerControls(true);
      showNotification('登壇が承認されました！', 'success');
    },

    onSpeakerJoined: (odUserId, userName) => {
      if (!isContentAllowed() || isBlockedConnection(odUserId)) return;

      debugLog(`[Callback] Speaker joined: ${odUserId} (${userName})`);
      const userData = remoteAvatars.get(odUserId);
      if (userData && userData.avatar) setAvatarSpotlight(userData.avatar, true);
      showNotification(`${userName || 'ゲスト'} が登壇しました`, 'info');
    },

    onSpeakerLeft: (odUserId) => {
      if (odUserId && odUserId === getMyId()) leaveStageView();
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Speaker left: ${odUserId}`);
      const userData = remoteAvatars.get(odUserId);
      if (userData && userData.avatar) setAvatarSpotlight(userData.avatar, false);
    },

    onSpeakRequestsUpdate: (requests) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Speak requests updated: ${requests.length} requests`, 'info');
      updateSpeakRequests(requests);
    },

    onCurrentSpeakersUpdate: (speakers) => {
      if (!isContentAllowed()) return;

      debugLog(`[Callback] Current speakers updated: ${speakers.length} speakers`, 'info');
      updateCurrentSpeakers(speakers);
      updateSpeakerCount(speakers.length);
    },

    onKicked: () => {
      if (!isContentAllowed()) return;

      debugLog('[Callback] Kicked from stage');
      leaveStageView();
      showNotification('主催者により降壇しました', 'warn');
    },

    onAnnounce: (message) => {
      if (!isContentAllowed()) return;
      showAnnouncement(message);
    },

    onBackgroundChange: (imageUrl) => {
      if (!isContentAllowed()) return;
      changeStageBackground(imageUrl);
    },

    onBrightnessChange: (value) => {
      if (!isContentAllowed()) return;
      setRoomBrightness(value);
    },

    onConnectedChange: (connected) => {
      debugLog(`[Callback] Connection changed: ${connected}`, connected ? 'success' : 'warn');
      const stageButton = document.getElementById('request-stage-btn');
      if (stageButton) stageButton.disabled = !connected || !isContentAllowed() || getState().isSpeaker;
      if (!connected) {
        leaveStageView();
        resetHostOverlayButton();
      }
    },

    remoteAvatars: remoteAvatars
  });

  connectToPartyKit(myUserName);

  ensureAuthOverlay();
  ensureNameTagLayer();
  refreshSecretGateUI();
}

// アナウンス表示
function showAnnouncement(message) {
  const existing = document.getElementById('announcement-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'announcement-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    background: linear-gradient(135deg, rgba(255, 102, 255, 0.95), rgba(102, 51, 255, 0.95));
    color: white;
    padding: 20px;
    text-align: center;
    font-size: 18px;
    font-weight: bold;
    z-index: 15000;
    animation: slideDown 0.3s ease-out;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  `;
  overlay.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: center; gap: 10px;">
      <span style="font-size: 24px;">📢</span>
      <span>${escapeHtml(message)}</span>
    </div>
  `;

  if (!document.getElementById('announcement-styles')) {
    const style = document.createElement('style');
    style.id = 'announcement-styles';
    style.textContent = `
      @keyframes slideDown {
        from { transform: translateY(-100%); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
      @keyframes slideUp {
        from { transform: translateY(0); opacity: 1; }
        to { transform: translateY(-100%); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(overlay);

  setTimeout(() => {
    overlay.style.animation = 'slideUp 0.3s ease-in forwards';
    setTimeout(() => overlay.remove(), 300);
  }, 5000);

  addChatMessage('📢 アナウンス', message);
}

// リモートユーザーのオタ芸開始
function startRemoteOtagei(odUserId, avatar) {
  stopRemoteOtagei(odUserId);

  const baseY = avatar.position.y;
  let time = 0;
  let animationId = null;

  function animateOtagei() {
    time += 0.15;
    const jumpHeight = Math.abs(Math.sin(time)) * 0.5;
    avatar.position.y = baseY + jumpHeight;
    animationId = requestAnimationFrame(animateOtagei);
  }

  animateOtagei();
  remoteOtageiAnimations.set(odUserId, { animationId, baseY });

  setTimeout(() => {
    stopRemoteOtagei(odUserId);
  }, 3000);
}

// リモートユーザーのオタ芸停止
function stopRemoteOtagei(odUserId) {
  const animation = remoteOtageiAnimations.get(odUserId);
  if (animation) {
    cancelAnimationFrame(animation.animationId);
    const userData = remoteAvatars.get(odUserId);
    if (userData && userData.avatar) userData.avatar.position.y = animation.baseY;
    remoteOtageiAnimations.delete(odUserId);
  }
}

// リモートペンライトのアニメーション更新
function updateRemotePenlights() {
  remoteAvatars.forEach((userData, odUserId) => {
    if (userData.penlight && userData.penlight.visible && userData.avatar) {
      const visitorId = odUserId;
      const swingPhase = Math.sin(penlightTime * 2.5 + visitorId.charCodeAt(0) * 0.1);
      const sideOffset = swingPhase * 0.3;
      const arcHeight = (1 - Math.abs(swingPhase)) * 0.25;

      userData.penlight.position.set(
        userData.avatar.position.x + sideOffset,
        userData.avatar.position.y + 1.6 + arcHeight,
        userData.avatar.position.z
      );
      userData.penlight.rotation.z = swingPhase * 0.5;
      userData.penlight.rotation.x = -0.3;
    }
  });
}

// ジョイスティックセットアップ
function setupJoystick() {
  const joystickBase = document.getElementById('joystick-base');
  const joystickStick = document.getElementById('joystick-stick');

  if (!joystickBase || !joystickStick) {
    debugLog('Joystick elements not found', 'error');
    return;
  }

  const maxDistance = 35;

  function handleJoystickMove(clientX, clientY) {
    const rect = joystickBase.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let deltaX = clientX - centerX;
    let deltaY = clientY - centerY;

    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    if (distance > maxDistance) {
      deltaX = (deltaX / distance) * maxDistance;
      deltaY = (deltaY / distance) * maxDistance;
    }

    joystickStick.style.left = `calc(50% + ${deltaX}px)`;
    joystickStick.style.top = `calc(50% + ${deltaY}px)`;

    joystickX = deltaX / maxDistance;
    joystickY = deltaY / maxDistance;
  }

  function resetJoystick() {
    joystickStick.style.left = '50%';
    joystickStick.style.top = '50%';
    joystickX = 0;
    joystickY = 0;
    joystickActive = false;
  }

  joystickBase.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    joystickActive = true;
    const touch = e.touches[0];
    handleJoystickMove(touch.clientX, touch.clientY);
  });

  joystickBase.addEventListener('touchmove', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!joystickActive) return;
    const touch = e.touches[0];
    handleJoystickMove(touch.clientX, touch.clientY);
  });

  joystickBase.addEventListener('touchend', (e) => {
    e.stopPropagation();
    resetJoystick();
  });

  joystickBase.addEventListener('touchcancel', (e) => {
    e.stopPropagation();
    resetJoystick();
  });

  joystickBase.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    joystickActive = true;
    handleJoystickMove(e.clientX, e.clientY);
  });

  document.addEventListener('mousemove', (e) => {
    if (!joystickActive) return;
    handleJoystickMove(e.clientX, e.clientY);
  });

  document.addEventListener('mouseup', resetJoystick);

  debugLog('Joystick setup complete', 'success');
}

// カメラスワイプセットアップ
function setupCameraSwipe() {
  const canvas = renderer.domElement;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isDragging = true;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
    }
  });

  canvas.addEventListener('touchmove', (e) => {
    if (!isDragging || e.touches.length !== 1) return;
    e.preventDefault();

    const touch = e.touches[0];
    const deltaX = touch.clientX - lastX;
    const deltaY = touch.clientY - lastY;

    cameraAngleX -= deltaX * 0.005;
    cameraHeight -= deltaY * 0.02;
    cameraHeight = Math.max(2, Math.min(8, cameraHeight));

    lastX = touch.clientX;
    lastY = touch.clientY;
  });

  canvas.addEventListener('touchend', () => {
    isDragging = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    const deltaX = e.clientX - lastX;
    const deltaY = e.clientY - lastY;

    cameraAngleX -= deltaX * 0.005;
    cameraHeight -= deltaY * 0.02;
    cameraHeight = Math.max(2, Math.min(8, cameraHeight));

    lastX = e.clientX;
    lastY = e.clientY;
  });

  canvas.addEventListener('mouseup', () => {
    isDragging = false;
  });

  canvas.addEventListener('mouseleave', () => {
    isDragging = false;
  });

  debugLog('Camera swipe setup complete', 'success');
}

// ステージへ移動
function moveToStage() {
  const targetX = (Math.random() - 0.5) * 10;
  const targetZ = -5;
  const targetY = STAGE_Y;

  if (isOtageiActive) {
    isOtageiActive = false;
    stopOtageiAnimation();
  }

  animateMove(myAvatar, targetX, targetY, targetZ, () => {
    setAvatarSpotlight(myAvatar, true);
    sendPosition(targetX, targetY, targetZ);
  });
}

// 観客席へ移動
function moveToAudience() {
  const targetX = (Math.random() - 0.5) * 10;
  const targetZ = 5 + Math.random() * 5;
  const targetY = 0;

  animateMove(myAvatar, targetX, targetY, targetZ, () => {
    setAvatarSpotlight(myAvatar, false);
    sendPosition(targetX, targetY, targetZ);
  });
}

// スムーズ移動アニメーション
function leaveStageView() {
  if (!isOnStage) return;
  isOnStage = false;
  resetRoomCamera();
  moveToAudience();
  showSpeakerControls(false);
}

function animateMove(avatar, targetX, targetY, targetZ, onComplete) {
  const revision = ++stageMoveRevision;
  stageMoving = true;
  const startX = avatar.position.x;
  const startY = avatar.position.y;
  const startZ = avatar.position.z;
  const duration = 1000;
  const startTime = Date.now();

  function update() {
    if (revision !== stageMoveRevision) return;
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);

    avatar.position.x = startX + (targetX - startX) * eased;
    avatar.position.y = startY + (targetY - startY) * eased;
    avatar.position.z = startZ + (targetZ - startZ) * eased;

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      stageMoving = false;
      if (onComplete) onComplete();
    }
  }
  update();
}

// ジョイスティックによる移動処理
function processJoystickMovement(delta = 1 / 60) {
  if (!isContentAllowed()) return;

  if (stageMoving || !joystickActive || (joystickX === 0 && joystickY === 0)) return;

  const speed = 9 * delta;

  const moveAngle = cameraAngleX;
  const forward = joystickY;
  const right = joystickX;

  const moveX = (Math.sin(moveAngle) * forward + Math.cos(moveAngle) * right) * speed;
  const moveZ = (Math.cos(moveAngle) * forward - Math.sin(moveAngle) * right) * speed;

  if (isOnStage) {
    let newX = myAvatar.position.x + moveX;
    newX = Math.max(-7, Math.min(7, newX));
    myAvatar.position.x = newX;
    myAvatar.position.y = STAGE_Y;
  } else {
    let newX = myAvatar.position.x + moveX;
    let newZ = myAvatar.position.z + moveZ;

    newX = Math.max(-15, Math.min(15, newX));
    newZ = Math.max(-2, Math.min(15, newZ));

    myAvatar.position.x = newX;
    myAvatar.position.z = newZ;
  }

  sendPosition(myAvatar.position.x, myAvatar.position.y, myAvatar.position.z);
}

// ユーザー数更新
function updateUserCount() {
  const count = isContentAllowed() ? (remoteAvatars.size + 1) : 1;
  const el = document.getElementById('user-count');
  if (el) el.textContent = count;
}

// 登壇者数更新
function updateSpeakerCount(count) {
  const el = document.getElementById('speaker-count');
  if (el) el.textContent = count;
}

// チャットUIセットアップ
function setupChatUI() {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');

  if (!form || !input) {
    debugLog('Chat elements not found', 'error');
    return;
  }

  const newForm = form.cloneNode(true);
  form.parentNode.replaceChild(newForm, form);
  
  const newInput = newForm.querySelector('#chat-input');
  const newSubmit = newForm.querySelector('#chat-submit');
  const toggle = document.getElementById('chat-toggle');
  const container = document.getElementById('chat-container');
  toggle?.addEventListener('click', () => {
    const compact = container.classList.toggle('chat-compact');
    toggle.setAttribute('aria-expanded', String(!compact));
    if (!compact && !newInput.disabled) newInput.focus();
    else newInput.blur();
  });

  newForm.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopPropagation();
    submitChat(newInput);
  });

  if (newSubmit) {
    newSubmit.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      submitChat(newInput);
    });
  }

  debugLog('Chat UI setup complete', 'success');
}

// チャット送信処理
function submitChat(input) {
  if (!isContentAllowed()) {
    showNotification('入室パスワードが必要です', 'warn');
    return;
  }

  const message = input.value.trim();
  if (!message) return;
  if (!allowedText(message,2000)) { showNotification('不適切な内容は送信できません','warn'); return; }

  sendChat(message);
  input.value = '';
}

// アクションボタンセットアップ
function setupActionButtons() {
  const penlightBtn = document.getElementById('penlight-btn');
  const otageiBtn = document.getElementById('otagei-btn');
  const penlightColors = document.getElementById('penlight-colors');

  if (!penlightBtn || !otageiBtn) {
    debugLog('Action button elements not found', 'error');
    return;
  }

  debugLog('Action buttons setup started', 'info');

  function togglePenlight() {
    if (!isContentAllowed()) return;

    debugLog('Penlight toggle called', 'info');

    isPenlightActive = !isPenlightActive;
    myPenlight.visible = isPenlightActive;
    penlightBtn.classList.toggle('active', isPenlightActive);

    debugLog(`Penlight active: ${isPenlightActive}, visible: ${myPenlight.visible}`, 'info');

    if (isPenlightActive) {
      penlightBtn.style.background = penlightColor;
      penlightBtn.style.boxShadow = `0 0 15px ${penlightColor}`;
      updatePenlightPosition();
      sendReaction('penlight', penlightColor);
      debugLog(`Penlight position: ${myPenlight.position.x.toFixed(2)}, ${myPenlight.position.y.toFixed(2)}, ${myPenlight.position.z.toFixed(2)}`, 'info');
      
      hideEmojiPanel();
    } else {
      penlightBtn.style.background = '';
      penlightBtn.style.boxShadow = '';
      sendReaction('penlight_off', null);
    }
  }

  let longPressTriggered = false;
  let lastToggleTime = 0;

  function safeTogglePenlight() {
    const now = Date.now();
    if (now - lastToggleTime < 300) {
      debugLog('Toggle ignored (too fast)', 'warn');
      return;
    }
    lastToggleTime = now;
    togglePenlight();
  }

  if (isTouchDevice) {
    debugLog('Setting up touch events for penlight', 'info');

    penlightBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      longPressTriggered = false;
      penlightLongPressTimer = setTimeout(() => {
        longPressTriggered = true;
        if (penlightColors) {
          penlightColors.classList.remove('hidden');
          hideEmojiPanel();
        }
        debugLog('Penlight color panel opened (touch)', 'info');
      }, 500);
    });

    penlightBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (penlightLongPressTimer) {
        clearTimeout(penlightLongPressTimer);
        penlightLongPressTimer = null;
      }
      if (!longPressTriggered) safeTogglePenlight();
      longPressTriggered = false;
    });

    penlightBtn.addEventListener('touchcancel', (e) => {
      e.preventDefault();
      if (penlightLongPressTimer) {
        clearTimeout(penlightLongPressTimer);
        penlightLongPressTimer = null;
      }
      longPressTriggered = false;
    });
  } else {
    debugLog('Setting up mouse events for penlight', 'info');

    penlightBtn.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      longPressTriggered = false;
      penlightLongPressTimer = setTimeout(() => {
        longPressTriggered = true;
        if (penlightColors) {
          penlightColors.classList.remove('hidden');
          hideEmojiPanel();
        }
        debugLog('Penlight color panel opened (mouse)', 'info');
      }, 500);
    });

    penlightBtn.addEventListener('mouseup', (e) => {
      e.stopPropagation();
      if (penlightLongPressTimer) {
        clearTimeout(penlightLongPressTimer);
        penlightLongPressTimer = null;
      }
      if (!longPressTriggered) safeTogglePenlight();
      longPressTriggered = false;
    });

    penlightBtn.addEventListener('mouseleave', () => {
      if (penlightLongPressTimer) {
        clearTimeout(penlightLongPressTimer);
        penlightLongPressTimer = null;
      }
    });
  }

  if (penlightColors) {
    document.querySelectorAll('.color-btn').forEach(btn => {
      function selectColor(e) {
        e.preventDefault();
        e.stopPropagation();

        if (!isContentAllowed()) return;

        penlightColor = btn.dataset.color;
        document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');

        updatePenlightColor();

        if (isPenlightActive) {
          penlightBtn.style.background = penlightColor;
          penlightBtn.style.boxShadow = `0 0 15px ${penlightColor}`;
          sendReaction('penlight', penlightColor);
        }

        penlightColors.classList.add('hidden');
        debugLog(`Penlight color changed to ${penlightColor}`, 'info');
      }

      if (isTouchDevice) btn.addEventListener('touchend', selectColor);
      else btn.addEventListener('click', selectColor);
    });
  }

  let otageiLastToggleTime = 0;

  function safeToggleOtagei() {
    if (!isContentAllowed()) return;

    const now = Date.now();
    if (now - otageiLastToggleTime < 300) {
      debugLog('Otagei toggle ignored (too fast)', 'warn');
      return;
    }
    otageiLastToggleTime = now;

    isOtageiActive = !isOtageiActive;
    otageiBtn.classList.toggle('active', isOtageiActive);

    if (isOtageiActive) {
      startOtageiAnimation();
      sendReaction('otagei', null);
      debugLog('Otagei started', 'info');
    } else {
      stopOtageiAnimation();
      debugLog('Otagei stopped', 'info');
    }
  }

  if (isTouchDevice) {
    otageiBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      e.stopPropagation();
      safeToggleOtagei();
    });
  } else {
    otageiBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      safeToggleOtagei();
    });
  }

  debugLog('Action buttons setup complete', 'success');
}

// ペンライト位置更新
function updatePenlightPosition() {
  if (myPenlight && myAvatar) {
    const offsetX = -Math.sin(cameraAngleX) * 0.5;
    const offsetZ = -Math.cos(cameraAngleX) * 0.5;

    myPenlight.position.set(
      myAvatar.position.x + offsetX,
      myAvatar.position.y + 1.6,
      myAvatar.position.z + offsetZ
    );
  }
}

// ペンライト色更新
function updatePenlightColor() {
  if (myPenlight) {
    const colorValue = new THREE.Color(penlightColor);

    myPenlight.traverse((child) => {
      if (child.isMesh && child.material && child.name !== 'penlightHandle') {
        child.material.color.copy(colorValue);
      }
      if (child.isPointLight) child.color.copy(colorValue);
    });

    debugLog(`Penlight color updated to ${penlightColor}`, 'info');
  }
}

// オタ芸アニメーション開始
function startOtageiAnimation() {
  otageiBaseY = myAvatar.position.y;
  let time = 0;

  function animateOtagei() {
    if (!isOtageiActive) return;

    time += 0.15;
    const jumpHeight = Math.abs(Math.sin(time)) * 0.5;
    myAvatar.position.y = otageiBaseY + jumpHeight;

    otageiAnimationId = requestAnimationFrame(animateOtagei);
  }
  animateOtagei();
}

// オタ芸アニメーション停止
function stopOtageiAnimation() {
  if (otageiAnimationId) {
    cancelAnimationFrame(otageiAnimationId);
    otageiAnimationId = null;
  }
  if (isOnStage) myAvatar.position.y = STAGE_Y;
  else myAvatar.position.y = 0;
}

// スピーカーコントロールセットアップ
function setupSpeakerControls() {
  const micBtn = document.getElementById('mic-toggle-btn');
  const leaveBtn = document.getElementById('leave-stage-btn');

  if (!micBtn || !leaveBtn) {
    debugLog('Speaker control elements not found', 'warn');
    return;
  }

  micBtn.addEventListener('click', () => {
    if (!isContentAllowed()) {
      showNotification('入室パスワードが必要です', 'warn');
      return;
    }

    void toggleMic();
  });

  leaveBtn.addEventListener('click', () => {
    if (!isContentAllowed()) return;

    stopSpeaking();
    leaveStageView();
    showNotification('降壇しました', 'info');
  });

  debugLog('Speaker controls setup complete', 'success');
}

// スピーカーコントロール表示/非表示
function updateMicrophoneUI() {
  const micBtn = document.getElementById('mic-toggle-btn');
  if (!micBtn) return;
  const state = getState();
  const ready = state.audioStatus === 'ready';
  micBtn.disabled = !state.isSpeaker || state.micChanging || state.audioStatus === 'connecting' || state.audioStatus === 'idle';
  micBtn.textContent = state.audioStatus === 'error' ? 'マイク再接続' :
    state.audioStatus === 'connecting' ? 'マイク接続中…' :
    state.micChanging ? '切替中…' :
    ready && !state.isMicMuted ? 'マイク ON' : 'マイク OFF';
  micBtn.classList.toggle('muted', !ready || state.isMicMuted);
  micBtn.style.background = '';
}

function showSpeakerControls(show) {
  const controls = document.getElementById('speaker-controls');
  if (controls) controls.classList.toggle('hidden', !show);
  updateMicrophoneUI();
}

// ウィンドウリサイズ
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  lastSceneRender = -Infinity;
}

// アニメーションループ
function animate(now = performance.now()) {
  requestAnimationFrame(animate);
  const elapsed = lastAnimationFrame ? Math.min((now - lastAnimationFrame) / 1000, 0.05) : 1 / 60;
  lastAnimationFrame = now;
  // Keep movement time-based, independently of the drawing rate.
  if (document.hidden) return;
  processJoystickMovement(elapsed);
  const interval = settingsOpen ? 1000 / 12 : 1000 / 60;
  if (now - lastSceneRender < interval - 1) return;
  const delta = Math.min(clock.getDelta(), 0.1);
  lastSceneRender = now;
  animateVenue(delta);
  updateAvatarMotion(myAvatar, delta);
  remoteAvatars.forEach(({ avatar }) => updateAvatarMotion(avatar, delta));

  if (myAvatar) {
    const pos = myAvatar.position;
    const distance = isOnStage ? 2.5 : cameraDistance;
    const camX = pos.x + Math.sin(cameraAngleX) * distance;
    const camY = pos.y + cameraHeight;
    const camZ = pos.z + Math.cos(cameraAngleX) * distance;
    // The LED screen is at z=-9: keep the stage camera in front of it.
    camera.position.set(camX, camY, isOnStage ? Math.max(-8.3, camZ) : camZ);
    const focus = isOnStage ? 4 : 0;
    camera.lookAt(pos.x - Math.sin(cameraAngleX) * focus, pos.y + 1, pos.z - Math.cos(cameraAngleX) * focus);
  }

  if (isPenlightActive && myPenlight && myPenlight.visible) {
    penlightTime += 3.6 * delta;

    updatePenlightPosition();

    const swingPhase = Math.sin(penlightTime * 2.5);

    const sideOffset = swingPhase * 0.5;
    myPenlight.position.x += Math.cos(cameraAngleX) * sideOffset;
    myPenlight.position.z += -Math.sin(cameraAngleX) * sideOffset;

    const arcHeight = (1 - Math.abs(swingPhase)) * 0.35;
    myPenlight.position.y += arcHeight;

    myPenlight.rotation.z = swingPhase * 0.6;
    myPenlight.rotation.x = -0.4;
    myPenlight.rotation.y = cameraAngleX + Math.PI;

    const glow = myPenlight.getObjectByName('penlightGlow');
    const outerGlow = myPenlight.getObjectByName('penlightOuterGlow');
    if (glow) {
      const pulse = 1 + Math.sin(penlightTime * 6) * 0.25;
      glow.scale.set(pulse, pulse, pulse);
    }
    if (outerGlow) {
      const pulse = 1 + Math.sin(penlightTime * 6 + 0.5) * 0.2;
      outerGlow.scale.set(pulse, pulse, pulse);
    }
  }

  penlightTime += 0.6 * delta;
  updateRemotePenlights();

  if (!settingsOpen) updateNameTags();

  renderer.render(scene, camera);
}

// 開始
init();
