import { Compass, MapPin, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import {
  BIOME_LABELS,
  MAP_HALF_KM,
  MAP_SPAN_KM,
  WORLD_WARP_ZONES,
  formatCoordKm,
  type BiomeKind,
} from '../game/worldStream';

interface AtlasModalProps {
  hud: HudSnapshot;
  onWarp: (zoneId: string) => void;
  onClose: () => void;
}

const BIOME_SWATCH: Record<BiomeKind, string> = {
  'solis-core': '#f97352',
  'palm-suburbs': '#14b8a6',
  'keys-causeway': '#0ea5e9',
  everglades: '#22c55e',
  'sunburst-desert': '#f59e0b',
  'metro-edge': '#a78bfa',
};

export function AtlasModal({ hud, onWarp, onClose }: AtlasModalProps) {
  const playerPctX = Math.max(
    4,
    Math.min(96, 50 + (hud.worldKmX / MAP_HALF_KM) * 44)
  );
  const playerPctY = Math.max(
    6,
    Math.min(94, 50 + (hud.worldKmZ / MAP_HALF_KM) * 44)
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Solis Coast World Atlas"
    >
      <div
        className="w-full max-w-4xl rounded-xl border border-white/20 shadow-2xl overflow-hidden text-white"
        style={{ backgroundColor: 'rgba(13, 19, 30, 0.96)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#fbbf24]">
              <Compass className="w-3.5 h-3.5" />
              <span>Global Atlas · {MAP_SPAN_KM.toLocaleString()} km Span</span>
            </div>
            <h2
              className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-wide leading-none"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {hud.biomeLabel}
            </h2>
            <p className="mt-1 text-xs text-white/70 tabular-nums">
              Current Position: {formatCoordKm(hud.worldKmX)} E/W · {formatCoordKm(hud.worldKmZ)} N/S
            </p>
          </div>
          <button
            type="button"
            aria-label="Close world atlas"
            onClick={onClose}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
          {/* Interactive Planetary Map Overview */}
          <div className="md:col-span-5 p-5 border-b md:border-b-0 md:border-r border-white/10 flex flex-col justify-between gap-4">
            <div
              className="relative aspect-square w-full rounded-lg border border-white/15 overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(14,78,102,0.55) 0%, rgba(16,28,42,0.95) 75%)',
              }}
            >
              {/* Coordinate Grid */}
              <div
                className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
                  backgroundSize: '25% 25%',
                }}
              />
              {/* Axis labels */}
              <span className="absolute top-1.5 left-1/2 -translate-x-1/2 text-[9px] font-semibold tracking-wider text-white/50">
                -5,000,000 km
              </span>
              <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] font-semibold tracking-wider text-white/50">
                +5,000,000 km
              </span>
              <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[9px] font-semibold text-white/50 -rotate-90 origin-center">
                -5M
              </span>
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-semibold text-white/50 rotate-90 origin-center">
                +5M
              </span>

              {/* Warp Zone Pins */}
              {WORLD_WARP_ZONES.map((z) => {
                // Spread close core zones slightly using visual offsets so pins don't overlap
                const baseX = 50 + (z.originKmX / MAP_HALF_KM) * 44;
                const baseY = 50 + (z.originKmZ / MAP_HALF_KM) * 44;
                const px = Math.max(8, Math.min(92, z.id === 'solis-pier' ? baseX + 5 : baseX));
                const py = Math.max(10, Math.min(90, z.id === 'solis-pier' ? baseY + 4 : baseY));
                return (
                  <button
                    key={z.id}
                    type="button"
                    title={`Warp to ${z.name}`}
                    onClick={() => onWarp(z.id)}
                    className="focus-ring cursor-pointer absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#0b1018] transition-transform hover:scale-125"
                    style={{
                      left: `${px}%`,
                      top: `${py}%`,
                      backgroundColor: BIOME_SWATCH[z.biome],
                    }}
                  />
                );
              })}

              {/* Player Marker */}
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white shadow-lg"
                style={{
                  left: `${playerPctX}%`,
                  top: `${playerPctY}%`,
                  backgroundColor: '#facc15',
                }}
              />
            </div>

            <div className="text-[11px] leading-relaxed text-white/65">
              Zero-jitter floating origin streams seamless 120m sectors across the full 10,000,000 km coast, causeways, wetlands, desert mesas, and frontier skyline.
            </div>
          </div>

          {/* Fast-Travel Destination List */}
          <div className="md:col-span-7 p-4 sm:p-5 max-h-[62vh] overflow-y-auto flex flex-col gap-2">
            {WORLD_WARP_ZONES.map((zone) => {
              const isCurrent =
                hud.biomeLabel === BIOME_LABELS[zone.biome] &&
                Math.hypot(hud.worldKmX - zone.originKmX, hud.worldKmZ - zone.originKmZ) < 1 &&
                (zone.biome !== 'solis-core' ||
                  Math.hypot(hud.playerX - zone.localX, hud.playerZ - zone.localZ) < 35);
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => onWarp(zone.id)}
                  className={`focus-ring cursor-pointer w-full text-left px-4 py-3 rounded-lg border transition-colors flex items-center justify-between gap-4 ${
                    isCurrent
                      ? 'border-[#fbbf24]/70 bg-white/10'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/25'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: BIOME_SWATCH[zone.biome] }}
                      />
                      <span className="font-bold text-sm text-white whitespace-nowrap">
                        {zone.name}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-white/55 font-semibold whitespace-nowrap">
                        {BIOME_LABELS[zone.biome]}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                      <p className="text-xs text-white/70">
                        {zone.desc}
                      </p>
                      <span className="text-[11px] font-medium text-white/55 tabular-nums whitespace-nowrap">
                        {formatCoordKm(zone.originKmX)}, {formatCoordKm(zone.originKmZ)}
                      </span>
                    </div>
                  </div>
                  <MapPin className="w-4 h-4 text-[#fbbf24] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
