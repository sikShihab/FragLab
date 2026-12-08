import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

let rectAreaInitialized = false;

export function ensureRectAreaLightSupport(): void {
  if (!rectAreaInitialized) {
    RectAreaLightUniformsLib.init();
    rectAreaInitialized = true;
  }
}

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
  const isSoftware = detectSoftwareWebGL();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftware,
    alpha: false,
    powerPreference: isSoftware ? 'default' : 'high-performance',
  });
  renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || 400, container.clientHeight || 360);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = !isSoftware;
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
  const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;

  if (isWebGL2 && typeof gl.fenceSync === 'function') {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) {
      gl.flush();
      let polls = 0;
      const pollFence = () => {
        polls += 1;
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.SIGNALED || polls > 10) {
          gl.deleteSync(sync);
          callback();
          return;
        }
        requestAnimationFrame(pollFence);
      };
      requestAnimationFrame(pollFence);
      return;
    }
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(callback);
  });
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

export function createBrushedMetalTexture(
  baseHex = '#D7B98E',
  maxAnisotropy = 4
): THREE.CanvasTexture {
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
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createFlaconLabelTexture(options: {
  brandName: string;
  name: string;
  accordLabel: string;
  releaseYear: number | null;
  maxAnisotropy?: number;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Crisp matte archival paper label
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle paper grain specks
    for (let i = 0; i < 600; i += 1) {
      const x = (i * 97) % 512;
      const y = (i * 53) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(204,255,0,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Thick Neo-Brutalist outer rule + inner accent bar
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 18;
    ctx.strokeRect(18, 18, 476, 476);

    ctx.fillStyle = '#CCFF00';
    ctx.fillRect(27, 27, 458, 58);
    ctx.fillStyle = '#000000';
    ctx.fillRect(27, 85, 458, 6);

    ctx.fillStyle = '#000000';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FRAGRANCELAB ARCHIVE', 256, 64);

    // Brand House
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(options.brandName.toUpperCase().slice(0, 26), 256, 152);

    // Fragrance Name wrapped up to 2 lines
    ctx.fillStyle = '#000000';
    ctx.font = '900 42px sans-serif';
    const words = options.name.toUpperCase().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (candidate.length > 14 && current) {
        lines.push(current);
        current = w;
      } else {
        current = candidate;
      }
      if (lines.length === 2) break;
    }
    if (current && lines.length < 2) lines.push(current);

    if (lines.length === 1) {
      ctx.fillText(lines[0], 256, 256);
    } else {
      ctx.fillText(lines[0] || '', 256, 232);
      ctx.fillText(lines[1] || '', 256, 284);
    }

    // Divider
    ctx.fillStyle = '#000000';
    ctx.fillRect(72, 336, 368, 5);

    // Accord family & year footer
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(options.accordLabel.toUpperCase(), 256, 386);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(
      options.releaseYear ? `EDITION · ${options.releaseYear}` : 'SPECIMEN EDITION',
      256,
      432
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, options.maxAnisotropy ?? 4);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function getAccord3DPalette(accords: string[] = []): {
  liquidHex: string;
  orbitHex: string;
  metalHex: string;
  label: string;
} {
  const joined = accords.slice(0, 3).join(' ').toLowerCase();
  if (joined.includes('citrus') || joined.includes('yellow')) {
    return { liquidHex: '#D8A948', orbitHex: '#9E6B2B', metalHex: '#D6BE8E', label: 'Citrus Peel' };
  }
  if (joined.includes('aquatic') || joined.includes('marine') || joined.includes('ozonic')) {
    return { liquidHex: '#6F8F96', orbitHex: '#4E6B72', metalHex: '#C5C9C6', label: 'Coastal Mineral' };
  }
  if (joined.includes('floral') || joined.includes('rose')) {
    return { liquidHex: '#C2827A', orbitHex: '#965A54', metalHex: '#D8BFA8', label: 'Orris & Petal' };
  }
  if (joined.includes('green') || joined.includes('aromatic') || joined.includes('fresh')) {
    return { liquidHex: '#6E8C74', orbitHex: '#4C6854', metalHex: '#C2C4B6', label: 'Botanical Herb' };
  }
  if (joined.includes('oud') || joined.includes('leather') || joined.includes('smoky')) {
    return { liquidHex: '#7A4829', orbitHex: '#8C5A32', metalHex: '#C19E72', label: 'Resin & Agarwood' };
  }
  if (joined.includes('vanilla') || joined.includes('sweet') || joined.includes('amber')) {
    return { liquidHex: '#C47D3B', orbitHex: '#8C5A32', metalHex: '#D2B183', label: 'Warm Amber' };
  }
  return { liquidHex: '#B67742', orbitHex: '#8C5A32', metalHex: '#CEB289', label: 'Dry Timber' };
}
