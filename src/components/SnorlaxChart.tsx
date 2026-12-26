import { useState } from 'react';
import { motion } from 'framer-motion';
import { CATEGORY_META, type ExpenseCategory } from '../types/finance';
import { formatEUR } from '../lib/format';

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

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[200px] w-[212px]">
        <svg
          viewBox="0 0 220 210"
          className="h-full w-full drop-shadow-[0_10px_18px_rgba(36,75,88,0.18)]"
          role="img"
          aria-label={`Gráfico Snorlax: ${spentPct}% del presupuesto usado`}
        >
          <defs>
            <linearGradient id="snorlaxBodyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B7889" />
              <stop offset="100%" stopColor="#234E5B" />
            </linearGradient>
            <radialGradient id="snorlaxBellyGrad" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="100%" stopColor="#F3E7D0" />
            </radialGradient>
          </defs>

          {/* Left & Right rounded ears */}
          <path
            d="M72 48 L64 16 Q64 10 71 14 L92 34 Z"
            fill="url(#snorlaxBodyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M148 48 L156 16 Q156 10 149 14 L128 34 Z"
            fill="url(#snorlaxBodyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Main plump body */}
          <ellipse
            cx="110"
            cy="132"
            rx="84"
            ry="70"
            fill="url(#snorlaxBodyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.5"
          />

          {/* Cute resting paws hugging sides */}
          <path
            d="M28 118 Q10 128 16 150 Q24 162 42 152"
            fill="url(#snorlaxBodyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M192 118 Q210 128 204 150 Q196 162 178 152"
            fill="url(#snorlaxBodyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Little cream feet */}
          <ellipse cx="64" cy="196" rx="22" ry="12" fill="#F3E7D0" stroke="#1D3E48" strokeWidth="2.2" />
          <ellipse cx="156" cy="196" rx="22" ry="12" fill="#F3E7D0" stroke="#1D3E48" strokeWidth="2.2" />
          <circle cx="64" cy="197" r="6" fill="#C9A882" opacity="0.55" />
          <circle cx="156" cy="197" r="6" fill="#C9A882" opacity="0.55" />

          {/* Round head */}
          <ellipse
            cx="110"
            cy="52"
            rx="46"
            ry="32"
            fill="url(#snorlaxBodyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.5"
          />

          {/* Cream face mask */}
          <path
            d="M78 52 Q78 30 96 34 Q110 38 124 34 Q142 30 142 52 Q142 74 110 74 Q78 74 78 52 Z"
            fill="#FAF3E3"
            stroke="#1D3E48"
            strokeWidth="1.8"
          />

          {/* Peaceful sleepy eyes */}
          <path
            d="M88 47 Q95 43 102 47"
            fill="none"
            stroke="#1D3E48"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M118 47 Q125 43 132 47"
            fill="none"
            stroke="#1D3E48"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Gentle smile + iconic tiny white fangs */}
          <path
            d="M100 60 Q110 64 120 60"
            fill="none"
            stroke="#1D3E48"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M102 60.5 L104.5 56.5 L106.5 61 Z" fill="#FFFFFF" stroke="#1D3E48" strokeWidth="1" />
          <path d="M113.5 61 L115.5 56.5 L118 60.5 Z" fill="#FFFFFF" stroke="#1D3E48" strokeWidth="1" />

          {/* Big cream belly hosting the interactive ring chart */}
          <ellipse
            cx="110"
            cy="136"
            rx="68"
            ry="58"
            fill="url(#snorlaxBellyGrad)"
            stroke="#1D3E48"
            strokeWidth="2.2"
            onClick={() => setSelected(null)}
            className="cursor-pointer"
          />

          {/* Chart Track Ring */}
          <g transform="translate(110, 136) rotate(-90)">
            <circle
              r={RADIUS}
              fill="none"
              stroke="rgba(35,31,27,0.08)"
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
                    opacity: isDimmed ? 0.35 : 1,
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
                style={{ color: activeMeta.text }}
                className="text-[10px] font-bold uppercase tracking-wide"
              >
                {activeMeta.shortLabel}
              </span>
              <span className="font-display text-[20px] font-semibold leading-tight text-[#231F1B] tabular-nums">
                {formatEUR(activeValue)}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#554D45]">
                Uso
              </span>
              <span className="font-display text-[26px] font-semibold leading-none text-[#231F1B] tabular-nums">
                {spentPct}%
              </span>
            </>
          )}
        </button>
      </div>

      {/* Interactive Legend Pills */}
      <div className="mt-1 flex flex-wrap justify-center gap-1.5">
        {ORDER.map((cat) => {
          const meta = CATEGORY_META[cat];
          const active = selected === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelected((prev) => (prev === cat ? null : cat))}
              style={{
                backgroundColor: active ? meta.bg : 'rgba(255,253,250,0.68)',
                borderColor: active ? meta.accent : 'rgba(255,255,255,0.8)',
                color: active ? meta.text : '#554D45',
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-xs transition active:scale-95"
            >
              <span
                className="h-2 w-2 rounded-full"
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
