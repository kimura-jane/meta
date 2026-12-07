import SwiftUI
import UIKit

@main
struct JOMONMetaApp: App {
    var body: some Scene {
        WindowGroup { RoomScreen(policy: .installed) }
    }
}

private struct RoomScreen: View {
    let policy: RoomPolicy
    @Environment(\.scenePhase) private var phase
    @State private var session = RoomSessionState()
    @State private var showHelp = false

    var body: some View {
        let generation = session.generation
        NavigationView {
            Group {
                if policy.room == nil {
                    VStack(spacing: 16) {
                        Text("会場が設定されていません。")
                        Button("ヘルプ") { showHelp = true }
                    }
                } else if session.suspended {
                    Color.black
                } else if session.exited {
                    VStack(spacing: 16) {
                        Text("会場から退出しました。").foregroundColor(.secondary)
                        Button("会場に入る") { session.enter() }
                            .buttonStyle(.borderedProminent)
                    }
                } else if session.failed {
                    VStack(spacing: 16) {
                        Text("会場に接続できませんでした。")
                        Button("もう一度試す") { session.enter() }
                            .buttonStyle(.borderedProminent)
                    }
                } else {
                    RoomWebView(policy: policy, microphoneEnabled: session.microphoneEnabled, didFail: {
                        session.fail(generation: generation)
                    })
                    .id(generation)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .navigationTitle("竪穴式生住居")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    if policy.room != nil && session.canDisplayRoom {
                        Button("退出") { session.leave() }
                    }
                }
                ToolbarItemGroup(placement: .primaryAction) {
                    if policy.room != nil && session.canDisplayRoom {
                        Button {
                            session.microphoneEnabled.toggle()
                        } label: {
                            Image(systemName: session.microphoneEnabled ? "mic" : "mic.slash")
                        }
                        .accessibilityLabel(session.microphoneEnabled ? "アプリのマイクを止める" : "この入室中にマイクを使えるようにする")
                        .accessibilityHint("オンにしても録音は始まりません。登壇時にマイクの許可を求めます。")
                    }
                    Button {
                        showHelp = true
                    } label: {
                        Image(systemName: "questionmark.circle")
                    }
                    .accessibilityLabel("ヘルプを開く")
                }
            }
            .sheet(isPresented: $showHelp) { RoomHelp(policy: policy) }
            // No background audio entitlement. End capture on background,
            // not when a permission dialog temporarily makes the app inactive.
            .onChange(of: phase) { value in
                if value == .background { session.background() }
                else if value == .active { session.foreground() }
            }
        }
        .navigationViewStyle(.stack)
    }
}

private struct RoomHelp: View {
    let policy: RoomPolicy
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationView {
            List {
                Section("会場ガイド") {
                    NavigationLink("3Dの見取り図を見る", destination: VenuePreview())
                    Text("左下の移動ボタンで歩き、画面をスワイプして見回します。")
                    Text("聞くだけならマイクは不要です。登壇するときはアプリ上部のマイクを有効にし、会場の「登壇」を押します。")
                    Text("迷惑行為は参加者一覧やチャットのメニューから通報・ブロックできます。無断録音や個人情報の投稿はしないでください。")
                }
                Section("ヘルプ") {
                    if let u = policy.privacy { Link("プライバシーポリシー", destination: u) }
                    if let u = policy.support { Link("お問い合わせ", destination: u) }
                    Link("iPhoneの設定を開く", destination: URL(string: UIApplication.openSettingsURLString)!)
                }
            }
            .navigationTitle("ヘルプ")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("閉じる") { dismiss() }
                }
            }
        }
        .navigationViewStyle(.stack)
    }
}
