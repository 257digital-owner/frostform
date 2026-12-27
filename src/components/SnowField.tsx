import { useMemo, type CSSProperties } from 'react';

function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

interface SnowFieldProps {
  count?: number;
  className?: string;
  /** Use dark flakes for light backgrounds. */
  dark?: boolean;
}

export function SnowField({ count = 28, className = '', dark = false }: SnowFieldProps) {
  const flakes = useMemo(() => {
    const rnd = seeded(7031 + count * 97);
    return Array.from({ length: count }, (_, i) => {
      const size = 1.6 + rnd() * 3.4;
      return {
        id: i,
        left: rnd() * 100,
        delay: -rnd() * 18,
        duration: 10 + rnd() * 12,
        size,
        drift: (rnd() - 0.5) * 130,
        opacity: 0.32 + rnd() * 0.52,
        glyph: i % 9 === 0 ? '❄' : i % 13 === 0 ? '✦' : null,
      };
    });
  }, [count]);

  return (
    <div className={`snow-field${dark ? ' snow-field--dark' : ''} ${className}`} aria-hidden="true">
      {flakes.map((f) => {
        const style = {
          left: `${f.left}%`,
          animationDelay: `${f.delay}s`,
          animationDuration: `${f.duration}s`,
          opacity: f.opacity,
          '--drift': `${f.drift}px`,
          ...(f.glyph ? { fontSize: `${9 + f.size * 2.7}px` } : { width: `${f.size}px`, height: `${f.size}px` }),
        } as CSSProperties & Record<'--drift', string>;
        return (
          <span
            key={f.id}
            className={f.glyph ? 'snow-field__glyph' : 'snow-field__dot'}
            style={style}
          >
            {f.glyph}
          </span>
        );
      })}
    </div>
  );
}
