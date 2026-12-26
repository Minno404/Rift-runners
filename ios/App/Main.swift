import AVFoundation
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // the page picks what is really used, see G.sound in ios.js. This must not stop the player's own music
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)
        return true
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = GameViewController()
        window.makeKeyAndVisible()
        self.window = window
    }
}

/// One full-screen web view that runs the game from files inside the app.
final class GameViewController: UIViewController, WKNavigationDelegate {
    private var web: WKWebView!
    private var game: Game!

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    // thumbs near the edges must not open Control Center or leave the app on the first swipe
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    override func viewDidLoad() {
        super.viewDidLoad()
        let paper = UIColor(red: 0x2b / 255, green: 0x16 / 255, blue: 0x21 / 255, alpha: 1)
        view.backgroundColor = paper

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: Files.scheme)
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        game = Game(screen: self)
        config.userContentController.addScriptMessageHandler(game, contentWorld: .page, name: "game")

        #if DEBUG
        if let js = ProcessInfo.processInfo.environment["PROBE_START"] {
            config.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = paper
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        view.addSubview(web)
        game.web = web
        load()
    }

    private func load() { web.load(URLRequest(url: Files.home)) }

    #if DEBUG
    // the GitHub check runs ios/test/probe.js in the real app and reads the answer from the log
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let js = ProcessInfo.processInfo.environment["PROBE"] else { return }
        webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { NSLog("PROBE %@", String(describing: $0)) }
    }
    #endif

    // iOS can end the page's process when memory is short
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        #if COOP
        game.leave()
        #endif
        load()
    }

    // the game never opens another page
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == Files.scheme ? .allow : .cancel)
    }
}

/// Serves the Web folder as game://app/, plus save.js with the saved game.
final class Files: NSObject, WKURLSchemeHandler {
    static let scheme = "game"
    static let home = URL(string: "game://app/index.html")!
    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "jpg": "image/jpeg", "png": "image/png", "woff2": "font/woff2", "mp3": "audio/mpeg", "txt": "text/plain"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let root = Bundle.main.url(forResource: "Web", withExtension: nil)?.standardizedFileURL else {
            return task.didFailWithError(URLError(.badURL))
        }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        let data = url.path == "/save.js" ? Data("window.MUSIC = \(AVAudioSession.sharedInstance().isOtherAudioPlaying);\n".utf8) + Save.script() + Cloud.script() : file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file) : nil
        guard let data else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        let type = Files.types[file.pathExtension] ?? "application/octet-stream"
        let headers = ["Content-Type": type + (type.hasPrefix("text/") ? "; charset=utf-8" : ""), "Content-Length": String(data.count), "Cache-Control": "no-store"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// The saved game, one JSON file that iPhone backups include.
enum Save {
    private static var file: URL {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder.appendingPathComponent("save.json")
    }

    static func write(_ json: String) throws {
        guard json.utf8.count < 1_000_000, (try? JSONSerialization.jsonObject(with: Data(json.utf8))) is [String: Any] else { throw URLError(.cannotParseResponse) }
        try Data(json.utf8).write(to: file, options: .atomic)
    }

    static func script() -> Data {
        guard let json = try? String(contentsOf: file, encoding: .utf8), let text = try? JSONEncoder().encode(json) else { return Data() }
        return Data("window.SAVE = ".utf8) + text + Data(";".utf8)
    }
}

/// Copies of the saved game in the player's iCloud, which outlive the app and the phone.
/// Each phone writes only its own key, so an old or empty save can't replace a better one. meta.js merges them all.
@MainActor
enum Cloud {
    private static let store = NSUbiquitousKeyValueStore.default
    private static var mine: String { "save." + (UIDevice.current.identifierForVendor?.uuidString ?? "phone") }
    private static func all() -> [String: String] {
        store.dictionaryRepresentation.compactMapValues { $0 as? String }.filter { $0.key.hasPrefix("save.") }
    }

    static func saves() -> [String] { Array(all().values) }

    static func write(_ json: String) {
        store.set(json, forKey: mine)
        // iCloud allows 1 MB in all. Beyond 12 phones and installs, the least played save goes. It is merged into this one by now
        let others = all().filter { $0.key != mine }
        if others.count > 11, let least = others.min(by: { xp($0.value) < xp($1.value) }) { store.removeObject(forKey: least.key) }
    }

    private static func xp(_ json: String) -> Double {
        ((try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any])?["xp"] as? Double ?? 0
    }

    static func script() -> Data {
        guard let list = try? JSONEncoder().encode(saves()) else { return Data() }
        return Data("\nwindow.SAVES = ".utf8) + list + Data(";".utf8)
    }
}
