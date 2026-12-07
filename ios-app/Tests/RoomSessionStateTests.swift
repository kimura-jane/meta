import XCTest
@testable import JOMONMeta

final class RoomSessionStateTests: XCTestCase {
    func testLaunchEntersRoomWithoutMicrophone() {
        let session = RoomSessionState()
        XCTAssertTrue(session.canDisplayRoom)
        XCTAssertFalse(session.microphoneEnabled)
    }

    func testBackgroundResumesWithNewSessionAndMicrophoneOff() {
        var session = RoomSessionState()
        let old = session.generation
        session.microphoneEnabled = true
        session.background()
        XCTAssertFalse(session.canDisplayRoom)
        XCTAssertFalse(session.microphoneEnabled)
        session.foreground()
        XCTAssertTrue(session.canDisplayRoom)
        XCTAssertNotEqual(old, session.generation)
        session.fail(generation: old)
        XCTAssertTrue(session.canDisplayRoom)
    }

    func testDeliberateExitIsNotUndoneByForeground() {
        var session = RoomSessionState()
        session.leave()
        session.background()
        session.foreground()
        XCTAssertFalse(session.canDisplayRoom)
        session.enter()
        XCTAssertTrue(session.canDisplayRoom)
        XCTAssertFalse(session.microphoneEnabled)
    }

    func testFailureAndRetry() {
        var session = RoomSessionState()
        session.microphoneEnabled = true
        session.fail(generation: session.generation)
        XCTAssertTrue(session.failed)
        XCTAssertFalse(session.microphoneEnabled)
        XCTAssertFalse(session.canDisplayRoom)
        session.enter()
        XCTAssertTrue(session.canDisplayRoom)
    }
}
