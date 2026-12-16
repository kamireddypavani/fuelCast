// src/components/retailer/dashboard/StorageTankVisualization.tsx
import React, { useId } from 'react';
import { Tooltip } from 'antd';
import { calculateTankFillMetrics } from '../../../utils/tankCalculations';

interface StorageTankVisualizationProps {
  tankId: string;
  tankLabel: string;
  fuelLabel: string;
  currentStockLiters: number;
  capacityLiters: number;
  cutoffLiters: number;
  height?: number;
}

export const StorageTankVisualization: React.FC<StorageTankVisualizationProps> = ({
  tankId,
  tankLabel,
  fuelLabel,
  currentStockLiters,
  capacityLiters,
  cutoffLiters,
  height = 178,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `tank-cavity-${tankId}-${uid}`;
  const shellGradId = `tank-shell-${tankId}-${uid}`;

  const metrics = calculateTankFillMetrics(currentStockLiters, capacityLiters, cutoffLiters);

  // SVG coordinate system: 360 x 178
  const tankLeft = 44;
  const tankRight = 304;
  const tankTop = 34;
  const tankBottom = 142;
  const tankHeight = tankBottom - tankTop; // 108
  const domeRx = 22;
  const bodyLeft = tankLeft + domeRx;
  const bodyRight = tankRight - domeRx;
  const cy = (tankTop + tankBottom) / 2;
  const ry = tankHeight / 2;

  // Horizontal cylindrical tank silhouette path (dished hemispherical ends)
  const tankPath = `
    M ${bodyLeft} ${tankTop}
    L ${bodyRight} ${tankTop}
    A ${domeRx} ${ry} 0 0 1 ${bodyRight} ${tankBottom}
    L ${bodyLeft} ${tankBottom}
    A ${domeRx} ${ry} 0 0 1 ${bodyLeft} ${tankTop}
    Z
  `;

  // Exact cylinder volume-to-height y coordinates
  const fillY = tankBottom - metrics.fillHeightFraction * tankHeight;
  const cutoffY = tankBottom - metrics.cutoffHeightFraction * tankHeight;

  // Bottom cutoff region: fills strictly up to actual available stock if below cutoff
  const redTopY = Math.max(fillY, cutoffY);
  const redHeight = Math.max(0, tankBottom - redTopY);

  // Above-cutoff green fuel region: only exists when currentStock > cutoff
  const greenHeight = metrics.isLowStock ? 0 : Math.max(0, cutoffY - fillY);

  const scaleTicks = [
    { label: '100%', frac: 1 },
    { label: '75%', frac: 0.75 },
    { label: '50%', frac: 0.5 },
    { label: '25%', frac: 0.25 },
    { label: '0%', frac: 0 },
  ];

  const tooltipContent = (
    <div style={{ fontSize: 12, lineHeight: 1.5 }}>
      <div style={{ fontWeight: 700 }}>{tankLabel} — {fuelLabel}</div>
      <div>Current Stock: {currentStockLiters.toLocaleString('en-IN')} L ({metrics.filledPercentage}%)</div>
      <div>Capacity: {capacityLiters.toLocaleString('en-IN')} L</div>
      <div>Cutoff Threshold: {cutoffLiters.toLocaleString('en-IN')} L</div>
      <div>Above Cutoff: {metrics.aboveCutoffLiters.toLocaleString('en-IN')} L</div>
    </div>
  );

  return (
    <Tooltip title={tooltipContent} placement="top">
      <div
        role="img"
        aria-label={`${tankLabel} ${fuelLabel}: ${currentStockLiters.toLocaleString()} litres of ${capacityLiters.toLocaleString()} litres`}
        style={{ width: '100%', cursor: 'pointer' }}
      >
        <svg
          viewBox="0 0 360 178"
          width="100%"
          height={height}
          style={{ display: 'block', maxHeight: height }}
        >
          <defs>
            <clipPath id={clipId}>
              <path d={tankPath} />
            </clipPath>
            <linearGradient id={shellGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.28" />
              <stop offset="25%" stopColor="#e2e8f0" stopOpacity="0.16" />
              <stop offset="75%" stopColor="#475569" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1e293b" stopOpacity="0.32" />
            </linearGradient>
          </defs>

          {/* Top Manway Riser & Inlet/Outlet Pipes */}
          <rect x={156} y={14} width={36} height={20} rx={2} fill="#64748b" stroke="#475569" strokeWidth={1.2} />
          <rect x={150} y={10} width={48} height={6} rx={2} fill="#94a3b8" stroke="#475569" strokeWidth={1} />
          <rect x={88} y={20} width={10} height={14} fill="#64748b" stroke="#475569" strokeWidth={1} />
          <path d="M 85 20 L 101 20" stroke="#94a3b8" strokeWidth={3} strokeLinecap="round" />
          <rect x={252} y={20} width={10} height={14} fill="#64748b" stroke="#475569" strokeWidth={1} />
          <path d="M 249 20 L 265 20" stroke="#94a3b8" strokeWidth={3} strokeLinecap="round" />

          {/* Industrial Saddle Support Legs */}
          <path d="M 92 140 L 114 140 L 118 164 L 86 164 Z" fill="#475569" stroke="#334155" strokeWidth={1.2} />
          <rect x={80} y={163} width={44} height={5} rx={1.5} fill="#334155" />
          <path d="M 234 140 L 256 140 L 262 164 L 230 164 Z" fill="#475569" stroke="#334155" strokeWidth={1.2} />
          <rect x={224} y={163} width={44} height={5} rx={1.5} fill="#334155" />

          {/* Empty Tank Interior */}
          <path d={tankPath} fill="rgba(148, 163, 184, 0.14)" />

          {/* Dynamic Liquid Fill Clipped to Cylindrical Interior */}
          <g clipPath={`url(#${clipId})`}>
            {/* Available Fuel Above Cutoff (Green) */}
            {greenHeight > 0 && (
              <rect
                x={tankLeft - 2}
                y={fillY}
                width={tankRight - tankLeft + 4}
                height={greenHeight}
                fill="#16a34a"
                fillOpacity={0.82}
                style={{ transition: 'y 0.45s ease, height 0.45s ease' }}
              />
            )}

            {/* Bottom Cutoff Region (Red / Muted Red, strictly bounded by actual stock) */}
            {redHeight > 0 && (
              <rect
                x={tankLeft - 2}
                y={redTopY}
                width={tankRight - tankLeft + 4}
                height={redHeight}
                fill="#dc2626"
                fillOpacity={0.82}
                style={{ transition: 'y 0.45s ease, height 0.45s ease' }}
              />
            )}

            {/* Current Liquid Meniscus Line */}
            {currentStockLiters > 0 && (
              <line
                x1={tankLeft}
                y1={fillY}
                x2={tankRight}
                y2={fillY}
                stroke={metrics.isLowStock ? '#fca5a5' : '#bbf7d0'}
                strokeWidth={1.6}
                style={{ transition: 'all 0.45s ease' }}
              />
            )}

            {/* Cutoff Reference Line inside Tank */}
            <line
              x1={tankLeft}
              y1={cutoffY}
              x2={tankRight}
              y2={cutoffY}
              stroke="#ef4444"
              strokeWidth={1.6}
              strokeDasharray="5 3"
            />
          </g>

          {/* Subtle Cylindrical Metallic Overlay & Outer Boundary */}
          <path d={tankPath} fill={`url(#${shellGradId})`} stroke="#64748b" strokeWidth={2.2} />

          {/* Internal Weld Seam Lines */}
          <line x1={bodyLeft} y1={tankTop + 2} x2={bodyLeft} y2={tankBottom - 2} stroke="rgba(100,116,139,0.28)" strokeWidth={1} />
          <line x1={bodyRight} y1={tankTop + 2} x2={bodyRight} y2={tankBottom - 2} stroke="rgba(100,116,139,0.28)" strokeWidth={1} />

          {/* Capacity Measurement Scale on Left */}
          {scaleTicks.map((tick) => {
            const tickY = tankBottom - tick.frac * tankHeight;
            return (
              <g key={tick.label}>
                <line x1={34} y1={tickY} x2={41} y2={tickY} stroke="#64748b" strokeWidth={1} />
                <text
                  x={31}
                  y={tickY + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#64748b"
                  fontWeight={500}
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Cutoff Label Callout on Right */}
          <line x1={tankRight + 2} y1={cutoffY} x2={312} y2={cutoffY} stroke="#dc2626" strokeWidth={1.3} />
          <text x={314} y={cutoffY - 2} fontSize="8.5" fontWeight={700} fill="#dc2626">
            Cutoff
          </text>
          <text x={314} y={cutoffY + 8} fontSize="8.5" fontWeight={600} fill="#dc2626">
            {cutoffLiters.toLocaleString('en-IN')} L
          </text>

          {/* Center Volume & Percentage Readout */}
          <rect
            x={124}
            y={cy - 18}
            width={100}
            height={36}
            rx={6}
            fill="rgba(15, 23, 42, 0.78)"
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth={1}
          />
          <text
            x={174}
            y={cy - 2}
            textAnchor="middle"
            fontSize="13"
            fontWeight={700}
            fill={metrics.isLowStock ? '#fca5a5' : '#ffffff'}
          >
            {currentStockLiters.toLocaleString('en-IN')} L
          </text>
          <text
            x={174}
            y={cy + 12}
            textAnchor="middle"
            fontSize="10"
            fontWeight={600}
            fill="#cbd5e1"
          >
            {metrics.filledPercentage}% Filled
          </text>
        </svg>
      </div>
    </Tooltip>
  );
};
