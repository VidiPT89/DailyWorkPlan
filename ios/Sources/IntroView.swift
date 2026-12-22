import SwiftUI

enum Credits {
    static let text = "Developed by David Arsénio Martins"
    static let links = [URL(string: "https://ividi.dev/")!, URL(string: "https://github.com/VidiPT89/")!]
}

/// A short presentation when the app opens. A tap skips it.
struct IntroView: View {
    @Environment(Store.self) private var store
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var drawn = false
    let onEnd: () -> Void

    var body: some View {
        VStack(spacing: 14) {
            Spacer()
            Image(.logo).resizable().frame(width: 110, height: 110)
                .scaleEffect(drawn ? 1 : 0.7).opacity(drawn ? 1 : 0).animation(still ? nil : .spring(duration: 0.55), value: drawn)
                .accessibilityHidden(true)
            VStack(spacing: 6) {
                Text("DailyWorkPlan").font(.largeTitle.bold())
                Text(store.t(.tagline)).foregroundStyle(.secondary)
            }
            .rise(drawn, delay: 0.25)
            Spacer()
            VStack(spacing: 8) {
                Text(Credits.text).fontWeight(.semibold)
                ForEach(Credits.links, id: \.self) { Link($0.absoluteString, destination: $0) }
            }
            .font(.footnote).rise(drawn, delay: 0.45)
        }
        .multilineTextAlignment(.center).padding(24).frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemGroupedBackground).ignoresSafeArea())
        .contentShape(.rect).onTapGesture(perform: onEnd).accessibilityAction(named: store.t(.close), onEnd)
        .onAppear { if still { drawn = true } else { withAnimation(.spring(duration: 0.55)) { drawn = true } } }
        .task {
            // The tests ask for longer, because they are slower to look.
            let seconds = UserDefaults.standard.double(forKey: "introSeconds")
            try? await Task.sleep(for: .seconds(seconds > 0 ? seconds : 1.8))
            if !Task.isCancelled { onEnd() }
        }
    }
}

private extension View {
    func rise(_ shown: Bool, delay: Double) -> some View {
        opacity(shown ? 1 : 0).offset(y: shown ? 0 : 14).animation(.spring(duration: 0.55).delay(delay), value: shown)
    }
}
