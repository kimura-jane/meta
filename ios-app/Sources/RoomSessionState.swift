import Foundation

// A foreground-only room. Leaving deliberately differs from a temporary
// background transition. Old WebView callbacks cannot affect a new session.
struct RoomSessionState {
    private(set) var exited = false
    private(set) var suspended = false
    private(set) var failed = false
    private(set) var generation = UUID()
    var microphoneEnabled = false

    var canDisplayRoom: Bool { !exited && !suspended && !failed }

    mutating func enter() {
        exited = false
        failed = false
        microphoneEnabled = false
        generation = UUID()
    }

    mutating func leave() {
        exited = true
        microphoneEnabled = false
        generation = UUID()
    }

    mutating func background() {
        suspended = true
        microphoneEnabled = false
        generation = UUID()
    }

    mutating func foreground() {
        suspended = false
    }

    mutating func fail(generation id: UUID) {
        guard id == generation, canDisplayRoom else { return }
        microphoneEnabled = false
        failed = true
        generation = UUID()
    }
}
