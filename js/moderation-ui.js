// Dedicated iOS staging controls. No data is sent until the user submits it.
export function mountModeration(container, send) {
  if (!container) return ()=>{};
  let members=[], host=false, reports=[], target=null, blocked=new Set(), reportPending=false;
  const el=(tag,text)=>{ const x=document.createElement(tag); if(text) x.textContent=text; return x; };
  const button=(name, handler)=>{ const x=el('button',name);x.type='button';x.addEventListener('click',handler);return x; };
  const status=el('p');
  status.setAttribute('role','status');
  const details=el('details'); details.append(el('summary','参加者・ブロック・通報'));
  const list=el('div');
  const form=el('form'); form.hidden=true;
  const label=el('p');
  const select=el('select');
  select.setAttribute('aria-label','通報理由');
  for(const [value,text] of Object.entries({harassment:'嫌がらせ',privacy:'個人情報',inappropriate:'不適切な内容',other:'その他'})){
    const o=el('option',text);o.value=value;select.append(o);
  }
  const notes=el('textarea');notes.maxLength=500;notes.rows=3;notes.placeholder='補足（任意、個人情報を書かないでください）';notes.setAttribute('aria-label','通報の補足');
  const submit=el('button','通報を送信');submit.type='submit';
  form.append(label,select,notes,submit,button('キャンセル',()=>{if(!reportPending){form.hidden=true;target=null;}}));
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!target || reportPending) return;
    reportPending=send({type:'moderationReport',subjectId:target.id,category:select.value,note:notes.value});
    submit.disabled=reportPending;
    status.textContent=reportPending?'送信結果を確認中…':'未送信です。会場に接続してから試してください。';
  });
  const queue=el('div'); queue.hidden=true;
  const refresh=button('通報を確認',()=>send({type:'moderationQueue'}));
  queue.append(refresh);
  const inbox=el('div');queue.append(inbox);
  details.append(list,form,status,queue);
  container.replaceChildren(details);

  function render(){
    list.replaceChildren();
    for(const m of members){
      const row=el('p');
      row.append(el('span',m.label+' '),button(blocked.has(m.id)?'ブロック解除':'ブロック',()=>{
        if(!send({type:'moderationBlock',subjectId:m.id,blocked:!blocked.has(m.id)})) status.textContent='変更できませんでした。接続を確認してください。';
      }),button('通報',()=>{
        target=m; label.textContent=m.label+' を通報する'; form.hidden=false; notes.focus();
      }));
      list.append(row);
    }
    if(!members.length) list.append(el('p','対象の参加者はいません。'));
    queue.hidden=!host;
  }
  function renderInbox(){
    inbox.replaceChildren();
    if(!reports.length) inbox.append(el('p','受信した通報はありません。'));
    for(const r of reports){
      const row=el('p');
      row.append(el('span',`${r.status} / ${r.category} / ${r.reporterLabel || '参加者'} → ${r.subjectLabel || '参加者'} / ${new Date(r.createdAt).toLocaleString('ja-JP')} / ${r.note || ''} `));
      if(r.status==='new') row.append(button('確認済み',()=>send({type:'moderationMark',id:r.id,status:'reviewed'})));
      if(r.status!=='resolved') row.append(button('対応済み',()=>send({type:'moderationMark',id:r.id,status:'resolved'})));
      inbox.append(row);
    }
  }
  return data=>{
    if(data.type==='moderationIdentity'){host=Boolean(data.isHost);blocked=new Set(data.blocked || []);render();}
    if(data.type==='moderationMembers'){
      members=data.members || [];host=Boolean(data.isHost);
      const denied=new Set(members.filter(m=>blocked.has(m.id)).map(m=>m.connectionId).filter(Boolean));
      document.querySelectorAll('.chat-message').forEach(row=>{
        if(denied.has(row.dataset.odUserId)){row.dataset.durableHidden='1';row.hidden=true;}
        else if(row.dataset.durableHidden==='1'){delete row.dataset.durableHidden;row.hidden=false;}
      });
      const pinned=document.getElementById('pinned-comment');
      if(denied.has(pinned?.dataset.senderId)) pinned.classList.add('hidden');
      render();
    }
    if(data.type==='moderationBlocks'){blocked=new Set(data.blocked || []);status.textContent='ブロック設定を保存しました。';render();}
    if(data.type==='moderationReceipt'){
      reportPending=false;submit.disabled=false;target=null;form.hidden=true;notes.value='';
      status.textContent='通報を受け付けました。受付ID：'+data.id;
    }
    if(data.type==='moderationQueue'){reports=data.reports || [];renderInbox();}
    if(data.type==='moderationQueueChanged' && host) send({type:'moderationQueue'});
    if(data.type==='moderationError'){
      reportPending=false;submit.disabled=false;
      status.textContent=({VOICE_UNAVAILABLE:'音声に接続できません。運営にご連絡ください。', CHAT_FILTERED:'このメッセージは送信されませんでした。', REPORT_LIMIT:'本日の通報上限に達しました。必要な場合はサポートまで。'})[data.code] || '処理できませんでした。再試行するか、サポートにご連絡ください。';
    }
  };
}
