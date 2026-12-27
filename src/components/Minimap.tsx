import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/types';
import { BUILDINGS, PIER_RECT, ROADS, shorelineXAt } from '../game/worldData';
import { formatCoordKm } from '../game/worldStream';

interface MinimapProps {
  hud: HudSnapshot;
}

const SIZE = 166;
const WORLD_RADIUS = 105; // meters visible from player center to edge

export function Minimap({ hud }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = SIZE;
    const h = SIZE;
    const scale = w / (WORLD_RADIUS * 2);

    const toScreen = (wx: number, wz: number): [number, number] => [
      w * 0.5 + (wx - hud.playerX) * scale,
      h * 0.5 + (wz - hud.playerZ) * scale,
    ];

    const isCore = Math.hypot(hud.worldKmX, hud.worldKmZ) < 0.28;

    // Base radar background
    ctx.clearRect(0, 0, w, h);
    if (isCore) {
      ctx.fillStyle = '#1b262c';
      ctx.fillRect(0, 0, w, h);

      // Draw turquoise ocean east of shoreline curve
      ctx.beginPath();
      ctx.moveTo(w, 0);
      for (let z = hud.playerZ - WORLD_RADIUS - 20; z <= hud.playerZ + WORLD_RADIUS + 20; z += 12) {
        const [sx, sy] = toScreen(shorelineXAt(z), z);
        ctx.lineTo(sx, sy);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = '#0d4e66';
      ctx.fill();

      // Draw golden sand beach band
      ctx.beginPath();
      for (let z = hud.playerZ - WORLD_RADIUS - 20; z <= hud.playerZ + WORLD_RADIUS + 20; z += 12) {
        const [sx, sy] = toScreen(22, z);
        if (z === hud.playerZ - WORLD_RADIUS - 20) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      for (let z = hud.playerZ + WORLD_RADIUS + 20; z >= hud.playerZ - WORLD_RADIUS - 20; z -= 12) {
        const [sx, sy] = toScreen(shorelineXAt(z), z);
        ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fillStyle = '#5c4e38';
      ctx.fill();

      // Draw roads
      ctx.fillStyle = '#3b4552';
      for (const r of ROADS) {
        const [sx, sy] = toScreen(r.x - r.w * 0.5, r.z - r.d * 0.5);
        ctx.fillRect(sx, sy, r.w * scale, r.d * scale);
      }

      // Draw wooden pier
      const [px1, py1] = toScreen(PIER_RECT.minX, PIER_RECT.minZ);
      ctx.fillStyle = '#8b6e50';
      ctx.fillRect(px1, py1, (PIER_RECT.maxX - PIER_RECT.minX) * scale, (PIER_RECT.maxZ - PIER_RECT.minZ) * scale);

      // Draw building footprints
      ctx.fillStyle = '#26333d';
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (const b of BUILDINGS) {
        const [bx, by] = toScreen(b.x - b.w * 0.5, b.z - b.d * 0.5);
        const bw = b.w * scale;
        const bd = b.d * scale;
        ctx.fillRect(bx, by, bw, bd);
        ctx.strokeRect(bx, by, bw, bd);
      }
    } else {
      // Biome-colored outer sector radar with central highway strip
      const biomeBg =
        hud.biomeLabel === 'Keys Causeway'
          ? '#0d4e66'
          : hud.biomeLabel === 'Sunburst Desert'
          ? '#4b3324'
          : hud.biomeLabel === 'Everglade Flats'
          ? '#1e3528'
          : hud.biomeLabel === 'Outer Metropolis'
          ? '#1f293b'
          : '#23322f';
      ctx.fillStyle = biomeBg;
      ctx.fillRect(0, 0, w, h);

      // Subtle sector grid
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      const gridStep = 40;
      const offX = ((-hud.playerX % gridStep) + gridStep) % gridStep;
      const offZ = ((-hud.playerZ % gridStep) + gridStep) % gridStep;
      for (let gx = offX - gridStep; gx < WORLD_RADIUS * 2; gx += gridStep) {
        const sx = gx * scale;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      for (let gz = offZ - gridStep; gz < WORLD_RADIUS * 2; gz += gridStep) {
        const sy = gz * scale;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }

      // Continuous highway ribbon at local x = 0
      const [hx] = toScreen(-8, hud.playerZ);
      ctx.fillStyle = '#39424f';
      ctx.fillRect(hx, 0, 16 * scale, h);
      const [cx] = toScreen(0, hud.playerZ);
      ctx.strokeStyle = 'rgba(250,204,21,0.5)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw entities (core landmarks only inside solis-core; vehicles & live NPCs everywhere)
    for (const e of hud.minimapEntities) {
      if (!isCore && (e.kind === 'repair' || e.kind === 'ramp' || e.kind === 'collectible')) {
        continue;
      }
      const [ex, ey] = toScreen(e.x, e.z);
      if (ex < -8 || ex > w + 8 || ey < -8 || ey > h + 8) continue;
      if (e.kind === 'repair') {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'ramp') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
      } else if (e.kind === 'collectible') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'npc') {
        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = '#0b1018';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ex, ey, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === 'police') {
        ctx.fillStyle = hud.wantedStars > 0 && Math.floor(Date.now() / 180) % 2 === 0 ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'parked') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      } else {
        ctx.fillStyle = 'rgba(203,213,225,0.6)';
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      }
    }

    // Active mission waypoint (clamped to radar edge so player always knows direction!)
    if (hud.activeWaypoint) {
      let [wx, wy] = toScreen(hud.activeWaypoint.x, hud.activeWaypoint.z);
      const dx = wx - w * 0.5;
      const dy = wy - h * 0.5;
      const d = Math.hypot(dx, dy);
      const maxR = w * 0.5 - 10;
      if (d > maxR) {
        wx = w * 0.5 + (dx / d) * maxR;
        wy = h * 0.5 + (dy / d) * maxR;
      }
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0b1018';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wx, wy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player heading arrow at center
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-hud.playerYaw);
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0b1018';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud]);

  return (
    <div className="flex flex-col gap-1">
      <div
        className="relative overflow-hidden border border-white/25 bg-[#0f1720] shadow-2xl"
        style={{ width: SIZE, height: SIZE, borderRadius: 10 }}
      >
        <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block" />
        <div className="pointer-events-none absolute top-1.5 left-2 text-[10px] font-semibold tracking-wider text-white/80 hud-text-shadow">
          N
        </div>
        <div className="pointer-events-none absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px] font-semibold text-white/90 hud-text-shadow truncate">
          <span className="truncate">{hud.biomeLabel}</span>
        </div>
      </div>
      <div
        className="text-[10px] font-medium text-white/75 hud-text-shadow tabular-nums truncate"
        style={{ width: SIZE }}
      >
        {formatCoordKm(hud.worldKmX)}, {formatCoordKm(hud.worldKmZ)}
      </div>
    </div>
  );
}
