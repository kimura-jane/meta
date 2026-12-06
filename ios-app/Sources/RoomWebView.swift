import SwiftUI
import WebKit

struct RoomWebView: UIViewRepresentable {
    let policy: RoomPolicy
    let microphoneEnabled: Bool
    let didFail: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.addUserScript(WKUserScript(source: "window.__tateanaNativeRoom = 1;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "tateanaNative")
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .all
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        context.coordinator.roomSession.view = view
        if let room = policy.room { view.load(URLRequest(url: room, cachePolicy: .reloadIgnoringLocalCacheData)) }
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        context.coordinator.parent = self
        context.coordinator.roomSession.setMicrophoneAllowed(microphoneEnabled)
    }

    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        coordinator.roomSession.dispose()
        view.configuration.userContentController.removeScriptMessageHandler(forName: "tateanaNative", contentWorld: .page)
        view.stopLoading()
        view.setMicrophoneCaptureState(.none, completionHandler: nil)
        view.navigationDelegate = nil
        view.uiDelegate = nil
        // Releasing the room web view ends its page lifecycle and capture.
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
        let roomSession = NativeRoomSession()
        var parent: RoomWebView
        init(parent: RoomWebView) { self.parent = parent }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                                   replyHandler: @escaping (Any?, String?) -> Void) {
            let origin = message.frameInfo.securityOrigin
            guard message.name == "tateanaNative", message.frameInfo.isMainFrame,
                  parent.policy.allows(protocol: origin.protocol, host: origin.host, port: origin.port),
                  let url = message.frameInfo.request.url, url.path == parent.policy.room?.path,
                  let body = message.body as? [String: Any] else { replyHandler(nil, "許可されていない画面"); return }
            roomSession.handle(body, reply: replyHandler)
        }

        func webView(_ view: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { roomSession.resetPage() }

        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard action.targetFrame != nil, let url = action.request.url,
                  parent.policy.allows(url) else { decisionHandler(.cancel); return }
            decisionHandler(.allow)
        }

        func webView(_ view: WKWebView, decidePolicyFor response: WKNavigationResponse,
                     decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            guard let url = response.response.url, parent.policy.allows(url),
                  response.canShowMIMEType else { decisionHandler(.cancel); return }
            if let status = (response.response as? HTTPURLResponse)?.statusCode, status >= 400 {
                decisionHandler(.cancel)
                parent.didFail()
                return
            }
            decisionHandler(.allow)
        }

        func webView(_ view: WKWebView,
                     requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                     initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                     decisionHandler: @escaping (WKPermissionDecision) -> Void) {
            // Native Agora owns the microphone; never create a second WebView capture.
            decisionHandler(.deny)
        }

        func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { roomSession.resetPage(); parent.didFail() }
        }

        func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { roomSession.resetPage(); parent.didFail() }
        }

        func webViewWebContentProcessDidTerminate(_ view: WKWebView) { roomSession.resetPage(); parent.didFail() }
    }
}
