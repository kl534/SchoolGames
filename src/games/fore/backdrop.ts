/**
 * The frozen backdrop behind the swing arrow. While the arrow sweeps the camera and the world hold
 * still, so one full frame (with the arrow hidden) is copied into a texture and every frame after it
 * only draws that picture and the arrow: two cheap draws instead of the whole course, so the arrow
 * sweeps smoothly even where a full frame is slow (a Chromebook).
 */
import {
  FramebufferTexture,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  type Object3D,
  type Camera,
  type WebGLRenderer,
} from 'three';

export interface Backdrop {
  /** Whether a picture is held and still matches the drawing buffer's size. */
  readonly ready: boolean;
  /** Copies what was just drawn to the screen (call right after a full render). */
  capture(): void;
  /** Draws the held picture, then `overlay` on top with `camera` (no clear in between). */
  draw(overlay: Object3D, camera: Camera): void;
  /** Forgets the picture (the next frame draws the course again). */
  drop(): void;
  /** Compiles the picture's and the overlay's shaders for the screen up front, so the first frozen frame does not stall. */
  warm(overlay: Object3D, camera: Camera): void;
  dispose(): void;
}

export function createBackdrop(renderer: WebGLRenderer): Backdrop {
  const size = new Vector2();
  let texture: FramebufferTexture | null = null;
  let held = false;

  // The copied pixels are already tone-mapped and in the screen's colour space: draw them as they are.
  const material = new ShaderMaterial({
    uniforms: { map: { value: null } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(map, vUv);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  material.toneMapped = false;
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const sizeMatches = () => {
    renderer.getDrawingBufferSize(size);
    return texture !== null && texture.image.width === size.x && texture.image.height === size.y;
  };

  return {
    get ready() {
      return held && sizeMatches();
    },
    capture() {
      if (!sizeMatches()) {
        texture?.dispose();
        texture = new FramebufferTexture(size.x, size.y);
        // A copy may not hold more channels than the screen has: no alpha canvas, no alpha copy.
        if (!renderer.getContext().getContextAttributes()?.alpha) texture.format = RGBFormat;
        material.uniforms.map.value = texture;
      }
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(texture!);
      held = true;
    },
    draw(overlay, camera) {
      renderer.setRenderTarget(null);
      renderer.render(scene, flat);
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(overlay, camera);
      renderer.autoClear = autoClear;
    },
    drop() {
      held = false;
    },
    warm(overlay, camera) {
      renderer.setRenderTarget(null);
      renderer.compile(scene, flat);
      const visible = overlay.visible;
      overlay.visible = true;
      renderer.compile(overlay, camera);
      overlay.visible = visible;
    },
    dispose() {
      texture?.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
