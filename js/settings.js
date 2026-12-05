// settings.js - 設定画面・主催者メニュー（サーバ認証対応・全文）
// ✅ 主催者判定はサーバ結果だけで確定する（ローカル照合しない）
// ✅ connection.js から setHostAuthResult(ok, reason) が呼ばれる想定

import { getAgoraMode, setAgoraMode, setDebugEnabled, getDebugEnabled } from './connection.js?v=avatars-3';
import { AVATAR_CATALOG, DOGU_CHOICE } from './avatar-catalog.js?v=avatars-3';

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
const ROOT_BASE_URL  = 'https://raw.githubusercontent.com/kimura-jane/meta/main/';

// --------------------
// 状態
// --------------------
let isHost = false;
let currentSecretMode = false;

let currentSettings = {
  userName: 'ゲスト',
  visibleNames: true,
  notifications: true,
  selectedAvatar: null
};

let callbacks = {};
let hostLoginPending = false;

// --------------------
// 外部API
// --------------------
function initSettings(userName, cbs) {
  currentSettings.userName = userName;
  callbacks = { ...callbacks, ...(cbs || {}) };
  createSettingsUI();
}

function getSettings() {
  return { ...currentSettings };
}

function isHostMode() {
  return isHost;
}

// ✅ connection.js から呼ばれて主催者状態を確定する
function setHostAuthResult(ok, reason = '') {
  hostLoginPending = false;
  setHostModeUI(!!ok);

  const btn = document.getElementById('host-login-btn');
  if (btn) {
    btn.disabled = false;
    btn.textContent = '認証';
    btn.style.opacity = '1';
  }
}

function setHostModeUI(enabled) {
  isHost = !!enabled;

  const loginArea = document.getElementById('host-login-area');
  const controls  = document.getElementById('host-controls');

  if (loginArea && controls) {
    loginArea.style.display = isHost ? 'none' : 'block';
    controls.style.display  = isHost ? 'block' : 'none';
  }

  if (!isHost) {
    const pw = document.getElementById('host-password');
    if (pw) pw.value = '';
  }

  if (isHost) {
    document.body.classList.add('host-mode');
  } else {
    document.body.classList.remove('host-mode');
  }

  updateAgoraModeUI();
  updateDebugToggleUI();
}

// 秘密会議モードのUI更新
function setSecretModeUI(enabled) {
  currentSecretMode = !!enabled;
  const toggle = document.getElementById('secret-mode-toggle');
  if (toggle) {
    toggle.checked = currentSecretMode;
  }
  const statusText = document.getElementById('secret-mode-status');
  if (statusText) {
    statusText.textContent = currentSecretMode ? '🔒 ON' : '🔓 OFF';
    statusText.style.color = currentSecretMode ? '#ff6666' : '#66ff66';
  }
}

// 音声モードUI更新
function updateAgoraModeUI() {
  const modeSelect = document.getElementById('agora-mode-select');
  if (!modeSelect) return;
  
  const mode = getAgoraMode();
  modeSelect.value = mode;
}

// デバッグ表示UI更新
function updateDebugToggleUI() {
  const toggle = document.getElementById('debug-toggle');
  if (toggle) {
    toggle.checked = getDebugEnabled();
  }
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 80px;
    left: 50%;
    transform: translateX(-50%);
    padding: 12px 24px;
    background: ${
      type === 'success' ? 'rgba(76, 175, 80, 0.9)'
      : type === 'error' ? 'rgba(244, 67, 54, 0.9)'
      : type === 'warn' ? 'rgba(255, 152, 0, 0.9)'
      : 'rgba(33, 150, 243, 0.9)'
    };
    color: white;
    border-radius: 8px;
    font-size: 14px;
    z-index: 10000;
    opacity: 0;
    transition: opacity 0.3s ease;
    box-shadow: 0 4px 15px rgba(0,0,0,0.3);
  `;
  document.body.appendChild(notification);

  setTimeout(() => notification.style.opacity = '1', 10);
  setTimeout(() => {
    notification.style.opacity = '0';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function updateSpeakRequests(requests) {
  const container = document.getElementById('speak-requests-list');
  if (!container) return;

  if (!requests || requests.length === 0) {
    container.innerHTML = '<div style="color: #888; font-size: 12px;">リクエストなし</div>';
    return;
  }

  container.innerHTML = requests.map(req => {
    const odUserId = req.userId || req.odUserId || req.id || '';
    const userName = req.userName || req.name || 'ゲスト';
    
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px; background:rgba(255,255,255,0.1); border-radius:4px; margin-bottom:4px;">
        <span>${userName}</span>
        <div>
          <button onclick="window.approveSpeak('${odUserId}')" style="background:#4CAF50; border:none; color:white; padding:4px 8px; border-radius:4px; margin-right:4px; cursor:pointer;">許可</button>
          <button onclick="window.denySpeak('${odUserId}')" style="background:#f44336; border:none; color:white; padding:4px 8px; border-radius:4px; cursor:pointer;">拒否</button>
        </div>
      </div>
    `;
  }).join('');
}

function updateCurrentSpeakers(speakers) {
  const container = document.getElementById('current-speakers-list');
  if (!container) return;

  if (!speakers || speakers.length === 0) {
    container.innerHTML = '<div style="color: #888; font-size: 12px;">登壇者なし</div>';
    return;
  }

  container.innerHTML = speakers.map(speaker => {
    const odUserId = speaker.userId || speaker.odUserId || speaker.id || '';
    const userName = speaker.userName || speaker.name || 'ゲスト';
    
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px; background:rgba(255,255,255,0.1); border-radius:4px; margin-bottom:4px;">
        <span>🎤 ${userName}</span>
        <button onclick="window.kickSpeaker('${odUserId}')" style="background:#ff9800; border:none; color:white; padding:4px 8px; border-radius:4px; cursor:pointer;">降壇</button>
      </div>
    `;
  }).join('');
}

function updateUserCount(count) {
  // main.js側で更新
}

function createSettingsUI() {
  if (document.getElementById('settings-btn')) return;

  const settingsBtn = document.createElement('button');
  settingsBtn.id = 'settings-btn';
  settingsBtn.innerHTML = '⚙️';
  settingsBtn.style.cssText = `
    position: fixed;
    top: 16px;
    right: 16px;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: rgba(30, 30, 40, 0.9);
    border: 2px solid rgba(255, 102, 255, 0.5);
    color: white;
    font-size: 28px;
    cursor: pointer;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 15px rgba(255, 102, 255, 0.3);
    transition: all 0.3s ease;
  `;
  settingsBtn.onmouseenter = () => {
    settingsBtn.style.transform = 'scale(1.1)';
    settingsBtn.style.boxShadow = '0 0 25px rgba(255, 102, 255, 0.6)';
  };
  settingsBtn.onmouseleave = () => {
    settingsBtn.style.transform = 'scale(1)';
    settingsBtn.style.boxShadow = '0 0 15px rgba(255, 102, 255, 0.3)';
  };
  document.body.appendChild(settingsBtn);

  const overlay = document.createElement('div');
  overlay.id = 'settings-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.5);
    z-index: 999;
    display: none;
  `;
  document.body.appendChild(overlay);

  const panel = document.createElement('div');
  panel.id = 'settings-panel';
  panel.style.cssText = `
    position: fixed;
    top: 0;
    right: -350px;
    width: min(320px, 100vw);
    height: 100%;
    background: linear-gradient(180deg, rgba(20,20,30,0.98) 0%, rgba(30,20,40,0.98) 100%);
    z-index: 1001;
    transition: right 0.3s ease;
    overflow-y: auto;
    padding: 20px;
    box-sizing: border-box;
  `;

  panel.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
      <h2 style="margin:0; font-size:18px;">⚙️ 設定</h2>
      <button id="close-settings" style="background:none; border:none; color:white; font-size:24px; cursor:pointer;">×</button>
    </div>

    <div style="margin-bottom: 20px;">
      <button id="request-speak-btn" style="
        width: 100%;
        padding: 12px;
        background: linear-gradient(135deg, #ff0066 0%, #ff66ff 100%);
        border: none;
        border-radius: 8px;
        color: white;
        font-size: 16px;
        font-weight: bold;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 4px 15px rgba(255, 0, 102, 0.4);
      ">🎤 登壇リクエスト</button>
    </div>

    <div style="margin-bottom: 20px;">
      <h3 style="font-size: 14px; margin-bottom: 10px; color: #ff66ff;">🎭 アバター選択</h3>
      <div class="avatar-mode" role="group" aria-label="アバター表示形式">
        <button id="avatar-mode-3d" type="button" aria-pressed="true">3D</button>
        <button id="avatar-mode-2d" type="button" aria-pressed="false">元の画像 2D</button>
      </div>
      <div id="avatar-grid" class="avatar-grid"></div>
    </div>

    <div style="margin-bottom: 20px;">
      <h3 style="font-size: 14px; margin-bottom: 10px; color: #66ffff;">📋 一般設定</h3>

      <div style="margin-bottom: 12px;">
        <label style="font-size: 12px; color: #aaa;">名前</label>
        <div style="display:flex; gap:8px; margin-top:4px;">
          <input type="text" id="user-name-input" value="${currentSettings.userName}" style="
            flex:1;
            padding:8px;
            background: rgba(255,255,255,0.1);
            border: 1px solid rgba(255,255,255,0.2);
            border-radius:4px;
            color:white;
            font-size:14px;
          ">
          <button id="save-name-btn" style="
            padding:8px 12px;
            background:#66ffff;
            border:none;
            border-radius:4px;
            color:black;
            cursor:pointer;
          ">保存</button>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size: 13px;">名前を表示</span>
        <label class="toggle-switch">
          <input type="checkbox" id="visible-names-toggle" ${currentSettings.visibleNames ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size: 13px;">入退室通知</span>
        <label class="toggle-switch">
          <input type="checkbox" id="notifications-toggle" ${currentSettings.notifications ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>

      <button id="reset-camera-btn" style="
        width:100%;
        padding:10px;
        background: rgba(255,255,255,0.1);
        border: 1px solid rgba(255,255,255,0.2);
        border-radius:4px;
        color:white;
        cursor:pointer;
        margin-top:8px;
      ">📷 カメラ視点リセット</button>
    </div>

    <div style="margin-bottom: 20px; padding-top: 15px; border-top: 1px solid rgba(255,255,255,0.1);">
      <h3 style="font-size: 14px; margin-bottom: 10px; color: #ffaa00;">👑 主催者ログイン</h3>

      <div id="host-login-area">
        <input type="password" id="host-password" placeholder="パスワード" style="
          width:100%;
          padding:10px;
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.2);
          border-radius:4px;
          color:white;
          margin-bottom:8px;
          box-sizing:border-box;
        ">
        <button id="host-login-btn" style="
          width:100%;
          padding:10px;
          background: linear-gradient(135deg, #ffaa00 0%, #ff6600 100%);
          border:none;
          border-radius:4px;
          color:white;
          font-weight:bold;
          cursor:pointer;
        ">認証</button>
      </div>

      <div id="host-controls" style="display:none;">
        <div style="background: rgba(255,170,0,0.2); padding:10px; border-radius:8px; margin-bottom:15px;">
          <span style="color:#ffaa00; font-weight:bold;">👑 主催者モード有効</span>
        </div>

        <!-- 音声モード -->
        <div style="margin-bottom: 15px; padding:12px; background:rgba(0,100,255,0.1); border:1px solid rgba(100,200,255,0.3); border-radius:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:13px; color:#66ccff;">🔊 音声モード</span>
            <select id="agora-mode-select" style="
              padding:6px 12px;
              background: rgba(255,255,255,0.1);
              border: 1px solid rgba(255,255,255,0.3);
              border-radius:4px;
              color:white;
              font-size:13px;
              cursor:pointer;
            ">
              <option value="rtc" style="background:#222;">📞 通話</option>
              <option value="live" style="background:#222;">📡 配信</option>
            </select>
          </div>
        </div>

        <!-- デバッグ表示 -->
        <div style="margin-bottom: 15px; padding:12px; background:rgba(0,255,0,0.05); border:1px solid rgba(0,255,0,0.2); border-radius:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:13px; color:#66ff66;">🐛 デバッグ表示</span>
            <label class="toggle-switch">
              <input type="checkbox" id="debug-toggle">
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <!-- 秘密会議モード -->
        <div style="margin-bottom: 15px; padding:12px; background:rgba(255,0,0,0.1); border:1px solid rgba(255,100,100,0.3); border-radius:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
            <span style="font-size:13px; color:#ff6666;">🔒 秘密会議モード</span>
            <span id="secret-mode-status" style="font-size:12px; color:#66ff66;">🔓 OFF</span>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:11px; color:#aaa;">有効にする</span>
            <label class="toggle-switch">
              <input type="checkbox" id="secret-mode-toggle">
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">🔆 部屋の明るさ</label>
          <div style="display:flex; align-items:center; gap:10px; margin-top:8px;">
            <input type="range" id="brightness-slider" min="0" max="200" value="60" style="flex:1;">
            <span id="brightness-value" style="width:50px; text-align:center; font-size:13px; color:#66ffff;">60%</span>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">🖼️ ステージ背景</label>
          <div id="background-selection" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:8px;"></div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">📋 登壇リクエスト</label>
          <div id="speak-requests-list" style="margin-top:8px; max-height:120px; overflow-y:auto;">
            <div style="color:#888; font-size:12px;">リクエストなし</div>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">🎤 現在の登壇者</label>
          <div id="current-speakers-list" style="margin-top:8px; max-height:120px; overflow-y:auto;">
            <div style="color:#888; font-size:12px;">登壇者なし</div>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">📢 全体アナウンス</label>
          <div style="display:flex; gap:8px; margin-top:8px;">
            <input type="text" id="announce-input" placeholder="メッセージ" style="
              flex:1;
              padding:8px;
              background: rgba(255,255,255,0.1);
              border: 1px solid rgba(255,255,255,0.2);
              border-radius:4px;
              color:white;
            ">
            <button id="announce-btn" style="
              padding:8px 12px;
              background:#ff66ff;
              border:none;
              border-radius:4px;
              color:white;
              cursor:pointer;
            ">送信</button>
          </div>
        </div>

        <button id="host-logout-btn" style="
          width:100%;
          padding:10px;
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.2);
          border-radius:4px;
          color:#ff6666;
          cursor:pointer;
        ">ログアウト</button>
      </div>
    </div>
  `;

  document.body.appendChild(panel);

  // --- アバター
  const avatarGrid = document.getElementById('avatar-grid');
  const tab3d = document.getElementById('avatar-mode-3d');
  const tab2d = document.getElementById('avatar-mode-2d');
  let mode = '3d';
  function drawAvatarChoices() {
    const is3d = mode === '3d';
    tab3d.setAttribute('aria-pressed', String(is3d));
    tab2d.setAttribute('aria-pressed', String(!is3d));
    avatarGrid.replaceChildren();
    const choices = is3d ? [DOGU_CHOICE, ...AVATAR_CATALOG] : AVATAR_CATALOG;
    for (const { id, file, label } of choices) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'avatar-option';
      option.dataset.charaId = id;
      option.setAttribute('aria-label', id === DOGU_CHOICE.id ? '3D土偶アバター' : `${label}（${mode.toUpperCase()}）`);
      option.setAttribute('aria-pressed', String(currentSettings.selectedAvatar === id && currentSettings.selectedAvatarMode === mode));
      const preview = document.createElement('img');
      preview.src = new URL(`../chara/${file}`, import.meta.url).href;
      preview.alt = '';
      preview.loading = 'lazy';
      option.appendChild(preview);
      if (id === DOGU_CHOICE.id) {
        const badge = document.createElement('span');
        badge.textContent = '土偶';
        option.appendChild(badge);
      }
      option.onclick = () => {
        avatarGrid.querySelectorAll('.avatar-option').forEach(btn => btn.setAttribute('aria-pressed', 'false'));
        option.setAttribute('aria-pressed', 'true');
        currentSettings.selectedAvatar = id;
        currentSettings.selectedAvatarMode = mode;
        if (callbacks.onAvatarChange) callbacks.onAvatarChange(id, mode);
      };
      avatarGrid.appendChild(option);
    }
  }
  tab3d.onclick = () => { if (mode !== '3d') { mode = '3d'; drawAvatarChoices(); } };
  tab2d.onclick = () => { if (mode !== '2d') { mode = '2d'; drawAvatarChoices(); } };
  drawAvatarChoices();

  // --- 背景
  const bgSelection = document.getElementById('background-selection');
  STAGE_BACKGROUNDS.forEach(bg => {
    const url = bg.isRoot ? `${ROOT_BASE_URL}${bg.file}` : `${STAGE_BASE_URL}${bg.file}`;

    const bgOption = document.createElement('div');
    bgOption.className = 'bg-option';
    bgOption.style.cssText = `
      width:80px;
      height:50px;
      border-radius:4px;
      background: url('${url}') center/cover;
      cursor:pointer;
      border: 2px solid transparent;
      transition: all 0.2s;
    `;
    bgOption.title = bg.name;

    bgOption.onclick = () => {
      document.querySelectorAll('.bg-option').forEach(opt => opt.style.border = '2px solid transparent');
      bgOption.style.border = '2px solid #66ffff';
      if (callbacks.onBackgroundChange) callbacks.onBackgroundChange(url);
    };

    bgSelection.appendChild(bgOption);
  });

  // --- 開閉
  const nameTagLayer = document.getElementById('name-tag-layer');

  settingsBtn.onclick = () => {
    overlay.style.display = 'block';
    panel.style.right = '0';
    if (nameTagLayer) nameTagLayer.style.display = 'none';
    updateAgoraModeUI();
    updateDebugToggleUI();
  };

  overlay.onclick = () => {
    overlay.style.display = 'none';
    panel.style.right = '-350px';
    if (nameTagLayer) nameTagLayer.style.display = 'block';
  };

  document.getElementById('close-settings').onclick = () => {
    overlay.style.display = 'none';
    panel.style.right = '-350px';
    if (nameTagLayer) nameTagLayer.style.display = 'block';
  };

  // --- 一般UI
  document.getElementById('request-speak-btn').onclick = () => { if (callbacks.onRequestSpeak) callbacks.onRequestSpeak(); };

  document.getElementById('save-name-btn').onclick = () => {
    const newName = document.getElementById('user-name-input').value.trim();
    if (newName) {
      currentSettings.userName = newName;
      if (callbacks.onNameChange) callbacks.onNameChange(newName);
      showNotification('名前を保存しました', 'success');
    }
  };

  document.getElementById('visible-names-toggle').onchange = (e) => {
    currentSettings.visibleNames = e.target.checked;
    if (callbacks.onVisibleNamesChange) callbacks.onVisibleNamesChange(e.target.checked);
  };

  document.getElementById('notifications-toggle').onchange = (e) => {
    currentSettings.notifications = e.target.checked;
  };

  document.getElementById('reset-camera-btn').onclick = () => {
    if (callbacks.onResetCamera) callbacks.onResetCamera();
  };

  // --- 主催者ログイン
  document.getElementById('host-login-btn').onclick = async () => {
    if (hostLoginPending) return;

    const password = (document.getElementById('host-password').value || '').trim();
    if (!password) {
      showNotification('パスワードを入力してください', 'error');
      return;
    }
    if (!callbacks.onHostLogin) {
      showNotification('主催者ログイン処理が未接続です', 'error');
      return;
    }

    hostLoginPending = true;

    const btn = document.getElementById('host-login-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '認証中...';
      btn.style.opacity = '0.8';
    }

    try {
      callbacks.onHostLogin(password);
    } catch (e) {
      hostLoginPending = false;
      setHostModeUI(false);
      showNotification(`主催者ログイン送信エラー: ${e?.message || e}`, 'error');
      if (btn) {
        btn.disabled = false;
        btn.textContent = '認証';
        btn.style.opacity = '1';
      }
    }
  };

  document.getElementById('host-logout-btn').onclick = () => {
    hostLoginPending = false;
    setHostModeUI(false);
    if (callbacks.onHostLogout) callbacks.onHostLogout();
    showNotification('ログアウトしました', 'info');
  };

  // --- 音声モード切り替え（セレクトボックス）
  document.getElementById('agora-mode-select').onchange = (e) => {
    const newMode = e.target.value;
    setAgoraMode(newMode);
    const modeName = newMode === 'rtc' ? '通話モード' : '配信モード';
    showNotification(`${modeName}に切り替えました`, 'success');
  };

  // --- デバッグ表示切り替え
  document.getElementById('debug-toggle').onchange = (e) => {
    setDebugEnabled(e.target.checked);
  };

  // --- 秘密会議モード
  document.getElementById('secret-mode-toggle').onchange = (e) => {
    const enabled = e.target.checked;
    if (callbacks.onSetSecretMode) {
      callbacks.onSetSecretMode(enabled);
      showNotification(enabled ? '秘密会議モードをONにしました' : '秘密会議モードをOFFにしました', 'info');
    }
  };

  document.getElementById('brightness-slider').oninput = (e) => {
    const value = Number(e.target.value);
    document.getElementById('brightness-value').textContent = `${value}%`;
    if (callbacks.onBrightnessChange) callbacks.onBrightnessChange(value / 100);
  };

  document.getElementById('announce-btn').onclick = () => {
    const message = document.getElementById('announce-input').value.trim();
    if (message && callbacks.onAnnounce) {
      callbacks.onAnnounce(message);
      document.getElementById('announce-input').value = '';
    }
  };

  // style
  const style = document.createElement('style');
  style.textContent = `
    .toggle-switch { position: relative; width: 44px; height: 24px; }
    .toggle-switch input { opacity: 0; width: 0; height: 0; }
    .toggle-slider {
      position: absolute; cursor: pointer;
      top: 0; left: 0; right: 0; bottom: 0;
      background-color: rgba(255,255,255,0.2);
      transition: 0.3s; border-radius: 24px;
    }
    .toggle-slider:before {
      position: absolute; content: "";
      height: 18px; width: 18px; left: 3px; bottom: 3px;
      background-color: white; transition: 0.3s; border-radius: 50%;
    }
    .toggle-switch input:checked + .toggle-slider {
      background: linear-gradient(135deg, #ff66ff 0%, #66ffff 100%);
    }
    .toggle-switch input:checked + .toggle-slider:before { transform: translateX(20px); }
    .avatar-mode { display:flex; gap:8px; margin-bottom:8px; }
    .avatar-mode button { min-height:44px; flex:1; border-radius:6px; border:1px solid #716078; background:#27242f; color:white; font-size:13px; cursor:pointer; }
    .avatar-mode button[aria-pressed="true"] { border-color:#ff88ff; background:#513550; }
    .avatar-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
    .avatar-option { position:relative; display:block; width:100%; aspect-ratio:1; padding:0; border:2px solid transparent; border-radius:8px; overflow:hidden; background:#32303a; color:#fff; cursor:pointer; }
    .avatar-option img { display:block; width:100%; height:100%; object-fit:contain; }
    .avatar-option span { position:absolute; right:0; bottom:0; padding:1px 3px; background:#1f1b24; font-size:10px; }
    .avatar-option[aria-pressed="true"] { border-color:#ff88ff; }
    .avatar-option:focus-visible, .avatar-mode button:focus-visible { outline:2px solid #fff; outline-offset:2px; }
    .bg-option:hover { transform: scale(1.05); box-shadow: 0 0 10px rgba(102,255,255,0.5); }
    #agora-mode-select option { background: #222; }
  `;
  document.head.appendChild(style);

  setHostModeUI(false);
  updateAgoraModeUI();
}

// main.js 経由のボタンに繋ぐ
window.approveSpeak = (userId) => {
  if (callbacks.onApproveSpeak) callbacks.onApproveSpeak(userId);
};

window.denySpeak = (userId) => {
  if (callbacks.onDenySpeak) callbacks.onDenySpeak(userId);
};

window.kickSpeaker = (userId) => {
  if (callbacks.onKickSpeaker) callbacks.onKickSpeaker(userId);
};

export {
  initSettings,
  getSettings,
  showNotification,
  updateSpeakRequests,
  updateCurrentSpeakers,
  updateUserCount,
  isHostMode,
  setHostAuthResult,
  setSecretModeUI,
  updateAgoraModeUI
};
