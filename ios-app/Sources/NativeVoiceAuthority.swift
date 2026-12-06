import Foundation

/// Server-confirmed room state. Never treat the display profile ID as permission.
struct NativeVoiceAuthority {
    private(set) var id: String?
    private(set) var secret = false
    private(set) var authed = false
    private(set) var host = false
    private(set) var initialized = false
    private(set) var speakers = Set<String>()
    private(set) var approved = false

    var allowed: Bool { initialized && (!secret || authed) }
    var otherSpeakers: Bool { speakers.contains { $0 != id } }

    mutating func revoke() {
        approved = false
        if let id = id { speakers.remove(id) }
    }

    mutating func receive(_ message: [String: Any]) {
        switch message["type"] as? String {
        case "initMin", "init":
            if let newID = message["yourId"] as? String, newID != id {
                self = NativeVoiceAuthority()
                id = newID
            }
            initialized = id != nil
            if let value = message["secretMode"] as? Bool { secret = value }
            if let value = message["isAuthed"] as? Bool { authed = value }
            if let value = message["isHost"] as? Bool { host = value }
            if let list = message["speakers"] as? [String] {
                speakers = Set(list)
                approved = id.map { speakers.contains($0) } ?? false
            }
        case "authOk": authed = true
        case "authNg": authed = false
        case "hostAuthResult":
            if let value = message["isAuthed"] as? Bool { authed = value }
            if let value = message["isHost"] as? Bool { host = value }
        case "secretModeChanged":
            secret = message["value"] as? Bool ?? true
            if secret { authed = host }
        case "speakApproved":
            if allowed, let id = id { approved = true; speakers.insert(id) }
        case "kicked": revoke()
        case "speakerJoined", "speakerLeft", "userLeave":
            if let list = message["speakers"] as? [String] {
                speakers = Set(list)
                // A list can revoke permission; a new grant must be explicit.
                if let id = id, !speakers.contains(id) { approved = false }
            } else if let changed = (message["odUserId"] ?? message["userId"]) as? String {
                if message["type"] as? String == "speakerJoined" { speakers.insert(changed) }
                else { speakers.remove(changed); if changed == id { approved = false } }
            }
        default: break
        }
        if !allowed { revoke(); speakers.removeAll() }
    }
}
