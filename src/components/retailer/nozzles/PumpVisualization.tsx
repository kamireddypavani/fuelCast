// src/components/retailer/nozzles/PumpVisualization.tsx
import React, { useId } from 'react';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import type { ManagedNozzle } from '../../../types/nozzleManagement';

interface PumpVisualizationProps {
  pumpCode: string;
  nozzles: ManagedNozzle[];
  isActive: boolean;
}

export const PumpVisualization: React.FC<PumpVisualizationProps> = ({
  pumpCode,
  nozzles,
  isActive,
}) => {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `pump-body-${uid}`;
  const bezelGradId = `pump-bezel-${uid}`;

  const displayedNozzles = nozzles.slice(0, 6);
  const slotCount = Math.max(1, displayedNozzles.length);
  const slotAreaWidth = 44;
  const slotStep = slotAreaWidth / slotCount;

  return (
    <svg
      viewBox="0 0 112 104"
      width={92}
      height={86}
      role="img"
      aria-label={`Fuel dispenser ${pumpCode} with ${nozzles.length} configured nozzles`}
      style={{ flexShrink: 0, display: 'block', opacity: isActive ? 1 : 0.65 }}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={bezelGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>

      {/* Island Concrete Curb & Steel Plinth */}
      <rect x={12} y={94} width={72} height={7} rx={2} fill="#475569" />
      <rect x={18} y={89} width={60} height={6} rx={1} fill="#334155" />

      {/* Dispenser Frame / Column */}
      <rect
        x={22}
        y={10}
        width={52}
        height={80}
        rx={4}
        fill={`url(#${bodyGradId})`}
        stroke="#64748b"
        strokeWidth={1.5}
      />

      {/* Canopy Header Plate with Pump Code */}
      <rect
        x={25}
        y={13}
        width={46}
        height={14}
        rx={2}
        fill={`url(#${bezelGradId})`}
        stroke="#64748b"
        strokeWidth={0.8}
      />
      <text
        x={48}
        y={23}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight={700}
        fill="#f8fafc"
        letterSpacing="0.4"
      >
        {pumpCode}
      </text>

      {/* Digital Display Panel (static industrial bezel, no fabricated meter digits) */}
      <rect
        x={26}
        y={31}
        width={44}
        height={22}
        rx={2}
        fill="#020617"
        stroke={isActive ? '#38bdf8' : '#64748b'}
        strokeWidth={1.1}
      />
      <rect x={30} y={36} width={22} height={4} rx={1} fill="#334155" />
      <rect x={30} y={43} width={34} height={4} rx={1} fill="#1e293b" />
      <circle cx={63} cy={38} r={2.2} fill={isActive ? '#16a34a' : '#64748b'} />

      {/* Configured Nozzle Holsters & Fuel Type Color Indicators */}
      <rect x={25} y={58} width={46} height={24} rx={2} fill="#0f172a" stroke="#334155" strokeWidth={0.9} />

      {displayedNozzles.length === 0 ? (
        <text x={48} y={73} textAnchor="middle" fontSize="7" fill="#64748b">
          NO NOZZLE
        </text>
      ) : (
        displayedNozzles.map((nozzle, idx) => {
          const cx = 26 + slotStep * idx + slotStep / 2;
          const color = nozzle.isActive ? getFuelAccentColor(nozzle.fuelType) : '#64748b';
          const barWidth = Math.min(7, Math.max(4, slotStep - 2.5));
          return (
            <g key={nozzle.id}>
              {/* Nozzle Handle Boot */}
              <rect
                x={cx - barWidth / 2}
                y={62}
                width={barWidth}
                height={12}
                rx={1.5}
                fill={color}
              />
              {/* Fuel Color Dot */}
              <circle cx={cx} cy={78} r={1.8} fill={color} />
            </g>
          );
        })
      )}

      {/* Side Dispensing Hoses & Nozzle Spouts */}
      {displayedNozzles.slice(0, 2).map((nozzle, idx) => {
        const yOffset = idx * 8;
        const color = nozzle.isActive ? getFuelAccentColor(nozzle.fuelType) : '#64748b';
        return (
          <g key={`hose-${nozzle.id}`}>
            <path
              d={`M 74 ${36 + yOffset} C 90 ${36 + yOffset}, 94 ${64 + yOffset}, 82 ${76 + yOffset} C 77 ${80 + yOffset}, 74 ${72 + yOffset}, 74 ${66 + yOffset}`}
              fill="none"
              stroke="#64748b"
              strokeWidth={2.6}
              strokeLinecap="round"
            />
            <rect x={74} y={32 + yOffset} width={6} height={8} rx={1} fill={color} />
          </g>
        );
      })}
      {displayedNozzles.length === 0 && (
        <path
          d="M 74 40 C 88 40, 90 66, 80 76"
          fill="none"
          stroke="#475569"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};
