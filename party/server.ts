// Cloudflare Workers / PartyServer room. Wire protocol retained for existing clients.

import { Server, routePartykitRequest } from "partyserver";
import type { Connection, ConnectionContext } from "partyserver";
import { allowedText } from "../js/safety.js";

type Env = { Main: DurableObjectNamespace<MetaRoom>; HOST_PASSWORD?: string; ROOM_PASSWORD?: string };

// --------------------------------------------
// 定数
// --------------------------------------------

// --------------------------------------------
// 型定義
// --------------------------------------------
interface User {
  id: string;
  safetyId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  avatarUrl?: string;
}

interface Speaker {
  id: string;
  name: string;
}

interface SpeakRequest {
  userId: string;
  userName: string;
  timestamp: number;
}

interface PinnedComment {
  senderId: string;
  senderName: string;
  message: string;
}

// --------------------------------------------
// サーバークラス
// --------------------------------------------
export class MetaRoom extends Server<Env> {
  // This room retains live session state in memory; do not enable hibernation.
  static options = { hibernate: false };

  async onStart() {
    this.secretMode = (await this.ctx.storage.get<boolean>('secretMode')) === true;
    this.banned = new Map(await this.ctx.storage.get<[string,string][]>('safety:bans') || []);
    this.reports = await this.ctx.storage.get<any[]>('safety:reports') || [];
  }

  identities = new Map<string,string>();
  banned = new Map<string,string>();
  reports: any[] = [];
  lastChat = new Map<string,{at:number,message:string}>();
  lastReport = new Map<string,number>();
  async identify(conn: Connection, data: any) {
    if (this.identities.has(conn.id)) return true;
    if (typeof data.safetyToken !== 'string' || !/^[a-f0-9]{64}$/.test(data.safetyToken)) {
      this.send(conn, {type:'error',code:'UPDATE_REQUIRED'});
      conn.close(4003,'Update required');
      return false;
    }
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.safetyToken));
    const id = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    if (this.banned.has(id)) {
      this.send(conn,{type:'error',code:'BANNED'});
      conn.close(4003,'Access suspended');
      return false;
    }
    this.identities.set(conn.id,id);
    if (!this.secretMode) this.authed.add(conn.id);
    return true;
  }
  sendSafety(conn: Connection) {
    if (this.isHost(conn.id)) this.send(conn,{type:'safetyState',reports:this.reports,bans:[...this.banned]});
  }
  publishSafety() {
    for (const conn of this.getConnections()) this.sendSafety(conn);
  }
  async handleSafety(conn: Connection,data:any) {
    if (!this.canAccessContent(conn.id) || !this.joined.has(conn.id)) return;
    if (data.type === 'reportUser') {
      const target = this.users.get(data.targetId);
      const reporter = this.identities.get(conn.id);
      if (!target || !reporter || target.safetyId === reporter) return;
      if (!['harassment','inappropriate','spam','other'].includes(data.reason)) return;
      const now = Date.now();
      if (now - (this.lastReport.get(conn.id)||0) < 10000 || this.reports.length >= 500) {
        this.send(conn,{type:'error',code:'REPORT_LIMIT'}); return;
      }
      this.lastReport.set(conn.id,now);
      const report = {id:crypto.randomUUID(),at:now,targetId:target.safetyId,name:target.name,reason:data.reason,message:this.lastChat.get(target.id)?.message || ''};
      const next = [...this.reports,report];
      await this.ctx.storage.put('safety:reports',next);
      this.reports=next;
      this.send(conn,{type:'reportAccepted'});
      this.publishSafety();
      return;
    }
    if (!this.isHost(conn.id)) { this.send(conn,{type:'error',code:'NOT_HOST'}); return; }
    if (data.type === 'safetyList') { this.sendSafety(conn); return; }
    if (data.type === 'resolveReport') {
      const next=this.reports.filter(r=>r.id!==data.reportId);
      await this.ctx.storage.put('safety:reports',next); this.reports=next; this.publishSafety(); return;
    }
    const id=data.safetyId;
    if (typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id)) return;
    const next=new Map(this.banned);
    if (data.type==='banUser') {
      const active=[...this.users.values()].find(u=>u.safetyId===id);
      const reported=this.reports.find(r=>r.targetId===id);
      if ((!active&&!reported)||id===this.identities.get(conn.id)||[...this.hosts].some(h=>this.identities.get(h)===id)||next.size>=10000) return;
      next.set(id,active?.name||reported?.name||'ゲスト');
    } else if (data.type==='unbanUser') next.delete(id);
    else return;
    await this.ctx.storage.put('safety:bans',[...next]); this.banned=next;
    if (data.type==='banUser') {
      for (const c of this.getConnections()) if(this.identities.get(c.id)===id) {
        this.send(c,{type:'error',code:'BANNED'});
        this.onClose(c);
        c.close(4003,'Access suspended');
      }
    }
    this.publishSafety();
  }

  // 状態
  users: Map<string, User> = new Map();
  speakers: Map<string, Speaker> = new Map();
  speakRequests: Map<string, SpeakRequest> = new Map();
  
  hosts: Set<string> = new Set();
  secretMode: boolean = false;
  authed: Set<string> = new Set();
  joined: Set<string> = new Set();
  authFail = new Map<string, { count: number; until: number }>();
  connectionIPs = new Map<string, string>();
  ipFailures = new Map<string, { count: number; until: number }>();

  private isAuthLimited(id: string): boolean {
    const now = Date.now();
    const local = this.authFail.get(id);
    const ip = this.connectionIPs.get(id);
    const shared = ip ? this.ipFailures.get(ip) : undefined;
    return !!((local && local.until > now && local.count >= 5) || (shared && shared.until > now && shared.count >= 20));
  }

  private recordAuthFailure(id: string): number {
    const now = Date.now();
    const bump = (map: Map<string, { count: number; until: number }>, key: string) => {
      const prev = map.get(key);
      const value = prev && prev.until > now ? { count: prev.count + 1, until: prev.until } : { count: 1, until: now + 600000 };
      map.set(key, value);
      return value.count;
    };
    for (const [key, value] of this.ipFailures) if (value.until <= now) this.ipFailures.delete(key);
    const ip = this.connectionIPs.get(id);
    if (ip) bump(this.ipFailures, ip);
    return bump(this.authFail, id);
  }
  
  brightness: number = 0.6;
  backgroundUrl: string = "";
  
  pinnedComment: PinnedComment | null = null;

  // --------------------------------------------
  // パスワード取得
  // --------------------------------------------
  getHostPassword(): string {
    return this.env.HOST_PASSWORD || "";
  }

  getRoomPassword(): string {
    return this.env.ROOM_PASSWORD || "";
  }

  // --------------------------------------------
  // 認証ヘルパー
  // --------------------------------------------
  isHost(id: string): boolean {
    return this.hosts.has(id);
  }

  isAuthed(id: string): boolean {
    return this.authed.has(id);
  }

  canAccessContent(id: string): boolean {
    const identity = this.identities.get(id);
    if (!identity || this.banned.has(identity)) return false;
    if (!this.secretMode) return true;
    return this.isAuthed(id);
  }

  // --------------------------------------------
  // メッセージ送信
  // --------------------------------------------
  send(conn: Connection, data: object) {
    conn.send(JSON.stringify(data));
  }

  sendInitMin(conn: Connection) {
    this.send(conn, {
      type: "initMin",
      yourId: conn.id,
      secretMode: this.secretMode,
      isHost: this.isHost(conn.id),
      isAuthed: this.isAuthed(conn.id),
      authRequired: this.secretMode && !this.isAuthed(conn.id)
    });
  }

  sendFullInit(conn: Connection) {
    const usersObj: Record<string, User> = {};
    this.users.forEach((u, id) => { usersObj[id] = u; });

    const speakersArray = Array.from(this.speakers.keys());
    const speakRequestsArray = Array.from(this.speakRequests.values());

    this.send(conn, {
      type: "init",
      yourId: conn.id,
      users: usersObj,
      speakers: speakersArray,
      speakRequests: this.isHost(conn.id) ? speakRequestsArray : [],
      brightness: this.brightness,
      backgroundUrl: this.backgroundUrl,
      secretMode: this.secretMode,
      isHost: this.isHost(conn.id),
      isAuthed: this.isAuthed(conn.id),
      pinnedComment: this.pinnedComment
    });
  }

  // --------------------------------------------
  // ブロードキャスト
  // --------------------------------------------
  broadcastAllowed(data: object, excludeId?: string) {
    const msg = JSON.stringify(data);
    for (const conn of this.getConnections()) {
      if (conn.id === excludeId) continue;
      if (!this.canAccessContent(conn.id)) continue;
      conn.send(msg);
    }
  }

  broadcastPublic(data: object, excludeId?: string) {
    const msg = JSON.stringify(data);
    for (const conn of this.getConnections()) {
      if (conn.id === excludeId) continue;
      conn.send(msg);
    }
  }

  broadcastToHosts(data: object) {
    const msg = JSON.stringify(data);
    for (const conn of this.getConnections()) {
      if (this.isHost(conn.id)) {
        conn.send(msg);
      }
    }
  }

  // --------------------------------------------
  // 接続ヘルパー
  // --------------------------------------------


  // --------------------------------------------
  // 参加処理
  // --------------------------------------------
  completeJoin(conn: Connection, userName: string) {
    if (this.joined.has(conn.id)) {
      this.sendFullInit(conn);
      return;
    }

    const user: User = {
      id: conn.id,
      safetyId: this.identities.get(conn.id)!,
      name: allowedText(userName,60) ? userName : "ゲスト",
      x: Math.random() * 10 - 5,
      y: 0,
      z: Math.random() * 10 - 5
    };

    this.users.set(conn.id, user);
    this.joined.add(conn.id);

    this.sendFullInit(conn);

    this.broadcastAllowed({
      type: "userJoin",
      odUserId: conn.id,
      userName: user.name,
      safetyId: user.safetyId
    }, conn.id);
  }

  // --------------------------------------------
  // ライフサイクル
  // --------------------------------------------
  onConnect(conn: Connection, ctx: ConnectionContext) {
    const url = new URL(ctx.request.url);
    const userName = (url.searchParams.get("name") || "ゲスト").slice(0, 60);
    const ip = ctx.request.headers.get("CF-Connecting-IP");
    if (ip) this.connectionIPs.set(conn.id, ip);

    console.log(`[Server] 接続: ${conn.id}`);

    this.sendInitMin(conn);

    // Wait for requestInit with a private, persistent installation token.
  }

  onClose(conn: Connection) {
    console.log(`[Server] 切断: ${conn.id}`);

    const user = this.users.get(conn.id);
    this.users.delete(conn.id);
    this.speakers.delete(conn.id);
    this.speakRequests.delete(conn.id);
    this.authed.delete(conn.id);
    this.joined.delete(conn.id);
    this.hosts.delete(conn.id);
    this.authFail.delete(conn.id);
    this.connectionIPs.delete(conn.id);
    this.identities.delete(conn.id);
    this.lastChat.delete(conn.id);
    this.lastReport.delete(conn.id);

    if (user) {
      this.broadcastAllowed({
        type: "userLeave",
        odUserId: conn.id,
        speakers: Array.from(this.speakers.keys())
      });
    }
  }

  // --------------------------------------------
  // メッセージ受信
  // --------------------------------------------
  async onMessage(sender: Connection, message: unknown) {
    if (typeof message !== 'string' || message.length > 16384) return;
    let data: any;
    try {
      data = JSON.parse(message);
    } catch {
      console.error("[Server] JSON解析エラー");
      return;
    }

    if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
    const type = data.type;
    if (type !== 'requestInit' && !this.identities.has(sender.id)) return;
    if (this.banned.has(this.identities.get(sender.id)||'')) return;
    switch (type) {
      case 'reportUser': case 'safetyList': case 'resolveReport': case 'banUser': case 'unbanUser':
        await this.handleSafety(sender,data);
        break;
      case "requestInit":
        if (await this.identify(sender,data)) this.handleRequestInit(sender, data);
        break;
      case "auth":
        this.handleAuth(sender, data);
        break;
      case "hostAuth":
      case "hostLogin":
        this.handleHostAuth(sender, data);
        break;
      case "hostLogout":
        this.handleHostLogout(sender);
        break;
      case "disableSecretMode":
        await this.handleDisableSecretMode(sender);
        break;
      case "setSecretMode":
        await this.handleSetSecretMode(sender, data);
        break;
      case "position":
        this.handlePosition(sender, data);
        break;
      case "avatarChange":
        this.handleAvatarChange(sender, data);
        break;
      case "nameChange":
        this.handleNameChange(sender, data);
        break;
      case "reaction":
        this.handleReaction(sender, data);
        break;
      case "chat":
        this.handleChat(sender, data);
        break;
      case "emojiThrow":
        this.handleEmojiThrow(sender, data);
        break;
      case "pinComment":
        this.handlePinComment(sender, data);
        break;
      case "unpinComment":
        this.handleUnpinComment(sender);
        break;
      case "requestSpeak":
        this.handleRequestSpeak(sender);
        break;
      case "approveSpeak":
        this.handleApproveSpeak(sender, data);
        break;
      case "denySpeak":
        this.handleDenySpeak(sender, data);
        break;
      case "kickSpeaker":
        this.handleKickSpeaker(sender, data);
        break;
      case "stopSpeak":
        this.handleStopSpeak(sender);
        break;
      case "announce":
        this.handleAnnounce(sender, data);
        break;
      case "backgroundChange":
        this.handleBackgroundChange(sender, data);
        break;
      case "brightnessChange":
        this.handleBrightnessChange(sender, data);
        break;
      default:
        console.log(`[Server] 未知のメッセージタイプ: ${type}`);
    }
  }

  // --------------------------------------------
  // ハンドラー: 初期化リクエスト
  // --------------------------------------------
  handleRequestInit(conn: Connection, data: any) {
    const userName = typeof data.userName === 'string' ? data.userName.slice(0, 60) : 'ゲスト';

    if (this.secretMode && !this.isAuthed(conn.id)) {
      this.sendInitMin(conn);
      return;
    }

    this.completeJoin(conn, userName);
  }

  // --------------------------------------------
  // ハンドラー: 入室認証
  // --------------------------------------------
  handleAuth(conn: Connection, data: any) {
    const password = data.password || "";
    const roomPassword = this.getRoomPassword();

    if (this.isAuthLimited(conn.id)) { this.send(conn, { type: 'authNg' }); return; }
    if (roomPassword && typeof password === 'string' && password === roomPassword) {
      this.authed.add(conn.id);
      this.authFail.delete(conn.id);
      this.send(conn, { type: "authOk" });
      console.log(`[Server] 入室認証成功: ${conn.id}`);
    } else {
      this.recordAuthFailure(conn.id);
      this.send(conn, { type: "authNg" });
      console.log(`[Server] 入室認証失敗: ${conn.id}`);
    }
  }

  // --------------------------------------------
  // ハンドラー: 主催者認証
  // --------------------------------------------
  handleHostAuth(conn: Connection, data: any) {
    const password = data.password || "";
    const hostPassword = this.getHostPassword();

    if (this.isAuthLimited(conn.id)) {
      this.send(conn, { type: 'hostAuthResult', ok: false, reason: '認証回数の上限です。しばらくしてから再試行してください', isHost: this.isHost(conn.id), isAuthed: this.isAuthed(conn.id) });
      return;
    }
    if (!hostPassword) {
      this.send(conn, { type: 'hostAuthResult', ok: false, reason: '主催者パスワード未設定', isHost: false, isAuthed: this.isAuthed(conn.id) });
      return;
    }
    if (typeof password === 'string' && password === hostPassword) {
      this.hosts.add(conn.id);
      this.authed.add(conn.id);
      this.authFail.delete(conn.id);

      this.send(conn, {
        type: "hostAuthResult",
        ok: true,
        isHost: true,
        isAuthed: true
      });

      console.log(`[Server] 主催者認証成功: ${conn.id}`);

        const userName = this.users.get(conn.id)?.name || "主催者";
      this.completeJoin(conn, userName);
      this.sendSafety(conn);

    } else {
      const newFails = this.recordAuthFailure(conn.id);
      this.hosts.delete(conn.id);

      this.send(conn, {
        type: "hostAuthResult",
        ok: false,
        reason: "パスワードが違います",
        fails: newFails,
        isHost: false,
        isAuthed: this.isAuthed(conn.id)
      });

      console.log(`[Server] 主催者認証失敗: ${conn.id} (${newFails}回目)`);
    }
  }

  // --------------------------------------------
  // ハンドラー: 主催者ログアウト
  // --------------------------------------------
  handleHostLogout(conn: Connection) {
    this.hosts.delete(conn.id);

    this.send(conn, {
      type: "hostAuthResult",
      ok: false,
      reason: "ログアウトしました",
      isHost: false,
      isAuthed: this.isAuthed(conn.id)
    });

    console.log(`[Server] 主催者ログアウト: ${conn.id}`);
  }

  // --------------------------------------------
  // ハンドラー: 秘密会議モード解除
  // --------------------------------------------
  async handleDisableSecretMode(conn: Connection) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    await this.ctx.storage.put('secretMode', false);
    this.secretMode = false;

    this.broadcastPublic({
      type: "secretModeChanged",
      value: false
    });

    // 未参加者を参加させる
    for (const c of this.getConnections()) {
      if (!this.joined.has(c.id)) {
        this.authed.add(c.id);
        this.completeJoin(c, "ゲスト");
      }
    }

    console.log(`[Server] 秘密会議モード解除: ${conn.id}`);
  }

  // --------------------------------------------
  // ハンドラー: 秘密会議モード設定
  // --------------------------------------------
  async handleSetSecretMode(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    const newValue = !!data.value;
    if (newValue && !this.getRoomPassword()) {
      this.send(conn, { type: 'error', code: 'ROOM_PASSWORD_NOT_CONFIGURED' });
      this.sendInitMin(conn);
      return;
    }
    await this.ctx.storage.put('secretMode', newValue);
    this.secretMode = newValue;

    if (newValue) {
      // 秘密会議モードON: 主催者以外の認証を解除
      for (const c of this.getConnections()) {
        if (!this.isHost(c.id)) {
          this.authed.delete(c.id);
          this.joined.delete(c.id);
          this.users.delete(c.id);
          this.speakers.delete(c.id);
          this.speakRequests.delete(c.id);
        }
      }
    }

    this.broadcastPublic({
      type: "secretModeChanged",
      value: newValue
    });
    for (const c of this.getConnections()) this.sendInitMin(c);

    console.log(`[Server] 秘密会議モード変更: ${newValue}`);
  }

  // --------------------------------------------
  // ハンドラー: 位置更新
  // --------------------------------------------
  handlePosition(conn: Connection, data: any) {
    if (!this.canAccessContent(conn.id)) return;
    if (![data.x, data.y, data.z].every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 100)) return;

    const user = this.users.get(conn.id);
    if (user) {
      user.x = data.x ?? user.x;
      user.y = data.y ?? user.y;
      user.z = data.z ?? user.z;
    }

    this.broadcastAllowed({
      type: "position",
      odUserId: conn.id,
      x: data.x,
      y: data.y,
      z: data.z
    }, conn.id);
  }

  // --------------------------------------------
  // ハンドラー: アバター変更
  // --------------------------------------------
  handleAvatarChange(conn: Connection, data: any) {
    if (!this.canAccessContent(conn.id)) return;

    const avatarFiles = new Set(['12444.png','12555.png','IMG_1677.png','IMG_1861.png','IMG_1889.png','IMG_2958.png','IMG_3264.png','IMG_3267.png','IMG_3269.png','IMG_3325.png','IMG_3326.png','IMG_3327.webp','IMG_3328.webp','IMG_7483.png','onigiriya_kanatake_512.png','IMG_3898.png','IMG_3899.png','IMG_3900.png','IMG_3901.png','IMG_3902.jpeg','dogu-3d.svg']);
    const prefix='https://raw.githubusercontent.com/kimura-jane/meta/main/chara/';
    if (typeof data.imageUrl!=='string'||!data.imageUrl.startsWith(prefix)||!avatarFiles.has(data.imageUrl.slice(prefix.length).replace(/\?avatar=3d$/,''))) return;
    const user = this.users.get(conn.id);
    if (user) {
      user.avatarUrl = data.imageUrl;
    }

    this.broadcastAllowed({
      type: "avatarChange",
      odUserId: conn.id,
      imageUrl: data.imageUrl
    }, conn.id);
  }

  // --------------------------------------------
  // ハンドラー: 名前変更
  // --------------------------------------------
  handleNameChange(conn: Connection, data: any) {
    if (!this.canAccessContent(conn.id)) return;

    const user = this.users.get(conn.id);
    if (!allowedText(data.name,60)) { this.send(conn,{type:'error',code:'CONTENT_REJECTED'}); return; }
    if (user) {
      user.name = data.name || user.name;
    }

    this.broadcastAllowed({
      type: "nameChange",
      odUserId: conn.id,
      name: data.name
    }, conn.id);
  }

  // --------------------------------------------
  // ハンドラー: リアクション
  // --------------------------------------------
  handleReaction(conn: Connection, data: any) {
    if (!this.canAccessContent(conn.id)) return;

    this.broadcastAllowed({
      type: "reaction",
      odUserId: conn.id,
      reaction: data.reaction,
      color: data.color
    });
  }

  // --------------------------------------------
  // ハンドラー: チャット
  // --------------------------------------------
  handleChat(conn: Connection, data: any) {
    if (!this.canAccessContent(conn.id)) return;

    if (!this.joined.has(conn.id)) return;
    if (!allowedText(data.message,2000)) { this.send(conn,{type:'error',code:'CONTENT_REJECTED'}); return; }
    const now=Date.now();
    if (now-(this.lastChat.get(conn.id)?.at||0)<600) { this.send(conn,{type:'error',code:'CHAT_RATE'}); return; }
    this.lastChat.set(conn.id,{at:now,message:data.message});
    this.broadcastAllowed({
      type: "chat",
      senderId: conn.id,
      name: this.users.get(conn.id)?.name || 'ゲスト',
      message: data.message
    });
  }

  // --------------------------------------------
  // ハンドラー: 絵文字投げ
  // --------------------------------------------
  handleEmojiThrow(conn: Connection, data: any) {
    if (!this.canAccessContent(conn.id)) return;

    if (!['🙌','👏','🔥','🩷','❤️','❤️‍🔥','🎉','🎊','🎁','✨','🥇','💩','🧠','💢','🐼','👼','⚾️','🏀','⚽️','🏇','🍙','🍌','🍻','🍾'].includes(data.emoji)) return;
    const user = this.users.get(conn.id);
    this.broadcastAllowed({
      type: "emojiThrow",
      emoji: data.emoji,
      senderId: conn.id,
      senderName: user?.name || data.senderName || "ゲスト"
    });

    console.log(`[Server] 絵文字投げ: ${data.emoji} from ${conn.id}`);
  }

  // --------------------------------------------
  // ハンドラー: コメントピン留め
  // --------------------------------------------
  handlePinComment(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    const target=this.users.get(data.comment?.senderId);
    if (!target || !allowedText(data.comment?.message,2000)) return;
    this.pinnedComment = {senderId:target.id,senderName:target.name,message:data.comment.message};

    this.broadcastAllowed({
      type: "pinComment",
      comment: this.pinnedComment
    });

    console.log(`[Server] ピン留め`);
  }

  // --------------------------------------------
  // ハンドラー: ピン留め解除
  // --------------------------------------------
  handleUnpinComment(conn: Connection) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    this.pinnedComment = null;

    this.broadcastAllowed({
      type: "unpinComment"
    });

    console.log(`[Server] ピン留め解除`);
  }

  // --------------------------------------------
  // ハンドラー: 登壇リクエスト
  // --------------------------------------------
  handleRequestSpeak(conn: Connection) {
    if (!this.canAccessContent(conn.id)) return;

    if (this.speakers.has(conn.id)) {
      this.send(conn, { type: "error", code: "ALREADY_SPEAKER" });
      return;
    }

    if (this.speakRequests.has(conn.id)) {
      this.send(conn, { type: "error", code: "ALREADY_REQUESTED" });
      return;
    }

    const user = this.users.get(conn.id);
    const request: SpeakRequest = {
      userId: conn.id,
      userName: user?.name || "ゲスト",
      timestamp: Date.now()
    };

    this.speakRequests.set(conn.id, request);

    this.broadcastToHosts({
      type: "speakRequest",
      userId: conn.id,
      userName: request.userName
    });

    this.broadcastToHosts({
      type: "speakRequestsUpdate",
      requests: Array.from(this.speakRequests.values())
    });

    this.send(conn, { type: "speakRequestSent" });

    console.log(`[Server] 登壇リクエスト: ${conn.id}`);
  }

  // --------------------------------------------
  // ハンドラー: 登壇承認
  // --------------------------------------------
  handleApproveSpeak(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    const userId = data.userId;
    const request = this.speakRequests.get(userId);

    if (!request) {
      this.send(conn, { type: "error", code: "NOT_FOUND" });
      return;
    }

    this.speakRequests.delete(userId);

    const speaker: Speaker = {
      id: userId,
      name: request.userName
    };
    this.speakers.set(userId, speaker);

    const targetConn = this.getConnection(userId);
    if (targetConn) {
      this.send(targetConn, { type: "speakApproved" });
    }

    this.broadcastAllowed({
      type: "speakerJoined",
      odUserId: userId,
      userName: speaker.name,
      speakers: Array.from(this.speakers.keys())
    });

    this.broadcastToHosts({
      type: "speakRequestsUpdate",
      requests: Array.from(this.speakRequests.values())
    });

    console.log(`[Server] 登壇承認: ${userId}`);
  }

  // --------------------------------------------
  // ハンドラー: 登壇拒否
  // --------------------------------------------
  handleDenySpeak(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    const userId = data.userId;
    this.speakRequests.delete(userId);

    const targetConn = this.getConnection(userId);
    if (targetConn) {
      this.send(targetConn, {
        type: "speakDenied",
        reason: "主催者により却下されました"
      });
    }

    this.broadcastToHosts({
      type: "speakRequestsUpdate",
      requests: Array.from(this.speakRequests.values())
    });

    console.log(`[Server] 登壇拒否: ${userId}`);
  }

  // --------------------------------------------
  // ハンドラー: 登壇者キック
  // --------------------------------------------
  handleKickSpeaker(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    const userId = data.userId;
    this.speakers.delete(userId);

    const targetConn = this.getConnection(userId);
    if (targetConn) {
      this.send(targetConn, { type: "kicked" });
    }

    this.broadcastAllowed({
      type: "speakerLeft",
      odUserId: userId,
      speakers: Array.from(this.speakers.keys())
    });

    console.log(`[Server] 登壇者キック: ${userId}`);
  }

  // --------------------------------------------
  // ハンドラー: 登壇終了
  // --------------------------------------------
  handleStopSpeak(conn: Connection) {
    if (!this.speakers.has(conn.id)) return;

    this.speakers.delete(conn.id);

    this.broadcastAllowed({
      type: "speakerLeft",
      odUserId: conn.id,
      speakers: Array.from(this.speakers.keys())
    });

    console.log(`[Server] 登壇終了: ${conn.id}`);
  }

  // --------------------------------------------
  // ハンドラー: アナウンス
  // --------------------------------------------
  handleAnnounce(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    if (!allowedText(data.message,2000)) { this.send(conn,{type:"error",code:"CONTENT_REJECTED"}); return; }
    this.broadcastAllowed({
      type: "announce",
      message: data.message
    });

    console.log(`[Server] アナウンス`);
  }

  // --------------------------------------------
  // ハンドラー: 背景変更
  // --------------------------------------------
  handleBackgroundChange(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    this.backgroundUrl = data.url || "";

    this.broadcastAllowed({
      type: "backgroundChange",
      url: this.backgroundUrl
    });

    console.log(`[Server] 背景変更: ${this.backgroundUrl}`);
  }

  // --------------------------------------------
  // ハンドラー: 明るさ変更
  // --------------------------------------------
  handleBrightnessChange(conn: Connection, data: any) {
    if (!this.isHost(conn.id)) {
      this.send(conn, { type: "error", code: "NOT_HOST" });
      return;
    }

    this.brightness = data.value ?? 0.6;

    this.broadcastAllowed({
      type: "brightnessChange",
      value: this.brightness
    });

    console.log(`[Server] 明るさ変更: ${this.brightness}`);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'meta-realtime', protocol: 1 }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (url.pathname !== '/parties/main/main-stage') return new Response('Not Found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 });
    const origin = request.headers.get('Origin');
    const allowedOrigins = new Set(['https://kimura-jane.github.io', 'https://meta-bf3.pages.dev']);
    if (!origin || !allowedOrigins.has(origin)) return new Response('Forbidden', { status: 403 });
    // Never allow a client to select another participant's connection ID.
    url.searchParams.delete('_pk');
    const headers = new Headers(request.headers);
    for (const key of [...headers.keys()]) if (key.startsWith('x-partykit-')) headers.delete(key);
    const cleanRequest = new Request(url, { method: request.method, headers });
    return (await routePartykitRequest(cleanRequest, env)) ?? new Response('Not Found', { status: 404 });
  }
} satisfies ExportedHandler<Env>;
