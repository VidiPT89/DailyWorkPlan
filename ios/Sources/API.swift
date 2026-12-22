import Foundation
import Security

/// Same codes as the website, translated in Strings.swift.
struct APIError: Error, Equatable { let code: String }

struct Empty: Codable, Sendable {}

struct API: Sendable {
    let base: URL
    var token: String?

    static let baseURL: URL? = {
        let override = ProcessInfo.processInfo.environment["API_BASE_URL"]
        let value = override ?? Bundle.main.object(forInfoDictionaryKey: "APIBaseURL") as? String ?? ""
        return value.isEmpty ? nil : URL(string: value)
    }()

    static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .custom { decoder in
            let text = try decoder.singleValueContainer().decode(String.self)
            return try Date(text, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true))
        }
        return d
    }()
    static let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        return e
    }()

    /// The body is JSON, unless another content type is given.
    func send(_ path: String, _ method: String = "GET", _ body: Data? = nil, type: String = "application/json") async throws -> Data {
        guard let url = URL(string: "api/" + path, relativeTo: base.appending(path: "/")) else { throw APIError(code: "invalid") }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: type == "application/json" ? 20 : 90)
        request.httpMethod = method
        request.httpShouldHandleCookies = false
        request.setValue("ios", forHTTPHeaderField: "x-client")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "authorization") }
        if let body {
            request.setValue(type, forHTTPHeaderField: "content-type")
            request.httpBody = body
        }
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(for: request)
        } catch let error as URLError where error.code == .cancelled {
            throw CancellationError()
        } catch {
            throw APIError(code: "network")
        }
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            throw APIError(code: (try? JSONDecoder().decode([String: String].self, from: data))?["error"] ?? "server")
        }
        return data
    }
}

enum Keychain {
    private static var query: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: "dev.ividi.dailyworkplan", kSecAttrAccount: "session"]
    }
    static func read() -> String? {
        var q = query
        q[kSecReturnData] = true
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
    static func write(_ token: String?) {
        SecItemDelete(query as CFDictionary)
        guard let token else { return }
        var q = query
        q[kSecValueData] = Data(token.utf8)
        q[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(q as CFDictionary, nil)
    }
}
