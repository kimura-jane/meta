// Installed by the native iOS build only. Normal browsers retain the Web SDK.
const handler = globalThis.webkit?.messageHandlers?.tateanaNative;
export const hasNativeRoom = globalThis.__tateanaNativeRoom === 1 && typeof handler?.postMessage === 'function';
export async function nativeRoomCall(action, body = {}) {
  if (!hasNativeRoom) throw new Error('Native bridge unavailable');
  return await handler.postMessage({ action, ...body });
}
let sequence = 0;
const sockets = new Map();
if (hasNativeRoom) {
  globalThis.__tateanaSocketEvent = event => {
    const socket = sockets.get(event?.id);
    if (!socket) return;
    if (event.type === 'open') {
      if (socket.readyState !== 0) return;
      socket.readyState = 1;
      socket.onopen?.({});
    } else if (event.type === 'message') {
      if (socket.readyState === 1) socket.onmessage?.({data: event.data});
    } else if (event.type === 'close') {
      socket.finish(event.code || 1006);
    } else if (event.type === 'error') {
      socket.onerror?.({});
    }
  };
}
export class NativeRoomSocket {
  constructor(url) {
    this.id = ++sequence;
    this.readyState = 0;
    sockets.set(this.id, this);
    nativeRoomCall('open', {id:this.id,url}).catch(() => {
      this.onerror?.({});
      this.finish(1006);
    });
  }
  send(data) {
    if (this.readyState !== 1) throw new Error('Socket not open');
    nativeRoomCall('send', {id:this.id,data}).catch(() => this.finish(1006));
  }
  close(code = 1000) {
    if (this.readyState >= 2) return;
    this.readyState = 2;
    nativeRoomCall('close', {id:this.id,code}).catch(() => this.finish(code));
  }
  finish(code) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    sockets.delete(this.id);
    this.onclose?.({code});
  }
}
