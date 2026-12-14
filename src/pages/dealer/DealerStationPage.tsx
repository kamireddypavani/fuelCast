// src/pages/dealer/DealerStationPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Row,
  Col,
  Card,
  Tag,
  Button,
  Table,
  Space,
  Modal,
  Form,
  InputNumber,
  Select,
  Badge,
  Alert,
  message,
  Tooltip,
  Segmented,
  Spin,
} from 'antd';
import {
  AlertTriangle,
  MapPin,
  Droplet,
  MessageSquare,
  Truck,
  Radio,
  RefreshCw,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import {
  formatRelativeTime,
  mapFuelTypeLabel,
  mapFuelTypeToApi,
  mapRefillOrderToFrontend,
  mapUrgencyToApi,
} from '../../services/mappers';
import type {
  FuelTankResponse,
  OperationalAlertResponse,
  StationResponse,
  TankSensorReadingResponse,
} from '../../types/api';
import type { RefillOrder } from '../../types/fuelcast';

interface TankCardView {
  id: string;
  name: string;
  fuelCode: string;
  fuelType: string;
  capacityLiters: number;
  currentLiters: number;
  safeMinLiters: number;
  percentage: number;
  daysRemaining: number;
  dailyConsumption: number;
  hourlyBurnRate: number;
  sensorId: string;
  sensorModel: string;
  probeLevelMm: number;
  ullageLiters: number;
  waterMm: number;
  temperatureC: number;
  lastSync: string;
  recommendedOrderLiters: number;
  color: string;
  gradient: string;
  status: 'Critical' | 'Order Soon' | 'Optimal';
}

interface DipRow {
  id: string;
  timestamp: string;
  tankName: string;
  dipMm: number;
  stockLiters: number;
  type: 'Sensor' | 'Manual';
  recordedBy: string;
  status: 'Synced' | 'Manual';
}

function getTankPalette(fuelType: string): { color: string; gradient: string; fuelCode: string } {
  switch (fuelType) {
    case 'PETROL':
      return {
        color: '#10B981',
        gradient: 'linear-gradient(180deg, #34D399 0%, #059669 100%)',
        fuelCode: 'MS (Regular Petrol)',
      };
    case 'POWER_PETROL':
      return {
        color: '#A855F7',
        gradient: 'linear-gradient(180deg, #C084FC 0%, #7E22CE 100%)',
        fuelCode: 'XP95 (Speed Petrol)',
      };
    case 'DEF':
      return {
        color: '#06B6D4',
        gradient: 'linear-gradient(180deg, #22D3EE 0%, #0891B2 100%)',
        fuelCode: 'DEF (BS6 Emissions Fluid)',
      };
    case 'DIESEL':
    default:
      return {
        color: '#2563EB',
        gradient: 'linear-gradient(180deg, #38BDF8 0%, #1D4ED8 100%)',
        fuelCode: 'HSD (Diesel)',
      };
  }
}

export const DealerStationPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<boolean>(true);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>(undefined);
  const [alerts, setAlerts] = useState<OperationalAlertResponse[]>([]);
  const [myOrders, setMyOrders] = useState<RefillOrder[]>([]);
  const [recentDips, setRecentDips] = useState<DipRow[]>([]);
  const [sensorLatestByTank, setSensorLatestByTank] = useState<Record<string, TankSensorReadingResponse>>({});

  const [isDipModalOpen, setIsDipModalOpen] = useState<boolean>(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState<boolean>(false);
  const [submittingDip, setSubmittingDip] = useState<boolean>(false);
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [telemetryViewMode, setTelemetryViewMode] = useState<string>('sensor');
  const [isSyncingSensors, setIsSyncingSensors] = useState<boolean>(false);
  const [dipForm] = Form.useForm();
  const [orderForm] = Form.useForm();

  const loadStationData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [dashboard, ordersRes] = await Promise.all([
        retailerService.getDashboard(),
        retailerService.getMyRefillOrders(),
      ]);
      const stList = dashboard.stations || [];
      setStations(stList);
      setAlerts(dashboard.activeAlerts || []);

      const activeStation =
        stList.find((s) => s.id === selectedStationId) || stList[0];
      if (activeStation && !selectedStationId) {
        setSelectedStationId(activeStation.id);
      }

      const mappedOrders = (ordersRes || [])
        .filter((o) => !activeStation || o.stationId === activeStation.id)
        .map(mapRefillOrderToFrontend);
      setMyOrders(mappedOrders);

      if (activeStation && activeStation.tanks?.length) {
        const histories = await Promise.all(
          activeStation.tanks.map(async (t) => {
            try {
              const hist = await retailerService.getSensorHistory(activeStation.id, t.id);
              return { tank: t, hist };
            } catch {
              return { tank: t, hist: [] as TankSensorReadingResponse[] };
            }
          })
        );

        const latestMap: Record<string, TankSensorReadingResponse> = {};
        const dipRows: DipRow[] = [];
        histories.forEach(({ tank, hist }) => {
          if (hist.length > 0) {
            latestMap[tank.id] = hist[0];
          }
          hist.slice(0, 4).forEach((r) => {
            const cap = Number(tank.capacityLiters || 20000);
            const vol = Number(r.measuredVolumeLiters || 0);
            dipRows.push({
              id: r.id,
              timestamp: formatRelativeTime(r.recordedAt),
              tankName: r.tankName || tank.tankName,
              dipMm: Math.round((vol / Math.max(cap, 1)) * 2000),
              stockLiters: Math.round(vol),
              type: r.sensorSource === 'ATG_SENSOR' ? 'Sensor' : 'Manual',
              recordedBy: r.sensorSource || 'ATG_SENSOR',
              status: r.sensorSource === 'ATG_SENSOR' ? 'Synced' : 'Manual',
            });
          });
        });

        setSensorLatestByTank(latestMap);
        setRecentDips(dipRows.slice(0, 10));
      } else {
        setRecentDips([]);
      }
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load station dashboard'));
    } finally {
      setLoading(false);
    }
  }, [selectedStationId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStationData(true));
  }, [loadStationData]);

  const activeStation = stations.find((s) => s.id === selectedStationId) || stations[0];

  const sensorTankData: TankCardView[] = (activeStation?.tanks || []).map((t: FuelTankResponse) => {
    const palette = getTankPalette(t.fuelType);
    const latest = sensorLatestByTank[t.id];
    const cap = Number(t.capacityLiters || 20000);
    const cur = Number(t.currentVolumeLiters || 0);
    const daily = Number(t.avgDailySalesLiters || 0);
    const ullage = Number(t.freeUllageLiters ?? Math.max(0, cap - cur));
    const status: TankCardView['status'] =
      t.riskStatus === 'AT_RISK'
        ? 'Critical'
        : t.riskStatus === 'ORDER_SOON'
          ? 'Order Soon'
          : 'Optimal';

    return {
      id: t.id,
      name: t.tankName,
      fuelCode: palette.fuelCode,
      fuelType: mapFuelTypeLabel(t.fuelType),
      capacityLiters: cap,
      currentLiters: cur,
      safeMinLiters: Number(t.minSafeBufferLiters || 0),
      percentage: Math.round(Number(t.fillPercentage || 0)),
      daysRemaining: Number(t.daysLeft || 0),
      dailyConsumption: daily,
      hourlyBurnRate: daily / 24,
      sensorId: t.probeCode || 'ATG-PROBE',
      sensorModel: 'Magnetostrictive Probe Mk IV',
      probeLevelMm: Math.round((cur / Math.max(cap, 1)) * 2000),
      ullageLiters: Math.round(ullage),
      waterMm: Number(latest?.waterLevelMm ?? 0),
      temperatureC: Number(latest?.temperatureCelsius ?? 28.2),
      lastSync: t.lastDipSyncAt ? formatRelativeTime(t.lastDipSyncAt) : 'Synced',
      recommendedOrderLiters: Math.max(4000, Math.floor(ullage / 4000) * 4000),
      color: palette.color,
      gradient: palette.gradient,
      status,
    };
  });

  const criticalTank = sensorTankData.find((t) => t.status === 'Critical') ||
    sensorTankData.slice().sort((a, b) => a.daysRemaining - b.daysRemaining)[0];

  const handleRefreshSensors = async () => {
    setIsSyncingSensors(true);
    try {
      await loadStationData(false);
      message.success('IoT ATG Sensor Probes re-polled from backend.');
    } finally {
      setIsSyncingSensors(false);
    }
  };

  const handleRecordDip = async (values: { tankId: string; stockLiters: number; avgDailySalesLiters?: number }) => {
    setSubmittingDip(true);
    try {
      await retailerService.recordDipReading(values.tankId, values.stockLiters, values.avgDailySalesLiters);
      message.success('Stick dip logged! AI depletion forecast updated.');
      setIsDipModalOpen(false);
      dipForm.resetFields();
      await loadStationData(false);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to log dip reading'));
    } finally {
      setSubmittingDip(false);
    }
  };

  const handleRequestRefill = async (values: { fuelType: string; quantity: number; tankId?: string; urgency?: string }) => {
    if (!activeStation) return;
    setSubmittingOrder(true);
    try {
      const apiFuel = mapFuelTypeToApi(values.fuelType);
      const matchingTank = activeStation.tanks?.find((t) => t.fuelType === apiFuel);
      await retailerService.requestRefill({
        stationId: activeStation.id,
        tankId: values.tankId || matchingTank?.id,
        fuelType: apiFuel,
        requestedQuantityLiters: values.quantity,
        urgency: mapUrgencyToApi(values.urgency || 'Critical'),
      });
      message.success(`Refill order requested for ${values.quantity.toLocaleString('en-IN')} L of ${values.fuelType}!`);
      setIsOrderModalOpen(false);
      orderForm.resetFields();
      await loadStationData(false);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to submit refill request'));
    } finally {
      setSubmittingOrder(false);
    }
  };

  const dipColumns = [
    {
      title: 'Timestamp',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (t: string) => <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t}</span>,
    },
    {
      title: 'Tank',
      dataIndex: 'tankName',
      key: 'tankName',
      render: (t: string) => <strong style={{ color: 'var(--text-primary)' }}>{t}</strong>,
    },
    {
      title: 'Dip Level (mm)',
      dataIndex: 'dipMm',
      key: 'dipMm',
      render: (d: number) => <span>{d} mm</span>,
    },
    {
      title: 'Volume (L)',
      dataIndex: 'stockLiters',
      key: 'stockLiters',
      render: (v: number) => <strong>{v.toLocaleString('en-IN')} L</strong>,
    },
    {
      title: 'Source',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => <Tag color={type === 'Sensor' ? 'blue' : 'purple'}>{type}</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Badge status={status === 'Synced' ? 'success' : 'processing'} text={<span style={{ color: 'var(--text-primary)' }}>{status}</span>} />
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

  return (
    <div style={{ paddingBottom: 40, display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Station Banner Header */}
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
          gap: 16,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 22, fontWeight: 800 }}>
              {activeStation?.name || 'Station Dashboard'}
            </h2>
            <Tag color="green">{activeStation?.connectionStatus || 'LIVE'}</Tag>
            {activeStation?.stationCode && <Tag color="blue">{activeStation.stationCode}</Tag>}
            {stations.length > 1 && (
              <Select
                size="small"
                value={activeStation?.id}
                onChange={(val) => setSelectedStationId(val)}
                style={{ minWidth: 180 }}
                options={stations.map((s) => ({ value: s.id, label: s.name }))}
              />
            )}
          </div>
          {activeStation && (
            <div style={{ display: 'flex', gap: 16, marginTop: 6, fontSize: 12.5, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
              <span>
                <MapPin size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {activeStation.address}, {activeStation.city} ({activeStation.state})
              </span>
              <span>•</span>
              <span>Supply Depot: <strong>{activeStation.depotName}</strong> (Lead time: {activeStation.deliveryLeadDays}d)</span>
              <span>•</span>
              <span>Retailer: <strong>{activeStation.retailerName}</strong> ({activeStation.retailerPhone})</span>
            </div>
          )}
        </div>

        <Space wrap>
          <Button
            type="primary"
            icon={<Droplet size={15} />}
            onClick={() => setIsDipModalOpen(true)}
            style={{ background: '#2563EB', fontWeight: 600 }}
            disabled={!sensorTankData.length}
          >
            Record Dip Reading
          </Button>
          <Button
            type="default"
            icon={<Truck size={15} />}
            onClick={() => setIsOrderModalOpen(true)}
            style={{ fontWeight: 600 }}
            disabled={!activeStation}
          >
            Order Refill
          </Button>
          <Button
            icon={<MessageSquare size={15} style={{ color: '#25D366' }} />}
            onClick={() => message.info(`Opening WhatsApp chat for ${activeStation?.depotName || 'depot'}...`)}
          >
            WhatsApp Depot
          </Button>
        </Space>
      </div>

      {/* Critical Stock Warning Banner */}
      {(alerts.length > 0 || (criticalTank && criticalTank.status === 'Critical')) && (
        <Alert
          message={
            <Space>
              <AlertTriangle style={{ color: '#EF4444' }} size={16} />
              <strong style={{ color: 'var(--text-primary)' }}>
                {alerts[0]?.title || `Critical Low Stock Alert: ${criticalTank?.name} requires refill!`}
              </strong>
            </Space>
          }
          description={
            <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
              {alerts[0]?.message ||
                `Current stock is ${criticalTank?.currentLiters.toLocaleString('en-IN')} L (${criticalTank?.percentage}% capacity). Estimated ${criticalTank?.daysRemaining.toFixed(1)} days remaining.`}
            </div>
          }
          type="error"
          showIcon={false}
          action={
            <Space>
              <Button
                type="default"
                icon={<Sparkles size={13} color="#A855F7" />}
                onClick={() => navigate('/dealer/forecast')}
                style={{ fontWeight: 600, fontSize: 12, borderRadius: 6 }}
              >
                AI Run-Dry Predictor
              </Button>
              <Button
                type="primary"
                danger
                size="small"
                onClick={() => setIsOrderModalOpen(true)}
                style={{ fontWeight: 600, borderRadius: 6 }}
              >
                Refill {(criticalTank?.recommendedOrderLiters || 12000).toLocaleString('en-IN')} L Now
              </Button>
            </Space>
          }
          style={{
            borderRadius: 10,
            border: '1px solid rgba(239,68,68,0.3)',
            background: 'rgba(239,68,68,0.08)',
          }}
        />
      )}

      {/* Smart IoT Sensor Telemetry & Underground Tanks Center */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 17, fontWeight: 700 }}>
                Live Underground Tanks &amp; IoT Sensor Telemetry
              </h3>
              <Tag color="cyan" style={{ borderRadius: 100, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                <Radio size={12} /> ATG Probes Active
              </Tag>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Automatic Tank Gauging (ATG) magnetostrictive probes reading height, ullage, volume &amp; water ingress.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Segmented
              value={telemetryViewMode}
              onChange={(val) => setTelemetryViewMode(val as string)}
              options={[
                { label: '📡 Live IoT Sensors', value: 'sensor' },
                { label: '📏 Stick Dip Calibration', value: 'calibration' },
              ]}
              size="small"
            />
            <Button
              size="small"
              icon={<RefreshCw size={12} className={isSyncingSensors ? 'animate-spin' : ''} />}
              onClick={handleRefreshSensors}
              loading={isSyncingSensors}
              style={{ fontWeight: 600, fontSize: 12 }}
            >
              Sync Telemetry
            </Button>
          </div>
        </div>

        <Row gutter={[14, 14]}>
          {sensorTankData.map((tank) => {
            const isCritical = tank.status === 'Critical';
            const isWarning = tank.status === 'Order Soon';
            const badgeColor = isCritical ? 'error' : isWarning ? 'warning' : 'success';
            const safeMinPct = (tank.safeMinLiters / Math.max(tank.capacityLiters, 1)) * 100;

            return (
              <Col xs={24} sm={12} xl={6} key={tank.id}>
                <Card
                  bordered={false}
                  styles={{ body: { padding: '14px 14px' } }}
                  style={{
                    background: 'var(--panel-bg)',
                    border: `1.5px solid ${isCritical ? 'rgba(239,68,68,0.5)' : isWarning ? 'rgba(245,158,11,0.4)' : 'var(--border-color)'}`,
                    borderRadius: 12,
                    boxShadow: isCritical ? '0 0 16px rgba(239,68,68,0.12)' : 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                        {tank.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {tank.fuelCode}
                        </span>
                        <Tooltip title={`Installed Sensor: ${tank.sensorModel}`}>
                          <Tag style={{ fontSize: 9.5, margin: 0, padding: '0 4px', borderRadius: 4, background: 'rgba(56, 189, 248, 0.1)', color: '#38BDF8', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                            {tank.sensorId}
                          </Tag>
                        </Tooltip>
                      </div>
                    </div>
                    <Tag color={badgeColor} style={{ fontWeight: 700, borderRadius: 6, margin: 0, fontSize: 11 }}>
                      {tank.daysRemaining.toFixed(1)}d left
                    </Tag>
                  </div>

                  <div
                    style={{
                      position: 'relative',
                      height: 124,
                      background: 'radial-gradient(ellipse at bottom, rgba(15, 23, 42, 0.95) 0%, rgba(5, 10, 20, 0.98) 100%)',
                      borderRadius: 16,
                      border: '2px solid rgba(255, 255, 255, 0.14)',
                      overflow: 'hidden',
                      margin: '6px 0 12px 0',
                      boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6)',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 52,
                        height: 12,
                        background: '#334155',
                        borderBottomLeftRadius: 6,
                        borderBottomRightRadius: 6,
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderTop: 'none',
                        zIndex: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                      }}
                    >
                      <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#10B981', boxShadow: '0 0 6px #10B981' }} />
                      <span style={{ fontSize: 7, fontWeight: 700, color: '#94A3B8', letterSpacing: 0.5 }}>ATG</span>
                    </div>

                    <div
                      style={{
                        position: 'absolute',
                        top: 12,
                        bottom: 4,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 4,
                        background: 'linear-gradient(90deg, #94A3B8 0%, #E2E8F0 50%, #64748B 100%)',
                        zIndex: 5,
                        boxShadow: '0 0 4px rgba(0,0,0,0.8)',
                      }}
                    />

                    <div
                      style={{
                        position: 'absolute',
                        top: 16,
                        left: 10,
                        right: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        zIndex: 6,
                        fontSize: 10,
                        color: '#94A3B8',
                      }}
                    >
                      <span>Free Ullage:</span>
                      <strong style={{ color: '#F8FAFC' }}>+{tank.ullageLiters.toLocaleString('en-IN')} L</strong>
                    </div>

                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        height: `${Math.min(100, Math.max(0, tank.percentage))}%`,
                        background: tank.gradient,
                        transition: 'height 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                        zIndex: 2,
                        boxShadow: `0 -2px 10px ${tank.color}66`,
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          height: 3,
                          background: 'rgba(255, 255, 255, 0.75)',
                          boxShadow: '0 0 6px rgba(255, 255, 255, 0.9)',
                        }}
                      />
                    </div>

                    <div
                      style={{
                        position: 'absolute',
                        bottom: `${safeMinPct}%`,
                        left: 0,
                        right: 0,
                        borderTop: '1.5px dashed #EF4444',
                        zIndex: 4,
                      }}
                      title={`Safe Minimum Threshold: ${tank.safeMinLiters.toLocaleString()} L`}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          right: 6,
                          top: -14,
                          fontSize: 8.5,
                          fontWeight: 700,
                          color: '#EF4444',
                          background: 'rgba(0,0,0,0.7)',
                          padding: '0 3px',
                          borderRadius: 3,
                        }}
                      >
                        Safe Min {tank.safeMinLiters / 1000}k L
                      </span>
                    </div>

                    <div
                      style={{
                        position: 'absolute',
                        bottom: 12,
                        left: 0,
                        right: 0,
                        textAlign: 'center',
                        zIndex: 6,
                        color: '#FFFFFF',
                        textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                      }}
                    >
                      <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: -0.2 }}>
                        {tank.currentLiters.toLocaleString('en-IN')} L
                      </div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>
                        {tank.percentage}% • {tank.probeLevelMm} mm dip
                      </div>
                    </div>

                    <div
                      style={{
                        position: 'absolute',
                        bottom: 2,
                        left: 8,
                        fontSize: 8.5,
                        color: '#60A5FA',
                        zIndex: 6,
                        background: 'rgba(0,0,0,0.6)',
                        padding: '1px 4px',
                        borderRadius: 3,
                      }}
                    >
                      Water: {tank.waterMm} mm (Pure)
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '6px 8px',
                      fontSize: 11,
                      color: 'var(--text-secondary)',
                      background: 'var(--hover-bg)',
                      padding: '8px 10px',
                      borderRadius: 8,
                      marginBottom: 10,
                    }}
                  >
                    <div>
                      <span>Sensor Dip:</span>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12 }}>
                        {tank.probeLevelMm} <span style={{ fontSize: 10, fontWeight: 500 }}>mm</span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span>Refill Space:</span>
                      <div style={{ fontWeight: 700, color: '#10B981', fontSize: 12 }}>
                        +{tank.ullageLiters.toLocaleString('en-IN')} <span style={{ fontSize: 10, fontWeight: 500 }}>L</span>
                      </div>
                    </div>

                    <div>
                      <span>Burn Rate:</span>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {tank.hourlyBurnRate.toFixed(0)} L/hr
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span>Daily Outflow:</span>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {tank.dailyConsumption.toLocaleString('en-IN')} L/d
                      </div>
                    </div>
                  </div>

                  {telemetryViewMode === 'calibration' && (
                    <div
                      style={{
                        background: 'rgba(56, 189, 248, 0.08)',
                        border: '1px solid rgba(56, 189, 248, 0.25)',
                        borderRadius: 6,
                        padding: '6px 8px',
                        marginBottom: 10,
                        fontSize: 10.5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-primary)' }}>
                        <span>Physical Stick Dip:</span>
                        <strong>{tank.probeLevelMm} mm ({tank.currentLiters.toLocaleString('en-IN')} L)</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10B981', marginTop: 2, fontWeight: 600 }}>
                        <span>Variance:</span>
                        <span>0 L (0.0% - Certified)</span>
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 10,
                      color: 'var(--text-secondary)',
                      padding: '4px 0',
                      borderTop: '1px solid var(--border-color)',
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#10B981' }} />
                      ATG Live
                    </span>
                    <span>Temp: {tank.temperatureC.toFixed(1)}°C</span>
                    <span>{tank.lastSync}</span>
                  </div>

                  <div style={{ marginTop: 'auto' }}>
                    {isCritical ? (
                      <div
                        style={{
                          background: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          borderRadius: 6,
                          padding: '6px 8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, color: '#EF4444', fontWeight: 700 }}>
                            Dry in {tank.daysRemaining.toFixed(1)} days!
                          </div>
                          <div style={{ fontSize: 9.5, color: 'var(--text-secondary)' }}>
                            Take {tank.recommendedOrderLiters.toLocaleString('en-IN')} L refill
                          </div>
                        </div>
                        <Button
                          size="small"
                          type="primary"
                          danger
                          onClick={() => setIsOrderModalOpen(true)}
                          style={{ height: 24, fontSize: 11, fontWeight: 700 }}
                        >
                          Refill Now
                        </Button>
                      </div>
                    ) : isWarning ? (
                      <div
                        style={{
                          background: 'rgba(245, 158, 11, 0.1)',
                          border: '1px solid rgba(245, 158, 11, 0.3)',
                          borderRadius: 6,
                          padding: '6px 8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, color: '#F59E0B', fontWeight: 600 }}>
                            Order in {tank.daysRemaining.toFixed(1)} days
                          </div>
                          <div style={{ fontSize: 9.5, color: 'var(--text-secondary)' }}>
                            Ullage accepts {tank.recommendedOrderLiters.toLocaleString('en-IN')} L
                          </div>
                        </div>
                        <Button
                          size="small"
                          onClick={() => setIsOrderModalOpen(true)}
                          style={{ height: 24, fontSize: 11 }}
                        >
                          Order
                        </Button>
                      </div>
                    ) : (
                      <div
                        style={{
                          background: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                          borderRadius: 6,
                          padding: '6px 8px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 10.5,
                          color: '#10B981',
                          fontWeight: 600,
                        }}
                      >
                        <CheckCircle2 size={13} />
                        <span>Optimal Stock (Safe for {tank.daysRemaining.toFixed(0)} days)</span>
                      </div>
                    )}
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      </div>

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Space>
                  <Droplet size={16} style={{ color: '#2563EB' }} />
                  <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Station Sensor &amp; Dip History</span>
                </Space>
                <Button size="small" onClick={() => setIsDipModalOpen(true)} disabled={!sensorTankData.length}>
                  + Log Dip
                </Button>
              </div>
            }
            style={{
              background: 'var(--panel-bg)',
              borderColor: 'var(--border-color)',
              borderRadius: 12,
            }}
          >
            <Table
              dataSource={recentDips}
              columns={dipColumns}
              rowKey="id"
              pagination={false}
              size="small"
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <Truck size={16} style={{ color: '#10B981' }} />
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Active Refill Orders</span>
              </Space>
            }
            style={{
              background: 'var(--panel-bg)',
              borderColor: 'var(--border-color)',
              borderRadius: 12,
            }}
          >
            {myOrders.length === 0 ? (
              <div style={{ padding: '30px 10px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                No orders yet for this station.
              </div>
            ) : (
              myOrders.slice(0, 4).map((ord) => (
                <div
                  key={ord.id}
                  style={{
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 10,
                    padding: 14,
                    marginBottom: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ color: 'var(--primary-color)' }}>{ord.orderNumber}</strong>
                    <Tag color={ord.stage === 'delivered' ? 'success' : 'processing'}>
                      {ord.stage.replace(/_/g, ' ').toUpperCase()}
                    </Tag>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {ord.quantityLiters.toLocaleString('en-IN')} L of {ord.fuelType}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Scheduled: {ord.suggestedDate}
                  </div>

                  {ord.truckNumber && (
                    <div
                      style={{
                        background: 'rgba(37,99,235,0.08)',
                        borderRadius: 8,
                        padding: '8px 10px',
                        marginTop: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                      }}
                    >
                      <div>
                        <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Tanker {ord.truckNumber}</div>
                        <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{ord.estimatedDelivery || 'Allocated'}</div>
                      </div>
                      <Button size="small" type="primary" onClick={() => navigate('/dealer/orders')}>
                        View Orders
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </Card>
        </Col>
      </Row>

      {/* Record Dip Reading Modal */}
      <Modal
        title={<span style={{ color: 'var(--text-primary)' }}>Record Stick Dip Reading</span>}
        open={isDipModalOpen}
        onCancel={() => setIsDipModalOpen(false)}
        footer={null}
      >
        <Form form={dipForm} layout="vertical" onFinish={handleRecordDip} style={{ marginTop: 16 }}>
          <Form.Item
            label="Tank Selection"
            name="tankId"
            initialValue={sensorTankData[0]?.id}
            rules={[{ required: true }]}
          >
            <Select
              options={sensorTankData.map((t) => ({
                value: t.id,
                label: `${t.name} (${t.currentLiters.toLocaleString('en-IN')} L)`,
              }))}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Measured Litres (L)" name="stockLiters" rules={[{ required: true }]}>
                <InputNumber min={0} max={60000} style={{ width: '100%' }} placeholder="e.g. 4200" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Avg Daily Sales (L/day, optional)" name="avgDailySalesLiters">
                <InputNumber min={0} max={20000} style={{ width: '100%' }} placeholder="Optional override" />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
            <Button onClick={() => setIsDipModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submittingDip}>
              Save Dip Reading
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Refill Request Modal */}
      <Modal
        title={<span style={{ color: 'var(--text-primary)' }}>Request Refill Tanker</span>}
        open={isOrderModalOpen}
        onCancel={() => setIsOrderModalOpen(false)}
        footer={null}
      >
        <Form form={orderForm} layout="vertical" onFinish={handleRequestRefill} style={{ marginTop: 16 }}>
          <Form.Item
            label="Fuel Type"
            name="fuelType"
            initialValue={sensorTankData[0]?.fuelType || 'Diesel'}
            rules={[{ required: true }]}
          >
            <Select>
              {sensorTankData.map((t) => (
                <Select.Option key={t.id} value={t.fuelType}>
                  {t.name} — {t.daysRemaining.toFixed(1)}d left
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Order Quantity (Aligned to 4,000 L compartments)"
            name="quantity"
            initialValue={12000}
            rules={[{ required: true }]}
          >
            <Select>
              <Select.Option value={4000}>4,000 L (1 Compartment)</Select.Option>
              <Select.Option value={8000}>8,000 L (2 Compartments)</Select.Option>
              <Select.Option value={12000}>12,000 L (3 Compartments - Recommended)</Select.Option>
              <Select.Option value={16000}>16,000 L (4 Compartments - Full Tanker)</Select.Option>
              <Select.Option value={20000}>20,000 L (5 Compartments - Super Tanker)</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item label="Urgency" name="urgency" initialValue="Critical">
            <Select
              options={[
                { value: 'Critical', label: 'Critical (< 2 Days)' },
                { value: 'Warning', label: 'Warning (Low Buffer)' },
                { value: 'Routine', label: 'Routine (Scheduled)' },
              ]}
            />
          </Form.Item>

          <Alert
            message={`Order request will be routed to ${activeStation?.depotName || 'your supply depot'} (lead time: ${activeStation?.deliveryLeadDays || 2} days).`}
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <Button onClick={() => setIsOrderModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submittingOrder}>
              Submit Refill Request
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default DealerStationPage;
