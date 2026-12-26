"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

interface CrystalBackdropProps {
  enabled?: boolean;
  reducedMotion?: boolean;
  variant?: "login" | "dashboard" | "admin";
}

export function CrystalBackdrop({
  enabled = true,
  reducedMotion = false,
  variant = "login",
}: CrystalBackdropProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !enabled) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0, variant === "login" ? 13 : 15);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setClearColor(0x000000, 0);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Exact-palette lighting: Warm Gold & Dusty Purple
      const ambient = new THREE.AmbientLight(0x6b587c, 1.4);
      scene.add(ambient);

      const goldKey = new THREE.PointLight(0xf3bf4c, 48, 45);
      goldKey.position.set(6, 5, 8);
      scene.add(goldKey);

      const purpleFill = new THREE.PointLight(0x9986aa, 34, 42);
      purpleFill.position.set(-7, -4, 6);
      scene.add(purpleFill);

      const rimLight = new THREE.DirectionalLight(0xfcebc4, 1.15);
      rimLight.position.set(0, 8, -6);
      scene.add(rimLight);

      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0x6b587c,
        emissive: 0x2c2830,
        emissiveIntensity: 0.35,
        metalness: 0.14,
        roughness: 0.18,
        transparent: true,
        opacity: variant === "admin" ? 0.3 : 0.46,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
        reflectivity: 0.9,
      });

      const wireMat = new THREE.LineBasicMaterial({
        color: 0xf3bf4c,
        transparent: true,
        opacity: variant === "admin" ? 0.32 : 0.56,
      });

      const shapes: Array<{
        group: THREE.Group;
        baseY: number;
        speedX: number;
        speedY: number;
        floatAmp: number;
        floatSpeed: number;
        phase: number;
      }> = [];

      const configs =
        variant === "login"
          ? [
              { pos: [-5.8, 2.3, -1.5], scale: 1.75, geo: "octa", sx: 0.0028, sy: 0.0042 },
              { pos: [6.0, -1.8, -2.0], scale: 2.1, geo: "icosa", sx: 0.0021, sy: -0.0034 },
              { pos: [-4.9, -3.1, -3.2], scale: 1.05, geo: "octa", sx: -0.0032, sy: 0.0025 },
              { pos: [5.4, 3.0, -3.6], scale: 1.15, geo: "octa", sx: 0.0035, sy: 0.0029 },
              { pos: [0.3, 4.1, -5.0], scale: 1.35, geo: "icosa", sx: 0.0018, sy: 0.0022 },
            ]
          : variant === "dashboard"
          ? [
              { pos: [-7.4, 3.0, -3.0], scale: 1.45, geo: "octa", sx: 0.002, sy: 0.003 },
              { pos: [7.6, -2.2, -3.4], scale: 1.8, geo: "icosa", sx: 0.0018, sy: -0.0026 },
              { pos: [6.2, 3.6, -5.2], scale: 0.95, geo: "octa", sx: -0.0025, sy: 0.002 },
              { pos: [-6.4, -3.5, -5.0], scale: 1.1, geo: "octa", sx: 0.0022, sy: 0.002 },
            ]
          : [
              { pos: [7.8, 2.8, -4.5], scale: 1.6, geo: "octa", sx: 0.0015, sy: 0.002 },
              { pos: [6.8, -3.6, -5.8], scale: 1.15, geo: "icosa", sx: 0.0012, sy: -0.0018 },
            ];

      configs.forEach((cfg, idx) => {
        const geometry =
          cfg.geo === "icosa"
            ? new THREE.IcosahedronGeometry(1, 0)
            : new THREE.OctahedronGeometry(1, 0);
        const mesh = new THREE.Mesh(geometry, crystalMat);
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), wireMat);
        const group = new THREE.Group();
        group.add(mesh);
        group.add(edges);

        // Optional thin gold orbital ring around hero crystals on login
        if (variant === "login" && idx < 2) {
          const ringGeo = new THREE.TorusGeometry(1.42, 0.014, 12, 64);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xf3bf4c,
            transparent: true,
            opacity: 0.45,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = Math.PI * 0.36;
          ring.rotation.y = idx === 0 ? 0.5 : -0.4;
          group.add(ring);
        }

        group.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        group.scale.setScalar(cfg.scale);
        group.rotation.set(idx * 0.6, idx * 1.1, idx * 0.3);
        scene.add(group);
        shapes.push({
          group,
          baseY: cfg.pos[1],
          speedX: cfg.sx,
          speedY: cfg.sy,
          floatAmp: 0.35 + (idx % 3) * 0.14,
          floatSpeed: 0.42 + (idx % 4) * 0.11,
          phase: idx * 1.4,
        });
      });

      // Subtle floating golden dust particles
      const count = variant === "admin" ? 42 : 95;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 24;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
      }
      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const particleMat = new THREE.PointsMaterial({
        color: 0xf3bf4c,
        size: variant === "admin" ? 0.045 : 0.06,
        transparent: true,
        opacity: variant === "admin" ? 0.34 : 0.58,
      });
      const particles = new THREE.Points(particleGeo, particleMat);
      scene.add(particles);

      const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
      const onPointerMove = (e: PointerEvent) => {
        mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);

      const clock = new THREE.Clock();

      const renderFrame = () => {
        const elapsed = clock.getElapsedTime();
        if (!reducedMotion) {
          mouse.x += (mouse.tx - mouse.x) * 0.035;
          mouse.y += (mouse.ty - mouse.y) * 0.035;
          camera.position.x = mouse.x * 0.8;
          camera.position.y = -mouse.y * 0.45;
          camera.lookAt(0, 0, -2);

          shapes.forEach((s) => {
            s.group.rotation.x += s.speedX;
            s.group.rotation.y += s.speedY;
            s.group.position.y = s.baseY + Math.sin(elapsed * s.floatSpeed + s.phase) * s.floatAmp;
          });
          particles.rotation.y = elapsed * 0.018;
          particles.position.y = Math.sin(elapsed * 0.14) * 0.3;
        }
        renderer?.render(scene, camera);
        if (!reducedMotion) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };

      renderFrame();

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("resize", onResize);
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
            obj.geometry?.dispose();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else mat?.dispose();
          }
        });
        renderer?.dispose();
        if (renderer?.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      // Silently rely on layered CSS ambient background when WebGL is unavailable.
      return undefined;
    }
  }, [enabled, reducedMotion, variant]);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {/* Subtle architectural faceted grid */}
      <div className="crystal-grid-pattern absolute inset-0" />

      {/* Volumetric drifting light beams strictly in Gold & Dusty Purple */}
      <div
        className="light-beam-a absolute -top-[28%] left-[8%] h-[115%] w-[38%] rounded-full blur-[95px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(243,191,76,0.16) 0%, rgba(107,88,124,0.22) 55%, transparent 100%)",
        }}
      />
      <div
        className="light-beam-b absolute -bottom-[24%] right-[4%] h-[95%] w-[42%] rounded-full blur-[110px]"
        style={{
          background:
            "linear-gradient(0deg, rgba(107,88,124,0.28) 0%, rgba(243,191,76,0.1) 50%, transparent 100%)",
        }}
      />

      {/* Soft spotlight behind central hero focal point */}
      <div
        className="absolute left-1/2 top-[34%] h-[520px] w-[780px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(107,88,124,0.28) 0%, rgba(243,191,76,0.08) 42%, transparent 72%)",
        }}
      />

      {/* Live WebGL 3D crystal canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full opacity-90" />
    </div>
  );
}
