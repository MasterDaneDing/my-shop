import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ShopItem } from '../types';

interface GlassCounter3DProps {
  items?: ShopItem[];
  autoSpin?: boolean;
  className?: string;
  /** Optional ref so PDF exporter can snapshot the WebGL canvas */
  canvasRefOut?: React.MutableRefObject<HTMLCanvasElement | null>;
}

/**
 * Three.js 3D semi-transparent glass display counter with two shelf levels
 * (middle glass shelf + bottom floor), 6 item slots rendered in 3D inside
 * the cabinet, and optional 360° cabinet turntable spin.
 */
export const GlassCounter3D: React.FC<GlassCounter3DProps> = ({
  items = [],
  autoSpin = false,
  className = '',
  canvasRefOut,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemsGroupRef = useRef<THREE.Group | null>(null);
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 760;
    const height = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);

    const domEl = renderer.domElement;
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(domEl);
    if (canvasRefOut) {
      canvasRefOut.current = domEl;
    }

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      autoSpin ? 30 : 26,
      width / height,
      0.1,
      100
    );
    camera.position.set(0, autoSpin ? 1.55 : 1.35, autoSpin ? 9.6 : 8.6);
    camera.lookAt(0, -0.05, 0);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.25);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff9ee, 1.2);
    keyLight.position.set(3, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb5f3ff, 0.85);
    rimLight.position.set(-4, 3, 4);
    scene.add(rimLight);

    const counterGroup = new THREE.Group();
    scene.add(counterGroup);

    const W = 5.4;
    const H = 2.05;
    const D = 1.65;

    // Materials
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xa4805d,
      roughness: 0.65,
      metalness: 0.08,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c25,
      roughness: 0.8,
      metalness: 0.1,
    });
    const glassBackMat = new THREE.MeshPhysicalMaterial({
      color: 0x69b8c8,
      transparent: true,
      opacity: 0.2,
      roughness: 0.1,
      metalness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassFrontMat = new THREE.MeshPhysicalMaterial({
      color: 0xb8eff7,
      transparent: true,
      opacity: 0.18,
      roughness: 0.06,
      metalness: 0.1,
      reflectivity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassShelfMat = new THREE.MeshPhysicalMaterial({
      color: 0xaee9f2,
      transparent: true,
      opacity: 0.38,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Base plinth
    const baseLower = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.32, 0.16, D + 0.26),
      darkTrimMat
    );
    baseLower.position.set(0, -H / 2 - 0.12, 0);
    counterGroup.add(baseLower);

    const baseUpper = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.2, 0.14, D + 0.16),
      woodMat
    );
    baseUpper.position.set(0, -H / 2 + 0.01, 0);
    counterGroup.add(baseUpper);

    // Interior floor of the glass case
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.1, D - 0.1),
      new THREE.MeshBasicMaterial({
        color: 0x77b9c7,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -H / 2 + 0.09, 0);
    floorMesh.renderOrder = 2;
    counterGroup.add(floorMesh);

    // Top rim bars
    const barThick = 0.085;
    const topFront = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.14, barThick, barThick),
      woodMat
    );
    topFront.position.set(0, H / 2, D / 2);
    counterGroup.add(topFront);

    const topBack = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.14, barThick, barThick),
      woodMat
    );
    topBack.position.set(0, H / 2, -D / 2);
    counterGroup.add(topBack);

    const topLeft = new THREE.Mesh(
      new THREE.BoxGeometry(barThick, barThick, D + 0.06),
      woodMat
    );
    topLeft.position.set(-W / 2, H / 2, 0);
    counterGroup.add(topLeft);

    const topRight = new THREE.Mesh(
      new THREE.BoxGeometry(barThick, barThick, D + 0.06),
      woodMat
    );
    topRight.position.set(W / 2, H / 2, 0);
    counterGroup.add(topRight);

    // 4 Corner posts
    const postPositions: [number, number][] = [
      [-W / 2, D / 2],
      [W / 2, D / 2],
      [-W / 2, -D / 2],
      [W / 2, -D / 2],
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, H, 0.08),
        woodMat
      );
      post.position.set(px, 0, pz);
      counterGroup.add(post);

      const postEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.084, H, 0.084)),
        new THREE.LineBasicMaterial({
          color: 0x2b211c,
          transparent: true,
          opacity: 0.75,
        })
      );
      postEdge.position.copy(post.position);
      counterGroup.add(postEdge);
    }

    // Middle Glass Shelf (divides top 3 items and bottom 3 items!)
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.12, 0.04, D - 0.12),
      glassShelfMat
    );
    shelf.position.set(0, 0.02, 0);
    shelf.renderOrder = 2;
    counterGroup.add(shelf);

    const shelfLip = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.12, 0.028, 0.03),
      new THREE.MeshBasicMaterial({
        color: 0xdff9ff,
        transparent: true,
        opacity: 0.72,
      })
    );
    shelfLip.position.set(0, 0.02, D / 2 - 0.06);
    shelfLip.renderOrder = 4;
    counterGroup.add(shelfLip);

    // Back & Side glass panes
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassBackMat);
    backGlass.position.set(0, 0, -D / 2);
    backGlass.renderOrder = 1;
    counterGroup.add(backGlass);

    const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(D, H), glassBackMat);
    leftGlass.rotation.y = Math.PI / 2;
    leftGlass.position.set(-W / 2, 0, 0);
    leftGlass.renderOrder = 1;
    counterGroup.add(leftGlass);

    const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(D, H), glassBackMat);
    rightGlass.rotation.y = -Math.PI / 2;
    rightGlass.position.set(W / 2, 0, 0);
    rightGlass.renderOrder = 1;
    counterGroup.add(rightGlass);

    // Group for 3D items inside the cabinet
    const itemsGroup = new THREE.Group();
    itemsGroupRef.current = itemsGroup;
    counterGroup.add(itemsGroup);

    // Top glass pane
    const topGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, D), glassShelfMat);
    topGlass.rotation.x = -Math.PI / 2;
    topGlass.position.set(0, H / 2, 0);
    topGlass.renderOrder = 4;
    counterGroup.add(topGlass);

    // Front glass pane
    const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassFrontMat);
    frontGlass.position.set(0, 0, D / 2);
    frontGlass.renderOrder = 4;
    counterGroup.add(frontGlass);

    // Diagonal reflection streaks on front glass
    const streakGroup = new THREE.Group();
    streakGroup.position.set(0, 0, D / 2 + 0.005);
    const streakSpecs = [
      { x: -1.85, w: 0.14, h: 2.1, op: 0.24 },
      { x: -1.62, w: 0.05, h: 2.1, op: 0.18 },
      { x: 0.35, w: 0.18, h: 2.1, op: 0.18 },
      { x: 1.75, w: 0.11, h: 2.1, op: 0.22 },
    ];
    for (const s of streakSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: s.op,
        depthWrite: false,
      });
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
      streak.position.set(s.x, 0, 0);
      streak.rotation.z = -0.35;
      streak.renderOrder = 5;
      streakGroup.add(streak);
    }
    counterGroup.add(streakGroup);

    // Crisp frame edges
    const caseOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.12, H + 0.04, D + 0.06)),
      new THREE.LineBasicMaterial({
        color: 0x2b211c,
        transparent: true,
        opacity: 0.55,
      })
    );
    counterGroup.add(caseOutline);

    let animId = 0;
    let targetRotY = 0;
    let targetRotX = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (autoSpinRef.current) return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      targetRotY = nx * 0.028;
      targetRotX = ny * 0.015;
    };

    window.addEventListener('pointermove', onPointerMove);

    let lastTime = performance.now();
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (autoSpinRef.current) {
        counterGroup.rotation.y += dt * 0.9;
        counterGroup.rotation.x += (0.04 - counterGroup.rotation.x) * 0.08;
      } else {
        counterGroup.rotation.y += (targetRotY - counterGroup.rotation.y) * 0.06;
        counterGroup.rotation.x += (targetRotX - counterGroup.rotation.x) * 0.06;
      }
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 760;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('pointermove', onPointerMove);
      ro.disconnect();
      itemsGroupRef.current = null;
      renderer.dispose();
    };
  }, [canvasRefOut, autoSpin]);

  // Sync the 6 drawn items into the 3D cabinet shelves whenever `items` changes
  useEffect(() => {
    const group = itemsGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    const loader = new THREE.TextureLoader();
    const colX = [-1.62, 0, 1.62];
    const topShelfY = 0.045; // Top surface of middle glass shelf
    const botShelfY = -2.05 / 2 + 0.095; // Top surface of bottom floor

    for (const item of items.slice(0, 6)) {
      const isTop = item.slotIndex < 3;
      const col = item.slotIndex % 3;
      const shelfY = isTop ? topShelfY : botShelfY;
      const x = colX[col] ?? 0;

      const maxW = 1.38;
      const maxH = 0.80;
      const ratio = Math.min(maxW / Math.max(item.width, 1), maxH / Math.max(item.height, 1));
      const planeW = item.width * ratio;
      const planeH = item.height * ratio;

      // Subtle shelf contact shadow
      const shadowMesh = new THREE.Mesh(
        new THREE.CircleGeometry(Math.min(planeW * 0.45, 0.52), 20),
        new THREE.MeshBasicMaterial({
          color: 0x0f3b4d,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        })
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.scale.set(1, 0.35, 1);
      shadowMesh.position.set(x, shelfY + 0.005, 0);
      shadowMesh.renderOrder = 2;
      group.add(shadowMesh);

      loader.load(item.dataUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.08,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), mat);
        mesh.position.set(x, shelfY + planeH / 2 + 0.006, 0);
        mesh.renderOrder = 3;
        group.add(mesh);
      });
    }
  }, [items]);

  if (webglFailed) {
    return (
      <svg
        viewBox="0 0 800 340"
        className={`w-full h-full pointer-events-none ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="glassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c7f5fc" stopOpacity="0.34" />
            <stop offset="50%" stopColor="#85d7e5" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#b9f2fb" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <polygon points="48,36 752,36 776,66 24,66" fill="#9ee5f0" fillOpacity="0.3" stroke="#2b211c" strokeWidth="4" />
        <rect x="24" y="66" width="752" height="230" fill="url(#glassGrad)" stroke="#2b211c" strokeWidth="4" />
        <polygon points="32,175 768,175 768,187 32,187" fill="#c9f7ff" fillOpacity="0.48" stroke="#2b211c" strokeWidth="2.5" />
        <rect x="14" y="294" width="772" height="22" rx="4" fill="#a4805d" stroke="#2b211c" strokeWidth="4" />
        <rect x="8" y="314" width="784" height="16" rx="4" fill="#4f3b2e" stroke="#2b211c" strokeWidth="3" />
      </svg>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`w-full h-full pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  );
};
