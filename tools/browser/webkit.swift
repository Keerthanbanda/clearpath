// Opens pages in WebKit, the engine inside Safari, and prints what happened as JSON lines.
// It uses the copy that comes with macOS: swift webkit.swift WIDTH HEIGHT ADDRESS...
import AppKit
import WebKit

let sizes = CommandLine.arguments[1...2].map { Double($0)! }
let addresses = Array(CommandLine.arguments.dropFirst(3))
let settleSeconds = 1.6
let pictures = ProcessInfo.processInfo.environment["PICTURES"] // a folder, to keep a picture of every page

let listen = """
addEventListener('error', (e) => webkit.messageHandlers.problem.postMessage(String(e.message ?? e.target?.src)));
addEventListener('unhandledrejection', (e) => webkit.messageHandlers.problem.postMessage(String(e.reason)));
"""
let look = """
JSON.stringify({
  title: document.title,
  heading: [...document.querySelectorAll('h1')].find((h) => h.checkVisibility({ visibilityProperty: true, opacityProperty: true }))?.textContent ?? '',
  sideways: document.documentElement.scrollWidth > innerWidth,
  waiting: document.querySelectorAll('[data-filling]').length,
  live: (document.querySelector('#view-status')?.textContent ?? '').includes('Live 3D'),
})
"""

final class Visitor: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  let web: WKWebView
  let window: NSWindow
  var problems: [String] = []
  var at = 0

  override init() {
    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = .nonPersistent() // always a brand-new visitor
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: sizes[0], height: sizes[1]), styleMask: [.borderless], backing: .buffered, defer: false)
    web = WKWebView(frame: window.contentView!.bounds, configuration: configuration)
    super.init()
    web.perform(Selector(("_setWindowOcclusionDetectionEnabled:")), with: nil) // a hidden window would pause every animation
    configuration.userContentController.add(self, name: "problem")
    configuration.userContentController.addUserScript(WKUserScript(source: listen, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web.navigationDelegate = self
    window.contentView!.addSubview(web)
    window.orderBack(nil)
    openNext()
  }

  func openNext() {
    if at == addresses.count { exit(0) }
    problems = []
    web.load(URLRequest(url: URL(string: addresses[at])!))
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    problems.append("\(message.body)")
  }

  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + settleSeconds) { [self] in
      web.evaluateJavaScript(look) { found, error in
        let answer: [String: Any] = ["address": addresses[self.at], "found": found ?? "{}", "problems": self.problems + (error.map { ["\($0)"] } ?? [])]
        print(String(data: try! JSONSerialization.data(withJSONObject: answer), encoding: .utf8)!)
        fflush(stdout)
        self.keepPicture()
      }
    }
  }

  func keepPicture() {
    guard let pictures else { return moveOn() }
    web.takeSnapshot(with: nil) { image, _ in
      if let data = image?.tiffRepresentation, let jpeg = NSBitmapImageRep(data: data)?.representation(using: .jpeg, properties: [:]) {
        try? jpeg.write(to: URL(fileURLWithPath: "\(pictures)/\(Int(sizes[0]))-\(self.at).jpg"))
      }
      self.moveOn()
    }
  }

  func moveOn() {
    at += 1
    openNext()
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited) // nothing appears in the Dock
let visitor = Visitor()
app.run()
