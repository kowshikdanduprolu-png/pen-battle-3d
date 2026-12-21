import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RARITY_STYLE } from '../data/pens';
import { buildPenMesh, type BuiltPen } from '../game/penBuilder';
import type { PenSpec } from '../types/game';

interface PenPreview3DProps {
  pen: PenSpec;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Single dedicated rotating 3D showcase turntable for the Pen Shop.
 * Avoids mounting 32 separate WebGL contexts (keeps Android mobile rock-solid!).
 */
export function PenPreview3D({ pen }: PenPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const penHolderRef = useRef<{
    scene: THREE.Scene;
    built: BuiltPen | null;
    pedestalRingMat: THREE.MeshBasicMaterial;
    glowLight: THREE.PointLight;
  } | null>(null);
  const spinOffsetRef = useRef(0);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  // Mount Three.js renderer once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const isSoftwareGl = detectSoftwareWebGL();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const w = Math.max(mount.clientWidth, 240);
    const h = Math.max(mount.clientHeight, 160);
    renderer.setSize(w, h, false);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 10);
    camera.position.set(0, 0.16, 0.62);
    camera.lookAt(0, 0.015, 0);

    // 3-point studio lighting + rarity pedestal underlight
    const hemi = new THREE.HemisphereLight(0xdbeeff, 0x1e293b, 0.9);
    const key = new THREE.DirectionalLight(0xfff5e0, 2.4);
    key.position.set(1.4, 2.2, 2.0);
    const rim = new THREE.DirectionalLight(0x93c5fd, 1.15);
    rim.position.set(-1.6, 1.0, -1.6);
    const glowLight = new THREE.PointLight(0xfacc15, 2.0, 2.0);
    glowLight.position.set(0, -0.08, 0.18);
    scene.add(hemi, key, rim, glowLight);

    // Sleek dark glowing gaming pedestal disc (matching the 20 Exclusive Pens showcase!)
    const discGeo = new THREE.CylinderGeometry(0.185, 0.21, 0.018, 40);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.85,
      roughness: 0.22,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.1;
    scene.add(disc);

    const ringGeo = new THREE.TorusGeometry(0.19, 0.006, 10, 48);
    const pedestalRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
    });
    const ring = new THREE.Mesh(ringGeo, pedestalRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.09;
    scene.add(ring);

    const holder = {
      scene,
      built: null as BuiltPen | null,
      pedestalRingMat,
      glowLight,
    };
    penHolderRef.current = holder;

    // Build initial pen
    const rarityHex = new THREE.Color(RARITY_STYLE[pen.rarity].color).getHex();
    pedestalRingMat.color.setHex(rarityHex);
    glowLight.color.setHex(rarityHex);
    const built = buildPenMesh(pen);
    built.group.position.set(0, 0.02, 0);
    built.group.rotation.set(0.15, 0.35, 0.28);
    built.group.scale.setScalar(1.18);
    scene.add(built.group);
    holder.built = built;

    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTime = performance.now();

    const resizeObs = new ResizeObserver(() => {
      if (disposed) return;
      const rw = Math.max(mount.clientWidth, 200);
      const rh = Math.max(mount.clientHeight, 140);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    });
    resizeObs.observe(mount);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (holder.built) {
        const autoSpin = draggingRef.current ? 0 : elapsed * 0.65;
        holder.built.group.rotation.y = autoSpin + spinOffsetRef.current;
        holder.built.group.position.y = 0.025 + Math.sin(elapsed * 2.1) * 0.012;
        holder.built.animate?.(elapsed);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      if (holder.built) {
        scene.remove(holder.built.group);
        holder.built.dispose();
        holder.built = null;
      }
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      pedestalRingMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      penHolderRef.current = null;
    };
    // Mount once; swapping pen happens in the effect below!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap 3D pen cleanly whenever the inspected pen changes
  useEffect(() => {
    const holder = penHolderRef.current;
    if (!holder) return;
    if (holder.built) {
      holder.scene.remove(holder.built.group);
      holder.built.dispose();
    }
    const rarityHex = new THREE.Color(RARITY_STYLE[pen.rarity].color).getHex();
    holder.pedestalRingMat.color.setHex(rarityHex);
    holder.glowLight.color.setHex(rarityHex);

    const next = buildPenMesh(pen);
    next.group.position.set(0, 0.025, 0);
    next.group.rotation.set(0.15, spinOffsetRef.current, 0.28);
    next.group.scale.setScalar(1.18);
    holder.scene.add(next.group);
    holder.built = next;
  }, [pen]);

  const rarityStyle = RARITY_STYLE[pen.rarity];

  return (
    <div
      className="relative h-44 w-full sm:h-52 overflow-hidden rounded-2xl border select-none cursor-grab active:cursor-grabbing"
      style={{
        borderColor: rarityStyle.border,
        background: `radial-gradient(circle at 50% 62%, ${rarityStyle.glow} 0%, rgba(15,23,42,0.92) 60%, #070b14 100%)`,
        touchAction: 'none',
      }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        spinOffsetRef.current += dx * 0.015;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    >
      <div ref={mountRef} className="h-full w-full" aria-label={`3D rotating preview of ${pen.name}`} />
      <div className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] font-semibold text-white/60">
        Drag to rotate 3D
      </div>
    </div>
  );
}
