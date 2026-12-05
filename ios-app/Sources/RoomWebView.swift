import SwiftUI
import WebKit

struct RoomWebView: UIViewRepresentable {
    let policy: RoomPolicy
    let microphoneEnabled: Bool
    let didFail: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .all
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        if let room = policy.room { view.load(URLRequest(url: room)) }
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        let wasEnabled = context.coordinator.parent.microphoneEnabled
        context.coordinator.parent = self
        if wasEnabled && !microphoneEnabled {
            view.setMicrophoneCaptureState(.none, completionHandler: nil)
        }
    }

    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.stopLoading()
        view.setMicrophoneCaptureState(.none, completionHandler: nil)
        view.navigationDelegate = nil
        view.uiDelegate = nil
        // Releasing the room web view ends its page lifecycle and capture.
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        var parent: RoomWebView
        init(parent: RoomWebView) { self.parent = parent }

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
            guard parent.microphoneEnabled, frame.isMainFrame, type == .microphone,
                  parent.policy.allows(protocol: origin.protocol, host: origin.host, port: origin.port)
            else { decisionHandler(.deny); return }
            decisionHandler(.prompt)
        }

        func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { parent.didFail() }
        }

        func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { parent.didFail() }
        }

        func webViewWebContentProcessDidTerminate(_ view: WKWebView) { parent.didFail() }
    }
}
