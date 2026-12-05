import Foundation

struct RoomPolicy {
    let room: URL?
    let privacy: URL?
    let support: URL?

    init(room: String?, privacy: String?, support: String?) {
        self.room = Self.secureURL(room)
        self.privacy = Self.secureURL(privacy)
        self.support = Self.secureURL(support)
    }

    static func secureURL(_ value: String?) -> URL? {
        guard let value = value?.trimmingCharacters(in: .whitespacesAndNewlines),
              let url = URL(string: value),
              let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme?.lowercased() == "https",
              let host = parts.host, !host.isEmpty,
              parts.user == nil, parts.password == nil else { return nil }
        return url
    }

    private var origin: URLComponents? {
        room.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false) }
    }

    func allows(protocol scheme: String, host: String, port: Int) -> Bool {
        guard let origin, scheme.lowercased() == "https",
              host.caseInsensitiveCompare(origin.host ?? "") == .orderedSame else { return false }
        return (port == 0 ? 443 : port) == (origin.port ?? 443)
    }

    func allows(_ url: URL) -> Bool {
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.user == nil, parts.password == nil else { return false }
        return allows(protocol: parts.scheme ?? "", host: parts.host ?? "", port: parts.port ?? 0)
    }

    static var installed: Self {
        let bundle = Bundle.main
        return Self(room: bundle.object(forInfoDictionaryKey: "MetaRoomURL") as? String,
                    privacy: bundle.object(forInfoDictionaryKey: "MetaPrivacyURL") as? String,
                    support: bundle.object(forInfoDictionaryKey: "MetaSupportURL") as? String)
    }
}
