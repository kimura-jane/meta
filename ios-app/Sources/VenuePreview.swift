import SceneKit
import UIKit
import SwiftUI

// On-device overview: no third-party calls, account or speech capture.
struct VenuePreview: View {
    private let scene = Self.model()
    private var camera: SCNNode? { scene.rootNode.childNode(withName: "entrance", recursively: false) }

    var body: some View {
        VStack(spacing: 12) {
            SceneView(scene: scene, pointOfView: camera, options: [.allowsCameraControl, .autoenablesDefaultLighting])
                .accessibilityLabel("会場の3D見取り図")
                .accessibilityHint("中央奥にステージ、手前に客席があります。")
            Text("手前が客席、奥がステージ。ドラッグで角度を変えられます。")
                .font(.footnote)
                .padding([.horizontal, .bottom])
        }
        .navigationTitle("会場の見取り図")
        .navigationBarTitleDisplayMode(.inline)
    }

    private static func model() -> SCNScene {
        let scene = SCNScene()
        scene.background.contents = UIColor(red: 0.11, green: 0.10, blue: 0.15, alpha: 1)
        let camera = SCNNode()
        camera.camera = SCNCamera()
        camera.position = SCNVector3(20, 18, 24)
        camera.look(at: SCNVector3(0, 0, -2))
        camera.name = "entrance"
        scene.rootNode.addChildNode(camera)

        func box(_ width: CGFloat, _ height: CGFloat, _ depth: CGFloat,
                 color: UIColor, at position: SCNVector3) {
            let geometry = SCNBox(width: width, height: height, length: depth, chamferRadius: 0.05)
            geometry.firstMaterial?.diffuse.contents = color
            let node = SCNNode(geometry: geometry)
            node.position = position
            scene.rootNode.addChildNode(node)
        }

        box(28, 0.2, 26, color: .darkGray, at: SCNVector3(0, -0.1, 0))
        // Retain the existing stage's dimensions and center from js/venue.js.
        box(16, 1.2, 6, color: .systemIndigo, at: SCNVector3(0, 0.6, -6))
        box(14.4, 6.4, 0.3, color: .systemPurple, at: SCNVector3(0, 4.4, -8.8))
        box(16, 0.1, 0.2, color: .systemPink, at: SCNVector3(0, 1.25, -3.05))
        for row in 0..<3 {
            for col in 0..<5 where col != 2 {
                box(0.95, 0.45, 0.85, color: .systemTeal,
                    at: SCNVector3(Float(col - 2) * 2.8, 0.225, Float(row) * 2.1 + 0.8))
            }
        }
        return scene
    }
}
