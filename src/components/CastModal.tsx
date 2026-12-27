import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Eye, RotateCw, User, X } from 'lucide-react';
import { CAST_PROFILES, getCharacterById, type CharacterProfile } from '../game/characters';
import { createDetailedCharacterMesh, type CharacterRig } from '../game/models';

interface CastModalProps {
  activeCharacterId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const rg = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  rg.addColorStop(0, 'rgba(6,10,16,0.82)');
  rg.addColorStop(0.55, 'rgba(6,10,16,0.38)');
  rg.addColorStop(1, 'rgba(6,10,16,0.0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStudioBackdropTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#140c29');
  grad.addColorStop(0.38, '#581c6b');
  grad.addColorStop(0.68, '#d9468f');
  grad.addColorStop(0.88, '#fb9252');
  grad.addColorStop(1.0, '#1e1633');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Vice sunset radial glow behind shoulders
  const sun = ctx.createRadialGradient(256, 260, 20, 256, 260, 210);
  sun.addColorStop(0, 'rgba(255, 226, 150, 0.34)');
  sun.addColorStop(0.55, 'rgba(236, 72, 153, 0.16)');
  sun.addColorStop(1, 'rgba(20, 12, 41, 0.0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CastModal({ activeCharacterId, onSelect, onClose }: CastModalProps) {
  const [selectedId, setSelectedId] = useState(activeCharacterId);
  const [closeup, setCloseup] = useState(true);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const selected: CharacterProfile = getCharacterById(selectedId);

  const studioRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    turntable: THREE.Group;
    ringMat: THREE.MeshStandardMaterial;
    shadowTex: THREE.CanvasTexture;
    charRig: CharacterRig | null;
    yaw: number;
    targetYaw: number;
    dragging: boolean;
    lastX: number;
    closeup: boolean;
  } | null>(null);

  // Mount single reusable Three.js studio turntable
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const width = Math.max(300, host.clientWidth || 440);
    const height = Math.max(340, host.clientHeight || 500);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgTex = makeStudioBackdropTexture();
    scene.background = bgTex;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 1.48, 2.05);
    camera.lookAt(0, 1.36, 0);

    // 3-point Vice sunset studio lighting
    const hemi = new THREE.HemisphereLight(0xfde68a, 0x2e1065, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1cc, 2.25);
    key.position.set(2.2, 3.2, 2.8);
    scene.add(key);

    const magentaRim = new THREE.DirectionalLight(0xec4899, 1.9);
    magentaRim.position.set(-2.6, 2.2, -1.8);
    scene.add(magentaRim);

    const cyanRim = new THREE.DirectionalLight(0x22d3ee, 1.55);
    cyanRim.position.set(2.6, 1.8, -1.6);
    scene.add(cyanRim);

    // Sleek neon pedestal turntable
    const turntable = new THREE.Group();
    scene.add(turntable);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.78, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.28 })
    );
    base.position.y = -0.06;
    turntable.add(base);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.5,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.018, 8, 48), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.004;
    turntable.add(ring);

    const shadowTex = makeContactShadowTexture();

    const state = {
      renderer,
      scene,
      camera,
      turntable,
      ringMat,
      shadowTex,
      charRig: null as CharacterRig | null,
      yaw: 0.18,
      targetYaw: 0.18,
      dragging: false,
      lastX: 0,
      closeup: true,
    };
    studioRef.current = state;

    const onPointerDown = (e: PointerEvent) => {
      state.dragging = true;
      state.lastX = e.clientX;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      state.lastX = e.clientX;
      state.targetYaw += dx * 0.012;
    };
    const onPointerUp = () => {
      state.dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      const nw = Math.max(260, host.clientWidth || 440);
      const nh = Math.max(320, host.clientHeight || 500);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let t = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      t += 0.016;
      if (!state.dragging) {
        state.targetYaw += 0.004;
      }
      state.yaw += (state.targetYaw - state.yaw) * 0.12;
      turntable.rotation.y = state.yaw;

      // Subtle living idle sway on the previewed character
      if (state.charRig) {
        state.charRig.headGroup.rotation.y = Math.sin(t * 0.9) * 0.1;
        state.charRig.leftArm.rotation.z = 0.08 + Math.sin(t * 1.4) * 0.025;
        state.charRig.rightArm.rotation.z = -0.08 - Math.sin(t * 1.4) * 0.025;
        state.charRig.bodyPivot.position.y = Math.sin(t * 1.8) * 0.008;
      }

      const targetCamY = state.closeup ? 1.54 : 1.12;
      const targetCamZ = state.closeup ? 2.18 : 3.55;
      const targetLookY = state.closeup ? 1.44 : 0.94;
      camera.position.y += (targetCamY - camera.position.y) * 0.14;
      camera.position.z += (targetCamZ - camera.position.z) * 0.14;
      camera.lookAt(0, targetLookY, 0);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            m?.dispose();
          }
        }
      });
      shadowTex.dispose();
      bgTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      studioRef.current = null;
    };
  }, []);

  // Swap only the character mesh group when selecting another cast member
  useEffect(() => {
    const st = studioRef.current;
    if (!st) return;

    if (st.charRig) {
      st.turntable.remove(st.charRig.group);
      st.charRig.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            m?.dispose();
          }
        }
      });
      st.charRig = null;
    }

    const rig = createDetailedCharacterMesh(selected, st.shadowTex, false);
    // Face +Z toward studio camera (characters natively face -Z)
    rig.group.rotation.y = Math.PI;
    // Slight confident Vice pose
    rig.leftArm.rotation.x = -0.14;
    rig.rightArm.rotation.x = 0.08;
    st.turntable.add(rig.group);
    st.charRig = rig;

    const col = new THREE.Color(selected.accentHex);
    st.ringMat.color.copy(col);
    st.ringMat.emissive.copy(col);
    st.targetYaw = 0.16;
  }, [selected]);

  useEffect(() => {
    if (studioRef.current) {
      studioRef.current.closeup = closeup;
    }
  }, [closeup]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 8, 18, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Solis Coast Cast Studio"
    >
      <div
        className="w-full max-w-5xl h-[min(90vh,640px)] rounded-xl border border-[#ec4899]/40 overflow-hidden flex flex-col lg:flex-row shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        style={{ backgroundColor: 'rgba(11, 13, 26, 0.98)' }}
      >
        {/* Left: Live 3D Vice Studio Turntable */}
        <div className="relative flex-1 min-h-[280px] lg:min-h-0 flex flex-col bg-[#140c29]">
          <div
            ref={canvasHostRef}
            className="flex-1 w-full h-full cursor-grab active:cursor-grabbing select-none"
          />

          {/* Top overlay: Character Title */}
          <div className="pointer-events-none absolute top-4 left-5 right-5 flex items-start justify-between">
            <div>
              <div
                className="text-[11px] font-bold uppercase tracking-[0.22em]"
                style={{ color: selected.accentHex }}
              >
                {selected.role}
              </div>
              <h2
                className="text-4xl font-extrabold uppercase leading-none tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {selected.name}
              </h2>
              <p className="mt-1 text-xs font-medium text-white/85 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
                {selected.tagline}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCloseup((c) => !c)}
              className="pointer-events-auto cursor-pointer px-3 py-1.5 rounded-md border border-white/25 text-xs font-semibold text-white flex items-center gap-1.5 hover:border-white/50 transition-colors"
              style={{ backgroundColor: 'rgba(12, 14, 28, 0.8)' }}
            >
              <Eye className="w-3.5 h-3.5" />
              {closeup ? 'Full Body' : 'Close-Up'}
            </button>
          </div>

          <div className="pointer-events-none absolute bottom-3 left-5 right-5 flex items-center justify-between text-[11px] font-medium text-white/75">
            <span className="flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5" /> Drag to spin 360°
            </span>
            {selected.id === activeCharacterId && (
              <span className="flex items-center gap-1 font-bold text-[#4ade80]">
                <Check className="w-3.5 h-3.5" /> Active in world
              </span>
            )}
          </div>
        </div>

        {/* Right: 9-Character Ensemble Selector */}
        <div className="w-full lg:w-[430px] border-t lg:border-t-0 lg:border-l border-white/15 flex flex-col">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ec4899]">
                Solis Coast Crew
              </div>
              <h3
                className="text-2xl font-extrabold uppercase tracking-tight text-white leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Cast Studio · {CAST_PROFILES.length} Characters
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cast studio"
              className="cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/80 hover:text-white hover:border-white/45 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3x3 Grid of all 9 Cast Members */}
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-3 gap-2.5 content-start">
            {CAST_PROFILES.map((member) => {
              const isSelected = member.id === selectedId;
              const isActive = member.id === activeCharacterId;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedId(member.id)}
                  className="cursor-pointer text-left rounded-lg border p-2.5 transition-all flex flex-col justify-between min-h-[104px] relative overflow-hidden"
                  style={{
                    backgroundColor: isSelected ? 'rgba(30, 22, 54, 0.96)' : 'rgba(18, 22, 38, 0.85)',
                    borderColor: isSelected ? member.accentHex : 'rgba(255,255,255,0.14)',
                    boxShadow: isSelected ? `0 0 0 1px ${member.accentHex}55` : 'none',
                  }}
                >
                  <div
                    className="h-1 w-full rounded-full mb-2"
                    style={{ backgroundColor: member.accentHex }}
                  />
                  <div>
                    <div className="text-xs font-extrabold text-white leading-tight">
                      {member.name}
                    </div>
                    <div className="mt-0.5 text-[10px] font-medium text-white/65 leading-snug line-clamp-2">
                      {member.role}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[9px] uppercase tracking-wider font-bold">
                    <span style={{ color: member.accentHex }}>
                      {member.playable ? 'Lead' : 'Crew'}
                    </span>
                    {isActive && <span className="text-[#4ade80]">On</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Action Footer */}
          <div className="px-5 py-4 border-t border-white/10 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onSelect(selected.id);
                onClose();
              }}
              className="cursor-pointer flex-1 py-3 px-4 rounded-lg text-sm font-extrabold uppercase tracking-wider text-[#0b0e18] flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
              style={{
                background: `linear-gradient(90deg, ${selected.accentHex}, #fde047)`,
              }}
            >
              <User className="w-4 h-4" />
              Play as {selected.name}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer py-3 px-4 rounded-lg border border-white/20 text-xs font-bold uppercase tracking-wider text-white/80 hover:text-white hover:border-white/40 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
