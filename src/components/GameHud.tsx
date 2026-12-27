import { Camera, Map as MapIcon, Pause, RotateCcw, Sun, Users, Volume2, VolumeX } from 'lucide-react';
import type { CameraMode, GraphicsSettings, HudSnapshot, TimeOfDay, WeaponId } from '../game/types';
import { GraphicsDock } from './GraphicsDock';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  dockOpen: boolean;
  onToggleDock: () => void;
  onUpdateSettings: (partial: Partial<GraphicsSettings>) => void;
  onSelectCamera: (mode: CameraMode) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onRagdoll: () => void;
  onCycleTime: (tod: TimeOfDay) => void;
  onCycleCamera: () => void;
  onSwitchCharacter: () => void;
  onOpenAtlas: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

const NEXT_TIME: Record<TimeOfDay, TimeOfDay> = {
  golden: 'noon',
  noon: 'night',
  night: 'golden',
};

function StarIcon({ active, evading }: { active: boolean; evading: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]" aria-hidden="true">
      <path
        d="M12 2.5l2.85 5.8 6.4.93-4.63 4.51 1.09 6.36L12 17.1l-5.71 3 1.09-6.36-4.63-4.51 6.4-.93L12 2.5z"
        fill={active ? (evading ? '#38bdf8' : '#fbbf24') : 'rgba(15,23,36,0.55)'}
        stroke={active ? '#0b1018' : 'rgba(255,255,255,0.28)'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GameHud({
  hud,
  dockOpen,
  onToggleDock,
  onUpdateSettings,
  onSelectCamera,
  onSelectWeapon,
  onRagdoll,
  onCycleTime,
  onCycleCamera,
  onSwitchCharacter,
  onOpenAtlas,
  onToggleMute,
  onPause,
  onRestart,
}: GameHudProps) {
  const gearLabel = hud.gear === 0 ? 'R' : String(hud.gear);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Top-Center Active Mission Objective Banner */}
      {hud.missionActive && (
        <div
          className="absolute top-4 left-1/2 -translate-x-1/2 px-5 py-2 rounded-md border border-white/15 flex items-center gap-4"
          style={{ backgroundColor: 'rgba(10, 14, 24, 0.78)' }}
        >
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#fbbf24] font-semibold">
              {hud.missionTitle} · {hud.missionCheckpointIndex}/{hud.missionCheckpointTotal}
            </div>
            <div className="text-sm font-semibold text-white whitespace-nowrap">
              {hud.missionCheckpointLabel}
            </div>
          </div>
          <div className="h-7 w-px bg-white/15" aria-hidden="true" />
          <div className="text-right tabular-nums">
            <div className="text-xs font-semibold text-white/90">{hud.missionDistance}m</div>
            <div
              className={`text-xs font-bold ${
                hud.missionTimeLeft < 15 ? 'text-[#f87171]' : 'text-[#fbbf24]'
              }`}
            >
              {Math.ceil(hud.missionTimeLeft)}s
            </div>
          </div>
        </div>
      )}

      {/* Top-Right Cash, Wanted Stars & Square Utility Controls */}
      <div className="absolute top-4 right-5 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Cast Studio [V]"
            title="Open Cast Studio [V]"
            onClick={(e) => {
              e.currentTarget.blur();
              onSwitchCharacter();
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open world atlas [G]"
            title="Open world atlas [G]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAtlas();
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            <MapIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cycle time of day"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTime(NEXT_TIME[hud.timeOfDay]);
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            <Sun className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cycle camera angle"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart run"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="focus-ring cursor-pointer w-9 h-9 rounded-md border border-white/20 flex items-center justify-center text-white/90 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.76)' }}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Cash Counter */}
        <div
          className="hud-numeral text-4xl font-extrabold leading-none text-[#4ade80]"
          aria-label={`Cash $${hud.cash}`}
        >
          ${hud.cash.toLocaleString()}
        </div>

        {/* Wanted Heat Stars */}
        <div className="flex items-center gap-0.5" aria-label={`Wanted level ${hud.wantedStars} of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <StarIcon key={n} active={n <= hud.wantedStars} evading={hud.evading} />
          ))}
        </div>
        {hud.evading && hud.wantedStars > 0 && (
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[#7dd3fc] hud-text-shadow">
            Evading Patrols
          </div>
        )}
        <div
          className="px-2.5 py-1.5 rounded-md border border-white/15 text-right tabular-nums"
          style={{ backgroundColor: 'rgba(10, 14, 24, 0.68)' }}
        >
          <div className="text-[11px] font-semibold text-white">
            {hud.characterName} · NPCs {hud.npcCount}
          </div>
          <div className="text-[10px] font-medium text-white/80">
            Stashes {hud.collectiblesFound}/{hud.collectiblesTotal} · Stunts {hud.stuntsCompleted}
          </div>
        </div>
      </div>

      {/* Bottom-Left GPS Radar + Health / Armor Bars */}
      <div className="absolute bottom-5 left-5 flex flex-col gap-1.5">
        <Minimap hud={hud} />
        <div className="flex gap-1.5" style={{ width: 166 }}>
          <div className="flex-1 h-2.5 rounded-sm bg-[#0b1018]/85 border border-white/15 overflow-hidden">
            <div
              className="h-full bg-[#22c55e] transition-transform origin-left duration-100"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.hp / 100))})` }}
            />
          </div>
          <div className="flex-1 h-2.5 rounded-sm bg-[#0b1018]/85 border border-white/15 overflow-hidden">
            <div
              className="h-full bg-[#38bdf8] transition-transform origin-left duration-100"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.armor / 100))})` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom-Right Vehicle Speedometer / On-Foot Context Prompt */}
      <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
        {hud.inVehicle ? (
          <div
            className="px-4 py-3 rounded-lg border border-white/20 min-w-[180px]"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.8)' }}
          >
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-white/65 font-semibold">
                  {hud.vehicleName}
                </div>
                <div className="flex items-baseline gap-1.5 leading-none">
                  <span className="hud-numeral text-5xl font-extrabold text-white">
                    {hud.speedMph}
                  </span>
                  <span className="text-xs font-bold uppercase text-white/70">MPH</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-white/60">Gear</div>
                <div
                  className="text-2xl font-extrabold leading-none text-[#fbbf24] tabular-nums"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {gearLabel}
                </div>
              </div>
            </div>

            {/* Nitro Boost Bar */}
            <div className="mt-2.5 flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#38bdf8]">
                N2O
              </span>
              <div className="flex-1 h-2 rounded-sm bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-transform origin-left duration-75"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.nitro / 100))})` }}
                />
              </div>
            </div>
            {hud.drifting && (
              <div className="mt-1.5 text-right text-[11px] font-bold uppercase tracking-wider text-[#fbbf24]">
                Drift Slide
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-end gap-2">
            {hud.nearbyNpcName && (
              <div
                className="px-4 py-2 rounded-md border border-[#fb7185]/55 text-sm font-semibold text-white"
                style={{ backgroundColor: 'rgba(10, 14, 24, 0.85)' }}
              >
                Press <span className="text-[#fbbf24] font-bold">F</span> to talk to {hud.nearbyNpcName}
                {hud.nearbyNpcRole ? (
                  <span className="text-white/70 font-normal"> ({hud.nearbyNpcRole})</span>
                ) : null}
              </div>
            )}
            {hud.nearbyVehicleName && !hud.nearbyNpcName && (
              <div
                className="px-4 py-2 rounded-md border border-[#fbbf24]/50 text-sm font-semibold text-white"
                style={{ backgroundColor: 'rgba(10, 14, 24, 0.85)' }}
              >
                Press <span className="text-[#fbbf24] font-bold">F</span> to drive {hud.nearbyVehicleName}
              </div>
            )}
            <div
              className="px-3.5 py-2 rounded-md border border-white/15 w-40"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.78)' }}
            >
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#38bdf8]">
                  {hud.weaponId === 'carbine' ? 'M4-X Carbine' : 'Viper .45'}
                </span>
                <span className="text-[10px] text-white/55">[1/2]</span>
              </div>
              <div className="flex items-baseline justify-between tabular-nums">
                <span className="hud-numeral text-2xl font-extrabold text-white leading-none">
                  {hud.reloading ? 'RLD' : hud.ammo}
                </span>
                <span className="text-xs text-white/60">/ {hud.magSize}</span>
              </div>
              <div className="mt-1 text-[10px] text-white/65">
                {hud.cameraMode === 'fp' ? 'Click / J Fire · R Reload' : 'C: 1st Person · J Fire'}
              </div>
            </div>
            <div
              className="px-3.5 py-2 rounded-md border border-white/15 w-40"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.72)' }}
            >
              <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-white/75 mb-1">
                <span>Stamina</span>
                <span className="tabular-nums">{hud.stamina}%</span>
              </div>
              <div className="h-1.5 rounded-sm bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#f59e0b] transition-transform origin-left duration-75"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.stamina / 100))})` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Minimal Crosshair for First-Person / ADS */}
      {!hud.inVehicle && (hud.cameraMode === 'fp' || hud.aiming) && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
          <div className="relative w-5 h-5">
            <div className="absolute top-1/2 left-0 w-1.5 h-[1.5px] -translate-y-1/2 bg-white/90" />
            <div className="absolute top-1/2 right-0 w-1.5 h-[1.5px] -translate-y-1/2 bg-white/90" />
            <div className="absolute left-1/2 top-0 h-1.5 w-[1.5px] -translate-x-1/2 bg-white/90" />
            <div className="absolute left-1/2 bottom-0 h-1.5 w-[1.5px] -translate-x-1/2 bg-white/90" />
            <div className="absolute top-1/2 left-1/2 w-1 h-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#38bdf8]" />
          </div>
        </div>
      )}

      {/* Collapsible Bottom-Center Graphics & Telemetry Dock */}
      <GraphicsDock
        open={dockOpen}
        onToggleOpen={onToggleDock}
        settings={hud.graphics}
        stats={hud.stats}
        timeOfDay={hud.timeOfDay}
        cameraMode={hud.cameraMode}
        weaponId={hud.weaponId}
        onUpdateSettings={onUpdateSettings}
        onSelectTime={onCycleTime}
        onSelectCamera={onSelectCamera}
        onSelectWeapon={onSelectWeapon}
        onRagdoll={onRagdoll}
      />

      {/* Transient Event Toast (Hidden while GraphicsDock is expanded to avoid overlap) */}
      {hud.toast && !dockOpen && (
        <div
          key={hud.toast.id}
          className="absolute bottom-16 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-md border text-center"
          style={{
            backgroundColor: 'rgba(10, 14, 24, 0.88)',
            borderColor:
              hud.toast.tone === 'gold'
                ? 'rgba(250,204,21,0.55)'
                : hud.toast.tone === 'danger'
                ? 'rgba(248,113,113,0.55)'
                : hud.toast.tone === 'success'
                ? 'rgba(74,222,128,0.55)'
                : 'rgba(255,255,255,0.2)',
          }}
        >
          <div className="text-sm font-bold text-white whitespace-nowrap">{hud.toast.title}</div>
          {hud.toast.sub && (
            <div className="text-xs text-white/75 whitespace-nowrap">{hud.toast.sub}</div>
          )}
        </div>
      )}
    </div>
  );
}
