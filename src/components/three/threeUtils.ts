import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      return /swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer);
    }
    return false;
  } catch {
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      typeof window !== 'undefined' &&
        window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function createStudioRenderer(container: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || 400, container.clientHeight || 400);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !detectSoftwareWebGL();
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

export function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  pmrem: THREE.PMREMGenerator;
  envTarget: THREE.WebGLRenderTarget;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  return { pmrem, envTarget };
}

export function afterDraw(renderer: THREE.WebGLRenderer, callback: () => void): void {
  const gl = renderer.getContext();
  const wait = () => {
    const err = gl.getError();
    if (err !== gl.NO_ERROR) {
      requestAnimationFrame(wait);
      return;
    }
    callback();
  };
  requestAnimationFrame(wait);
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = (mat as unknown as Record<string, unknown>)[key];
          if (val instanceof THREE.Texture) {
            val.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export function createBrushedMetalTexture(baseHex = '#D7B98E'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const alpha = 0.03 + ((y * 17) % 10) * 0.008;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(20,16,12,${alpha * 0.7})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    grad.addColorStop(0, 'rgba(12, 14, 18, 0.36)');
    grad.addColorStop(0.5, 'rgba(12, 14, 18, 0.14)');
    grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

export function getAccord3DPalette(accords: string[] = []): {
  liquidHex: string;
  orbitHex: string;
  metalHex: string;
  label: string;
} {
  const joined = accords.slice(0, 3).join(' ').toLowerCase();
  if (joined.includes('citrus') || joined.includes('yellow')) {
    return { liquidHex: '#E8B84B', orbitHex: '#D15B1D', metalHex: '#D6BE8E', label: 'Citrus Voltaic' };
  }
  if (joined.includes('aquatic') || joined.includes('marine') || joined.includes('ozonic')) {
    return { liquidHex: '#4FA8B8', orbitHex: '#0E857A', metalHex: '#C5CFD8', label: 'Mineral Marine' };
  }
  if (joined.includes('floral') || joined.includes('rose')) {
    return { liquidHex: '#D98E88', orbitHex: '#C9695B', metalHex: '#DEC2A2', label: 'Iris & Petal' };
  }
  if (joined.includes('green') || joined.includes('aromatic') || joined.includes('fresh')) {
    return { liquidHex: '#689C83', orbitHex: '#0E857A', metalHex: '#C6CBB9', label: 'Botanical Air' };
  }
  if (joined.includes('oud') || joined.includes('leather') || joined.includes('smoky')) {
    return { liquidHex: '#8C431C', orbitHex: '#D15B1D', metalHex: '#C79F6A', label: 'Resin & Agarwood' };
  }
  if (joined.includes('vanilla') || joined.includes('sweet') || joined.includes('amber')) {
    return { liquidHex: '#D97B29', orbitHex: '#E8A24A', metalHex: '#D8B37C', label: 'Solar Amber' };
  }
  return { liquidHex: '#C96E2D', orbitHex: '#0E857A', metalHex: '#D4B68A', label: 'Dry Timber' };
}
