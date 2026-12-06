import Foundation
import AVFoundation
import AgoraRtcKit

/// All methods are called on the main queue. Native audio is independent of the WKWebView.
final class NativeVoiceController: NSObject, AgoraRtcEngineDelegate {
    private static let appID = "be3dfbd19aea4850bb9564c05248f3f9"
    private static let channel = "metaverse_room"
    private var engine: AgoraRtcEngineKit?
    private var generation = 0
    private var pending: ((String?) -> Void)?
    private(set) var role = "none"
    private(set) var mode = "rtc"
    private(set) var muted = true
    private var joined = false
    var onError: (() -> Void)?

    private func configureSession(capture: Bool) throws {
        let session = AVAudioSession.sharedInstance()
        if capture {
            try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetooth])
        } else {
            try session.setCategory(.playback, mode: .default)
        }
        try session.setActive(true)
    }

    private func options(role: String, mode: String, capture: Bool) -> AgoraRtcChannelMediaOptions {
        let options = AgoraRtcChannelMediaOptions()
        options.channelProfile = mode == "live" ? .liveBroadcasting : .communication
        options.clientRoleType = mode == "live" && role == "listener" ? .audience : .broadcaster
        options.publishMicrophoneTrack = capture
        options.publishCameraTrack = false
        options.autoSubscribeAudio = true
        options.autoSubscribeVideo = false
        return options
    }

    /// Mute capture synchronously before any asynchronous leave or role transition.
    func silence() {
        if let engine = engine {
            _ = engine.muteLocalAudioStream(true)
            _ = engine.enableLocalAudio(false)
        }
        muted = true
    }

    func stop() {
        generation += 1
        silence()
        let reply = pending
        pending = nil
        let old = engine
        engine = nil
        joined = false
        role = "none"
        if let old = old {
            _ = old.leaveChannel(nil)
            AgoraRtcEngineKit.destroy()
        }
        if old != nil { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        reply?("音声接続は終了しました")
    }

    func apply(role newRole: String, mode newMode: String, muted newMuted: Bool,
               mayCapture: Bool, completion: @escaping (String?) -> Void) {
        if newRole == "none" { stop(); completion(nil); return }
        guard newRole == "speaker" || newRole == "listener",
              newMode == "rtc" || newMode == "live" else {
            completion("無効な音声設定"); return
        }
        let capture = newRole == "speaker" && !newMuted
        guard !capture || (mayCapture && AVAudioSession.sharedInstance().recordPermission == .granted) else {
            silence()
            completion("アプリ上部のマイクを許可してください"); return
        }
        // Reuse a fully joined connection only for mute changes in the same role and mode.
        if let engine = engine, joined, role == newRole, mode == newMode {
            if muted == !capture { completion(nil); return }
            if !capture { silence() }
            do {
                try configureSession(capture: capture)
                let local = engine.enableLocalAudio(capture)
                let update = engine.updateChannel(with: options(role: newRole, mode: newMode, capture: capture))
                let mute = engine.muteLocalAudioStream(!capture)
                guard local == 0, update == 0, mute == 0 else {
                    stop(); completion("マイク切替に失敗しました"); return
                }
                muted = !capture
                completion(nil)
            } catch {
                stop(); completion("音声設定に失敗しました")
            }
            return
        }

        stop()
        do { try configureSession(capture: capture) }
        catch { completion("音声設定に失敗しました"); return }

        let client: AgoraRtcEngineKit = AgoraRtcEngineKit.sharedEngine(withAppId: Self.appID, delegate: self)
        engine = client
        role = newRole
        mode = newMode
        muted = !capture
        let rev = generation
        pending = completion
        _ = client.disableVideo()
        _ = client.enableAudio()
        _ = client.enableLocalAudio(capture)
        let result = client.joinChannel(byToken: nil, channelId: Self.channel, uid: 0,
                                        mediaOptions: options(role: newRole, mode: newMode, capture: capture)) { [weak self] _, _, _ in
            DispatchQueue.main.async {
                guard let self = self, self.generation == rev, self.engine === client else { return }
                self.joined = true
                let reply = self.pending
                self.pending = nil
                reply?(nil)
            }
        }
        if result != 0 {
            let reply = pending
            pending = nil
            stop()
            reply?("音声接続に失敗しました")
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in
            guard let self = self, self.generation == rev, !self.joined else { return }
            let reply = self.pending
            self.pending = nil
            self.stop()
            reply?("音声接続がタイムアウトしました")
        }
    }

    func rtcEngine(_ engine: AgoraRtcEngineKit, didOccurError errorCode: AgoraErrorCode) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.engine === engine else { return }
            self.stop()
            self.onError?()
        }
    }
}
