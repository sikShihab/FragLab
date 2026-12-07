import { Orbit, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  afterDraw,
  createBrushedMetalTexture,
  createContactShadowTexture,
  createStudioEnvironment,
  createStudioRenderer,
  disposeObject3D,
  isWebGLAvailable,
} from './threeUtils';

interface AuraPreset {
  id: string;
  label: string;
  liquidHex: string;
  ringHex: string;
  capHex: string;
}

const AURA_PRESETS: AuraPreset[] = [
  { id: 'amber', label: 'Amber', liquidHex: '#D97228', ringHex: '#D15B1D', capHex: '#23201C' },
  { id: 'citrus', label: 'Citrus', liquidHex: '#E5B23E', ringHex: '#C98A1A', capHex: '#2B261E' },
  { id: 'marine', label: 'Marine', liquidHex: '#3E9EA8', ringHex: '#0E857A', capHex: '#182428' },
  { id: 'oud', label: 'Oud', liquidHex: '#7B3918', ringHex: '#B85424', capHex: '#181512' },
];

export function HeroFlacon3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [auraId, setAuraId] = useState<string>('amber');
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const [camPreset, setCamPreset] = useState<'orbit' | 'top' | 'macro'>('orbit');

  const auraRef = useRef<AuraPreset>(AURA_PRESETS[0]);
  const pausedRef = useRef(paused);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const liquidMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const capMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const preset = AURA_PRESETS.find((a) => a.id === auraId) || AURA_PRESETS[0];
    auraRef.current = preset;
    if (liquidMatRef.current) {
      liquidMatRef.current.color.set(preset.liquidHex);
      liquidMatRef.current.attenuationColor.set(preset.liquidHex);
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.set(preset.ringHex);
    }
    if (capMatRef.current) {
      capMatRef.current.color.set(preset.capHex);
    }
  }, [auraId]);

  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    if (camPreset === 'orbit') {
      cam.position.set(3.4, 2.1, 4.6);
      ctrl.target.set(0, 0.25, 0);
    } else if (camPreset === 'top') {
      cam.position.set(0.2, 5.2, 2.2);
      ctrl.target.set(0, 0.2, 0);
    } else {
      cam.position.set(1.9, 1.3, 2.9);
      ctrl.target.set(0, 0.35, 0);
    }
    ctrl.update();
  }, [camPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || webglFailed) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

    const scene = new THREE.Scene();
    const width = container.clientWidth || 500;
    const height = container.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(3.4, 2.1, 4.6);
    cameraRef.current = camera;

    const { pmrem, envTarget } = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 1.05;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.minPolarAngle = Math.PI * 0.15;
    controls.target.set(0, 0.25, 0);
    controlsRef.current = controls;

    // Warm studio 3-point rig
    const keyLight = new THREE.DirectionalLight('#FFF3E2', 2.1);
    keyLight.position.set(4.5, 6.2, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#6DD5C7', 0.9);
    rimLight.position.set(-4.5, 2.6, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.HemisphereLight('#F7EFE0', '#332C24', 0.55);
    scene.add(fillLight);

    // Materials
    const brassTex = createBrushedMetalTexture('#D5B483');
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#DEC092',
      map: brassTex,
      metalness: 0.88,
      roughness: 0.28,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#D8DDE4',
      metalness: 0.92,
      roughness: 0.2,
    });

    const ringMat = new THREE.MeshStandardMaterial({
      color: auraRef.current.ringHex,
      metalness: 0.72,
      roughness: 0.26,
    });
    ringMatRef.current = ringMat;

    const capMat = new THREE.MeshStandardMaterial({
      color: auraRef.current.capHex,
      metalness: 0.18,
      roughness: 0.34,
    });
    capMatRef.current = capMat;

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#FAF7F2',
      transmission: 0.92,
      opacity: 1,
      transparent: true,
      roughness: 0.05,
      ior: 1.52,
      thickness: 0.75,
      specularIntensity: 1,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    });

    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: auraRef.current.liquidHex,
      attenuationColor: new THREE.Color(auraRef.current.liquidHex),
      attenuationDistance: 1.1,
      transmission: 0.68,
      transparent: true,
      opacity: 0.94,
      roughness: 0.08,
      ior: 1.38,
    });
    liquidMatRef.current = liquidMat;

    // Composite Flacon Assembly
    const root = new THREE.Group();
    scene.add(root);

    // 1. Stepped Space-Age Brass Plinth (LatheGeometry)
    const plinthPts = [
      new THREE.Vector2(0, -1.25),
      new THREE.Vector2(1.42, -1.25),
      new THREE.Vector2(1.42, -1.16),
      new THREE.Vector2(1.26, -1.12),
      new THREE.Vector2(1.26, -1.03),
      new THREE.Vector2(0.92, -0.98),
      new THREE.Vector2(0, -0.98),
    ];
    const plinthMesh = new THREE.Mesh(new THREE.LatheGeometry(plinthPts, 48), brassMat);
    plinthMesh.receiveShadow = true;
    root.add(plinthMesh);

    // 2. Dial tick ring around plinth
    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.014, 12, 64), chromeMat);
    dialRing.rotation.x = Math.PI / 2;
    dialRing.position.y = -1.15;
    root.add(dialRing);

    // 3. Outer Glass Flacon (Chamfered Architectural Octagon via ExtrudeGeometry)
    const bottleGroup = new THREE.Group();
    root.add(bottleGroup);

    const shape = new THREE.Shape();
    const w = 0.64;
    const h = 0.42;
    const c = 0.14;
    shape.moveTo(-w + c, -h);
    shape.lineTo(w - c, -h);
    shape.lineTo(w, -h + c);
    shape.lineTo(w, h - c);
    shape.lineTo(w - c, h);
    shape.lineTo(-w + c, h);
    shape.lineTo(-w, h - c);
    shape.lineTo(-w, -h + c);
    shape.closePath();

    const glassGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.38,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    glassGeo.center();
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.rotation.x = Math.PI / 2;
    glassMesh.position.y = -0.14;
    glassMesh.castShadow = true;
    bottleGroup.add(glassMesh);

    // 4. Inner Fragrance Liquid Core
    const liquidShape = new THREE.Shape();
    const lw = 0.52;
    const lh = 0.31;
    const lc = 0.1;
    liquidShape.moveTo(-lw + lc, -lh);
    liquidShape.lineTo(lw - lc, -lh);
    liquidShape.lineTo(lw, -lh + lc);
    liquidShape.lineTo(lw, lh - lc);
    liquidShape.lineTo(lw - lc, lh);
    liquidShape.lineTo(-lw + lc, lh);
    liquidShape.lineTo(-lw, lh - lc);
    liquidShape.lineTo(-lw, -lh + lc);
    liquidShape.closePath();

    const liquidGeo = new THREE.ExtrudeGeometry(liquidShape, {
      depth: 1.04,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    liquidGeo.center();
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.rotation.x = Math.PI / 2;
    liquidMesh.position.y = -0.22;
    bottleGroup.add(liquidMesh);

    // 5. Internal glass dip tube
    const dipTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.32, 12),
      chromeMat
    );
    dipTube.position.y = -0.1;
    bottleGroup.add(dipTube);

    // 6. Front brushed-metal retro label plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.04), brassMat);
    plate.position.set(0, -0.16, 0.51);
    bottleGroup.add(plate);

    // 7. Atomizer collar & stepped neck
    const neckPts = [
      new THREE.Vector2(0, 0.6),
      new THREE.Vector2(0.28, 0.6),
      new THREE.Vector2(0.28, 0.72),
      new THREE.Vector2(0.21, 0.76),
      new THREE.Vector2(0.21, 0.88),
      new THREE.Vector2(0, 0.88),
    ];
    const neckMesh = new THREE.Mesh(new THREE.LatheGeometry(neckPts, 32), brassMat);
    bottleGroup.add(neckMesh);

    // 8. Space-age spherical cap with equatorial signal band
    const capSphere = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 24), capMat);
    capSphere.position.y = 1.18;
    bottleGroup.add(capSphere);

    const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.022, 12, 48), brassMat);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = 1.18;
    bottleGroup.add(capRing);

    // 9. Retrofuturist Orbital Gimbal Rings
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 0.22;
    root.add(orbitGroup);

    const outerGimbal = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.018, 12, 96), ringMat);
    outerGimbal.rotation.set(Math.PI * 0.36, 0.35, 0);
    orbitGroup.add(outerGimbal);

    const innerGimbal = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.012, 12, 80), chromeMat);
    innerGimbal.rotation.set(-Math.PI * 0.28, -0.45, 0.2);
    orbitGroup.add(innerGimbal);

    // 10. Instanced olfactory aroma satellites along orbits
    const nodeCount = 14;
    const satGeo = new THREE.SphereGeometry(0.048, 14, 14);
    const satMat = new THREE.MeshStandardMaterial({
      color: '#FAF7F0',
      metalness: 0.4,
      roughness: 0.2,
    });
    const satInstances = new THREE.InstancedMesh(satGeo, satMat, nodeCount);
    const satDummy = new THREE.Object3D();
    const satColors = [
      new THREE.Color('#D15B1D'),
      new THREE.Color('#0E857A'),
      new THREE.Color('#E5B23E'),
    ];
    for (let i = 0; i < nodeCount; i++) {
      satInstances.setColorAt(i, satColors[i % satColors.length]);
    }
    orbitGroup.add(satInstances);

    // 11. Contact shadow beneath plinth
    const shadowTex = createContactShadowTexture();
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -1.26;
    root.add(shadowDisc);

    // Pointer hover nudge
    let targetTiltX = 0;
    let targetTiltZ = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetTiltZ = -nx * 0.07;
      targetTiltX = ny * 0.06;
    };
    const onPointerLeave = () => {
      targetTiltX = 0;
      targetTiltZ = 0;
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const onResize = () => {
      if (!container) return;
      const wNext = container.clientWidth || 500;
      const hNext = container.clientHeight || 420;
      camera.aspect = wNext / hNext;
      camera.updateProjectionMatrix();
      renderer.setSize(wNext, hNext);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let t = 0;
    let firstFrameDrawn = false;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!pausedRef.current && !prefersReduced) {
        t += 0.008;
        bottleGroup.rotation.y = Math.sin(t * 0.55) * 0.35 + t * 0.18;
        bottleGroup.position.y = Math.sin(t * 1.4) * 0.045;
        outerGimbal.rotation.z = t * 0.25;
        innerGimbal.rotation.z = -t * 0.35;

        for (let i = 0; i < nodeCount; i++) {
          const angle = t * (0.4 + (i % 3) * 0.12) + (i / nodeCount) * Math.PI * 2;
          const radius = i % 2 === 0 ? 1.75 : 1.42;
          const tilt = i % 2 === 0 ? Math.PI * 0.36 : -Math.PI * 0.28;
          const x = Math.cos(angle) * radius;
          const yRaw = Math.sin(angle) * radius;
          const y = yRaw * Math.cos(tilt);
          const z = yRaw * Math.sin(tilt);
          satDummy.position.set(x, y, z);
          const s = 0.8 + Math.sin(t * 2 + i) * 0.25;
          satDummy.scale.setScalar(s);
          satDummy.updateMatrix();
          satInstances.setMatrixAt(i, satDummy.matrix);
        }
        satInstances.instanceMatrix.needsUpdate = true;
      }

      root.rotation.x += (targetTiltX - root.rotation.x) * 0.06;
      root.rotation.z += (targetTiltZ - root.rotation.z) * 0.06;

      controls.update();
      renderer.render(scene, camera);

      if (!firstFrameDrawn) {
        firstFrameDrawn = true;
        afterDraw(renderer, () => setReady(true));
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposeObject3D(scene);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [webglFailed]);

  if (webglFailed) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-3xl bg-[var(--bg-surface)] p-8 text-center">
        <Orbit className="h-10 w-10 text-[var(--accent-primary)]" aria-hidden="true" />
        <p className="mt-3 font-display text-xl font-semibold text-[var(--text-primary)]">
          Orbital Specimen Stage
        </p>
        <p className="mt-1 max-w-[30ch] text-xs text-[var(--text-secondary)]">
          Interactive 3D flacon preview requires WebGL support in this browser.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[360px] w-full overflow-hidden rounded-3xl bg-gradient-to-b from-[var(--bg-surface)]/80 via-[var(--bg-surface)]/45 to-[var(--bg-elevated)]/60">
      <div
        ref={mountRef}
        className={`h-full min-h-[360px] w-full cursor-grab active:cursor-grabbing transition-opacity duration-300 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
        aria-label="Interactive 3D Retrofuturist Perfume Flacon — drag to orbit, scroll to zoom"
      />

      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Calibrating 3D Specimen…
          </span>
        </div>
      )}

      {/* Minimalist bottom control strip (no cluttered mid-frame HUD) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto lg-pill-track inline-flex items-center gap-0.5 p-0.5">
          {AURA_PRESETS.map((preset) => {
            const active = auraId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setAuraId(preset.id)}
                className={`lg-pill px-2.5 py-1 text-[11px] font-medium ${
                  active
                    ? 'lg-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setCamPreset((prev) =>
                prev === 'orbit' ? 'macro' : prev === 'macro' ? 'top' : 'orbit'
              )
            }
            aria-label="Cycle 3D camera angle"
            className="lg-btn inline-flex h-8 items-center gap-1 px-2.5 font-mono-tabular text-[10px] uppercase tracking-wider"
          >
            <RotateCcw className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{camPreset}</span>
          </button>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Resume 3D orbit' : 'Pause 3D orbit'}
            className="lg-btn inline-flex h-8 w-8 items-center justify-center"
          >
            {paused ? (
              <Play className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            ) : (
              <Pause className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
