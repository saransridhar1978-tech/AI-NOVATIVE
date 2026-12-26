"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import type { RoundId } from "@/types/competition";

interface RoundCrystalSceneProps {
  roundId: RoundId;
  active?: boolean;
  locked?: boolean;
  reducedMotion?: boolean;
  fallbackSrc: string;
}

export function RoundCrystalScene({
  roundId,
  active = false,
  locked = false,
  reducedMotion = false,
  fallbackSrc,
}: RoundCrystalSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      const width = container.clientWidth || 320;
      const height = container.clientHeight || 200;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
      camera.position.set(0, 0.15, 6.2);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0x6b587c, 1.55));
      const goldKey = new THREE.PointLight(0xf3bf4c, locked ? 18 : 42, 22);
      goldKey.position.set(3.4, 3.2, 4.4);
      scene.add(goldKey);
      const purpleRim = new THREE.PointLight(0xb6a6c4, 24, 20);
      purpleRim.position.set(-3.2, -2.0, 3.4);
      scene.add(purpleRim);

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: locked ? 0x3b3344 : 0x6b587c,
        emissive: locked ? 0x1e1a24 : 0x352b3f,
        emissiveIntensity: 0.4,
        roughness: 0.15,
        metalness: 0.16,
        transparent: true,
        opacity: locked ? 0.56 : 0.72,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      });

      const goldMat = new THREE.MeshStandardMaterial({
        color: locked ? 0x8d7236 : 0xf3bf4c,
        emissive: locked ? 0x2c220c : 0x987121,
        emissiveIntensity: locked ? 0.15 : 0.55,
        metalness: 0.88,
        roughness: 0.22,
      });

      const wireGold = new THREE.LineBasicMaterial({
        color: locked ? 0x8d7236 : 0xfcebc4,
        transparent: true,
        opacity: locked ? 0.35 : 0.72,
      });

      const hero = new THREE.Group();
      scene.add(hero);

      const orbiters: THREE.Mesh[] = [];

      if (roundId === 1) {
        // ROUND 1: Imagination Prism + Golden Core + Spark Shards
        const prismGeo = new THREE.IcosahedronGeometry(1.18, 0);
        const prism = new THREE.Mesh(prismGeo, glassMat);
        hero.add(prism);
        hero.add(new THREE.LineSegments(new THREE.EdgesGeometry(prismGeo), wireGold));

        const coreGeo = new THREE.OctahedronGeometry(0.5, 0);
        const core = new THREE.Mesh(coreGeo, goldMat);
        hero.add(core);

        const ringGeo = new THREE.TorusGeometry(1.66, 0.025, 12, 64);
        const ring = new THREE.Mesh(ringGeo, goldMat);
        ring.rotation.x = Math.PI * 0.42;
        hero.add(ring);

        for (let i = 0; i < 6; i++) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
          hero.add(shard);
          orbiters.push(shard);
        }
      } else if (roundId === 2) {
        // ROUND 2: Twin Sculpted Glass Masks/Discs + Interlocking Gyroscope Rings
        const maskAGeo = new THREE.DodecahedronGeometry(0.76, 0);
        const maskA = new THREE.Mesh(maskAGeo, glassMat);
        maskA.scale.set(0.86, 1.15, 0.45);
        maskA.position.set(-0.56, 0.14, 0.2);
        maskA.rotation.z = 0.22;
        hero.add(maskA);
        const edgeA = new THREE.LineSegments(new THREE.EdgesGeometry(maskAGeo), wireGold);
        edgeA.scale.copy(maskA.scale);
        edgeA.position.copy(maskA.position);
        edgeA.rotation.copy(maskA.rotation);
        hero.add(edgeA);

        const maskBGeo = new THREE.DodecahedronGeometry(0.72, 0);
        const maskB = new THREE.Mesh(maskBGeo, glassMat);
        maskB.scale.set(0.82, 1.1, 0.45);
        maskB.position.set(0.56, -0.14, -0.2);
        maskB.rotation.z = -0.24;
        hero.add(maskB);
        const edgeB = new THREE.LineSegments(new THREE.EdgesGeometry(maskBGeo), wireGold);
        edgeB.scale.copy(maskB.scale);
        edgeB.position.copy(maskB.position);
        edgeB.rotation.copy(maskB.rotation);
        hero.add(edgeB);

        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.026, 14, 72), goldMat);
        outerRing.rotation.set(1.1, 0.35, 0);
        hero.add(outerRing);

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.02, 14, 72), goldMat);
        innerRing.rotation.set(0.5, -0.85, 0.4);
        hero.add(innerRing);

        for (let i = 0; i < 4; i++) {
          const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), goldMat);
          hero.add(pearl);
          orbiters.push(pearl);
        }
      } else {
        // ROUND 3: Sovereign Championship Crystal Chalice & Floating Crown
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 1.05, 0.24, 6), glassMat);
        base.position.y = -1.08;
        hero.add(base);
        const baseEdge = new THREE.LineSegments(new THREE.EdgesGeometry(base.geometry), wireGold);
        baseEdge.position.copy(base.position);
        hero.add(baseEdge);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.72, 6), goldMat);
        stem.position.y = -0.6;
        hero.add(stem);

        const cupGeo = new THREE.CylinderGeometry(0.92, 0.32, 1.15, 6, 1);
        const cup = new THREE.Mesh(cupGeo, glassMat);
        cup.position.y = 0.25;
        hero.add(cup);
        const cupEdge = new THREE.LineSegments(new THREE.EdgesGeometry(cupGeo), wireGold);
        cupEdge.position.copy(cup.position);
        hero.add(cupEdge);

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
        core.position.y = 0.32;
        hero.add(core);

        const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.036, 12, 6), goldMat);
        crownRing.position.y = 1.18;
        crownRing.rotation.x = Math.PI / 2;
        hero.add(crownRing);

        for (let i = 0; i < 6; i++) {
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 4), goldMat);
          const angle = (i / 6) * Math.PI * 2;
          tip.position.set(Math.cos(angle) * 0.88, 1.38, Math.sin(angle) * 0.88);
          hero.add(tip);
        }

        const halo = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.018, 12, 72), goldMat);
        halo.rotation.x = Math.PI * 0.44;
        halo.position.y = 0.1;
        hero.add(halo);

        for (let i = 0; i < 8; i++) {
          const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldMat);
          hero.add(spark);
          orbiters.push(spark);
        }
      }

      const clock = new THREE.Clock();
      const speedMult = active ? 1.55 : locked ? 0.35 : 1;

      const animate = () => {
        const t = clock.getElapsedTime() * speedMult;
        hero.rotation.y = t * 0.42;
        hero.rotation.x = Math.sin(t * 0.55) * 0.1;
        hero.position.y = Math.sin(t * 0.95) * 0.12;

        orbiters.forEach((orb, idx) => {
          const angle = t * (0.9 + (idx % 2) * 0.25) + (idx / orbiters.length) * Math.PI * 2;
          const rad = roundId === 3 ? 1.72 : 1.6;
          orb.position.set(
            Math.cos(angle) * rad,
            Math.sin(t * 1.4 + idx) * (roundId === 3 ? 0.72 : 0.45),
            Math.sin(angle) * rad * 0.65
          );
          orb.rotation.y = t * 1.8;
          orb.rotation.x = t * 1.2;
        });

        renderer?.render(scene, camera);
        rafId = window.requestAnimationFrame(animate);
      };
      animate();

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 320;
        const h = container.clientHeight || 200;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener("resize", onResize);
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
            obj.geometry?.dispose();
            const m = obj.material;
            if (Array.isArray(m)) m.forEach((x) => x.dispose());
            else m?.dispose();
          }
        });
        renderer?.dispose();
        if (renderer?.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      return undefined;
    }
  }, [roundId, active, locked, reducedMotion]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl">
      {/* Crisp luxury SVG backdrop behind WebGL scene */}
      <img
        src={fallbackSrc}
        alt={`Round ${roundId} crystal sculpture`}
        className={`h-full w-full object-cover transition-transform duration-700 ${
          reducedMotion ? "opacity-90" : "opacity-35"
        } ${locked ? "grayscale-[65%] brightness-75" : ""}`}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-charcoal-900/90 via-transparent to-charcoal-900/25" />
      {!reducedMotion && (
        <div ref={containerRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      )}
    </div>
  );
}
