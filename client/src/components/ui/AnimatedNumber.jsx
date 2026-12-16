import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

/**
 * Polling-safe number display: renders initial value immediately and tweens only
 * when the numeric target actually changes across refetches.
 */
export function AnimatedNumber({ value, className = '' }) {
  const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const shouldReduceMotion = useReducedMotion();
  const prevValueRef = useRef(numericValue);
  const [displayValue, setDisplayValue] = useState(numericValue);

  useEffect(() => {
    const previous = prevValueRef.current;
    if (previous === numericValue) {
      return undefined;
    }
    prevValueRef.current = numericValue;

    if (shouldReduceMotion) {
      return undefined;
    }

    const controls = animate(previous, numericValue, {
      duration: 0.24,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
    });

    return () => controls.stop();
  }, [numericValue, shouldReduceMotion]);

  const renderedValue = shouldReduceMotion ? numericValue : displayValue;

  return (
    <span className={`tabular-nums ${className}`}>{renderedValue}</span>
  );
}
