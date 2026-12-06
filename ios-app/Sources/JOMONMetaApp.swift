import SwiftUI
import UIKit
import AVFoundation

@main
struct JOMONMetaApp: App {
    var body: some Scene {
        WindowGroup { RoomRoot(policy: .installed) }
    }
}

struct RoomRoot: View {
    let policy: RoomPolicy
    // A configured app opens the venue immediately. Explicit exit does not auto-rejoin.
    @State private var entering = true

    var body: some View {
        if entering, policy.room != nil {
            RoomScreen(policy: policy, onExit: { entering = false })
        } else {
            NavigationView {
                VStack(spacing: 16) {
                    Text("竪穴式生住居").font(.title2.weight(.semibold))
                    Button("会場に入る") { entering = true }
                        .buttonStyle(.borderedProminent)
                        .disabled(policy.room == nil)
                    if policy.room == nil {
                        Text("会場が設定されていません。").font(.footnote).foregroundColor(.secondary)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Menu {
                            if let privacy = policy.privacy { Link("プライバシーポリシー", destination: privacy) }
                            if let support = policy.support { Link("お問い合わせ", destination: support) }
                        } label: { Image(systemName: "ellipsis.circle").accessibilityLabel("メニュー") }
                    }
                }
            }
            .navigationViewStyle(.stack)
        }
    }
}

private struct RoomScreen: View {
    let policy: RoomPolicy
    let onExit: () -> Void
    @AppStorage("tateana.quickGuideSeen") private var guideSeen = false
    @State private var failed = false
    @State private var microphoneEnabled = false
    @State private var microphoneDenied = false
    @State private var showGuide = false
    @State private var showMap = false

    var body: some View {
        NavigationView {
            Group {
                if failed {
                    VStack(spacing: 16) {
                        Text("会場に接続できませんでした。")
                        Button("再接続") { failed = false }
                            .buttonStyle(.borderedProminent)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    RoomWebView(policy: policy, microphoneEnabled: microphoneEnabled, didFail: {
                        microphoneEnabled = false
                        failed = true
                    })
                    .overlay(alignment: .top) {
                        if !guideSeen {
                            HStack(alignment: .center, spacing: 10) {
                                Text("左のパッドで移動。画面をスワイプして見回せます。")
                                    .font(.footnote)
                                    .fixedSize(horizontal: false, vertical: true)
                                Spacer(minLength: 4)
                                Button { guideSeen = true } label: {
                                    Image(systemName: "xmark").frame(width: 44, height: 44)
                                }.accessibilityLabel("操作案内を閉じる")
                            }
                            .padding(.leading, 12)
                            .background(.regularMaterial)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                            .padding(12)
                        }
                    }
                }
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("退出") {
                        microphoneEnabled = false
                        onExit()
                    }
                }
                ToolbarItemGroup(placement: .primaryAction) {
                    if !failed {
                        Button {
                            if microphoneEnabled { microphoneEnabled = false }
                            else {
                                AVAudioSession.sharedInstance().requestRecordPermission { granted in
                                    DispatchQueue.main.async {
                                        microphoneEnabled = granted
                                        microphoneDenied = !granted
                                    }
                                }
                            }
                        } label: {
                            Image(systemName: microphoneEnabled ? "mic" : "mic.slash")
                        }
                        .accessibilityLabel(microphoneEnabled ? "マイクの使用を停止" : "マイクの使用を許可")
                        .accessibilityHint("登壇承認までは声を配信しません。")
                    }
                    Menu {
                        Button { showGuide = true } label: { Label("操作方法", systemImage: "questionmark.circle") }
                        Button { showMap = true } label: { Label("会場マップ", systemImage: "map") }
                        if let privacy = policy.privacy { Link("プライバシーポリシー", destination: privacy) }
                        if let support = policy.support { Link("お問い合わせ", destination: support) }
                        Button("iPhoneの設定") { openSettings() }
                    } label: {
                        Image(systemName: "ellipsis.circle").accessibilityLabel("メニュー")
                    }
                }
            }
            .sheet(isPresented: $showGuide) {
                NavigationView {
                    List {
                        Label("左のパッドで移動", systemImage: "move.3d")
                        Label("画面をスワイプして視点変更", systemImage: "hand.draw")
                        Label("聞くだけならマイクは不要", systemImage: "headphones")
                        Label("発話するにはマイクを許可して登壇を申請", systemImage: "mic")
                        Section("利用上の注意") {
                            Text("無断録音や個人情報の投稿はしないでください。")
                                .font(.footnote)
                        }
                    }
                    .navigationTitle("操作方法")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar { ToolbarItem(placement: .confirmationAction) { Button("閉じる") { showGuide = false } } }
                }.navigationViewStyle(.stack)
            }
            .sheet(isPresented: $showMap) {
                NavigationView {
                    VenuePreview()
                        .navigationTitle("会場マップ")
                        .navigationBarTitleDisplayMode(.inline)
                        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("閉じる") { showMap = false } } }
                }.navigationViewStyle(.stack)
            }
            .alert("マイクを許可してください", isPresented: $microphoneDenied) {
                Button("設定を開く") { openSettings() }
                Button("閉じる", role: .cancel) {}
            }
        }
        .navigationViewStyle(.stack)
    }

    private func openSettings() {
        if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
    }
}
