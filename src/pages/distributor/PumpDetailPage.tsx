// src/pages/distributor/PumpDetailPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Tag, Button, Table, Select, message, Spin } from 'antd';
import {
  Phone,
  MessageCircle,
  Calendar,
  MapPin,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatRelativeTime, mapStationToPumpStation } from '../../services/mappers';
import type { StationResponse, TankSensorReadingResponse } from '../../types/api';
import type { PumpStation, Reading } from '../../types/fuelcast';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PumpDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [allStations, setAllStations] = useState<StationResponse[]>([]);
  const [pump, setPump] = useState<PumpStation | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);

  const loadStation = useCallback(async () => {
    setLoading(true);
    try {
      const list = await distributorService.getStations();
      setAllStations(list);

      let stationRes: StationResponse | undefined;
      if (id && UUID_REGEX.test(id)) {
        stationRes = await distributorService.getStationById(id);
      } else {
        stationRes = list.find((s) => s.id === id || s.stationCode === id) || list[0];
      }

      if (!stationRes) {
        setPump(null);
        setReadings([]);
        return;
      }

      const mapped = mapStationToPumpStation(stationRes);
      setPump(mapped);

      // Load sensor history across tanks
      const histAll: Reading[] = [];
      await Promise.all(
        (stationRes.tanks || []).map(async (t) => {
          try {
            const hist: TankSensorReadingResponse[] = await distributorService.getTankSensorHistory(t.id);
            const cap = Number(t.capacityLiters || 20000);
            hist.slice(0, 5).forEach((r) => {
              const vol = Number(r.measuredVolumeLiters || 0);
              histAll.push({
                id: r.id,
                timestamp: formatRelativeTime(r.recordedAt),
                tankName: r.tankName || t.tankName,
                dipMm: Math.round((vol / Math.max(cap, 1)) * 2000),
                stockLiters: Math.round(vol),
                type: 'Opening',
                recordedBy: r.sensorSource || 'ATG_SENSOR',
                status: r.sensorSource === 'ATG_SENSOR' ? 'Synced' : 'Manual',
              });
            });
          } catch {
            // ignore tank history errors
          }
        })
      );
      setReadings(histAll);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load station telemetry'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStation());
  }, [loadStation]);

  const readingColumns = [
    { title: 'Recorded Time', dataIndex: 'timestamp', key: 'timestamp' },
    { title: 'Tank', dataIndex: 'tankName', key: 'tankName', render: (t: string) => <strong>{t}</strong> },
    { title: 'Dip Stick (mm)', dataIndex: 'dipMm', key: 'dipMm', render: (dip: number) => `${dip} mm` },
    {
      title: 'Current Stock',
      dataIndex: 'stockLiters',
      key: 'stockLiters',
      render: (stock: number) => <span style={{ fontWeight: 700 }}>{stock.toLocaleString('en-IN')} L</span>,
    },
    { title: 'Source', dataIndex: 'recordedBy', key: 'recordedBy' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: 4 }}>
          <CheckCircle2 size={13} /> {status}
        </span>
      ),
    },
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!pump) {
    return (
      <Card style={{ background: 'var(--panel-bg)', textAlign: 'center', padding: 40 }}>
        <h3>No Station Found</h3>
        <Button onClick={() => navigate('/distributor/dashboard')}>Back to Dashboard</Button>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Top Header Card */}
      <div
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          padding: '20px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: 'var(--shadow-sm)',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/distributor/dashboard')} shape="circle" />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 22, fontWeight: 800 }}>
                {pump.name}
              </h2>
              <Tag color="success" style={{ fontWeight: 700, borderRadius: 6 }}>
                {pump.status} Telemetry
              </Tag>
              <Tag color="geekblue" style={{ borderRadius: 6 }}>
                Code: {pump.code}
              </Tag>
              {allStations.length > 1 && (
                <Select
                  size="small"
                  value={pump.id}
                  onChange={(stationId) => navigate(`/distributor/pumps/${stationId}`)}
                  style={{ minWidth: 180 }}
                  options={allStations.map((s) => ({ value: s.id, label: s.name }))}
                />
              )}
            </div>
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>
              <MapPin size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {pump.area}, {pump.city}, {pump.state} • Depot: {pump.depot} (Lead time: {pump.leadTimeDays} days)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {pump.dealerPhone && (
            <Button icon={<Phone size={14} />} onClick={() => window.open(`tel:${pump.dealerPhone}`)} style={{ fontWeight: 600, borderRadius: 8 }}>
              Call Retailer
            </Button>
          )}
          <Button type="primary" icon={<Calendar size={14} />} onClick={() => navigate(`/distributor/orders?pump=${pump.id}`)} style={{ fontWeight: 700, borderRadius: 8 }}>
            Plan Refill Order
          </Button>
        </div>
      </div>

      {/* Horizontal Visual Fuel Tanks */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 16 }}>
              Horizontal Cylindrical Tank Telemetry Visualizers
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Last sync: {pump.lastReadingTime}
            </span>
          </div>
        }
        bordered={false}
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}
      >
        <Row gutter={[20, 20]}>
          {pump.tanks.map((tank) => {
            const isCritical = tank.daysRemaining <= 2.5;
            const isWarning = tank.daysRemaining > 2.5 && tank.daysRemaining <= 5;
            const statusBadgeText = isCritical ? 'At risk' : isWarning ? 'Order soon' : 'Safe';

            return (
              <Col xs={24} md={8} key={tank.id}>
                <div
                  style={{
                    background: 'var(--hover-bg)',
                    border: `1.5px solid ${isCritical ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-color)'}`,
                    borderRadius: 12,
                    padding: '16px 18px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{tank.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{tank.fuelType}</div>
                    </div>
                    <Tag color={isCritical ? 'error' : isWarning ? 'warning' : 'success'} style={{ fontWeight: 700, borderRadius: 6, fontSize: 12 }}>
                      {tank.daysRemaining.toFixed(1)} days left ({statusBadgeText})
                    </Tag>
                  </div>

                  <div style={{ position: 'relative', height: 56, background: 'rgba(8, 14, 30, 0.8)', borderRadius: 28, border: '2px solid rgba(255, 255, 255, 0.15)', overflow: 'hidden', margin: '14px 0 10px 0' }}>
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: `${Math.min(100, Math.max(0, tank.percentage))}%`,
                        background: isCritical
                          ? 'linear-gradient(90deg, #b91c1c 0%, #ef4444 100%)'
                          : isWarning
                            ? 'linear-gradient(90deg, #d97706 0%, #f59e0b 100%)'
                            : 'linear-gradient(90deg, #059669 0%, #10b981 100%)',
                        borderRadius: '28px 0 0 28px',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: `${(tank.safeMinLiters / Math.max(tank.capacityLiters, 1)) * 100}%`,
                        top: 0,
                        bottom: 0,
                        width: 2,
                        background: '#ffffff',
                        zIndex: 5,
                      }}
                    />
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 14, color: '#ffffff', zIndex: 6 }}>
                      {tank.currentLiters.toLocaleString('en-IN')} L ({tank.percentage}%)
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    <span>Min Safe Buffer: <strong>{tank.safeMinLiters.toLocaleString('en-IN')} L</strong></span>
                    <span>Total Capacity: <strong>{tank.capacityLiters.toLocaleString('en-IN')} L</strong></span>
                  </div>

                  <div style={{ marginTop: 12, paddingTop: 8, borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span>Avg. Daily Sales:</span>
                    <strong>{tank.dailyConsumption.toLocaleString('en-IN')} L / day</strong>
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      </Card>

      {/* Retailer Contact Card */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            title={<span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Recent Tank Sensor Telemetry</span>}
            bordered={false}
            style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}
          >
            <Table columns={readingColumns} dataSource={readings} rowKey="id" pagination={{ pageSize: 6 }} size="middle" />
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            title={<span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Retailer Operations Contact</span>}
            bordered={false}
            style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--primary-color)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 18 }}>
                {pump.dealerName[0] || 'R'}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>{pump.dealerName}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Station Retailer &amp; Retail Partner</div>
              </div>
            </div>

            <div style={{ fontSize: 12.5, display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              <div><strong>Phone:</strong> {pump.dealerPhone || 'N/A'}</div>
              <div><strong>Email:</strong> {pump.dealerEmail || 'N/A'}</div>
              <div><strong>Depot Link:</strong> {pump.depot}</div>
              <div><strong>Sync Mode:</strong> {pump.dataSource}</div>
            </div>

            {pump.dealerPhone && (
              <Button
                type="primary"
                block
                icon={<MessageCircle size={16} />}
                style={{ background: '#25D366', borderColor: '#25D366', fontWeight: 700, borderRadius: 8, height: 38 }}
                onClick={() => {
                  const msg = encodeURIComponent(`Hi ${pump.dealerName}, FuelCast telemetry check for ${pump.name}.`);
                  window.open(`https://wa.me/${pump.dealerPhone.replace(/[^0-9]/g, '')}?text=${msg}`, '_blank');
                }}
              >
                Chat on WhatsApp
              </Button>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default PumpDetailPage;
