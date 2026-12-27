import { useState } from 'react';
import { motion } from 'framer-motion';
import { CATEGORY_META, type ExpenseCategory } from '../types/finance';
import { formatEUR } from '../lib/format';
import { usePuchitoStore } from '../store/usePuchitoStore';

interface SnorlaxChartProps {
  byCategory: Record<ExpenseCategory, number>;
  totalActual: number;
  spentPct: number;
}

const RADIUS = 50;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 7;

const ORDER: ExpenseCategory[] = ['fixed', 'leisure', 'savings', 'debt'];

export function SnorlaxChart({ byCategory, totalActual, spentPct }: SnorlaxChartProps) {
  const { theme } = usePuchitoStore();
  const isDark = theme === 'dark';
  const [selected, setSelected] = useState<ExpenseCategory | null>(null);

  const nonZero = ORDER.filter((cat) => byCategory[cat] > 0);
  const gapTotal = nonZero.length > 1 ? nonZero.length * GAP : 0;
  const usableCircumference = Math.max(10, CIRCUMFERENCE - gapTotal);

  let cumulativeOffset = 0;
  const segments = nonZero.map((cat) => {
    const share = totalActual > 0 ? byCategory[cat] / totalActual : 0;
    const rawLength = share * usableCircumference;
    const seg = {
      key: cat,
      color: CATEGORY_META[cat].chartColor,
      value: byCategory[cat],
      length: Math.max(4, rawLength),
      offset: -cumulativeOffset,
    };
    cumulativeOffset += rawLength + GAP;
    return seg;
  });

  const activeMeta = selected ? CATEGORY_META[selected] : null;
  const activeValue = selected ? byCategory[selected] : 0;

  const outlineColor = isDark ? '#7C65E8' : '#1D3E48';
  const faceFill = isDark ? '#2B2742' : '#FAF3E3';
  const eyeColor = isDark ? '#E9E3FF' : '#1D3E48';

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[200px] w-[212px]">
        <svg
          viewBox="0 0 220 210"
          className={`h-full w-full ${
            isDark
              ? 'drop-shadow-[0_0_16px_rgba(124,101,232,0.45)]'
              : 'drop-shadow-[0_10px_18px_rgba(36,75,88,0.20)]'
          }`}
          role="img"
          aria-label={`Gráfico Snorlax: ${spentPct}% del presupuesto usado`}
        >
          <defs>
            <linearGradient id="snorlaxBodyLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B7889" />
              <stop offset="100%" stopColor="#234E5B" />
            </linearGradient>
            <linearGradient id="snorlaxBodyDark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#342E57" />
              <stop offset="100%" stopColor="#1B1830" />
            </linearGradient>
            <radialGradient id="snorlaxBellyLight" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="100%" stopColor="#F0E2C6" />
            </radialGradient>
            <radialGradient id="snorlaxBellyDark" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#2C2846" />
              <stop offset="100%" stopColor="#1E1B31" />
            </radialGradient>
          </defs>

          {/* Ears */}
          <path
            d="M72 48 L64 16 Q64 10 71 14 L92 34 Z"
            fill={isDark ? 'url(#snorlaxBodyDark)' : 'url(#snorlaxBodyLight)'}
            stroke={outlineColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M148 48 L156 16 Q156 10 149 14 L128 34 Z"
            fill={isDark ? 'url(#snorlaxBodyDark)' : 'url(#snorlaxBodyLight)'}
            stroke={outlineColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Body */}
          <ellipse
            cx="110"
            cy="132"
            rx="84"
            ry="70"
            fill={isDark ? 'url(#snorlaxBodyDark)' : 'url(#snorlaxBodyLight)'}
            stroke={outlineColor}
            strokeWidth="2.5"
          />

          {/* Paws */}
          <path
            d="M28 118 Q10 128 16 150 Q24 162 42 152"
            fill={isDark ? 'url(#snorlaxBodyDark)' : 'url(#snorlaxBodyLight)'}
            stroke={outlineColor}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M192 118 Q210 128 204 150 Q196 162 178 152"
            fill={isDark ? 'url(#snorlaxBodyDark)' : 'url(#snorlaxBodyLight)'}
            stroke={outlineColor}
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Feet */}
          <ellipse cx="64" cy="196" rx="22" ry="12" fill={faceFill} stroke={outlineColor} strokeWidth="2.2" />
          <ellipse cx="156" cy="196" rx="22" ry="12" fill={faceFill} stroke={outlineColor} strokeWidth="2.2" />
          <circle cx="64" cy="197" r="6" fill={isDark ? '#6D5BD0' : '#C9A882'} opacity="0.48" />
          <circle cx="156" cy="197" r="6" fill={isDark ? '#6D5BD0' : '#C9A882'} opacity="0.48" />

          {/* Head */}
          <ellipse
            cx="110"
            cy="52"
            rx="46"
            ry="32"
            fill={isDark ? 'url(#snorlaxBodyDark)' : 'url(#snorlaxBodyLight)'}
            stroke={outlineColor}
            strokeWidth="2.5"
          />

          {/* Face mask */}
          <path
            d="M78 52 Q78 30 96 34 Q110 38 124 34 Q142 30 142 52 Q142 74 110 74 Q78 74 78 52 Z"
            fill={faceFill}
            stroke={outlineColor}
            strokeWidth="1.8"
          />

          {/* Eyes */}
          <path
            d="M88 47 Q95 43 102 47"
            fill="none"
            stroke={eyeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M118 47 Q125 43 132 47"
            fill="none"
            stroke={eyeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Smile + tiny fangs */}
          <path
            d="M100 60 Q110 64 120 60"
            fill="none"
            stroke={eyeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M102 60.5 L104.5 56.5 L106.5 61 Z" fill="#FFFFFF" stroke={outlineColor} strokeWidth="1" />
          <path d="M113.5 61 L115.5 56.5 L118 60.5 Z" fill="#FFFFFF" stroke={outlineColor} strokeWidth="1" />

          {/* Belly */}
          <ellipse
            cx="110"
            cy="136"
            rx="68"
            ry="58"
            fill={isDark ? 'url(#snorlaxBellyDark)' : 'url(#snorlaxBellyLight)'}
            stroke={outlineColor}
            strokeWidth="2.2"
            onClick={() => setSelected(null)}
            className="cursor-pointer"
          />

          {/* Ring Chart */}
          <g transform="translate(110, 136) rotate(-90)">
            <circle
              r={RADIUS}
              fill="none"
              stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(35,31,27,0.10)'}
              strokeWidth="13"
            />
            {segments.map((seg) => {
              const isSelected = selected === seg.key;
              const isDimmed = selected !== null && !isSelected;
              return (
                <motion.circle
                  key={seg.key}
                  r={RADIUS}
                  fill="none"
                  stroke={seg.color}
                  strokeLinecap="round"
                  initial={{ strokeDasharray: `0 ${CIRCUMFERENCE}`, strokeDashoffset: seg.offset }}
                  animate={{
                    strokeDasharray: `${seg.length} ${CIRCUMFERENCE}`,
                    strokeDashoffset: seg.offset,
                    strokeWidth: isSelected ? 17 : 13,
                    opacity: isDimmed ? 0.32 : 1,
                  }}
                  transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected((prev) => (prev === seg.key ? null : seg.key));
                  }}
                />
              );
            })}
          </g>
        </svg>

        {/* Belly Readout */}
        <button
          type="button"
          onClick={() => setSelected(null)}
          aria-label="Restablecer vista del gráfico"
          className="pointer-events-auto absolute left-1/2 top-[129px] flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center text-center"
        >
          {activeMeta ? (
            <>
              <span
                style={{ color: isDark ? '#EAE4FF' : activeMeta.text }}
                className="text-[10px] font-bold uppercase tracking-wide"
              >
                {activeMeta.shortLabel}
              </span>
              <span className="font-display text-[20px] font-semibold leading-tight text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]">
                {formatEUR(activeValue)}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#524940] dark:text-[#BEB8CE]">
                Uso
              </span>
              <span className="font-display text-[26px] font-semibold leading-none text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]">
                {spentPct}%
              </span>
            </>
          )}
        </button>
      </div>

      {/* Distinct Bordered Interactive Legend Pills */}
      <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
        {ORDER.map((cat) => {
          const meta = CATEGORY_META[cat];
          const active = selected === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelected((prev) => (prev === cat ? null : cat))}
              style={{
                backgroundColor: active
                  ? isDark
                    ? '#352E56'
                    : meta.bg
                  : isDark
                    ? '#232036'
                    : '#FFFDF9',
                borderColor: active ? meta.accent : isDark ? '#4E4870' : '#D2C2AE',
                color: isDark ? '#F5F2EB' : active ? meta.text : '#3A322D',
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-2.5 py-0.5 text-[10.5px] font-bold shadow-xs transition active:scale-95"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: meta.chartColor }}
              />
              {meta.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
