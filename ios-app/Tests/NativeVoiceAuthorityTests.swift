import XCTest
@testable import JOMONMeta

final class NativeVoiceAuthorityTests: XCTestCase {
    func testGrantAndRevocation() {
        var state = NativeVoiceAuthority()
        state.receive(["type": "speakApproved"])
        XCTAssertFalse(state.approved)
        state.receive(["type": "init", "yourId": "me", "secretMode": false, "speakers": ["other"]])
        XCTAssertTrue(state.allowed)
        XCTAssertTrue(state.otherSpeakers)
        state.receive(["type": "speakApproved"])
        XCTAssertTrue(state.approved)
        state.receive(["type": "kicked"])
        XCTAssertFalse(state.approved)
        XCTAssertTrue(state.otherSpeakers)
    }
    func testSecretModeAndReconnect() {
        var state = NativeVoiceAuthority()
        state.receive(["type": "initMin", "yourId": "me", "secretMode": false])
        state.receive(["type": "speakApproved"])
        state.receive(["type": "secretModeChanged", "value": true])
        XCTAssertFalse(state.allowed)
        XCTAssertFalse(state.approved)
        state.receive(["type": "authOk"])
        XCTAssertTrue(state.allowed)
        state.receive(["type": "speakApproved"])
        state.receive(["type": "initMin", "yourId": "new", "secretMode": false])
        XCTAssertFalse(state.approved)
    }
}
