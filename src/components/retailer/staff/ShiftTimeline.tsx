// src/components/retailer/staff/ShiftTimeline.tsx
import React, { useMemo } from 'react';
import { Card, Empty, Flex, Tag, Tooltip, Typography } from 'antd';
import { Clock } from 'lucide-react';
import { buildTimelineLanes, formatDurationHours, getShiftTypePalette } from '../../../utils/shiftTimeline';
import type { ShiftConfigurationItem } from '../../../types/staffManagement';

const { Text } = Typography;

interface ShiftTimelineProps {
  shifts: ShiftConfigurationItem[];
  onSelectShift?: (shift: ShiftConfigurationItem) => void;
}

const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

function minutesToLabel(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export const ShiftTimeline: React.FC<ShiftTimelineProps> = ({ shifts, onSelectShift }) => {
  const { lanes, coverageGaps } = useMemo(() => buildTimelineLanes(shifts), [shifts]);
  const shiftById = useMemo(() => new Map(shifts.map((s) => [s.id, s])), [shifts]);

  return (
    <Card
      size="small"
      style={{ borderRadius: 10 }}
      title={
        <Flex align="center" gap={8}>
          <Clock size={16} color="var(--primary-color)" />
          <span>24-Hour Shift Coverage Timeline</span>
        </Flex>
      }
      extra={
        coverageGaps.length > 0 ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Uncovered: {coverageGaps.map((g) => `${minutesToLabel(g.startMinute)}–${minutesToLabel(g.endMinute)}`).join(', ')}
          </Text>
        ) : (
          <Tag color="success" style={{ margin: 0 }}>24-Hour Coverage</Tag>
        )
      }
    >
      {lanes.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No active shifts to display on the 24-hour timeline" />
      ) : (
        <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
          <div style={{ minWidth: 680 }}>
            {/* Top Hour Scale (00:00 to 24:00) */}
            <div style={{ position: 'relative', height: 24, marginBottom: 6, borderBottom: '1px solid var(--border-color)' }}>
              {HOUR_TICKS.map((hr) => {
                const leftPct = (hr / 24) * 100;
                return (
                  <div
                    key={hr}
                    style={{
                      position: 'absolute',
                      left: `${leftPct}%`,
                      transform: hr === 24 ? 'translateX(-100%)' : hr === 0 ? 'translateX(0)' : 'translateX(-50%)',
                      fontSize: 11,
                      color: 'var(--text-secondary)',
                      fontWeight: 500,
                    }}
                  >
                    {String(hr).padStart(2, '0')}:00
                  </div>
                );
              })}
            </div>

            {/* Schedule Lanes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {lanes.map((lane, laneIdx) => (
                <div
                  key={`lane-${laneIdx}`}
                  style={{
                    position: 'relative',
                    height: 48,
                    borderRadius: 6,
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  {/* Subtle vertical 3-hour grid lines */}
                  {HOUR_TICKS.slice(1, -1).map((hr) => (
                    <div
                      key={`grid-${hr}`}
                      style={{
                        position: 'absolute',
                        left: `${(hr / 24) * 100}%`,
                        top: 0,
                        bottom: 0,
                        width: 1,
                        background: 'var(--border-color)',
                        opacity: 0.5,
                      }}
                    />
                  ))}

                  {lane.map((seg) => {
                    const leftPct = (seg.startMinute / 1440) * 100;
                    const widthPct = ((seg.endMinute - seg.startMinute) / 1440) * 100;
                    const palette = getShiftTypePalette(seg.shiftType);
                    const shiftObj = shiftById.get(seg.shiftId);
                    const durationLabel = shiftObj ? formatDurationHours(shiftObj.durationMinutes) : '';

                    return (
                      <Tooltip
                        key={seg.id}
                        title={`${seg.shiftName} (${seg.timeRangeLabel})${durationLabel ? ` · ${durationLabel}` : ''}${seg.overnightLabel ? ` — ${seg.overnightLabel}` : ''}${onSelectShift ? ' (Click to edit)' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => shiftObj && onSelectShift && onSelectShift(shiftObj)}
                          style={{
                            position: 'absolute',
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            top: 4,
                            bottom: 4,
                            padding: '3px 8px',
                            borderRadius: 5,
                            background: palette.bg,
                            border: `1px solid ${palette.border}`,
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            textAlign: 'left',
                            cursor: onSelectShift ? 'pointer' : 'default',
                          }}
                        >
                          <Text
                            strong
                            ellipsis
                            style={{ fontSize: 12, lineHeight: 1.2, color: palette.text }}
                          >
                            {seg.shiftName}
                            {seg.overnightLabel === 'Next Day Cont.' ? ' (Cont.)' : ''}
                          </Text>
                          <Text
                            ellipsis
                            style={{ fontSize: 10.5, lineHeight: 1.15, color: 'var(--text-secondary)' }}
                          >
                            {seg.timeRangeLabel}{durationLabel ? ` · ${durationLabel}` : ''}
                          </Text>
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};
