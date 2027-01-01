import type { Segment } from '../engine/rayTracer';
import type { BeamColor } from '../engine/types';
import styles from './BeamOverlay.module.css';

export const BEAM_HEX: Record<BeamColor, string> = {
  amber: '#d97706',
  sky: '#0284c7',
  rose: '#e11d48',
};

interface BeamOverlayProps {
  segments: Segment[];
  width: number;
  height: number;
}

export default function BeamOverlay({ segments, width, height }: BeamOverlayProps) {
  return (
    <svg
      className={styles.overlay}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {segments.map((seg, i) => (
          <line
            key={`halo-${i}`}
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke={BEAM_HEX[seg.color]}
            strokeWidth={10}
            opacity={0.14}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {segments.map((seg, i) => (
          <line
            key={`core-${i}`}
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke={BEAM_HEX[seg.color]}
            strokeWidth={3}
            opacity={0.95}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
