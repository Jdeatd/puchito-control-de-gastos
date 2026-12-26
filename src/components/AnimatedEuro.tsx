import { useEffect, useState } from 'react';
import { animate, useMotionValue } from 'framer-motion';
import { formatEUR } from '../lib/format';

interface AnimatedEuroProps {
  value: number;
  className?: string;
}

export function AnimatedEuro({ value, className = '' }: AnimatedEuroProps) {
  const mv = useMotionValue(value);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [value, mv]);

  return <span className={`tabular-nums ${className}`}>{formatEUR(Math.round(display * 100) / 100)}</span>;
}
