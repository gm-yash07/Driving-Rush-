import type { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function StatusModal({ hud, onResume, onRestart, onTitle }: StatusModalProps) {
  const isPause = hud.phase === 'paused';
  const mins = Math.floor(hud.playTime / 60);
  const secs = Math.floor(hud.playTime % 60);
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 12, 20, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isPause ? 'Game Paused' : 'Game Over'}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/20 p-7 text-center shadow-2xl"
        style={{ backgroundColor: 'rgba(13, 19, 30, 0.96)' }}
      >
        <h2
          className={`text-5xl font-extrabold italic uppercase tracking-wide mb-2 ${
            isPause ? 'text-white' : 'text-[#f87171]'
          }`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {isPause ? 'Paused' : hud.gameOverReason === 'busted' ? 'Busted' : 'Wasted'}
        </h2>
        <p className="text-sm text-white/70 mb-6">
          {isPause
            ? `${hud.district} · Solis Coast`
            : 'Your run ended on the streets of Solis Coast.'}
        </p>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 mb-7 text-center">
          <div className="py-3 rounded-lg bg-white/5 border border-white/10">
            <div className="text-[10px] uppercase tracking-wider text-white/60">Cash</div>
            <div
              className="text-2xl font-bold text-[#4ade80] tabular-nums"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ${hud.cash.toLocaleString()}
            </div>
          </div>
          <div className="py-3 rounded-lg bg-white/5 border border-white/10">
            <div className="text-[10px] uppercase tracking-wider text-white/60">Stashes</div>
            <div
              className="text-2xl font-bold text-[#fbbf24] tabular-nums"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {hud.collectiblesFound}/{hud.collectiblesTotal}
            </div>
          </div>
          <div className="py-3 rounded-lg bg-white/5 border border-white/10">
            <div className="text-[10px] uppercase tracking-wider text-white/60">Time</div>
            <div
              className="text-2xl font-bold text-white tabular-nums"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {timeStr}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="focus-ring cursor-pointer w-full py-3 rounded-md bg-[#f97352] hover:bg-[#fb8567] text-[#0b1018] font-bold uppercase tracking-wider transition-colors"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Resume
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="focus-ring cursor-pointer w-full py-3 rounded-md bg-[#f97352] hover:bg-[#fb8567] text-[#0b1018] font-bold uppercase tracking-wider transition-colors"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Try Again
            </button>
          )}
          <div className="flex gap-2.5">
            {isPause && (
              <button
                type="button"
                onClick={onRestart}
                className="focus-ring cursor-pointer flex-1 py-2.5 rounded-md border border-white/20 text-sm font-semibold text-white/90 hover:bg-white/10 transition-colors"
              >
                Restart
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className="focus-ring cursor-pointer flex-1 py-2.5 rounded-md border border-white/20 text-sm font-semibold text-white/90 hover:bg-white/10 transition-colors"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
