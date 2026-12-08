import {
  ChevronDown,
  ChevronUp,
  Layers,
  Maximize2,
  Minimize2,
  Orbit,
  Pause,
  Play,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Fragrance } from '../../types/fragrance';
import {
  afterDraw,
  createBrushedMetalTexture,
  createContactShadowTexture,
  createFlaconLabelTexture,
  createStudioEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3D,
  ensureRectAreaLightSupport,
  getAccord3DPalette,
  isWebGLAvailable,
} from './threeUtils';

type CameraPreset = 'studio' | 'front' | 'top';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  studio: { pos: [3.15, 2.2, 4.25], target: [0, 1.32, 0], label: 'Studio' },
  front: { pos: [0, 1.48, 4.75], target: [0, 1.28, 0], label: 'Front' },
  top: { pos: [0.05, 4.95, 1.65], target: [0, 1.22, 0], label: 'Top' },
};

// Module-scope scratch vectors to eliminate per-frame heap allocations
const _dummyObj = new THREE.Object3D();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

interface FragranceSpecimen3DProps {
  fragrance: Fragrance;
  highlightedTier?: 'top' | 'heart' | 'base' | null;
}

export function FragranceSpecimen3D({
  fragrance,
  highlightedTier = null,
}: FragranceSpecimen3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const [autoRotate, setAutoRotate] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('studio');
  const [expanded, setExpanded] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const highlightedTierRef = useRef(highlightedTier);
  const autoRotateRef = useRef(autoRotate);
  const explodedRef = useRef(exploded);
  const presetTransitionRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    pos: CAMERA_PRESETS.studio.pos,
    target: CAMERA_PRESETS.studio.target,
  });

  const requestRenderRef = useRef<(() => void) | null>(null);
  const tierMatsRef = useRef<Record<'top' | 'heart' | 'base', THREE.MeshStandardMaterial | null>>({
    top: null,
    heart: null,
    base: null,
  });

  useEffect(() => {
    highlightedTierRef.current = highlightedTier;
    (['top', 'heart', 'base'] as const).forEach((tier) => {
      const mat = tierMatsRef.current[tier];
      if (!mat) return;
      const active = highlightedTier === tier;
      mat.emissiveIntensity = active ? 0.65 : 0.14;
      mat.opacity = highlightedTier && !active ? 0.28 : 0.92;
    });
    requestRenderRef.current?.();
  }, [highlightedTier]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (autoRotate) {
      requestRenderRef.current?.();
    }
  }, [autoRotate]);

  useEffect(() => {
    explodedRef.current = exploded;
    requestRenderRef.current?.();
  }, [exploded]);

  const applyCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    presetTransitionRef.current = {
      active: true,
      pos: CAMERA_PRESETS[preset].pos,
      target: CAMERA_PRESETS[preset].target,
    };
    requestRenderRef.current?.();
  };

  useEffect(() => {
    if (!expanded) {
      setControlsCollapsed(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((c) => !c);
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [expanded]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || webglFailed) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftware = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(container);
    } catch {
      setWebglFailed(true);
      return;
    }

    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#121212');
    scene.fog = new THREE.FogExp2('#121212', 0.055);

    const w = container.clientWidth || 400;
    const h = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 45);
    camera.position.set(...CAMERA_PRESETS.studio.pos);

    const { pmrem, envTarget } = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.92;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 7.2;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...CAMERA_PRESETS.studio.target);

    // Key, Rim, Hemisphere + RectArea Softbox (hardware GPU only)
    const keyLight = new THREE.DirectionalLight('#FFF5E8', 2.05);
    keyLight.position.set(4.2, 6.2, 4.4);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 3.4;
      keyLight.shadow.camera.bottom = -2.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#E6EDF5', 0.95);
    rimLight.position.set(-4.2, 3.2, -3.5);
    scene.add(rimLight);

    scene.add(new THREE.HemisphereLight('#DCE8F5', '#1F1B16', 0.58));

    if (!isSoftware) {
      ensureRectAreaLightSupport();
      const softbox = new THREE.RectAreaLight('#FFFFFF', 2.4, 2.2, 3.2);
      softbox.position.set(-2.6, 2.4, 2.8);
      softbox.lookAt(0, 1.25, 0);
      scene.add(softbox);
    }

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const palette = getAccord3DPalette(fragrance.mainAccords);
    const metalTex = createBrushedMetalTexture(palette.metalHex, maxAnisotropy);
    const labelTex = createFlaconLabelTexture({
      brandName: fragrance.brandName,
      name: fragrance.name,
      accordLabel: palette.label,
      releaseYear: fragrance.releaseYear,
      maxAnisotropy,
    });

    // Root specimen assembly seated flush at y = 0
    const root = new THREE.Group();
    scene.add(root);

    // Studio ground disc + procedural radial contact shadow
    const studioFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.4, 0.04, 64),
      new THREE.MeshStandardMaterial({
        color: '#18181B',
        roughness: 0.72,
        metalness: 0.1,
      })
    );
    studioFloor.position.y = -0.02;
    studioFloor.receiveShadow = !isSoftware;
    root.add(studioFloor);

    const shadowTex = createContactShadowTexture();
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.002;
    root.add(shadowDisc);

    // Machined metallic plinth seated at y = 0 (height 0.18 -> center y = 0.09)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.22, 0.18, 48),
      new THREE.MeshStandardMaterial({
        color: palette.metalHex,
        map: metalTex,
        metalness: 0.84,
        roughness: 0.28,
      })
    );
    plinth.position.y = 0.09;
    plinth.castShadow = !isSoftware;
    plinth.receiveShadow = !isSoftware;
    root.add(plinth);

    const baseHeight = 0.18;
    const isNiche = fragrance.classification?.tier === 'niche';
    const radialSegments = isNiche ? 8 : 44;

    // 1. Sculpted LatheGeometry outer glass vessel (starts at y = baseHeight)
    const bottleProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.62, 0.06),
      new THREE.Vector2(0.64, 1.28),
      new THREE.Vector2(0.58, 1.46),
      new THREE.Vector2(0.28, 1.6),
      new THREE.Vector2(0.26, 1.84),
      new THREE.Vector2(0.0, 1.84),
    ];

    const glassMaterial = isSoftware
      ? new THREE.MeshStandardMaterial({
          color: '#F8FAFC',
          transparent: true,
          opacity: 0.34,
          roughness: 0.1,
          metalness: 0.06,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#FFFFFF',
          transmission: 0.9,
          transparent: true,
          opacity: 1,
          roughness: 0.06,
          ior: 1.52,
          thickness: 0.72,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        });

    const bottleGlass = new THREE.Mesh(
      new THREE.LatheGeometry(bottleProfile, radialSegments),
      glassMaterial
    );
    bottleGlass.position.y = baseHeight;
    bottleGlass.castShadow = !isSoftware;
    root.add(bottleGlass);

    // 2. Interior fragrance elixir volume (LatheGeometry inside thick glass punt)
    const elixirProfile = [
      new THREE.Vector2(0.0, 0.16),
      new THREE.Vector2(0.5, 0.16),
      new THREE.Vector2(0.52, 1.22),
      new THREE.Vector2(0.46, 1.32),
      new THREE.Vector2(0.0, 1.32),
    ];

    const elixirMaterial = isSoftware
      ? new THREE.MeshStandardMaterial({
          color: palette.liquidHex,
          transparent: true,
          opacity: 0.88,
          roughness: 0.14,
        })
      : new THREE.MeshPhysicalMaterial({
          color: palette.liquidHex,
          attenuationColor: new THREE.Color(palette.liquidHex),
          attenuationDistance: 0.95,
          transmission: 0.62,
          transparent: true,
          opacity: 0.95,
          roughness: 0.08,
        });

    const elixirMesh = new THREE.Mesh(
      new THREE.LatheGeometry(elixirProfile, radialSegments),
      elixirMaterial
    );
    elixirMesh.position.y = baseHeight;
    root.add(elixirMesh);

    // 3. Curved internal atomizer dip-tube (TubeGeometry)
    const dipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, baseHeight + 1.82, 0),
      new THREE.Vector3(0.02, baseHeight + 1.18, 0.01),
      new THREE.Vector3(0.14, baseHeight + 0.56, 0.04),
      new THREE.Vector3(0.32, baseHeight + 0.2, 0.06),
    ]);
    const dipTube = new THREE.Mesh(
      new THREE.TubeGeometry(dipCurve, 20, 0.016, 8, false),
      new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        transparent: true,
        opacity: 0.72,
        roughness: 0.2,
      })
    );
    root.add(dipTube);

    // 4. Stepped crimped collar & atomizer nozzle
    const collarMat = new THREE.MeshStandardMaterial({
      color: palette.metalHex,
      map: metalTex,
      metalness: 0.88,
      roughness: 0.24,
    });
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.24, 32),
      collarMat
    );
    collar.position.y = baseHeight + 1.92;
    root.add(collar);

    const nozzleBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.18, 24),
      collarMat
    );
    nozzleBody.position.y = baseHeight + 2.13;
    root.add(nozzleBody);

    const mistAperture = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.5, metalness: 0.3 })
    );
    mistAperture.rotation.x = Math.PI / 2;
    mistAperture.position.set(0, baseHeight + 2.15, 0.135);
    root.add(mistAperture);

    // 5. Removable weighted cap in dedicated group for damped Explode animation
    const capGroup = new THREE.Group();
    root.add(capGroup);

    const capProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.29, 0.0),
      new THREE.Vector2(0.31, 0.08),
      new THREE.Vector2(0.32, 0.42),
      new THREE.Vector2(0.28, 0.48),
      new THREE.Vector2(0.0, 0.48),
    ];
    const capMesh = new THREE.Mesh(
      new THREE.LatheGeometry(capProfile, 32),
      new THREE.MeshStandardMaterial({
        color: '#18181B',
        metalness: 0.26,
        roughness: 0.32,
      })
    );
    capMesh.position.y = baseHeight + 1.98;
    capMesh.castShadow = !isSoftware;
    capGroup.add(capMesh);

    const capInlay = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.03, 28),
      collarMat
    );
    capInlay.position.y = baseHeight + 2.465;
    capGroup.add(capInlay);

    // 6. Beveled front label plaque (ExtrudeGeometry) + high-DPI CanvasTexture label face
    const labelShape = new THREE.Shape();
    const lw = 0.34;
    const lh = 0.36;
    labelShape.moveTo(-lw, -lh);
    labelShape.lineTo(lw, -lh);
    labelShape.lineTo(lw, lh);
    labelShape.lineTo(-lw, lh);
    labelShape.closePath();

    const plaque = new THREE.Mesh(
      new THREE.ExtrudeGeometry(labelShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      }),
      collarMat
    );
    plaque.position.set(0, baseHeight + 0.78, 0.625);
    root.add(plaque);

    const labelFace = new THREE.Mesh(
      new THREE.PlaneGeometry(lw * 1.94, lh * 1.94),
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.45,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    labelFace.position.set(0, baseHeight + 0.78, 0.659);
    root.add(labelFace);

    // 7. Top / Heart / Base Olfactory Pyramid Orbit Rings & Instanced Nodes
    const tiers: Array<{
      key: 'top' | 'heart' | 'base';
      y: number;
      radius: number;
      tiltX: number;
      tiltZ: number;
      color: string;
      count: number;
    }> = [
      {
        key: 'top',
        y: baseHeight + 1.95,
        radius: 1.08,
        tiltX: 0.26,
        tiltZ: 0.16,
        color: '#CCFF00',
        count: Math.max(2, Math.min(8, fragrance.topNotes.length || 3)),
      },
      {
        key: 'heart',
        y: baseHeight + 1.15,
        radius: 1.38,
        tiltX: -0.22,
        tiltZ: -0.18,
        color: palette.orbitHex,
        count: Math.max(2, Math.min(8, fragrance.middleNotes.length || 4)),
      },
      {
        key: 'base',
        y: baseHeight + 0.42,
        radius: 1.56,
        tiltX: 0.18,
        tiltZ: -0.12,
        color: '#9A6338',
        count: Math.max(2, Math.min(8, fragrance.baseNotes.length || 4)),
      },
    ];

    const ringGroups: { group: THREE.Group; speed: number }[] = [];
    const satGeo = new THREE.SphereGeometry(0.055, 14, 14);

    tiers.forEach((tier, idx) => {
      const group = new THREE.Group();
      group.position.y = tier.y;
      group.rotation.set(tier.tiltX, 0, tier.tiltZ);
      root.add(group);

      const mat = new THREE.MeshStandardMaterial({
        color: tier.color,
        emissive: new THREE.Color(tier.color),
        emissiveIntensity: highlightedTierRef.current === tier.key ? 0.65 : 0.14,
        metalness: 0.58,
        roughness: 0.28,
        transparent: true,
        opacity: 0.92,
      });
      tierMatsRef.current[tier.key] = mat;

      const torus = new THREE.Mesh(new THREE.TorusGeometry(tier.radius, 0.014, 12, 84), mat);
      torus.rotation.x = Math.PI / 2;
      group.add(torus);

      const nodes = new THREE.InstancedMesh(satGeo, mat, tier.count);
      for (let i = 0; i < tier.count; i += 1) {
        const angle = (i / tier.count) * Math.PI * 2;
        _dummyObj.position.set(Math.cos(angle) * tier.radius, 0, Math.sin(angle) * tier.radius);
        _dummyObj.updateMatrix();
        nodes.setMatrixAt(i, _dummyObj.matrix);
      }
      nodes.instanceMatrix.needsUpdate = true;
      nodes.computeBoundingSphere();
      group.add(nodes);

      ringGroups.push({
        group,
        speed: (idx % 2 === 0 ? 1 : -1) * (0.28 + idx * 0.08),
      });
    });

    if (!isSoftware) {
      renderer.compile(scene, camera);
    }

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();
    let drawn = false;
    let settleFrames = 0;
    let disposed = false;

    const onControlStart = () => {
      presetTransitionRef.current.active = false;
      requestRenderRef.current?.();
    };
    const onControlChange = () => requestRender(28);
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const renderFrame = () => {
      if (disposed) return;
      rafId = 0;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (autoRotateRef.current && !prefersReduced) {
        t += dt * 0.72;
        ringGroups.forEach((rg) => {
          rg.group.rotation.y = t * rg.speed;
        });
        root.rotation.y = THREE.MathUtils.damp(root.rotation.y, Math.sin(t * 0.45) * 0.28, 3.5, dt);
      }

      // Exponentially damped cap explode offset
      const targetCapY = explodedRef.current ? 0.68 : 0;
      const capDelta = Math.abs(capGroup.position.y - targetCapY);
      if (capDelta > 0.001) {
        capGroup.position.y = THREE.MathUtils.damp(capGroup.position.y, targetCapY, 8, dt);
        settleFrames = Math.max(settleFrames, 4);
      }

      // Damped camera preset glide
      if (presetTransitionRef.current.active) {
        _targetCamPos.set(...presetTransitionRef.current.pos);
        _targetLook.set(...presetTransitionRef.current.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
        if (camera.position.distanceTo(_targetCamPos) < 0.025) {
          presetTransitionRef.current.active = false;
        } else {
          settleFrames = Math.max(settleFrames, 4);
        }
      }

      const moved = controls.update();
      renderer.render(scene, camera);

      if (!drawn) {
        drawn = true;
        afterDraw(renderer, () => {
          if (!disposed) setReady(true);
        });
      }

      if (autoRotateRef.current && !prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      } else if (moved || settleFrames > 0 || presetTransitionRef.current.active) {
        settleFrames = Math.max(0, settleFrames - 1);
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const requestRender = (frames = 24) => {
      if (disposed) return;
      settleFrames = Math.max(settleFrames, frames);
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    requestRenderRef.current = () => requestRender(28);

    const handleResize = () => {
      if (!container || disposed) return;
      const nw = container.clientWidth || 400;
      const nh = container.clientHeight || 360;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender(6);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    // Initial draw
    requestRender(8);

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      tierMatsRef.current = { top: null, heart: null, base: null };
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      satGeo.dispose();
      disposeObject3D(scene);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [fragrance.id, fragrance.brandName, fragrance.name, fragrance.releaseYear, fragrance.mainAccords.join('|'), webglFailed]);

  if (webglFailed) {
    return (
      <div className="flex h-[360px] flex-col items-center justify-center rounded-[8px] border-4 border-black bg-[#121212] p-6 text-center text-white shadow-[4px_4px_0_0_#000]">
        <Orbit className="h-7 w-7 text-[#CCFF00]" aria-hidden="true" />
        <p className="mt-2 font-display text-lg uppercase text-white">{fragrance.name}</p>
        <p className="mt-1 text-xs text-zinc-300">
          Interactive 3D specimen unavailable without WebGL.
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-[70] h-screen w-screen overflow-hidden bg-[#121212]'
          : 'relative h-[360px] w-full overflow-hidden rounded-[8px] border-4 border-black bg-[#121212] shadow-[4px_4px_0_0_#000]'
      }
    >
      <div
        ref={mountRef}
        className={`h-full w-full cursor-grab active:cursor-grabbing transition-opacity duration-200 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
        aria-label={`Interactive 3D flacon and olfactory pyramid for ${fragrance.name}`}
      />

      {expanded && (
        <div className="pointer-events-none absolute left-5 top-5 z-10 rounded-[8px] border-4 border-black bg-white px-4 py-2.5 text-black shadow-[4px_4px_0_0_#000]">
          <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#475569]">
            {fragrance.brandName} · 3D Specimen Studio
          </p>
          <p className="font-display text-xl uppercase leading-tight text-black">
            {fragrance.name}
          </p>
        </div>
      )}

      {!expanded ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {(['studio', 'front', 'top'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyCameraPreset(preset)}
                className={`rounded-[4px] border-2 border-black px-2 py-1 font-mono-tabular text-[10px] font-bold uppercase shadow-[2px_2px_0_0_#000] transition-colors ${
                  cameraPreset === preset
                    ? 'bg-[#CCFF00] text-black'
                    : 'bg-white text-black hover:bg-[#CCFF00]'
                }`}
              >
                {CAMERA_PRESETS[preset].label}
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              aria-pressed={exploded}
              className={`inline-flex items-center gap-1 rounded-[4px] border-2 border-black px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase shadow-[2px_2px_0_0_#000] transition-colors ${
                exploded ? 'bg-[#CCFF00] text-black' : 'bg-white text-black hover:bg-[#CCFF00]'
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>{exploded ? 'Assemble' : 'Explode'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              aria-pressed={autoRotate}
              className={`inline-flex items-center gap-1 rounded-[4px] border-2 border-black px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase shadow-[2px_2px_0_0_#000] transition-colors ${
                autoRotate ? 'bg-[#CCFF00] text-black' : 'bg-white text-black hover:bg-[#CCFF00]'
              }`}
            >
              {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{autoRotate ? 'Pause' : 'Rotate'}</span>
            </button>

            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Expand 3D specimen studio"
              className="inline-flex items-center gap-1 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase text-black shadow-[2px_2px_0_0_#000]"
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span>Studio</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
          {controlsCollapsed ? (
            <button
              type="button"
              onClick={() => setControlsCollapsed(false)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-[8px] border-4 border-black bg-[#CCFF00] px-4 py-2 font-mono-tabular text-xs font-bold uppercase text-black shadow-[4px_4px_0_0_#000]"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              <span>Show Controls (H)</span>
            </button>
          ) : (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-[8px] border-4 border-black bg-white px-3.5 py-2.5 text-black shadow-[6px_6px_0_0_#000]">
              {(['studio', 'front', 'top'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyCameraPreset(preset)}
                  className={`rounded-[4px] border-2 border-black px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase ${
                    cameraPreset === preset
                      ? 'bg-[#CCFF00] text-black'
                      : 'bg-white text-black hover:bg-[#CCFF00]'
                  }`}
                >
                  {CAMERA_PRESETS[preset].label}
                </button>
              ))}

              <span className="mx-1 h-5 w-[2px] bg-black" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setExploded((v) => !v)}
                aria-pressed={exploded}
                className={`inline-flex items-center gap-1 rounded-[4px] border-2 border-black px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase ${
                  exploded ? 'bg-[#CCFF00] text-black' : 'bg-white text-black hover:bg-[#CCFF00]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{exploded ? 'Assemble' : 'Explode'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                aria-pressed={autoRotate}
                className={`inline-flex items-center gap-1 rounded-[4px] border-2 border-black px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase ${
                  autoRotate ? 'bg-[#CCFF00] text-black' : 'bg-white text-black hover:bg-[#CCFF00]'
                }`}
              >
                {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{autoRotate ? 'Pause' : 'Rotate'}</span>
              </button>

              <span className="mx-1 h-5 w-[2px] bg-black" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setControlsCollapsed(true)}
                className="inline-flex items-center gap-1 rounded-[4px] border-2 border-black bg-[#F4F4F5] px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase text-black hover:bg-[#CCFF00]"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hide</span>
              </button>

              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="inline-flex items-center gap-1 rounded-[4px] border-2 border-black bg-black px-3 py-1 font-mono-tabular text-[11px] font-bold uppercase text-[#CCFF00]"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exit</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
