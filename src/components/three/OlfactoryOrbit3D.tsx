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

interface FamilyOrbitItem {
  id: string;
  label: string;
  swatch: string;
}

interface OlfactoryOrbit3DProps {
  mode: 'families' | 'compare';
  families?: FamilyOrbitItem[];
  activeFamilyIndex?: number;
  onSelectFamily?: (index: number) => void;
  compareItems?: Fragrance[];
  onSelectCompareItem?: (fragrance: Fragrance) => void;
}

export function OlfactoryOrbit3D({
  mode,
  families = [],
  activeFamilyIndex = 0,
  onSelectFamily,
  compareItems = [],
  onSelectCompareItem,
}: OlfactoryOrbit3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());

  const activeFamilyRef = useRef(activeFamilyIndex);
  const onSelectFamilyRef = useRef(onSelectFamily);
  const onSelectCompareRef = useRef(onSelectCompareItem);

  useEffect(() => {
    activeFamilyRef.current = activeFamilyIndex;
  }, [activeFamilyIndex]);

  useEffect(() => {
    onSelectFamilyRef.current = onSelectFamily;
  }, [onSelectFamily]);

  useEffect(() => {
    onSelectCompareRef.current = onSelectCompareItem;
  }, [onSelectCompareItem]);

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
    const w = container.clientWidth || 420;
    const h = container.clientHeight || 340;
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
    camera.position.set(0, 2.9, 5.2);

    const { pmrem, envTarget } = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 1.0;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 8.0;
    controls.maxPolarAngle = Math.PI * 0.58;
    controls.target.set(0, 0, 0);

    const key = new THREE.DirectionalLight('#FFF3E0', 2.0);
    key.position.set(4, 6, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#0E857A', 1.1);
    rim.position.set(-4, 3, -4);
    scene.add(rim);
    scene.add(new THREE.HemisphereLight('#F4EFE4', '#26211B', 0.5));

    const root = new THREE.Group();
    scene.add(root);

    const brassTex = createBrushedMetalTexture('#D5B483');
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#DEC092',
      map: brassTex,
      metalness: 0.88,
      roughness: 0.25,
    });

    const interactiveMeshes: THREE.Object3D[] = [];
    const familyNodes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; idx: number }[] = [];

    if (mode === 'families') {
      // Central prism gyroscope
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshPhysicalMaterial({
          color: '#D15B1D',
          transmission: 0.72,
          roughness: 0.08,
          ior: 1.5,
          transparent: true,
        })
      );
      root.add(core);

      const gimbalA = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.014, 12, 64), brassMat);
      gimbalA.rotation.x = Math.PI * 0.35;
      root.add(gimbalA);

      const orbitTrack = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.01, 10, 96),
        new THREE.MeshStandardMaterial({ color: '#9E9382', metalness: 0.6, roughness: 0.35 })
      );
      orbitTrack.rotation.x = Math.PI / 2;
      root.add(orbitTrack);

      const count = Math.max(1, families.length);
      families.forEach((fam, idx) => {
        const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
        const r = 2.05;
        const mat = new THREE.MeshStandardMaterial({
          color: fam.swatch,
          emissive: new THREE.Color(fam.swatch),
          emissiveIntensity: idx === activeFamilyRef.current ? 0.45 : 0.08,
          metalness: 0.32,
          roughness: 0.28,
        });
        const node = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 20), mat);
        node.position.set(Math.cos(angle) * r, Math.sin(angle * 2) * 0.24, Math.sin(angle) * r);
        node.userData = { index: idx, label: fam.label };
        root.add(node);
        interactiveMeshes.push(node);
        familyNodes.push({ mesh: node, mat, idx });
      });
    } else {
      // Compare mode: stepped rotary brass deck with 2–4 miniature 3D bottles + harmonic bridge rings
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.48, 0.16, 64), brassMat);
      deck.position.y = -0.82;
      root.add(deck);

      const items = compareItems.slice(0, 4);
      const count = items.length;
      const spread = 1.35;

      items.forEach((frag, idx) => {
        const angle = count === 1 ? 0 : (idx / count) * Math.PI * 2;
        const x = count === 2 ? (idx === 0 ? -0.95 : 0.95) : Math.cos(angle) * spread;
        const z = count === 2 ? 0 : Math.sin(angle) * spread;
        const pal = getAccord3DPalette(frag.mainAccords);

        const group = new THREE.Group();
        group.position.set(x, -0.1, z);
        root.add(group);

        const glass = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.36, 0.96, 20),
          new THREE.MeshPhysicalMaterial({
            color: '#FAF7F0',
            transmission: 0.88,
            transparent: true,
            roughness: 0.06,
            ior: 1.5,
          })
        );
        glass.userData = { fragrance: frag, label: frag.name };
        group.add(glass);
        interactiveMeshes.push(glass);

        const liquid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.74, 18),
          new THREE.MeshPhysicalMaterial({
            color: pal.liquidHex,
            transmission: 0.6,
            transparent: true,
            opacity: 0.94,
            roughness: 0.1,
          })
        );
        liquid.position.y = -0.06;
        group.add(liquid);

        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 20, 16),
          new THREE.MeshStandardMaterial({ color: '#1F1D19', roughness: 0.3, metalness: 0.2 })
        );
        cap.position.y = 0.62;
        group.add(cap);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.48, 0.012, 10, 40),
          new THREE.MeshStandardMaterial({ color: pal.orbitHex, metalness: 0.7, roughness: 0.25 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.58;
        group.add(ring);
      });

      if (count >= 2) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(count === 2 ? 0.95 : spread, 0.012, 10, 80),
          new THREE.MeshStandardMaterial({ color: '#0E857A', metalness: 0.75, roughness: 0.2 })
        );
        arc.rotation.x = Math.PI / 2;
        arc.position.y = -0.7;
        root.add(arc);
      }
    }

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.94;
    root.add(shadow);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const label = hits[0].object.userData?.label as string | undefined;
        setHoveredLabel(label || null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredLabel(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return; // user dragged camera, do not treat as click
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        if (mode === 'families' && typeof ud?.index === 'number') {
          onSelectFamilyRef.current?.(ud.index);
        } else if (mode === 'compare' && ud?.fragrance) {
          onSelectCompareRef.current?.(ud.fragrance as Fragrance);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 420;
      const nh = container.clientHeight || 340;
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
        t += 0.006;
        root.rotation.y = t * 0.32;
      }

      if (mode === 'families') {
        familyNodes.forEach((fn) => {
          const isActive = fn.idx === activeFamilyRef.current;
          const targetScale = isActive ? 1.42 : 1.0;
          fn.mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
          fn.mat.emissiveIntensity = isActive ? 0.55 : 0.08;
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
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposeObject3D(scene);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [mode, families.map((f) => f.id).join('|'), compareItems.map((c) => c.id).join('|'), webglFailed]);

  if (webglFailed) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-2xl bg-[var(--bg-surface)] p-6 text-center">
        <Orbit className="h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
        <p className="mt-2 font-display text-lg font-semibold text-[var(--text-primary)]">
          3D Olfactory Orbit
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Interactive 3D view requires WebGL.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-2xl bg-[var(--bg-surface)]/55">
      <div
        ref={mountRef}
        className={`h-full w-full transition-opacity duration-300 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
        aria-label={
          mode === 'families'
            ? '3D Olfactory family constellation — click any sphere to select family'
            : '3D multi-bottle harmonic pedestal — click a bottle to inspect'
        }
      />
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
        <span>{hoveredLabel ? `Inspect · ${hoveredLabel}` : 'Drag to orbit · Click node'}</span>
      </div>
    </div>
  );
}
