// Compact, accessible participant and chat actions. No network or global state.
const reasons = [
  ['harassment', '迷惑行為'],
  ['inappropriate', '不適切な内容'],
  ['spam', 'スパム'],
  ['other', 'その他']
];
const moreIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
const personIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.3"/><path d="M5.5 20v-2a6.5 6.5 0 0 1 13 0v2"/></svg>';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text, action, className = '') {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
function more(name, action) {
  const b = button('', action, 'safety-more');
  b.innerHTML = moreIcon;
  b.setAttribute('aria-label', name + ' のメニュー');
  b.setAttribute('aria-haspopup', 'dialog');
  return b;
}

export function createSafetyUI({snapshot, host, send, block, notify, pin}) {
  let dialog, origin, renderKey = '';
  function close() {
    if (dialog?.open) dialog.close();
  }
  function sheet(title, actions, detail = '') {
    if (!dialog) {
      dialog = el('dialog','safety-sheet');
      dialog.setAttribute('aria-labelledby','safety-sheet-title');
      dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
      dialog.addEventListener('close', () => {
        if (!dialog.open && origin?.isConnected) origin.focus({preventScroll:true});
      });
      document.body.append(dialog);
    }
    if (!dialog.open) origin = document.activeElement;
    const content = el('div','safety-sheet-body');
    const heading = el('h2','',title);
    heading.id = 'safety-sheet-title';
    content.append(heading);
    if (detail) content.append(el('p','safety-sheet-detail',detail));
    const group = el('div','safety-sheet-actions');
    for (const action of actions) {
      group.append(button(action.label, action.run, 'safety-sheet-action' + (action.danger ? ' safety-danger' : '')));
    }
    content.append(group,button('キャンセル',close,'safety-sheet-cancel'));
    dialog.replaceChildren(content);
    if (!dialog.open) dialog.showModal();
    group.querySelector('button')?.focus({preventScroll:true});
  }
  function sendAction(type, data) {
    close();
    if (!send(type,data)) notify('接続を確認してください','warn');
  }
  function changeBlock(id, name, value) {
    close();
    if (!block(id,name,value)) notify('ブロック設定を保存できません','warn');
  }
  function confirmAction(label, name, run, detail = '') {
    sheet(label + 'しますか？',[{label,run,danger:label!=='解除'}],detail || name);
  }
  function report(id) {
    const current = snapshot().people.find(p => p.id === id);
    if (!current) { close(); notify('参加者は退出しました','warn'); return; }
    sheet('通報理由', reasons.map(([reason,label])=>({
      label, run:()=>sheet('通報する',[{label:'送信',danger:true,run:()=>{
        if (!snapshot().people.some(p=>p.id===id)) { close(); notify('参加者は退出しました','warn'); return; }
        sendAction('reportUser',{targetId:id,reason});
      }}],label)
    })));
  }
  function ban(id, name) {
    if (!host()) { close(); return; }
    confirmAction('利用停止',name,()=>{if(host())sendAction('banUser',{safetyId:id});else close();});
  }
  function participantMenu(id, fallbackName, message) {
    const state = snapshot();
    const p = state.people.find(p=>p.id===id);
    const actions = [];
    if (p?.safetyId) {
      const blocked = Object.hasOwn(state.blocked,p.safetyId);
      actions.push({label:blocked?'ブロック解除':'ブロック',danger:!blocked,run:()=>{
        if (blocked) changeBlock(p.safetyId,p.name,false);
        else confirmAction('ブロック',p.name,()=>changeBlock(p.safetyId,p.name,true),'相手の表示と音声を非表示にします。');
      }});
      actions.push({label:'通報',danger:true,run:()=>report(id)});
      if (host()) actions.push({label:'利用停止',danger:true,run:()=>ban(p.safetyId,p.name)});
    }
    if (message && host() && (p || message.isMine)) actions.unshift({
      label:'コメントを固定',run:()=>{
        close();
        if(host()) pin(id,p?.name||fallbackName,message.text);
      }
    });
    if (!actions.length) { close(); notify('参加者は退出しました','info'); return; }
    sheet(p?.name || fallbackName, actions);
  }
  function attachChat(row, id, name, text, isMine) {
    const existing = row.querySelector('.safety-more');
    if (id === 'system' || (isMine && !host())) { existing?.remove(); return; }
    if (existing) return;
    const b = more(name||'ゲスト', e => {
      e.stopPropagation();
      participantMenu(id,name||'ゲスト',{text,isMine});
    });
    row.append(b);
  }
  function row(name, action, {icon=false, secondary='', body=''}={}) {
    const item = el('div','safety-row');
    if (icon) {
      const avatar = el('span','safety-avatar'); avatar.innerHTML=personIcon; avatar.setAttribute('aria-hidden','true'); item.append(avatar);
    }
    const label = el('div','safety-label');
    label.append(el('span','safety-name',name));
    if (secondary) label.append(el('span','safety-secondary',secondary));
    if (body) label.append(el('span','safety-secondary',body));
    item.append(label, more(name,action));
    return item;
  }
  function render() {
    const state = snapshot(), isHost = host();
    const root = document.getElementById('safety-list');
    const blockedRoot = document.getElementById('safety-blocked-list');
    const reportRoot = document.getElementById('safety-report-list');
    const banRoot = document.getElementById('safety-ban-list');
    if (!root || !blockedRoot || !reportRoot || !banRoot) return;
    const key = JSON.stringify([state.people,state.blocked,isHost,isHost?state.reports:[],isHost?state.bans:[]]);
    if (key===renderKey) return;
    renderKey=key;
    for (const node of [root,blockedRoot,reportRoot,banRoot]) node.replaceChildren();
    for (const p of state.people) {
      if (!p.safetyId || Object.hasOwn(state.blocked,p.safetyId)) continue;
      root.append(row(p.name,()=>participantMenu(p.id,p.name),{icon:true}));
    }
    if (!root.childNodes.length) root.append(el('p','safety-empty','ほかの参加者はいません'));
    for (const [id,name] of Object.entries(state.blocked)) {
      blockedRoot.append(row(name,()=>sheet(name,[{label:'ブロック解除',run:()=>changeBlock(id,name,false)}]),{icon:true}));
    }
    if (!blockedRoot.childNodes.length) blockedRoot.append(el('p','safety-empty','ブロック中のユーザーはいません'));
    if (!isHost) return;
    for (const r of state.reports) {
      const reason = reasons.find(([key])=>key===r.reason)?.[1] || 'その他';
      reportRoot.append(row(r.name,()=>sheet(r.name,[
        {label:'利用停止',danger:true,run:()=>ban(r.targetId,r.name)},
        {label:'対応済みにする',run:()=>{if(host())sendAction('resolveReport',{reportId:r.id});else close();}}
      ],reason),{secondary:reason,body:r.message?'最近の発言：'+r.message:''}));
    }
    if (!reportRoot.childNodes.length) reportRoot.append(el('p','safety-empty','未対応の通報はありません'));
    for (const [id,name] of state.bans) {
      banRoot.append(row(name,()=>confirmAction('解除',name,()=>{if(host())sendAction('unbanUser',{safetyId:id});else close();})));
    }
    if (!banRoot.childNodes.length) banRoot.append(el('p','safety-empty','利用停止中のユーザーはいません'));
  }
  return {render,attachChat,close};
}
