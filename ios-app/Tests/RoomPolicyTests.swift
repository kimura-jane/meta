import XCTest
@testable import JOMONMeta

final class RoomPolicyTests: XCTestCase {
    let policy = RoomPolicy(room: "https://staging.example.org/room", privacy: nil, support: nil)

    func testDefaultHTTPSOrigin() {
        XCTAssertTrue(policy.allows(URL(string: "https://staging.example.org/room")!))
        XCTAssertTrue(policy.allows(protocol: "HTTPS", host: "STAGING.example.org", port: 0))
        XCTAssertFalse(policy.allows(protocol: "http", host: "staging.example.org", port: 80))
        XCTAssertFalse(policy.allows(URL(string: "https://staging.example.org.evil.example/")!))
        XCTAssertFalse(policy.allows(URL(string: "https://staging.example.org:8443/room")!))
    }

    func testNoFallbackAndNoCredentials() {
        XCTAssertNil(RoomPolicy(room: nil, privacy: nil, support: nil).room)
        XCTAssertNil(RoomPolicy.secureURL("http://staging.example.org/"))
        XCTAssertNil(RoomPolicy.secureURL("https://guest:secret@staging.example.org/"))
        XCTAssertNil(RoomPolicy.secureURL("$(META_ROOM_URL)"))
    }

    func testCustomPort() {
        let custom = RoomPolicy(room: "https://staging.example.org:9443/room", privacy: nil, support: nil)
        XCTAssertTrue(custom.allows(protocol: "https", host: "staging.example.org", port: 9443))
        XCTAssertFalse(custom.allows(protocol: "https", host: "staging.example.org", port: 0))
    }
}
