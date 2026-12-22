import CoreImage.CIFilterBuiltins
import ImageIO
import PhotosUI
import SwiftUI

extension Color {
    init(hex: UInt32) { self.init(red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255) }
}

/// What clients see: link, colour, photos and text.
struct PageView: View {
    @Environment(Store.self) private var store
    @State private var about = ""
    @State private var base = ""
    @State private var action = Action()
    @State private var picked: [PhotosPickerItem] = []
    @State private var target: Picture.Kind = .cover
    @State private var picking = false
    @State private var uploading: Picture.Kind?

    private var gallery: [Picture] { store.pictures.filter { $0.kind == .gallery } }

    var body: some View {
        Form {
            Section { ErrorRow(code: action.error) } footer: { Text(store.t(.pageText)) }
            if let url = store.publicURL {
                Section {
                    Text(url.absoluteString).textSelection(.enabled)
                    ShareLink(store.t(.share), item: url)
                    Link(destination: url) { Label(store.t(.open), systemImage: "safari") }
                } header: { Text(store.t(.yourLink)) } footer: {
                    if let b = store.business, b.phone.isEmpty, b.contactEmail.isEmpty { Text(store.t(.noContact)).foregroundStyle(.orange) }
                }
                if let code = qrCode(url.absoluteString) {
                    Section {
                        Image(uiImage: code).interpolation(.none).resizable().scaledToFit().frame(height: 160).padding(8).background(.white).clipShape(.rect(cornerRadius: 10))
                            .frame(maxWidth: .infinity).accessibilityLabel(store.t(.qr))
                        ShareLink(store.t(.shareQR), item: Image(uiImage: code), preview: SharePreview(store.t(.qr), image: Image(uiImage: code)))
                    } header: { Text(store.t(.qr)) } footer: { Text(store.t(.qrText)) }
                }
            }
            Section(store.t(.colour)) {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 56))], spacing: 10) {
                    ForEach(Rules.colours, id: \.id) { c in
                        let on = store.business?.accent == c.id
                        Button { action.run { try await store.save(.init(accent: c.id)) } } label: {
                            Circle().fill(Color(hex: c.hex)).frame(width: 40, height: 40)
                                .overlay { if on { Image(systemName: "checkmark").font(.headline).foregroundStyle(.white) } }
                                .frame(minWidth: 44, minHeight: 44)
                        }
                        .buttonStyle(.plain).accessibilityLabel(store.t(Copy.Key(rawValue: "c_" + c.id)!)).accessibilityAddTraits(on ? .isSelected : [])
                    }
                }
                .padding(.vertical, 4)
            }
            single(.cover, title: .cover, height: 150)
            single(.logo, title: .logo, height: 96)
            Section {
                if !gallery.isEmpty {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 92), spacing: 8)], spacing: 8) {
                        ForEach(Array(gallery.enumerated()), id: \.element.id) { i, p in
                            Menu {
                                if i > 0 {
                                    Button(store.t(.moveFirst), systemImage: "arrow.up.to.line") {
                                        action.run { try await store.order([p.id] + gallery.map(\.id).filter { $0 != p.id }) }
                                    }
                                }
                                Button(store.t(.remove), systemImage: "trash", role: .destructive) { action.run { try await store.removePicture(p.id) } }
                            } label: {
                                Color.clear.aspectRatio(1, contentMode: .fit).overlay { StoredPicture(id: p.id) }.clipShape(.rect(cornerRadius: 8)).contentShape(.rect)
                            }
                            .accessibilityLabel("\(store.t(.photo)) \(i + 1)")
                        }
                    }
                    .padding(.vertical, 4)
                }
                pickButton(.gallery, .addPhotos)
            } header: { Text(store.t(.gallery)) } footer: { Text(store.t(.galleryHint)) }
            Section(store.t(.about)) {
                TextField(store.t(.aboutHint), text: $about, axis: .vertical).lineLimit(3...10)
                Button(store.t(.save)) { let text = about; action.run { try await store.save(.init(about: text)) } }
                    .disabled(about == store.business?.about || about.count > 1000 || action.busy)
            }
        }
        .navigationTitle(store.t(.page))
        .photosPicker(isPresented: $picking, selection: $picked, maxSelectionCount: target == .gallery ? 10 : 1, selectionBehavior: .ordered, matching: .images)
        .onChange(of: picked) { _, items in
            guard !items.isEmpty else { return }
            picked = []
            upload(items, as: target)
        }
        .onChange(of: store.business?.about ?? "", initial: true) { _, new in
            if about == base { about = new }
            base = new
        }
    }

    private func single(_ kind: Picture.Kind, title: Copy.Key, height: CGFloat) -> some View {
        let picture = store.pictures.first { $0.kind == kind }
        return Section(store.t(title)) {
            if let picture {
                Color.clear.frame(height: height).overlay { StoredPicture(id: picture.id, fill: kind == .cover) }.clipped()
                    .listRowInsets(kind == .cover ? EdgeInsets() : nil).accessibilityElement().accessibilityLabel(store.t(title)).accessibilityAddTraits(.isImage)
            }
            pickButton(kind, picture == nil ? .choosePhoto : .replacePhoto)
            if let picture { Button(store.t(.remove), role: .destructive) { action.run { try await store.removePicture(picture.id) } }.disabled(action.busy) }
        }
    }
    private func pickButton(_ kind: Picture.Kind, _ label: Copy.Key) -> some View {
        Button { target = kind; picking = true } label: {
            HStack {
                Label(store.t(uploading == kind ? .uploading : label), systemImage: "photo")
                if uploading == kind { Spacer(); ProgressView() }
            }
        }
        .disabled(action.busy)
    }

    private func upload(_ items: [PhotosPickerItem], as kind: Picture.Kind) {
        action.run {
            uploading = kind
            defer { uploading = nil }
            for item in items {
                guard let data = try? await item.loadTransferable(type: Data.self), let ready = await preparePicture(data, png: kind == .logo) else { throw APIError(code: "image_invalid") }
                try await store.upload(ready, type: kind == .logo ? "image/png" : "image/jpeg", as: kind)
            }
        }
    }
}

func qrCode(_ text: String) -> UIImage? {
    let filter = CIFilter.qrCodeGenerator()
    filter.message = Data(text.utf8)
    guard let output = filter.outputImage else { return nil }
    // Readers need a white margin around the code.
    let framed = output.composited(over: CIImage(color: .white).cropped(to: output.extent.insetBy(dx: -3, dy: -3))).transformed(by: .init(scaleX: 24, y: 24))
    return CIContext().createCGImage(framed, from: framed.extent).map { UIImage(cgImage: $0) }
}

/// Makes the photo smaller before sending it, turns HEIC into JPEG and leaves out its metadata.
func preparePicture(_ data: Data, png: Bool) async -> Data? {
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: png ? 1024 : 2400]
    guard let source = CGImageSourceCreateWithData(data as CFData, nil), let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
    return png ? UIImage(cgImage: image).pngData() : UIImage(cgImage: image).jpegData(compressionQuality: 0.9)
}

private struct StoredPicture: View {
    @Environment(Store.self) private var store
    let id: String
    var fill = true
    @State private var image: UIImage?
    var body: some View {
        ZStack {
            if let image { Image(uiImage: image).resizable().aspectRatio(contentMode: fill ? .fill : .fit) } else { Color(.systemGray5) }
        }
        .task(id: id) { if let data = await store.pictureData(id) { image = UIImage(data: data) } }
    }
}
