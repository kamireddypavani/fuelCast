// src/pages/distributor/RefillCalendarPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import {
  Card,
  Typography,
  Button,
  Tag,
  Select,
  Alert,
  message,
  Spin,
} from 'antd';
import {
  CalendarOutlined,
  ThunderboltOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel, mapFuelTypeToApi } from '../../services/mappers';
import type { RefillOrderResponse, RefillScheduleResponse } from '../../types/api';

const { Text } = Typography;

export const RefillCalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [selectedFuel, setSelectedFuel] = useState<string>('All');
  const [schedule, setSchedule] = useState<RefillScheduleResponse | null>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await distributorService.getSchedule({
        fuelType: selectedFuel === 'All' ? undefined : mapFuelTypeToApi(selectedFuel),
      });
      setSchedule(res);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load refill schedule'));
    } finally {
      setLoading(false);
    }
  }, [selectedFuel]);

  useEffect(() => {
    void Promise.resolve().then(() => loadSchedule());
  }, [loadSchedule]);

  const handleApplyCombined = async () => {
    const opp = schedule?.optimizationOpportunities?.[0];
    if (!opp || !opp.orderIds?.length || !opp.suggestedTankerId) {
      message.info('No multi-drop optimization opportunity available.');
      return;
    }
    setApplying(true);
    try {
      await distributorService.combineSchedule({
        orderIds: opp.orderIds,
        tankerId: opp.suggestedTankerId,
        scheduledDate: new Date().toISOString().slice(0, 10),
      });
      message.success(`Combined multi-drop schedule applied for ${opp.suggestedTankerRegistration}!`);
      await loadSchedule();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to apply combined schedule'));
    } finally {
      setApplying(false);
    }
  };

  // Build 7-day columns from schedule.startDate -> +6 days
  const calendarDays = (() => {
    const start = schedule?.startDate ? new Date(schedule.startDate) : new Date();
    const todayStr = new Date().toISOString().slice(0, 10);
    const cols: { dateStr: string; day: string; dateNum: number; isToday: boolean; orders: RefillOrderResponse[] }[] = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      const day = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dateNum = d.getDate();
      const orders = schedule?.scheduleByDate?.[dateStr] || [];
      cols.push({
        dateStr,
        day,
        dateNum,
        isToday: dateStr === todayStr,
        orders,
      });
    }
    return cols;
  })();

  const opp = schedule?.optimizationOpportunities?.[0];

  if (loading && !schedule) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 18, fontWeight: 700 }}>
              Refill Delivery Calendar &amp; Schedule
            </h2>
            <Tag color="blue" style={{ borderRadius: 100, fontWeight: 700 }}>
              {schedule?.startDate} – {schedule?.endDate}
            </Tag>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Forward timeline planner • Track upcoming station deliveries and plan depot gantry batches.
          </span>
        </div>

        <Button
          type="primary"
          size="small"
          icon={<ArrowRightOutlined />}
          onClick={() => navigate('/distributor/orders')}
          style={{ borderRadius: 6, fontWeight: 600, height: 28, fontSize: 12 }}
        >
          Refill Pipeline
        </Button>
      </div>

      {/* Optimization Advisory */}
      {opp && (
        <Alert
          message={
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ThunderboltOutlined style={{ color: '#EAB308', fontSize: 16 }} />
              <strong style={{ color: 'var(--text-primary)' }}>{opp.title}</strong>
            </div>
          }
          description={
            <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
              {opp.description} (Tanker: <strong>{opp.suggestedTankerRegistration}</strong> • Combined Volume: <strong>{Number(opp.combinedVolumeLiters).toLocaleString('en-IN')} L</strong>)
            </div>
          }
          type="warning"
          showIcon={false}
          action={
            <Button
              type="primary"
              size="small"
              loading={applying}
              style={{ background: '#2563EB', borderColor: '#2563EB', marginTop: 4, borderRadius: 5, fontWeight: 600 }}
              onClick={handleApplyCombined}
            >
              Apply Combined Schedule
            </Button>
          }
          style={{ borderRadius: 10, border: '1px solid rgba(234,179,8,0.3)', background: 'rgba(234,179,8,0.08)' }}
        />
      )}

      {/* 7-Day Refill Schedule Grid */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarOutlined style={{ color: '#2563EB' }} />
              <span style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5 }}>
                7-Day Delivery Timeline Grid
              </span>
            </div>
            <Select value={selectedFuel} onChange={setSelectedFuel} size="small" style={{ width: 140 }}>
              <Select.Option value="All">All Fuels</Select.Option>
              <Select.Option value="Diesel">Diesel Only</Select.Option>
              <Select.Option value="Petrol">Petrol Only</Select.Option>
            </Select>
          </div>
        }
        bordered={false}
        style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 10 }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10 }}>
          {calendarDays.map((col) => (
            <div
              key={col.dateStr}
              style={{
                background: col.isToday ? 'rgba(37,99,235,0.06)' : 'var(--bg-primary)',
                border: col.isToday ? '2px solid #2563EB' : '1px solid var(--border-color)',
                borderRadius: 8,
                padding: '10px 8px',
                minHeight: 280,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, borderBottom: '1px solid var(--border-color)', paddingBottom: 6 }}>
                <Text strong style={{ color: col.isToday ? '#2563EB' : 'var(--text-primary)', fontSize: 13 }}>
                  {col.day} {col.dateNum}
                </Text>
                {col.isToday && (
                  <Tag color="blue" style={{ margin: 0, fontSize: 10, padding: '0 5px', fontWeight: 700 }}>
                    TODAY
                  </Tag>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                {col.orders.length === 0 ? (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--text-secondary)', opacity: 0.6 }}>
                    No deliveries
                  </div>
                ) : (
                  col.orders.map((ord) => {
                    const isDiesel = ord.fuelType === 'DIESEL';
                    const qty = Number(ord.approvedQuantityLiters ?? ord.requestedQuantityLiters ?? 0);
                    return (
                      <div
                        key={ord.id}
                        style={{
                          background: 'var(--panel-bg)',
                          borderLeft: `3px solid ${isDiesel ? '#2563EB' : '#10B981'}`,
                          borderRadius: 6,
                          padding: '8px 9px',
                          fontSize: 11,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{ord.stationName}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>{ord.stationLocation}</div>
                        <div style={{ color: isDiesel ? '#2563EB' : '#10B981', fontWeight: 700, marginTop: 2 }}>
                          {qty.toLocaleString('en-IN')} L • {mapFuelTypeLabel(ord.fuelType)}
                        </div>
                        <div style={{ color: 'var(--text-secondary)', marginTop: 4, paddingTop: 4, borderTop: '1px dashed var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10 }}>
                          <span style={{ fontWeight: 600 }}>{ord.assignedTankerRegistration || 'Unassigned'}</span>
                          <Tag color={ord.status === 'DELIVERED' ? 'success' : ord.status === 'IN_TRANSIT' ? 'processing' : 'warning'} style={{ margin: 0, fontSize: 9, padding: '0 4px' }}>
                            {ord.status}
                          </Tag>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default RefillCalendarPage;
