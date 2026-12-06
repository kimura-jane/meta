import Foundation
import UIKit
import WebKit

/// The native WebSocket receives stage revocations even while the WebView is suspended.
final class NativeRoomSession: NSObject, URLSessionWebSocketDelegate {
    weak var view: WKWebView?
    private let voice = NativeVoiceController()
    private var authority = NativeVoiceAuthority()
    private var microphoneAllowed = false
    private var intent = "none"
    private var socket: URLSessionWebSocketTask?
    private var socketID: Int?
    private var socketOpen = false
    private var reader: Task<Void, Never>?
    private var sender: Task<Void, Never>?
    private var heartbeat: Timer?
    private var pingGeneration = 0
    private var pingOutstanding = false
    private var foreground = true
    private var buffered: [[String: Any]] = []
    private var lastName = "ゲスト"
    private var disposed = false
    private lazy var session = URLSession(configuration: .ephemeral, delegate: self, delegateQueue: .main)

    override init() {
        super.init()
        voice.onError = { [weak self] in self?.emitAudioError() }
        NotificationCenter.default.addObserver(self, selector: #selector(background), name: UIApplication.didEnterBackgroundNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(active), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    func setMicrophoneAllowed(_ allowed: Bool) {
        guard microphoneAllowed != allowed else { return }
        microphoneAllowed = allowed
        if !allowed && voice.role == "speaker" {
            voice.silence()
            // Also cancel any in-flight join that originally requested capture.
            let mode = voice.mode
            voice.stop()
            emitMessage(["type": "nativeMicMuted"])
            if authority.allowed && authority.approved && intent == "speaker" {
                voice.apply(role: "speaker", mode: mode, muted: true, mayCapture: false) { [weak self] error in
                    if error != nil { self?.emitAudioError() }
                }
            }
        }
    }

    @objc private func background() { foreground = false }

    @objc private func active() {
        guard !disposed else { return }
        foreground = true
        let events = buffered
        buffered.removeAll()
        for event in events { deliver(event) }
        if socketOpen, let task = socket {
            ping()
            if let raw = json(["type": "requestInit", "userName": lastName]) {
                transmit(raw, task: task, reply: { _ in })
            }
        }
    }

    func dispose() {
        guard !disposed else { return }
        disposed = true
        NotificationCenter.default.removeObserver(self)
        close(code: 1000, notify: false)
        session.invalidateAndCancel()
        buffered.removeAll()
        view = nil
    }

    func resetPage() {
        close(code: 1000, notify: false)
        buffered.removeAll()
    }

    private func json(_ value: [String: Any]) -> String? {
        guard let bytes = try? JSONSerialization.data(withJSONObject: value) else { return nil }
        return String(data: bytes, encoding: .utf8)
    }

    private func emit(_ event: [String: Any]) {
        guard !disposed else { return }
        if foreground { deliver(event); return }
        if let raw = event["data"] as? String, let data = raw.data(using: .utf8),
           let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
           ["position", "reaction", "emojiThrow"].contains(obj["type"] as? String ?? "") {
            return // Full room snapshot is requested after foregrounding.
        }
        // Never silently lose an authorization transition. Reconnect if the queue is exhausted.
        if buffered.count >= 512 {
            buffered.removeAll()
            close(code: 1006, notify: false)
            if let id = event["id"] { buffered.append(["id": id, "type": "close", "code": 1006]) }
            return
        }
        buffered.append(event)
    }

    private func deliver(_ event: [String: Any]) {
        view?.callAsyncJavaScript("if (window.__tateanaSocketEvent) window.__tateanaSocketEvent(event);",
                                  arguments: ["event": event], in: nil, contentWorld: .page, completionHandler: nil)
    }

    private func emitMessage(_ value: [String: Any]) {
        if let id = socketID, let raw = json(value) { emit(["id": id, "type": "message", "data": raw]) }
    }

    private func emitAudioError() {
        intent = "none"
        emitMessage(["type": "nativeAudioError"])
    }

    private func close(code: Int, notify: Bool = true) {
        let old = socket
        let id = socketID
        socket = nil
        socketID = nil
        socketOpen = false
        pingGeneration += 1
        pingOutstanding = false
        heartbeat?.invalidate()
        heartbeat = nil
        reader?.cancel()
        reader = nil
        sender?.cancel()
        sender = nil
        authority = NativeVoiceAuthority()
        intent = "none"
        voice.stop()
        old?.cancel(with: .normalClosure, reason: nil)
        if notify, let id = id { emit(["id": id, "type": "close", "code": code]) }
    }

    private func ping() {
        guard socketOpen, let task = socket, !pingOutstanding else { return }
        pingOutstanding = true
        pingGeneration += 1
        let rev = pingGeneration
        task.sendPing { [weak self] error in
            DispatchQueue.main.async {
                guard let self = self, self.socket === task, self.pingGeneration == rev else { return }
                self.pingOutstanding = false
                if error != nil { self.close(code: 1006) }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
            guard let self = self, self.socket === task, self.pingGeneration == rev, self.pingOutstanding else { return }
            self.close(code: 1006)
        }
    }

    func handle(_ body: [String: Any], reply: @escaping (Any?, String?) -> Void) {
        guard !disposed else { reply(nil, "会場から退出しました"); return }
        switch body["action"] as? String {
        case "open":
            guard let id = body["id"] as? Int, let raw = body["url"] as? String,
                  let url = URL(string: raw), let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
                  parts.scheme == "wss", parts.host == "jomon-meta.la-kofu.workers.dev",
                  parts.port == nil, parts.user == nil, parts.password == nil, parts.fragment == nil,
                  parts.path == "/parties/main/main-stage",
                  (parts.queryItems ?? []).allSatisfy({ $0.name == "name" }) else {
                reply(nil, "接続先が許可されていません"); return
            }
            close(code: 1000, notify: false)
            lastName = String((parts.queryItems?.first?.value ?? "ゲスト").prefix(60))
            var request = URLRequest(url: url)
            request.setValue("https://kimura-jane.github.io", forHTTPHeaderField: "Origin")
            let task = session.webSocketTask(with: request)
            task.maximumMessageSize = 1_048_576
            socket = task
            socketID = id
            task.resume()
            reply(true, nil)
        case "send":
            guard let id = body["id"] as? Int, id == socketID, socketOpen, let task = socket,
                  let raw = body["data"] as? String, raw.utf8.count <= 16_384,
                  let data = raw.data(using: .utf8),
                  let message = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
                reply(nil, "未接続です"); return
            }
            if message["type"] as? String == "stopSpeak" {
                authority.revoke()
                enforceVoiceAuthority()
            }
            if message["type"] as? String == "nameChange", let name = message["name"] as? String {
                lastName = String(name.prefix(60))
            }
            transmit(raw, task: task) { error in reply(error == nil ? true : nil, error) }
        case "close":
            if body["id"] as? Int == socketID { close(code: 1000) }
            reply(true, nil)
        case "voice":
            guard let role = body["role"] as? String, let mode = body["mode"] as? String,
                  ["none", "listener", "speaker"].contains(role), ["rtc", "live"].contains(mode) else {
                reply(nil, "無効な音声設定"); return
            }
            if role == "none" { intent = role; voice.stop(); reply(true, nil); return }
            guard socketOpen, authority.allowed,
                  role != "speaker" || (authority.approved && foreground),
                  role != "listener" || authority.otherSpeakers else {
                reply(nil, "登壇または入室の許可がありません"); return
            }
            intent = role
            voice.apply(role: role, mode: mode, muted: body["muted"] as? Bool ?? true,
                        mayCapture: microphoneAllowed) { error in reply(error == nil ? true : nil, error) }
        case "mute":
            guard socketOpen, authority.allowed, authority.approved, foreground, voice.role == "speaker",
                  let muted = body["muted"] as? Bool else { reply(nil, "マイクの操作が許可されていません"); return }
            voice.apply(role: "speaker", mode: voice.mode, muted: muted, mayCapture: microphoneAllowed) {
                error in reply(error == nil ? true : nil, error)
            }
        default: reply(nil, "無効な操作")
        }
    }

    private func transmit(_ raw: String, task: URLSessionWebSocketTask, reply: @escaping (String?) -> Void) {
        let previous = sender
        sender = Task { @MainActor [weak self] in
            await previous?.value
            guard let self = self, self.socket === task, self.socketOpen, !Task.isCancelled else {
                reply("未接続です"); return
            }
            do { try await task.send(.string(raw)); reply(nil) }
            catch { reply("通信に失敗しました"); if self.socket === task { self.close(code: 1006) } }
        }
    }

    private func enforceVoiceAuthority() {
        guard authority.allowed else { intent = "none"; voice.stop(); return }
        if intent == "speaker" && !authority.approved {
            voice.silence()
            intent = authority.otherSpeakers ? "listener" : "none"
            voice.apply(role: intent, mode: voice.mode, muted: true, mayCapture: false) { [weak self] error in
                if error != nil { self?.emitAudioError() }
            }
        } else if intent == "listener" && !authority.otherSpeakers && !authority.approved {
            intent = "none"
            voice.stop()
        }
    }

    func urlSession(_ session: URLSession, webSocketTask task: URLSessionWebSocketTask, didOpenWithProtocol protocolName: String?) {
        guard socket === task, let id = socketID else { return }
        socketOpen = true
        emit(["id": id, "type": "open"])
        heartbeat = Timer.scheduledTimer(withTimeInterval: 15, repeats: true) { [weak self] _ in self?.ping() }
        reader = Task { @MainActor [weak self] in
            do {
                while !Task.isCancelled {
                    let packet = try await task.receive()
                    guard let self = self, self.socket === task else { return }
                    guard case .string(let raw) = packet, let data = raw.data(using: .utf8),
                          let message = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { continue }
                    self.authority.receive(message)
                    self.enforceVoiceAuthority()
                    self.emit(["id": id, "type": "message", "data": raw])
                }
            } catch { if let self = self, self.socket === task { self.close(code: 1006) } }
        }
    }

    func urlSession(_ session: URLSession, webSocketTask task: URLSessionWebSocketTask,
                    didCloseWith closeCode: URLSessionWebSocketTask.CloseCode, reason: Data?) {
        if socket === task { close(code: Int(closeCode.rawValue)) }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let ws = task as? URLSessionWebSocketTask, socket === ws { close(code: 1006) }
    }
}
