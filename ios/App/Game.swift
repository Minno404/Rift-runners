import GameKit
import UIKit
import WebKit

/// Answers the messages from ios.js: saves, sharing, Game Center scores and co-op.
final class Game: NSObject, WKScriptMessageHandlerWithReply {
    weak var web: WKWebView?
    private unowned let screen: UIViewController

    // These IDs must match the leaderboards made in App Store Connect
    private static let boards = ["wave": "best.wave", "week": "weekly.score", "level": "hunter.level", "rush": "boss.rush"]

    init(screen: UIViewController) {
        self.screen = screen
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(cloudChanged), name: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: nil)
        NSUbiquitousKeyValueStore.default.synchronize()
    }

    // comes on any thread. After a new install this brings the saves a few seconds after the start
    @objc nonisolated private func cloudChanged() {
        DispatchQueue.main.async { self.tell("saves", [Cloud.saves()]) }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard let m = message.body as? [String: Any], let op = m["op"] as? String else { return replyHandler(nil, "bad message") }
        switch op {
        case "hello": signIn(); tell("saves", [Cloud.saves()])
        case "buzz": buzz(m["kind"] as? String ?? "")
        case "save":
            do { let json = m["json"] as? String ?? ""; try Save.write(json); Cloud.write(json) } catch { return replyHandler(nil, "not saved") }
        case "share": share([m["text"] as? String ?? ""])
        case "poster":
            guard let data = Data(base64Encoded: m["jpeg"] as? String ?? ""), let picture = UIImage(data: data) else { return replyHandler(nil, "not a picture") }
            share([picture, m["text"] as? String ?? ""])
        case "friend":
            do { try GKLocalPlayer.local.presentFriendRequestCreator(from: screen) } catch { return replyHandler(nil, "not available") }
        case "scores": return submit(m["scores"] as? [String: [Int]] ?? [:], replyHandler)
        case "board": return board(m, replyHandler)
        #if COOP // see project.yml
        case "match": search(group: m["group"] as? Int ?? 0)
        case "host": hosting = true; fill()
        case "send": send(m["parts"] as? [String] ?? [])
        case "leave": leave()
        #endif
        default: return replyHandler(nil, "unknown message")
        }
        replyHandler(true, nil)
    }

    /// Calls GC.got[name](args...) in the page.
    private func tell(_ name: String, _ args: [Any] = []) {
        guard let data = try? JSONSerialization.data(withJSONObject: args), let text = String(data: data, encoding: .utf8) else { return }
        web?.evaluateJavaScript("GC.got.\(name)(...\(text))", completionHandler: nil)
    }

    private let light = UIImpactFeedbackGenerator(style: .light), heavy = UIImpactFeedbackGenerator(style: .heavy), news = UINotificationFeedbackGenerator()
    private func buzz(_ kind: String) {
        switch kind {
        case "shot": light.impactOccurred(intensity: 0.5); light.prepare()
        case "hit": heavy.impactOccurred(); heavy.prepare()
        case "boss": for i in 0..<3 { DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.2) { self.heavy.impactOccurred() } }
        case "win": news.notificationOccurred(.success); news.prepare()
        default: break
        }
    }

    private func share(_ items: [Any]) {
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        // an iPad shows this as a popover, which needs a place to point at
        sheet.popoverPresentationController?.sourceView = screen.view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.midY, width: 1, height: 1)
        screen.present(sheet, animated: true)
    }

    // MARK: sign in

    private func tellSignIn() {
        let me = GKLocalPlayer.local
        tell("auth", [me.isAuthenticated, !me.isMultiplayerGamingRestricted])
    }

    private var asked = false
    private func signIn() {
        if asked { return tellSignIn() } // the page was loaded again
        asked = true
        GKLocalPlayer.local.authenticateHandler = { [weak self] sheet, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                if let sheet { self.screen.present(sheet, animated: true) } else { self.tellSignIn() }
            }
        }
    }

    // MARK: scores

    /// Answers once Game Center has them all, with the number that failed.
    private func submit(_ scores: [String: [Int]], _ reply: @escaping (Any?, String?) -> Void) {
        guard GKLocalPlayer.local.isAuthenticated else { return reply(nil, "signed out") }
        let all = DispatchGroup()
        var failed = 0
        for (kind, v) in scores {
            guard let id = Game.boards[kind], v.count == 2, v[0] > 0 else { continue }
            all.enter()
            GKLeaderboard.submitScore(v[0], context: v[1], player: GKLocalPlayer.local, leaderboardIDs: [id]) { error in
                DispatchQueue.main.async { if error != nil { failed += 1 }; all.leave() }
            }
        }
        all.notify(queue: .main) { reply(failed, nil) }
    }

    private func board(_ m: [String: Any], _ reply: @escaping (Any?, String?) -> Void) {
        guard let id = Game.boards[m["kind"] as? String ?? ""], let from = m["from"] as? Int, let count = m["count"] as? Int, from > 0, (1...100).contains(count) else { return reply(nil, "bad message") }
        let scope: GKLeaderboard.PlayerScope = m["friends"] as? Bool == true ? .friendsOnly : .global
        GKLeaderboard.loadLeaderboards(IDs: [id]) { boards, _ in
            guard let board = boards?.first else { return DispatchQueue.main.async { reply(nil, "no board") } }
            board.loadEntries(for: scope, timeScope: .allTime, range: NSRange(location: from, length: count)) { mine, entries, total, error in
                DispatchQueue.main.async {
                    if error != nil && entries == nil { return reply(nil, "no scores") }
                    let me = GKLocalPlayer.local.gamePlayerID
                    let rows: [[String: Any]] = (entries ?? []).map {
                        ["id": $0.player.gamePlayerID, "name": $0.player.displayName, "rank": $0.rank, "a": $0.score, "b": $0.context, "me": $0.player.gamePlayerID == me]
                    }
                    reply(["rows": rows, "total": total, "mine": mine?.rank ?? 0], nil)
                }
            }
        }
    }

    #if COOP
    // MARK: co-op. The 4 letter code becomes a player group, so only phones with the same code meet.

    private static let crew = 4
    private var match: GKMatch?
    private var group = 0
    private var hosting = false
    private var filling = false
    private var round = 0 // goes up when a search is dropped, so its late answers are ignored

    private var request: GKMatchRequest {
        let r = GKMatchRequest()
        r.minPlayers = 2
        r.maxPlayers = Game.crew
        r.playerGroup = group
        return r
    }

    private func drop() {
        round += 1
        filling = false
        GKMatchmaker.shared().cancel()
        match?.delegate = nil
        match?.disconnect()
        match = nil
    }

    func leave() {
        drop()
        hosting = false
        UIApplication.shared.isIdleTimerDisabled = false
    }

    private func search(group: Int) {
        drop()
        self.group = group
        UIApplication.shared.isIdleTimerDisabled = true // a locked phone would leave the crew
        let now = round
        GKMatchmaker.shared().findMatch(for: request) { [weak self] found, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                guard now == self.round else { found?.disconnect(); return }
                guard let found else {
                    // the host keeps waiting for friends, a guest hears that it failed
                    guard self.hosting else { return self.tell("fail") }
                    return self.later(now) { self.search(group: group) }
                }
                self.match = found
                found.delegate = self
                for p in found.players { self.tell("up", [p.gamePlayerID, p.displayName]) }
                if self.hosting { self.fill() } else { GKMatchmaker.shared().finishMatchmaking(for: found) }
            }
        }
    }

    private func later(_ now: Int, _ work: @escaping () -> Void) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in if self?.round == now { work() } }
    }

    /// The host keeps the crew open for friends who come later.
    private func fill() {
        guard hosting, !filling, let match, match.players.count < Game.crew - 1 else { return }
        filling = true
        let now = round
        GKMatchmaker.shared().addPlayers(to: match, matchRequest: request) { [weak self] _ in
            DispatchQueue.main.async {
                guard let self, now == self.round else { return }
                self.later(now) { self.filling = false; self.fill() }
            }
        }
    }

    private func send(_ parts: [String]) {
        guard let match, !match.players.isEmpty else { return }
        for p in parts { try? match.sendData(toAllPlayers: Data(p.utf8), with: .unreliable) }
    }

    func match(_ match: GKMatch, didReceive data: Data, fromRemotePlayer player: GKPlayer) {
        guard data.count <= 1000, let text = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { if match === self.match { self.tell("msg", [player.gamePlayerID, text]) } }
    }

    func match(_ match: GKMatch, player: GKPlayer, didChange state: GKPlayerConnectionState) {
        DispatchQueue.main.async {
            guard match === self.match else { return }
            if state == .connected { return self.tell("up", [player.gamePlayerID, player.displayName]) }
            guard state == .disconnected else { return }
            self.tell("down", [player.gamePlayerID])
            guard self.hosting else { return }
            // an empty match is over, so the host starts a new search with the same code
            if match.players.isEmpty { self.search(group: self.group) } else { self.fill() }
        }
    }

    func match(_ match: GKMatch, didFailWithError error: Error?) {
        DispatchQueue.main.async {
            guard match === self.match else { return }
            if self.hosting { self.search(group: self.group) } else { self.tell("fail") }
        }
    }
    #endif
}

#if COOP
extension Game: GKMatchDelegate {}
#endif
