import type { GiftTheme, SceneId } from '../types/experience';

interface AtmosphereBackdropProps {
  scene: SceneId;
  theme: GiftTheme;
}

const BOKEH_ORBS = [
  { x: '11%', y: '18%', size: 22, delay: '0s', dur: '11s', tint: 'warm' },
  { x: '23%', y: '72%', size: 16, delay: '-2.5s', dur: '13s', tint: 'accent' },
  { x: '34%', y: '28%', size: 12, delay: '-5s', dur: '10s', tint: 'cool' },
  { x: '68%', y: '22%', size: 18, delay: '-1.8s', dur: '12s', tint: 'warm' },
  { x: '79%', y: '66%', size: 24, delay: '-4.2s', dur: '14s', tint: 'accent' },
  { x: '88%', y: '32%', size: 14, delay: '-6.5s', dur: '11s', tint: 'cool' },
  { x: '16%', y: '52%', size: 14, delay: '-3.1s', dur: '12.5s', tint: 'warm' },
  { x: '56%', y: '80%', size: 15, delay: '-7.2s', dur: '13.5s', tint: 'accent' },
  { x: '44%', y: '14%', size: 11, delay: '-4.8s', dur: '9.5s', tint: 'cool' },
  { x: '86%', y: '78%', size: 18, delay: '-2.0s', dur: '15s', tint: 'warm' },
] as const;

/**
 * Dreamy floating bokeh orbs & delicate shooting stars inspired by the reference video.
 * Pure GPU CSS transform/opacity animations, automatically disabled under prefers-reduced-motion.
 */
export function AtmosphereBackdrop({ scene, theme }: AtmosphereBackdropProps) {
  const showRichBokeh = scene === 'tree' || scene === 'globe' || scene === 'letter';

  return (
    <div
      className="atmosphere-layer"
      aria-hidden="true"
      style={
        {
          '--nebula-accent': theme.glowHex,
        } as React.CSSProperties
      }
    >
      <div className={`cosmic-nebula cosmic-nebula--${scene}`} />

      {showRichBokeh &&
        BOKEH_ORBS.map((orb, idx) => (
          <span
            key={idx}
            className={`bokeh-orb bokeh-orb--${orb.tint}`}
            style={{
              left: orb.x,
              top: orb.y,
              width: `${orb.size}px`,
              height: `${orb.size}px`,
              animationDelay: orb.delay,
              animationDuration: orb.dur,
            }}
          />
        ))}

      <span className="shooting-star shooting-star--1" />
      <span className="shooting-star shooting-star--2" />
    </div>
  );
}
