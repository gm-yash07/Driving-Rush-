import type { TimeOfDay } from '../game/types';

interface TitleScreenProps {
  timeOfDay: TimeOfDay;
  bestCash: number;
  onStart: () => void;
  onSelectTime: (tod: TimeOfDay) => void;
}

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'golden', label: 'Golden Hour' },
  { id: 'noon', label: 'Midday' },
  { id: 'night', label: 'Vice Night' },
];

export function TitleScreen({ timeOfDay, bestCash, onStart, onSelectTime }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Subtle left-side contrast scrim so typography floats cleanly over bright coastal skies */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(10,14,24,0.72) 0%, rgba(10,14,24,0.38) 38%, rgba(10,14,24,0.0) 68%)',
        }}
      />

      {/* Asymmetric Left-Third Hero Lockup */}
      <div className="relative z-10 flex flex-1 items-center px-8 sm:px-14 lg:px-20">
        <div className="max-w-lg pointer-events-auto">
          {/* Bespoke Coastal Sunset SVG Wordmark Emblem */}
          <svg
            viewBox="0 0 420 132"
            className="w-[310px] sm:w-[390px] h-auto mb-6 drop-shadow-[0_10px_28px_rgba(0,0,0,0.65)]"
            role="img"
            aria-label="Solis Coast"
          >
            {/* Sunset horizon accent disc */}
            <defs>
              <clipPath id="solisSunClip">
                <rect x="0" y="0" width="420" height="72" />
              </clipPath>
            </defs>
            <g clipPath="url(#solisSunClip)">
              <circle cx="332" cy="68" r="46" fill="#f97352" opacity="0.92" />
              <rect x="280" y="42" width="108" height="4.5" fill="#0b1018" opacity="0.28" />
              <rect x="280" y="53" width="108" height="5" fill="#0b1018" opacity="0.34" />
              <rect x="280" y="64" width="108" height="5.5" fill="#0b1018" opacity="0.4" />
            </g>
            {/* Minimal palm silhouette accent */}
            <path
              d="M352 72 Q358 46 350 28 M350 28 Q336 22 326 32 M350 28 Q364 18 378 28 M350 28 Q344 12 332 14 M350 28 Q362 12 372 16"
              stroke="#0c121e"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <text
              x="2"
              y="74"
              fill="#f8fafc"
              stroke="#0b1018"
              strokeWidth="5"
              paintOrder="stroke fill"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="82"
              letterSpacing="1"
            >
              SOLIS
            </text>
            <text
              x="4"
              y="122"
              fill="#fbbf24"
              stroke="#0b1018"
              strokeWidth="4"
              paintOrder="stroke fill"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="700"
              fontSize="48"
              letterSpacing="10"
            >
              COAST
            </text>
            <line x1="6" y1="84" x2="292" y2="84" stroke="#f97352" strokeWidth="3.5" />
          </svg>

          {/* Primary Play Action */}
          <div className="flex flex-wrap items-center gap-4 mb-7">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="focus-ring cursor-pointer px-10 py-3.5 rounded-md bg-[#f97352] hover:bg-[#fb8567] active:bg-[#e55f3e] text-[#0c111d] font-bold text-lg tracking-wider uppercase transition-colors shadow-[0_10px_28px_rgba(249,115,82,0.35)] whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Play
            </button>
            {bestCash > 2500 && (
              <div className="text-sm font-medium text-white/85 hud-text-shadow tabular-nums">
                Best Run: ${bestCash.toLocaleString()}
              </div>
            )}
          </div>

          {/* Lighting / Atmosphere Selector */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-md border border-white/20"
            style={{ backgroundColor: 'rgba(10, 14, 22, 0.72)' }}
            role="group"
            aria-label="Time of day lighting"
          >
            {TIME_OPTIONS.map((opt) => {
              const active = timeOfDay === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectTime(opt.id)}
                  className={`focus-ring cursor-pointer px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#f8fafc] text-[#0b1018]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Flat Borderless Bottom Control Hint */}
      <div className="relative z-10 px-8 sm:px-14 lg:px-20 pb-6 text-xs sm:text-sm font-medium text-white/80 hud-text-shadow">
        WASD Drive &amp; Move · F Enter Car / Talk · V Switch Character · G World Atlas · Space Drift / Jump · Shift Nitro
      </div>
    </div>
  );
}
