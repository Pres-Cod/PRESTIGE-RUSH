// Turns a folder of photos of one object into a 3D model with Apple's Object Capture.
// Use: photo-to-3d <photo folder> <output folder> [most triangles, default 8000]
import Foundation
import RealityKit

let args = CommandLine.arguments
guard args.count >= 3 else { print("Use: photo-to-3d <photo folder> <output folder> [most triangles]"); exit(2) }
guard PhotogrammetrySession.isSupported else { print("This Mac cannot run Object Capture."); exit(3) }
let photos = URL(fileURLWithPath: args[1], isDirectory: true)
let output = URL(fileURLWithPath: args[2], isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)

var setup = PhotogrammetrySession.Configuration()
setup.featureSensitivity = .high
setup.customDetailSpecification.maximumPolygonCount = UInt(args.count > 3 ? args[3] : "") ?? 8000
setup.customDetailSpecification.maximumTextureDimension = .oneK
setup.customDetailSpecification.outputTextureMaps = [.diffuseColor]
let session = try PhotogrammetrySession(input: photos, configuration: setup)

Task {
    do {
        for try await event in session.outputs {
            switch event {
            case .requestProgress(_, let done): if Int(done * 100) % 25 == 0 { print("\(Int(done * 100))%") }
            case .invalidSample(let id, let why): print("Photo \(id) not used: \(why)")
            case .requestError(_, let error): print("Failed: \(error)"); exit(1)
            case .requestComplete: print("Model made")
            case .processingComplete: exit(0)
            default: break
            }
        }
    } catch { print("Failed: \(error)"); exit(1) }
}
// A folder rather than a .usdz file gives an OBJ model with its picture beside it
try session.process(requests: [.modelFile(url: output, detail: .custom)])
RunLoop.main.run()
