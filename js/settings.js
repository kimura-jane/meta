// settings.js - 設定画面・主催者メニュー（サーバ認証対応・全文）
// ✅ 主催者判定はサーバ結果だけで確定する（ローカル照合しない）
// ✅ connection.js から setHostAuthResult(ok, reason) が呼ばれる想定

import { getAgoraMode, setAgoraMode, setDebugEnabled, getDebugEnabled } from './connection.js?v=venue-polish-20261207';
import { AVATAR_CATALOG } from './avatar-catalog.js?v=avatars-9';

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
function initSettings(userName, cbs, profile = {}) {
  currentSettings.userName = userName;
  currentSettings.selectedAvatar = profile.avatarId || null;
  currentSettings.selectedAvatarMode = profile.avatarMode === '2d' ? '2d' : '3d';
  currentSettings.visibleNames = profile.visibleNames !== false;
  currentSettings.notifications = profile.notifications !== false;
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
function setHostLoginMessage(message, error = false) {
  const status = document.getElementById('host-login-status');
  if (!status) return;
  status.textContent = message;
  status.style.color = error ? '#ffb9ac' : '#c3bfb8';
}

function setHostAuthResult(ok, reason = '') {
  const wasPending = hostLoginPending;
  hostLoginPending = false;
  setHostModeUI(!!ok);
  if (ok) {
    clearHostPassword();
    setHostLoginMessage('');
  } else if (wasPending || reason === 'パスワードが違います') {
    setHostLoginMessage(reason || '認証に失敗しました', true);
  } else if (reason === 'ログアウトしました') {
    setHostLoginMessage('');
  }

  const btn = document.getElementById('host-login-btn');
  if (btn) {
    btn.disabled = false;
    btn.textContent = '認証';
    btn.style.opacity = '1';
  }
}

function clearHostPassword() {
  const pw = document.getElementById('host-password');
  if (pw) pw.value = '';
}

function setHostModeUI(enabled) {
  isHost = !!enabled;

  const loginArea = document.getElementById('host-login-area');
  const controls  = document.getElementById('host-controls');

  if (loginArea && controls) {
    loginArea.style.display = isHost ? 'none' : 'block';
    controls.style.display  = isHost ? 'block' : 'none';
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
    statusText.textContent = currentSecretMode ? 'ON' : 'OFF';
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
  document.body.appendChild(notification);

  setTimeout(() => notification.classList.add('show'), 10);
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function renderHostParticipants(container, entries, emptyLabel, buttons) {
  if (!container) return;
  container.replaceChildren();
  if (!Array.isArray(entries) || !entries.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#888; font-size:12px;';
    empty.textContent = emptyLabel;
    container.appendChild(empty);
    return;
  }
  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const id = item.userId || item.odUserId || item.id || '';
    const name = item.userName || item.name || 'ゲスト';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px;background:rgba(255,255,255,0.1);border-radius:4px;margin-bottom:4px;';
    const label = document.createElement('span');
    label.textContent = String(name);
    label.style.cssText = 'min-width:0;overflow-wrap:anywhere;';
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:4px;flex-shrink:0;';
    for (const { title, color, action } of buttons) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.style.cssText = 'background:' + color + ';border:none;color:white;padding:4px 8px;border-radius:4px;cursor:pointer;';
      button.addEventListener('click', () => action(id));
      actions.appendChild(button);
    }
    row.append(label, actions);
    container.appendChild(row);
  }
}

function updateSpeakRequests(requests) {
  renderHostParticipants(document.getElementById('speak-requests-list'), requests, 'リクエストなし', [
    { title:'許可', color:'#4CAF50', action:id => window.approveSpeak(id) },
    { title:'拒否', color:'#f44336', action:id => window.denySpeak(id) }
  ]);
}

function updateCurrentSpeakers(speakers) {
  renderHostParticipants(document.getElementById('current-speakers-list'), speakers, '登壇者なし', [
    { title:'降壇', color:'#ff9800', action:id => window.kickSpeaker(id) }
  ]);
}

function updateUserCount(count) {
  // main.js側で更新
}

function createSettingsUI() {
  if (document.getElementById('settings-btn')) return;

  const settingsBtn = document.createElement('button');
  settingsBtn.id = 'settings-btn';
  settingsBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m10 2-.7 2.4-2 .9L5 4.1 2.2 7l1.2 2.3-.8 2.1L0.9 12l1.7 1.2.8 2.1L2.2 17.6 5 20.4l2.3-1.2 2 .9.7 2h4l.7-2 2-.9 2.3 1.2 2.8-2.8-1.2-2.3.8-2.1 1.7-1.2-1.7-.6-.8-2.1L21.8 7 19 4.1l-2.3 1.2-2-.9L14 2Z" transform="translate(1 0) scale(.92 1)"/></svg>';
  settingsBtn.type = 'button';
  settingsBtn.setAttribute('aria-label', '設定');
  settingsBtn.title = '設定';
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
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-labelledby','settings-heading');
  panel.style.cssText = `
    position: fixed;
    top: 0;
    right: -350px;
    width: min(320px, 100vw);
    height: 100%;
    background: #202123;
    z-index: 1001;
    transition: right 0.3s ease;
    overflow-y: auto;
    padding: 20px;
    box-sizing: border-box;
  `;

  panel.innerHTML = `
    <div class="settings-heading">
      <h2 id="settings-heading">設定</h2>
      <button id="close-settings" aria-label="設定を閉じる" style="background:none; border:none; color:white; font-size:24px; cursor:pointer;">×</button>
    </div>

    <details class="menu-section" id="avatar-section">
      <summary>アバター</summary>
      <div class="menu-body">
      <div class="avatar-mode" role="group" aria-label="アバター表示形式">
        <button id="avatar-mode-3d" type="button" aria-pressed="true">3D</button>
        <button id="avatar-mode-2d" type="button" aria-pressed="false">2D</button>
      </div>
      <div id="avatar-grid" class="avatar-grid"></div>
      </div>
    </details>

    <details class="menu-section" open>
      <summary>プロフィール・表示</summary>
      <div class="menu-body">

      <div style="margin-bottom: 12px;">
        <label style="font-size: 12px; color: #aaa;">名前</label>
        <div style="display:flex; gap:8px; margin-top:4px;">
          <input type="text" id="user-name-input" maxlength="60" style="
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
          <input type="checkbox" id="visible-names-toggle" aria-label="名前を表示" ${currentSettings.visibleNames ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size: 13px;">入退室通知</span>
        <label class="toggle-switch">
          <input type="checkbox" id="notifications-toggle" aria-label="入退室通知" ${currentSettings.notifications ? 'checked' : ''}>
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
      ">カメラ視点リセット</button>
      </div>
    </details>

    <details class="menu-section" id="safety-section">
      <summary>参加者</summary>
      <div class="menu-body">
        <div id="safety-list"></div>
        <details class="safety-subsection">
          <summary>ブロック済みユーザー</summary>
          <div id="safety-blocked-list"></div>
        </details>
      </div>
    </details>
    <details class="menu-section" id="host-section">
      <summary>主催者</summary>
      <div class="menu-body">

      <div id="host-login-area">
        <input type="password" id="host-password" placeholder="パスワード" aria-label="主催者パスワード" autocomplete="current-password" autocapitalize="none" spellcheck="false" style="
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
          background: #e2c39a;
          border:none;
          border-radius:4px;
          color:white;
          font-weight:bold;
          cursor:pointer;
        ">認証</button>
        <div id="host-login-status" role="status" aria-live="polite" style="font-size:13px; line-height:1.5; margin-top:8px; overflow-wrap:anywhere;"></div>
      </div>

      <div id="host-controls" style="display:none;">
        <details class="safety-subsection">
          <summary>通報管理</summary>
          <div id="safety-report-list"></div>
        </details>
        <details class="safety-subsection">
          <summary>利用停止中のユーザー</summary>
          <div id="safety-ban-list"></div>
        </details>
        <p class="host-login-state">主催者としてログイン中</p>

        <!-- 音声モード -->
        <div style="margin-bottom: 15px; padding:12px; background:transparent; border:1px solid #515154; border-radius:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:13px; color:#f6f3ed;">音声モード</span>
            <select id="agora-mode-select" style="
              padding:6px 12px;
              background: rgba(255,255,255,0.1);
              border: 1px solid rgba(255,255,255,0.3);
              border-radius:4px;
              color:white;
              font-size:13px;
              cursor:pointer;
            ">
              <option value="rtc" style="background:#222;">通話</option>
              <option value="live" style="background:#222;">配信</option>
            </select>
          </div>
        </div>

        <!-- デバッグ表示 -->
        <div style="margin-bottom: 15px; padding:12px; background:transparent; border:1px solid #515154; border-radius:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:13px; color:#c3bfb8;">デバッグ表示</span>
            <label class="toggle-switch">
              <input type="checkbox" id="debug-toggle" aria-label="デバッグ表示">
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <!-- 秘密会議モード -->
        <div style="margin-bottom: 15px; padding:12px; background:transparent; border:1px solid #515154; border-radius:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
            <span style="font-size:13px; color:#ff6666;">秘密会議モード</span>
            <span id="secret-mode-status" style="font-size:12px; color:#c3bfb8;">OFF</span>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <span style="font-size:11px; color:#aaa;">有効にする</span>
            <label class="toggle-switch">
              <input type="checkbox" id="secret-mode-toggle" aria-label="秘密会議モード">
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">部屋の明るさ</label>
          <div style="display:flex; align-items:center; gap:10px; margin-top:8px;">
            <input type="range" id="brightness-slider" min="0" max="200" value="60" style="flex:1;">
            <span id="brightness-value" style="width:50px; text-align:center; font-size:13px; color:#e2c39a;">60%</span>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">ステージ背景</label>
          <div id="background-selection" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:8px;"></div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">登壇リクエスト</label>
          <div id="speak-requests-list" style="margin-top:8px; max-height:120px; overflow-y:auto;">
            <div style="color:#888; font-size:12px;">リクエストなし</div>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">現在の登壇者</label>
          <div id="current-speakers-list" style="margin-top:8px; max-height:120px; overflow-y:auto;">
            <div style="color:#888; font-size:12px;">登壇者なし</div>
          </div>
        </div>

        <div style="margin-bottom: 15px;">
          <label style="font-size:12px; color:#aaa;">全体アナウンス</label>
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
    </details>
  `;

  panel.classList.add('hidden');
  settingsBtn.setAttribute('aria-expanded', 'false');
  settingsBtn.setAttribute('aria-controls', 'settings-panel');
  document.body.appendChild(panel);
  document.getElementById('user-name-input').value = currentSettings.userName;

  // --- アバター
  const avatarGrid = document.getElementById('avatar-grid');
  const tab3d = document.getElementById('avatar-mode-3d');
  const tab2d = document.getElementById('avatar-mode-2d');
  let mode = currentSettings.selectedAvatarMode || '3d';
  let avatarChoicesReady = false;
  function drawAvatarChoices() {
    avatarChoicesReady = true;
    const is3d = mode === '3d';
    tab3d.setAttribute('aria-pressed', String(is3d));
    tab2d.setAttribute('aria-pressed', String(!is3d));
    avatarGrid.replaceChildren();
    for (const { id, file, label } of AVATAR_CATALOG) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'avatar-option';
      option.dataset.charaId = id;
      option.setAttribute('aria-label', `${label}（${mode.toUpperCase()}）`);
      option.setAttribute('aria-pressed', String(currentSettings.selectedAvatar === id && currentSettings.selectedAvatarMode === mode));
      const preview = document.createElement('img');
      preview.src = new URL(`../chara/${file}`, import.meta.url).href;
      preview.alt = '';
      preview.loading = 'lazy';
      preview.decoding = 'async';
      option.appendChild(preview);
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
  // Load previews only after settings is opened, not during room startup.

  document.getElementById('avatar-section').addEventListener('toggle', event => {
    if (event.currentTarget.open && !avatarChoicesReady) drawAvatarChoices();
  });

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
      bgOption.style.border = '2px solid #e2c39a';
      if (callbacks.onBackgroundChange) callbacks.onBackgroundChange(url);
    };

    bgSelection.appendChild(bgOption);
  });

  // --- 開閉
  const peopleBtn=document.getElementById('room-stats');
  const closeBtn=document.getElementById('close-settings');
  let opener=settingsBtn;
  function openPanel(participants=false) {
    opener=participants && peopleBtn ? peopleBtn : settingsBtn;
    document.activeElement?.blur?.();
    if (callbacks.onPanelChange) callbacks.onPanelChange(true);
    overlay.style.display='block';
    panel.classList.remove('hidden');
    panel.style.right='0';
    settingsBtn.setAttribute('aria-expanded','true');
    peopleBtn?.setAttribute('aria-expanded','true');
    const layer=document.getElementById('name-tag-layer');
    if(layer) layer.style.display='none';
    updateAgoraModeUI();
    updateDebugToggleUI();
    if(participants) {
      const section=document.getElementById('safety-section');
      section.open=true;
      section.scrollIntoView({block:'start'});
    } else {
      panel.scrollTop=0;
    }
    if(document.getElementById('avatar-section').open && !avatarChoicesReady) drawAvatarChoices();
    closeBtn.focus({preventScroll:true});
  }
  function closePanel() {
    if(panel.classList.contains('hidden')) return;
    if(callbacks.onPanelChange) callbacks.onPanelChange(false);
    overlay.style.display='none';
    panel.classList.add('hidden');
    panel.style.right='-350px';
    settingsBtn.setAttribute('aria-expanded','false');
    peopleBtn?.setAttribute('aria-expanded','false');
    const layer=document.getElementById('name-tag-layer');
    if(layer) layer.style.display='block';
    opener?.focus({preventScroll:true});
  }
  settingsBtn.onclick=()=>openPanel();
  peopleBtn?.addEventListener('click',()=>openPanel(true));
  overlay.onclick=closePanel;
  closeBtn.onclick=closePanel;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !document.querySelector('dialog[open]') && !panel.classList.contains('hidden')) {
      e.preventDefault(); closePanel();
    }
  });

  // --- 一般UI

  document.getElementById('save-name-btn').onclick = () => {
    const newName = document.getElementById('user-name-input').value.trim().slice(0, 60);
    if (newName) {
      if (callbacks.validateName && !callbacks.validateName(newName)) { showNotification('不適切な名前は使用できません','warn'); return; }
      currentSettings.userName = newName;
      if (callbacks.onNameChange) callbacks.onNameChange(newName);
      if (!callbacks.onNameChange) showNotification('名前を保存しました', 'success');
    }
  };

  document.getElementById('visible-names-toggle').onchange = (e) => {
    currentSettings.visibleNames = e.target.checked;
    if (callbacks.onVisibleNamesChange) callbacks.onVisibleNamesChange(e.target.checked);
  };

  document.getElementById('notifications-toggle').onchange = (e) => {
    currentSettings.notifications = e.target.checked;
    if (callbacks.onNotificationsChange) callbacks.onNotificationsChange(e.target.checked);
  };

  document.getElementById('reset-camera-btn').onclick = () => {
    if (callbacks.onResetCamera) callbacks.onResetCamera();
  };

  // --- 主催者ログイン
  document.getElementById('host-login-btn').onclick = async () => {
    if (hostLoginPending) return;

    const password = (document.getElementById('host-password').value || '').trim();
    if (!password) {
      setHostLoginMessage('パスワードを入力してください', true);
      return;
    }
    if (!callbacks.onHostLogin) {
      setHostLoginMessage('主催者ログイン処理が未接続です', true);
      return;
    }

    hostLoginPending = true;
    setHostLoginMessage('サーバーに認証を確認中…');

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
      setHostLoginMessage('認証の送信に失敗しました。通信状態を確認してください。', true);
      if (btn) {
        btn.disabled = false;
        btn.textContent = '認証';
        btn.style.opacity = '1';
      }
    }
  };

  document.getElementById('host-logout-btn').onclick = () => {
    hostLoginPending = false;
    clearHostPassword();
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
      background: #967752;
    }
    .toggle-switch input:checked + .toggle-slider:before { transform: translateX(20px); }
    .avatar-mode { display:flex; gap:8px; margin-bottom:8px; }
    .avatar-mode button { min-height:44px; flex:1; border-radius:6px; border:1px solid #716078; background:#27242f; color:white; font-size:13px; cursor:pointer; }
    .avatar-mode button[aria-pressed="true"] { border-color:#ff88ff; background:#513550; }
    .avatar-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
    .avatar-option { position:relative; display:block; width:100%; aspect-ratio:1; padding:0; border:2px solid transparent; border-radius:8px; overflow:hidden; background:#32303a; color:#fff; cursor:pointer; }
    .avatar-option img { display:block; width:100%; height:100%; object-fit:contain; }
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
