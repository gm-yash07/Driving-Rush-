import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import type { CameraMode, GraphicsSettings, RenderStats, TimeOfDay, WeaponId } from '../game/types';

interface GraphicsDockProps {
  open: boolean;
  onToggleOpen: () => void;
  settings: GraphicsSettings;
  stats: RenderStats;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  weaponId: WeaponId;
  onUpdateSettings: (partial: Partial<GraphicsSettings>) => void;
  onSelectTime: (tod: TimeOfDay) => void;
  onSelectCamera: (mode: CameraMode) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onRagdoll: () => void;
}

function ToggleBtn({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      className={`cursor-pointer px-2.5 py-1.5 rounded text-[11px] font-semibold border transition-colors ${
        active
          ? 'bg-[#38bdf8]/20 border-[#38bdf8]/70 text-[#e0f2fe]'
          : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
      }`}
    >
      {label}
    </button>
  );
}

/**
 * Single collapsible bottom-center Graphics & Telemetry Dock [H].
 * Solid translucent fill only (zero backdrop-blur over WebGL, zero pulsating dots).
 */
export function GraphicsDock({
  open,
  onToggleOpen,
  settings,
  stats,
  timeOfDay,
  cameraMode,
  weaponId,
  onUpdateSettings,
  onSelectTime,
  onSelectCamera,
  onSelectWeapon,
  onRagdoll,
}: GraphicsDockProps) {
  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-1.5 z-20">
      {open && (
        <div
          className="rounded-lg border border-white/20 px-4 py-3 text-white w-[560px] max-w-[92vw]"
          style={{ backgroundColor: 'rgba(10, 14, 24, 0.92)' }}
        >
          {/* Performance budget readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-white/10 text-[11px] tabular-nums">
            <span className="font-semibold text-white/90 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
              WebGL2 Render Pipeline
            </span>
            <div className="flex items-center gap-3 text-white/80">
              <span>{stats.fps} FPS</span>
              <span className={stats.drawCalls < 200 ? 'text-[#4ade80]' : 'text-[#fbbf24]'}>
                {stats.drawCalls} calls
              </span>
              <span>{(stats.triangles / 1000).toFixed(1)}k tris</span>
              <span>{stats.instancedCount.toLocaleString()} inst</span>
            </div>
          </div>

          {/* Rendering feature toggles */}
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            <ToggleBtn
              label="Planar Reflections"
              active={settings.planarReflections}
              onClick={() => onUpdateSettings({ planarReflections: !settings.planarReflections })}
            />
            <ToggleBtn
              label="Volumetric Fog"
              active={settings.volumetricFog}
              onClick={() => onUpdateSettings({ volumetricFog: !settings.volumetricFog })}
            />
            <ToggleBtn
              label="Raymarched Clouds"
              active={settings.raymarchedClouds}
              onClick={() => onUpdateSettings({ raymarchedClouds: !settings.raymarchedClouds })}
            />
            <ToggleBtn
              label="Bloom"
              active={settings.bloom}
              onClick={() => onUpdateSettings({ bloom: !settings.bloom })}
            />
            <ToggleBtn
              label="ACES Grade"
              active={settings.colorGrading}
              onClick={() => onUpdateSettings({ colorGrading: !settings.colorGrading })}
            />
            <ToggleBtn
              label="Rain"
              active={settings.rain}
              onClick={() => onUpdateSettings({ rain: !settings.rain, wetness: !settings.rain ? 0.92 : 0.45 })}
            />
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 gap-4 mb-2.5 text-[11px]">
            <label className="flex items-center justify-between gap-2 text-white/75">
              <span>Exposure</span>
              <input
                type="range"
                min={0.65}
                max={1.65}
                step={0.05}
                value={settings.exposure}
                onChange={(e) => onUpdateSettings({ exposure: parseFloat(e.target.value) })}
                className="w-28 accent-[#38bdf8] cursor-pointer"
              />
              <span className="w-8 text-right tabular-nums text-white">{settings.exposure.toFixed(2)}</span>
            </label>
            <label className="flex items-center justify-between gap-2 text-white/75">
              <span>Wetness</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.wetness}
                onChange={(e) => onUpdateSettings({ wetness: parseFloat(e.target.value) })}
                className="w-28 accent-[#38bdf8] cursor-pointer"
              />
              <span className="w-8 text-right tabular-nums text-white">{Math.round(settings.wetness * 100)}%</span>
            </label>
          </div>

          {/* Quick Time, Camera, Weapon & Ragdoll triggers */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <div className="flex items-center gap-1">
              {(['golden', 'noon', 'night'] as TimeOfDay[]).map((t) => (
                <ToggleBtn key={t} label={t[0].toUpperCase() + t.slice(1)} active={timeOfDay === t} onClick={() => onSelectTime(t)} />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <ToggleBtn label="3rd Person" active={cameraMode !== 'fp'} onClick={() => onSelectCamera('chase')} />
              <ToggleBtn label="1st Person" active={cameraMode === 'fp'} onClick={() => onSelectCamera('fp')} />
            </div>
            <div className="flex items-center gap-1">
              <ToggleBtn label="Carbine" active={weaponId === 'carbine'} onClick={() => onSelectWeapon('carbine')} />
              <ToggleBtn label="Pistol" active={weaponId === 'pistol'} onClick={() => onSelectWeapon('pistol')} />
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRagdoll();
                }}
                className="cursor-pointer px-2.5 py-1.5 rounded text-[11px] font-semibold border border-[#fb7185]/50 bg-[#fb7185]/15 text-[#fecdd3] hover:bg-[#fb7185]/25"
              >
                Ragdoll [T]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sleek collapsed bottom bar handle */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Toggle Graphics Dock [H]"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleOpen();
        }}
        className="cursor-pointer px-3.5 py-1.5 rounded-md border border-white/20 text-[11px] font-semibold text-white/90 hover:text-white flex items-center gap-2 tabular-nums"
        style={{ backgroundColor: 'rgba(10, 14, 24, 0.82)' }}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
        <span>Graphics [H]</span>
        <span className="text-white/50">·</span>
        <span className={stats.drawCalls < 200 ? 'text-[#4ade80]' : 'text-[#fbbf24]'}>
          {stats.drawCalls} calls
        </span>
        <span className="text-white/50">·</span>
        <span>{stats.fps} FPS</span>
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}
