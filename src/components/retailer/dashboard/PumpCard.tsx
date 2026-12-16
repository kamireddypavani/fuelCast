// src/components/retailer/dashboard/PumpCard.tsx
import React from 'react';
import { Card, Flex, Tag, Typography } from 'antd';
import type { DashboardPumpModel } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface PumpCardProps {
  pump: DashboardPumpModel;
  onSelectPump: (pump: DashboardPumpModel) => void;
}

const FuelDispenserSvg: React.FC<{
  pumpCode: string;
  nozzleCount: number;
  hasDiscrepancy: boolean;
  isActive: boolean;
}> = ({ pumpCode, nozzleCount, hasDiscrepancy, isActive }) => {
  const accent = hasDiscrepancy ? '#dc2626' : isActive ? '#16a34a' : '#64748b';
  const visibleNozzles = Math.min(4, Math.max(1, nozzleCount));

  return (
    <svg viewBox="0 0 92 108" width={72} height={84} aria-hidden="true">
      {/* Base Pedestal */}
      <rect x={14} y={96} width={52} height={8} rx={2} fill="#334155" />
      {/* Dispenser Cabinet */}
      <rect x={18} y={14} width={44} height={82} rx={5} fill="#1e293b" stroke="#475569" strokeWidth={1.8} />
      {/* Top Canopy / ID Header */}
      <rect x={21} y={17} width={38} height={14} rx={2.5} fill="#0f172a" stroke="#334155" strokeWidth={1} />
      <text x={40} y={27} textAnchor="middle" fontSize="8" fontWeight={700} fill="#e2e8f0">
        {pumpCode}
      </text>
      {/* Digital Meter Display Panel */}
      <rect x={22} y={35} width={36} height={22} rx={2} fill="#020617" stroke={accent} strokeWidth={1.2} />
      <line x1={26} y1={43} x2={54} y2={43} stroke="#38bdf8" strokeWidth={1.4} />
      <line x1={26} y1={50} x2={46} y2={50} stroke="#94a3b8" strokeWidth={1.2} />
      {/* Nozzle Holster Indicators */}
      {Array.from({ length: visibleNozzles }).map((_, idx) => (
        <rect
          key={idx}
          x={24 + idx * 9}
          y={64}
          width={6}
          height={12}
          rx={1.5}
          fill={hasDiscrepancy && idx === 0 ? '#dc2626' : '#16a34a'}
        />
      ))}
      {/* Dispensing Hose & Nozzle */}
      <path
        d="M 62 44 C 76 44, 78 72, 68 82 C 64 86, 62 78, 62 72"
        fill="none"
        stroke="#64748b"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <path d="M 62 38 L 69 38 L 69 49 L 62 49 Z" fill="#475569" />
    </svg>
  );
};

export const PumpCard: React.FC<PumpCardProps> = ({ pump, onSelectPump }) => {
  const statusColor =
    pump.verificationStatus === 'Discrepancy Flagged'
      ? 'error'
      : pump.verificationStatus === 'Readings Verified'
        ? 'success'
        : pump.verificationStatus === 'Pending Verification'
          ? 'warning'
          : 'default';

  return (
    <Card
      size="small"
      hoverable
      onClick={() => onSelectPump(pump)}
      style={{
        height: '100%',
        borderRadius: 10,
        borderColor: pump.pendingDiscrepanciesCount > 0 ? 'rgba(220, 38, 38, 0.45)' : 'var(--border-color)',
      }}
      styles={{ body: { padding: 12 } }}
    >
      <Flex gap={12} align="center">
        <FuelDispenserSvg
          pumpCode={pump.pumpCode}
          nozzleCount={pump.nozzleCount}
          hasDiscrepancy={pump.pendingDiscrepanciesCount > 0}
          isActive={pump.isActive}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
          <Flex justify="space-between" align="center" gap={6} wrap="wrap">
            <Text strong style={{ fontSize: 14 }}>
              {pump.pumpName}
            </Text>
            <Tag color={statusColor} style={{ margin: 0, fontSize: 11 }}>
              {pump.verificationStatus}
            </Tag>
          </Flex>

          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 2 }}>
            {pump.pumpCode} • <strong>{pump.nozzleCount}</strong> Nozzle{pump.nozzleCount === 1 ? '' : 's'}
          </Text>

          <Flex gap={4} wrap="wrap" style={{ marginTop: 6 }}>
            {pump.supportedFuels.map((f) => (
              <Tag key={f.fuelType} style={{ margin: 0, fontSize: 11 }}>
                {f.label}
              </Tag>
            ))}
          </Flex>

          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div>
              Assigned Staff: <strong style={{ color: 'var(--text-primary)' }}>{pump.assignedStaffName || 'Unassigned'}</strong>
            </div>
            <div>
              Shift: <strong style={{ color: 'var(--text-primary)' }}>{pump.currentShiftName || 'No Active Shift'}</strong>
            </div>
            {pump.pendingDiscrepanciesCount > 0 && (
              <div style={{ color: '#dc2626', fontWeight: 600, marginTop: 2 }}>
                {pump.pendingDiscrepanciesCount} Pending Discrepancy
              </div>
            )}
          </div>
        </div>
      </Flex>
    </Card>
  );
};
