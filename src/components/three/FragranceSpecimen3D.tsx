import { Orbit } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Fragrance } from '../../types/fragrance';
import {
  afterDraw,
  createBrushedMetalTexture,
  createContactShadowTexture,
  createStudioEnvironment,
  createStudioRenderer,
  disposeObject3D,
  getAccord3DPalette,
  isWebGLAvailable,
} from './threeUtils';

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
  const highlightedTierRef = useRef(highlightedTier);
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
      mat.emissiveIntensity = active ? 0.55 : 0.12;
      mat.opacity = highlightedTier && !active ? 0.32 : 0.92;
    });
  }, [highlightedTier]);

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
    const w = container.clientWidth || 400;
    const h = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
    camera.position.set(2.9, 1.75, 4.1);

    const { pmrem, envTarget } = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 1.0;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 6.5;
    controls.target.set(0, 0.15, 0);

    const key = new THREE.DirectionalLight('#FFF5E8', 2.0);
    key.position.set(4, 5.5, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#4CC9BA', 0.85);
    rim.position.set(-4, 2.5, -3);
    scene.add(rim);

    scene.add(new THREE.HemisphereLight('#F4EFE4', '#26211B', 0.5));

    const palette = getAccord3DPalette(fragrance.mainAccords);
    const metalTex = createBrushedMetalTexture(palette.metalHex);

    const root = new THREE.Group();
    scene.add(root);

    // Base rotary platform
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.28, 0.18, 48),
      new THREE.MeshStandardMaterial({
        color: palette.metalHex,
        map: metalTex,
        metalness: 0.85,
        roughness: 0.3,
      })
    );
    plinth.position.y = -1.16;
    root.add(plinth);

    // Specimen Flacon Bottle (shape adapts slightly to niche/dupe/designer tier)
    const isNiche = fragrance.classification?.tier === 'niche';
    const radiusTop = isNiche ? 0.56 : 0.62;
    const radiusBot = isNiche ? 0.58 : 0.48;

    const glassMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusTop, radiusBot, 1.48, isNiche ? 8 : 32),
      new THREE.MeshPhysicalMaterial({
        color: '#FAF8F5',
        transmission: 0.9,
        transparent: true,
        opacity: 1,
        roughness: 0.06,
        ior: 1.5,
        thickness: 0.65,
      })
    );
    glassMesh.position.y = -0.22;
    root.add(glassMesh);

    const juiceMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusTop * 0.82, radiusBot * 0.82, 1.16, isNiche ? 8 : 28),
      new THREE.MeshPhysicalMaterial({
        color: palette.liquidHex,
        attenuationColor: new THREE.Color(palette.liquidHex),
        attenuationDistance: 1.0,
        transmission: 0.65,
        transparent: true,
        opacity: 0.94,
        roughness: 0.08,
      })
    );
    juiceMesh.position.y = -0.28;
    root.add(juiceMesh);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: palette.metalHex, metalness: 0.88, roughness: 0.25 })
    );
    collar.position.y = 0.64;
    root.add(collar);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 28, 22),
      new THREE.MeshStandardMaterial({ color: '#1F1D19', metalness: 0.22, roughness: 0.32 })
    );
    cap.position.y = 0.98;
    root.add(cap);

    // Three Note Pyramid Orbital Rings + Note Satellites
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
        y: 0.88,
        radius: 1.12,
        tiltX: 0.28,
        tiltZ: 0.16,
        color: '#E5B23E',
        count: Math.max(2, Math.min(8, fragrance.topNotes.length || 3)),
      },
      {
        key: 'heart',
        y: 0.1,
        radius: 1.38,
        tiltX: -0.22,
        tiltZ: -0.18,
        color: palette.orbitHex,
        count: Math.max(2, Math.min(8, fragrance.middleNotes.length || 4)),
      },
      {
        key: 'base',
        y: -0.68,
        radius: 1.56,
        tiltX: 0.18,
        tiltZ: -0.12,
        color: '#8C431C',
        count: Math.max(2, Math.min(8, fragrance.baseNotes.length || 4)),
      },
    ];

    const ringGroups: {
      group: THREE.Group;
      speed: number;
      nodes: THREE.InstancedMesh;
      radius: number;
      count: number;
    }[] = [];

    const satGeo = new THREE.SphereGeometry(0.055, 14, 14);
    const dummy = new THREE.Object3D();

    tiers.forEach((tier, idx) => {
      const group = new THREE.Group();
      group.position.y = tier.y;
      group.rotation.set(tier.tiltX, 0, tier.tiltZ);
      root.add(group);

      const mat = new THREE.MeshStandardMaterial({
        color: tier.color,
        emissive: new THREE.Color(tier.color),
        emissiveIntensity: highlightedTierRef.current === tier.key ? 0.55 : 0.12,
        metalness: 0.65,
        roughness: 0.25,
        transparent: true,
        opacity: 0.92,
      });
      tierMatsRef.current[tier.key] = mat;

      const torus = new THREE.Mesh(new THREE.TorusGeometry(tier.radius, 0.014, 12, 84), mat);
      torus.rotation.x = Math.PI / 2;
      group.add(torus);

      const nodes = new THREE.InstancedMesh(satGeo, mat, tier.count);
      for (let i = 0; i < tier.count; i++) {
        const angle = (i / tier.count) * Math.PI * 2;
        dummy.position.set(Math.cos(angle) * tier.radius, 0, Math.sin(angle) * tier.radius);
        dummy.updateMatrix();
        nodes.setMatrixAt(i, dummy.matrix);
      }
      nodes.instanceMatrix.needsUpdate = true;
      group.add(nodes);

      ringGroups.push({
        group,
        speed: (idx % 2 === 0 ? 1 : -1) * (0.28 + idx * 0.08),
        nodes,
        radius: tier.radius,
        count: tier.count,
      });
    });

    const shadowTex = createContactShadowTexture();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.26;
    root.add(shadow);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 400;
      const nh = container.clientHeight || 360;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let t = 0;
    let drawn = false;

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!prefersReduced) {
        t += 0.01;
        ringGroups.forEach((rg) => {
          rg.group.rotation.y = t * rg.speed;
        });
      }
      controls.update();
      renderer.render(scene, camera);
      if (!drawn) {
        drawn = true;
        afterDraw(renderer, () => setReady(true));
      }
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      disposeObject3D(scene);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [fragrance.id, fragrance.mainAccords.join('|'), webglFailed]);

  if (webglFailed) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-2xl bg-[var(--bg-surface)] p-6 text-center">
        <Orbit className="h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
        <p className="mt-2 font-display text-lg font-semibold text-[var(--text-primary)]">
          {fragrance.name}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          3D Specimen Orbit unavailable without WebGL.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-2xl bg-[var(--bg-surface)]/55">
      <div
        ref={mountRef}
        className={`h-full w-full cursor-grab active:cursor-grabbing transition-opacity duration-300 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
        aria-label={`Interactive 3D olfactory pyramid for ${fragrance.name}`}
      />
      <p className="pointer-events-none absolute bottom-3 left-3 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
        Drag to orbit · Top / Heart / Base rings
      </p>
    </div>
  );
}
