import SwiftUI
import UIKit

@main
struct JOMONMetaApp: App {
    var body: some Scene {
        WindowGroup { Entrance(policy: .installed) }
    }
}

struct Entrance: View {
    let policy: RoomPolicy
    @State private var entering = false

    var body: some View {
        NavigationView {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("タテアナ式生住居").font(.largeTitle.bold())
                        Text("アバターで歩き回れる、縄文の3D会場。")
                            .foregroundColor(.secondary)
                    }
                    .padding(.vertical, 8)
                    Button("会場に入る") { entering = true }
                        .disabled(policy.room == nil)
                    if policy.room == nil {
                        Text("このビルドには会場が設定されていません。")
                            .foregroundColor(.secondary)
                    }
                }
                Section("会場ガイド") {
                    NavigationLink("3Dの見取り図を見る", destination: VenuePreview())
                    Label("移動ボタンで会場を歩き、画面をスワイプして見回します。", systemImage: "move.3d")
                    Label("聞くだけならマイクは不要です。登壇するときは、会場上部のマイクをオンにしてから登壇をリクエストします。", systemImage: "mic")
                    Label("他の参加者のプライバシーを尊重し、無断録音や個人情報の投稿はしないでください。", systemImage: "person.2")
                }
                Section("ヘルプ") {
                    if let u = policy.privacy { Link("プライバシーポリシー", destination: u) }
                    if let u = policy.support { Link("お問い合わせ", destination: u) }
                    Link("iPhoneの設定を開く", destination: URL(string: UIApplication.openSettingsURLString)!)
                }
            }
            .navigationTitle("JOMON Meta")
            .navigationBarTitleDisplayMode(.inline)
            .fullScreenCover(isPresented: $entering) { RoomScreen(policy: policy) }
        }
        .navigationViewStyle(.stack)
    }
}

private struct RoomScreen: View {
    let policy: RoomPolicy
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var failed = false
    @State private var microphoneEnabled = false

    var body: some View {
        NavigationView {
            Group {
                if failed {
                    VStack(spacing: 16) {
                        Text("会場に接続できませんでした。")
                        Button("もう一度試す") { failed = false }
                    }
                } else {
                    RoomWebView(policy: policy, microphoneEnabled: microphoneEnabled, didFail: {
                        microphoneEnabled = false
                        failed = true
                    })
                }
            }
            .navigationTitle("タテアナ式生住居")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItemGroup(placement: .primaryAction) {
                    if !failed {
                        Button {
                            microphoneEnabled.toggle()
                        } label: {
                            Image(systemName: microphoneEnabled ? "mic" : "mic.slash")
                        }
                        .accessibilityLabel(microphoneEnabled ? "アプリのマイクを止める" : "この入室中にマイクを使えるようにする")
                        .accessibilityHint("オンにしてもマイクは開始されません。登壇したときにだけ許可を求めます。")
                    }
                    if let support = policy.support {
                        Link(destination: support) { Image(systemName: "questionmark.circle") }
                            .accessibilityLabel("サポートを開く")
                    }
                }
                ToolbarItem(placement: .cancellationAction) {
                    Button("退出") { dismiss() }
                }
            }
            // This draft does not advertise background voice or request its entitlement.
            .onChange(of: phase) { if $0 == .background { dismiss() } }
        }
        .navigationViewStyle(.stack)
    }
}
