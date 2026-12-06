# Background audio beta
This branch is an isolated iOS candidate, not a released build. The companion branch fix/native-room-bridge contains the web adapter; its deployment must be verified before testing. No signing or submission was performed.

The iOS app uses native Agora RTC and a native WebSocket to the existing Cloudflare Worker. WebView microphone capture is denied. Server-confirmed stage authority and explicit app microphone permission gate native publishing. Backgrounding no longer dismisses the room; native signaling stops capture on revocation or disconnect. iOS may still suspend an idle room, so uninterrupted membership without real audio is not guaranteed. No silent audio keep-alive is used. Explicit exit releases the socket and native audio. Existing Agora token configuration remains unchanged.

Verification gate: build on the configured Xcode SDK, test two physical iPhones with RTC and live modes, lock screen, app switching, stage approval/reapproval, kick in background, network loss, mic permission revoke, mute/unmute, reconnect, and exit. Do not distribute until these pass. Confirm App Store privacy manifest and review disclosures for the new native SDK.
