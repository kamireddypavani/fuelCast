// src/pages/dealer/DealerAiForecastPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import {
  Row,
  Col,
  Card,
  Tag,
  Button,
  Table,
  Select,
  Typography,
  Radio,
  Modal,
  Form,
  message,
  Spin,
} from 'antd';
import {
  Sparkles,
  TrendingDown,
  Calendar,
  Clock,
  Flame,
  CheckCircle2,
  Truck,
  RefreshCw,
  Sliders,
  PartyPopper,
  Car,
  ArrowLeft,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../redux/hooks';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel, mapFuelTypeToApi, mapScenarioToApi } from '../../services/mappers';
import type { RetailerForecastResponse, StationResponse } from '../../types/api';

const { Title, Text } = Typography;

export const DealerAiForecastPage: React.FC = () => {
  const navigate = useNavigate();
  const isDark = useAppSelector((state) => state.theme.mode === 'dark');

  const [loading, setLoading] = useState<boolean>(true);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>(undefined);
  const [forecast, setForecast] = useState<RetailerForecastResponse | null>(null);
  const [simulationScenario, setSimulationScenario] = useState<'normal' | 'weekend' | 'festival' | 'harvest'>('weekend');
  const [isOrderModalOpen, setIsOrderModalOpen] = useState<boolean>(false);
  const [selectedRefillFuel, setSelectedRefillFuel] = useState<string>('Diesel');
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [orderForm] = Form.useForm();

  const loadStationsAndForecast = useCallback(async (stationId?: string, scenario = simulationScenario) => {
    setLoading(true);
    try {
      let currentStations = stations;
      if (currentStations.length === 0) {
        currentStations = await retailerService.getStations();
        setStations(currentStations);
      }
      const targetId = stationId || selectedStationId || currentStations[0]?.id;
      if (targetId) {
        if (!selectedStationId) setSelectedStationId(targetId);
        const fc = await retailerService.getStationForecast(targetId, mapScenarioToApi(scenario));
        setForecast(fc);
      }
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load AI depletion forecast'));
    } finally {
      setLoading(false);
    }
  }, [selectedStationId, simulationScenario, stations]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStationsAndForecast(selectedStationId, simulationScenario));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulationScenario, selectedStationId]);

  const activeStation = stations.find((s) => s.id === selectedStationId) || stations[0];

  const scenarioMeta = {
    normal: { label: 'Standard Weekday Baseline', badge: '1.0x Burn', surgeDesc: 'Baseline city and highway commuter traffic.' },
    weekend: { label: 'Weekend Highway Travel Surge', badge: '+28% Surge', surgeDesc: 'Heavy Friday-to-Sunday intercity private cars and tourist buses.' },
    festival: { label: 'Festival & Holiday Rush', badge: '+48% Surge', surgeDesc: 'Homecoming festival migration with surge personal car and bike refills.' },
    harvest: { label: 'Agricultural Harvest Tractor Surge', badge: '+35% Diesel', surgeDesc: 'Regional farming tractors and agri-transport trucks taking bulk diesel.' },
  }[simulationScenario];

  const depletionChartData = (forecast?.depletionTrajectory || []).map((pt) => ({
    date: pt.date,
    diesel: Number(pt.dieselLiters || 0),
    petrol: Number(pt.petrolLiters || 0),
    speed: Number(pt.powerPetrolLiters || 0),
  }));

  const hourlyChartData = (forecast?.hourlyBurnProfile || []).map((pt) => ({
    hour: pt.hourLabel,
    total: Number(pt.litersPerHour || 0),
  }));

  const tanksForecast = (forecast?.tankForecasts || []).map((tf) => {
    const stationTank = activeStation?.tanks?.find((t) => t.id === tf.tankId);
    const cap = Number(stationTank?.capacityLiters || 20000);
    const safeMin = Number(stationTank?.minSafeBufferLiters || 3000);
    const cur = Number(tf.currentVolumeLiters || 0);
    const dailyBurn = Number(tf.adjustedDailyBurnLiters || 1);
    const hoursToSafeMin = Math.max(0, Number(((cur - safeMin) / Math.max(dailyBurn / 24, 1)).toFixed(1)));
    const hoursToBlank = Number((cur / Math.max(dailyBurn / 24, 1)).toFixed(1));
    const daysLeft = Number(tf.estimatedDaysLeft || 0);
    const urgency = daysLeft <= 2.5 ? 'CRITICAL RUN-DRY' : daysLeft <= 5 ? 'ORDER SOON' : 'OPTIMAL';
    const urgencyColor = daysLeft <= 2.5 ? '#EF4444' : daysLeft <= 5 ? '#F59E0B' : '#10B981';
    const color =
      tf.fuelType === 'PETROL' ? '#10B981' : tf.fuelType === 'POWER_PETROL' ? '#A855F7' : '#38BDF8';

    return {
      id: tf.tankId,
      name: tf.tankName,
      fuel: mapFuelTypeLabel(tf.fuelType),
      color,
      currentLiters: cur,
      capacityLiters: cap,
      safeMinLiters: safeMin,
      adjustedDailyBurn: Math.round(dailyBurn),
      hoursToSafeMin,
      hoursToBlank,
      daysLeft,
      recommendedOrderLiters: Number(tf.recommendedRefillLiters || 0),
      urgency,
      urgencyColor,
    };
  });

  const tableColumns = [
    {
      title: 'Underground Tank & Fuel',
      key: 'tank',
      render: (_: unknown, r: (typeof tanksForecast)[number]) => (
        <div>
          <strong style={{ color: 'var(--text-primary)', fontSize: 13 }}>{r.name}</strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: r.color }} />
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {r.currentLiters.toLocaleString('en-IN')} L of {r.capacityLiters.toLocaleString('en-IN')} L ({Math.round((r.currentLiters / Math.max(r.capacityLiters, 1)) * 100)}%)
            </span>
          </div>
        </div>
      ),
    },
    {
      title: 'Adjusted Burn Velocity',
      key: 'burn',
      render: (_: unknown, r: (typeof tanksForecast)[number]) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12.5 }}>
            {r.adjustedDailyBurn.toLocaleString('en-IN')} L / day
          </div>
          <div style={{ fontSize: 10.5, color: '#F59E0B' }}>
            {scenarioMeta.badge} applied
          </div>
        </div>
      ),
    },
    {
      title: 'Hours to Safe Minimum',
      key: 'buffer',
      render: (_: unknown, r: (typeof tanksForecast)[number]) => (
        <div>
          <span style={{ fontWeight: 700, color: r.hoursToSafeMin <= 24 ? '#EF4444' : 'var(--text-primary)' }}>
            {r.hoursToSafeMin} hours
          </span>
          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
            {r.hoursToSafeMin <= 24 ? 'Breaches buffer within 24h' : 'Buffer safe'}
          </div>
        </div>
      ),
    },
    {
      title: 'Predicted Runway',
      key: 'blank',
      render: (_: unknown, r: (typeof tanksForecast)[number]) => (
        <div>
          <div style={{ fontWeight: 800, color: r.urgencyColor, fontSize: 12.5 }}>
            {r.daysLeft.toFixed(1)} days remaining
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
            Countdown: ~{r.hoursToBlank} hours left
          </div>
        </div>
      ),
    },
    {
      title: 'AI Proactive Action',
      key: 'action',
      render: (_: unknown, r: (typeof tanksForecast)[number]) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {r.recommendedOrderLiters > 0 ? (
            <Button
              size="small"
              type={r.urgency === 'CRITICAL RUN-DRY' ? 'primary' : 'default'}
              danger={r.urgency === 'CRITICAL RUN-DRY'}
              icon={<Truck size={12} />}
              onClick={() => {
                setSelectedRefillFuel(r.fuel);
                orderForm.setFieldsValue({ fuel: r.fuel, quantity: Math.max(4000, Math.round(r.recommendedOrderLiters / 4000) * 4000) });
                setIsOrderModalOpen(true);
              }}
              style={{ fontWeight: 700, borderRadius: 6, fontSize: 11.5 }}
            >
              Order {r.recommendedOrderLiters.toLocaleString('en-IN')} L Now
            </Button>
          ) : (
            <Tag color="success" style={{ fontWeight: 600, borderRadius: 4, margin: 0 }}>
              <CheckCircle2 size={11} style={{ display: 'inline', marginRight: 4 }} />
              Optimal
            </Tag>
          )}
        </div>
      ),
    },
  ];

  const handleRefillSubmit = async (values: { fuel?: string; quantity?: number }) => {
    if (!activeStation) return;
    setSubmittingOrder(true);
    try {
      const apiFuel = mapFuelTypeToApi(values.fuel || selectedRefillFuel);
      const matchingTank = activeStation.tanks?.find((t) => t.fuelType === apiFuel);
      await retailerService.requestRefill({
        stationId: activeStation.id,
        tankId: matchingTank?.id,
        fuelType: apiFuel,
        requestedQuantityLiters: values.quantity || 12000,
        urgency: 'CRITICAL',
      });
      message.success(`Refill order for ${(values.quantity || 12000).toLocaleString('en-IN')} L of ${values.fuel || selectedRefillFuel} submitted!`);
      setIsOrderModalOpen(false);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to submit refill order'));
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (loading && !forecast) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1240, margin: '0 auto', paddingBottom: 50, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Button
            icon={<ArrowLeft size={16} />}
            onClick={() => navigate('/dealer/dashboard')}
            style={{
              background: 'var(--panel-bg)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-primary)',
              borderRadius: 8,
              height: 36,
              width: 36,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Title level={3} style={{ margin: 0, color: 'var(--text-primary)', fontSize: 20, fontWeight: 800 }}>
                FuelCast AI Depletion &amp; Peak Hour Predictor
              </Title>
              <Tag color="purple" style={{ fontWeight: 700, borderRadius: 100, fontSize: 11 }}>
                <Sparkles size={12} style={{ display: 'inline', marginRight: 4 }} />
                {forecast?.stationName || 'Station Forecast'}
              </Tag>
            </div>
            <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
              {forecast?.modelNote || 'Live depletion curve and peak hourly outflow calculated from station telemetry.'}
            </Text>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {stations.length > 1 && (
            <Select
              size="small"
              value={selectedStationId}
              onChange={(val) => setSelectedStationId(val)}
              style={{ minWidth: 180 }}
              options={stations.map((s) => ({ value: s.id, label: s.name }))}
            />
          )}
          <Button
            icon={<RefreshCw size={13} />}
            loading={loading}
            onClick={() => loadStationsAndForecast(selectedStationId, simulationScenario)}
            style={{ borderRadius: 6, fontWeight: 600, fontSize: 12 }}
          >
            Re-analyze Forecast
          </Button>
          <Button
            type="primary"
            icon={<Truck size={13} />}
            onClick={() => setIsOrderModalOpen(true)}
            style={{ borderRadius: 6, fontWeight: 700, fontSize: 12, background: '#2563EB' }}
          >
            Quick Tanker Order
          </Button>
        </div>
      </div>

      {/* Interactive AI Scenario Selector */}
      <Card
        bordered={false}
        styles={{ body: { padding: '14px 18px' } }}
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: 'linear-gradient(135deg, #A855F7 0%, #7E22CE 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Sliders size={18} />
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Active Demand Simulation: <span style={{ color: '#A855F7' }}>{scenarioMeta.label} ({forecast?.scenarioMultiplier?.toFixed(2) || '1.00'}x)</span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {scenarioMeta.surgeDesc}
              </div>
            </div>
          </div>

          <Radio.Group
            value={simulationScenario}
            onChange={(e) => setSimulationScenario(e.target.value)}
            buttonStyle="solid"
            size="small"
          >
            <Radio.Button value="normal">Weekday (1.0x)</Radio.Button>
            <Radio.Button value="weekend">
              <Car size={12} style={{ display: 'inline', marginRight: 4 }} />
              Weekend (+28%)
            </Radio.Button>
            <Radio.Button value="festival">
              <PartyPopper size={12} style={{ display: 'inline', marginRight: 4 }} />
              Festival (+48%)
            </Radio.Button>
            <Radio.Button value="harvest">
              <Flame size={12} style={{ display: 'inline', marginRight: 4 }} />
              Harvest Tractor (+35%)
            </Radio.Button>
          </Radio.Group>
        </div>
      </Card>

      {/* 4 AI Forecast KPI Cards */}
      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            styles={{ body: { padding: '12px 14px' } }}
            style={{
              background: isDark
                ? 'linear-gradient(145deg, rgba(239, 68, 68, 0.16) 0%, rgba(15, 23, 42, 0.9) 100%)'
                : '#FEF2F2',
              border: '1.5px solid rgba(239, 68, 68, 0.45)',
              borderRadius: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#EF4444', textTransform: 'uppercase' }}>
                  Predicted Zero Fuel
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#EF4444', marginTop: 2, lineHeight: 1.1 }}>
                  {(forecast?.predictedZeroFuelHours || 0).toFixed(1)} Hours
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-primary)', fontWeight: 600, marginTop: 4 }}>
                  {forecast?.criticalTankName || 'Critical Tank'}
                </div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EF4444' }}>
                <TrendingDown size={18} />
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            styles={{ body: { padding: '12px 14px' } }}
            style={{
              background: isDark ? 'var(--panel-bg)' : '#FFFFFF',
              border: '1px solid var(--border-color)',
              borderRadius: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#F59E0B', textTransform: 'uppercase' }}>
                  Peak Hour Outflow
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--text-primary)', marginTop: 2, lineHeight: 1.1 }}>
                  {Math.round(Number(forecast?.peakHourOutflowLiters || 0)).toLocaleString('en-IN')} L / hr
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Evening Peak Window
                </div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(245,158,11,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F59E0B' }}>
                <Clock size={18} />
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            styles={{ body: { padding: '12px 14px' } }}
            style={{
              background: isDark ? 'var(--panel-bg)' : '#FFFFFF',
              border: '1px solid var(--border-color)',
              borderRadius: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#10B981', textTransform: 'uppercase' }}>
                  Tanks Monitored
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#10B981', marginTop: 2, lineHeight: 1.1 }}>
                  {tanksForecast.length} Tanks
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Scenario Multiplier: {forecast?.scenarioMultiplier?.toFixed(2)}x
                </div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981' }}>
                <CheckCircle2 size={18} />
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            styles={{ body: { padding: '12px 14px' } }}
            style={{
              background: isDark ? 'var(--panel-bg)' : '#FFFFFF',
              border: '1px solid var(--border-color)',
              borderRadius: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#2563EB', textTransform: 'uppercase' }}>
                  Tanker Inflow Required
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#2563EB', marginTop: 2, lineHeight: 1.1 }}>
                  {Math.round(Number(forecast?.tankerInflowRequiredLiters || 0)).toLocaleString('en-IN')} L
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Depot SLA: {activeStation?.deliveryLeadDays || 2} Days
                </div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(37,99,235,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB' }}>
                <Truck size={18} />
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Depletion Curve & Hourly Profile */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card
            bordered={false}
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>
                  Multi-Day Stock Depletion Trajectory
                </span>
                <div style={{ display: 'flex', gap: 10, fontSize: 11, color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#38BDF8' }} />
                    Diesel
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10B981' }} />
                    Petrol
                  </span>
                </div>
              </div>
            }
            style={{
              background: 'var(--panel-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={depletionChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="forecastDiesel" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#0284C7" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="forecastPetrol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border-color)" strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="date" stroke="var(--text-secondary)" fontSize={10} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={10} tickLine={false} tickFormatter={(v) => `${v / 1000}k L`} />
                  <RechartsTooltip contentStyle={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 8, fontSize: 12 }} />
                  <ReferenceLine y={3000} stroke="#EF4444" strokeDasharray="3 3" label={{ value: 'Safe Min (3k L)', fill: '#EF4444', fontSize: 10, position: 'top' }} />
                  <Area type="monotone" dataKey="diesel" stroke="#38BDF8" strokeWidth={2} fill="url(#forecastDiesel)" name="Diesel (HSD)" />
                  <Area type="monotone" dataKey="petrol" stroke="#10B981" strokeWidth={2} fill="url(#forecastPetrol)" name="Regular Petrol (MS)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card
            bordered={false}
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>
                  Hourly Peak Traffic Burn Velocity
                </span>
                <Tag color="orange" style={{ margin: 0, fontWeight: 700, fontSize: 10.5 }}>
                  24h Profile
                </Tag>
              </div>
            }
            style={{
              background: 'var(--panel-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyChartData} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-color)" strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="hour" stroke="var(--text-secondary)" fontSize={9.5} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={9.5} tickLine={false} />
                  <RechartsTooltip contentStyle={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 8, fontSize: 11 }} />
                  <Bar dataKey="total" fill="#F59E0B" radius={[4, 4, 0, 0]} name="Total Fuel (L/hr)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Run-Dry Prediction Table */}
      <Card
        bordered={false}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 14 }}>
              Zero-Stockout Runway Matrix ({tanksForecast.length} Underground Tanks)
            </span>
            <Tag color="blue" style={{ fontWeight: 600 }}>
              Supply Depot SLA: {activeStation?.deliveryLeadDays || 2} Days ({activeStation?.depotName || 'Depot'})
            </Tag>
          </div>
        }
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <Table dataSource={tanksForecast} columns={tableColumns} rowKey="id" pagination={false} size="middle" />
      </Card>

      {/* Highway Surge Calendar Info */}
      <Card
        bordered={false}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={16} color="#A855F7" />
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>
              Scenario Surge Multipliers Reference
            </span>
          </div>
        }
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
        }}
      >
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={8}>
            <div style={{ background: 'var(--hover-bg)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: 'var(--text-primary)', fontSize: 12.5 }}>Weekend Highway Travel</strong>
                <Tag color="orange">+28% Burn</Tag>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Applies 1.28x multiplier across all underground tanks.
              </div>
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <div style={{ background: 'var(--hover-bg)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: 'var(--text-primary)', fontSize: 12.5 }}>Festival / Holiday Rush</strong>
                <Tag color="red">+48% Burn</Tag>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Applies 1.48x multiplier for peak interstate transit windows.
              </div>
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <div style={{ background: 'var(--hover-bg)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: 'var(--text-primary)', fontSize: 12.5 }}>Harvest Tractor Surge</strong>
                <Tag color="purple">+35% Burn</Tag>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Applies 1.35x multiplier for regional agricultural diesel demand.
              </div>
            </div>
          </Col>
        </Row>
      </Card>

      {/* Quick Refill Tanker Order Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Truck size={18} color="#2563EB" />
            <span style={{ fontWeight: 800 }}>Dispatch Proactive Refill Order</span>
          </div>
        }
        open={isOrderModalOpen}
        onCancel={() => setIsOrderModalOpen(false)}
        footer={null}
      >
        <Form form={orderForm} layout="vertical" onFinish={handleRefillSubmit} style={{ marginTop: 14 }}>
          <Form.Item label="Target Fuel Tank" name="fuel" initialValue={selectedRefillFuel}>
            <Select onChange={(val) => setSelectedRefillFuel(val)}>
              {tanksForecast.map((t) => (
                <Select.Option key={t.id} value={t.fuel}>
                  {t.name} ({t.daysLeft.toFixed(1)}d left)
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item label="Refill Quantity (Standard 4,000 L Compartments)" name="quantity" initialValue={12000}>
            <Select>
              <Select.Option value={4000}>4,000 L (1 Compartment)</Select.Option>
              <Select.Option value={8000}>8,000 L (2 Compartments)</Select.Option>
              <Select.Option value={12000}>12,000 L (3 Compartments - Recommended)</Select.Option>
              <Select.Option value={16000}>16,000 L (4 Compartments - Full Tanker)</Select.Option>
            </Select>
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={() => setIsOrderModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submittingOrder} style={{ fontWeight: 700, background: '#2563EB' }}>
              Confirm &amp; Transmit Order to Depot
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default DealerAiForecastPage;
