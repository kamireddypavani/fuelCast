// src/pages/distributor/NetworkDashboard.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Table, Tag, Button, Progress, message, Spin } from 'antd';
import {
  AlertTriangle,
  Clock,
  TrendingDown,
  Fuel,
  Calendar,
  MessageSquare,
  ArrowUpRight,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../redux/hooks';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import type { DistributorDashboardResponse } from '../../types/api';

interface TelemetryStackedPoint {
  date: string;
  diesel: number;
  petrol: number;
  speed: number;
  total: number;
}

const CustomStackedTooltip = ({ active, payload, label }: { active?: boolean; payload?: { payload: TelemetryStackedPoint }[]; label?: string }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div
        style={{
          background: 'rgba(15, 23, 42, 0.96)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: 8,
          padding: '8px 12px',
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.5)',
          fontSize: 11.5,
          color: '#E2E8F0',
          minWidth: 200,
        }}
      >
        <div style={{ fontWeight: 700, color: '#FFF', marginBottom: 4, display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 3 }}>
          <span>{label}</span>
          <span style={{ color: '#38BDF8', fontWeight: 700 }}>Total: {data.total.toLocaleString('en-IN')} L</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#CBD5E1', margin: '2px 0' }}>
          <span>Speed (XP95):</span>
          <strong>{data.speed.toLocaleString('en-IN')} L</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#CBD5E1', margin: '2px 0' }}>
          <span>Regular Petrol:</span>
          <strong>{data.petrol.toLocaleString('en-IN')} L</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#CBD5E1', margin: '2px 0' }}>
          <span>Main Diesel:</span>
          <strong>{data.diesel.toLocaleString('en-IN')} L</strong>
        </div>
      </div>
    );
  }
  return null;
};

export const NetworkDashboard: React.FC = () => {
  const navigate = useNavigate();
  const isDark = useAppSelector((state) => state.theme.mode === 'dark');
  const currentUser = useAppSelector((state) => state.auth.user);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState<DistributorDashboardResponse | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await distributorService.getDashboard();
      setDashboard(data);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load distributor dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadDashboard());
  }, [loadDashboard]);

  const handleRefreshDips = async () => {
    setRefreshing(true);
    try {
      const data = await distributorService.refreshDips();
      setDashboard(data);
      message.success('Telemetry re-synchronized from depot relays');
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to refresh dips'));
    } finally {
      setRefreshing(false);
    }
  };

  const chartData: TelemetryStackedPoint[] = (dashboard?.forecastSeries || []).map((pt) => {
    const diesel = Number(pt.dieselLiters || 0);
    const petrol = Number(pt.petrolLiters || 0);
    const speed = Number(pt.powerPetrolLiters || 0);
    return {
      date: pt.date,
      diesel,
      petrol,
      speed,
      total: diesel + petrol + speed,
    };
  });

  const urgentColumns = [
    {
      title: 'Station & Location',
      dataIndex: 'stationName',
      key: 'stationName',
      render: (text: string, record: DistributorDashboardResponse['urgentPumps'][number]) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12.5 }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            <MapPin size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} />
            {record.location}
          </div>
        </div>
      ),
    },
    {
      title: 'Critical Tank',
      key: 'criticalTank',
      render: (_: unknown, record: DistributorDashboardResponse['urgentPumps'][number]) => (
        <div>
          <span style={{ fontWeight: 600, fontSize: 12 }}>{mapFuelTypeLabel(record.fuelType)}</span>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {Number(record.currentVolumeLiters || 0).toLocaleString('en-IN')} L /{' '}
            {Number(record.capacityLiters || 0).toLocaleString('en-IN')} L
          </div>
        </div>
      ),
    },
    {
      title: 'Days Left',
      dataIndex: 'daysLeft',
      key: 'daysLeft',
      sorter: (a: DistributorDashboardResponse['urgentPumps'][number], b: DistributorDashboardResponse['urgentPumps'][number]) =>
        a.daysLeft - b.daysLeft,
      render: (days: number) => {
        const isCritical = days <= 2.5;
        return (
          <Tag color={isCritical ? 'error' : 'warning'} style={{ fontWeight: 700, borderRadius: 6, padding: '1px 6px', fontSize: 11.5 }}>
            {Number(days || 0).toFixed(1)} days left
          </Tag>
        );
      },
    },
    {
      title: 'Delivery Lead',
      dataIndex: 'deliveryLeadDays',
      key: 'deliveryLeadDays',
      render: (days: number) => <span style={{ fontSize: 12 }}>{days} day{days > 1 ? 's' : ''}</span>,
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: unknown, record: DistributorDashboardResponse['urgentPumps'][number]) => (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            type="primary"
            size="small"
            style={{ borderRadius: 6, fontSize: 11.5, fontWeight: 600, height: 26, padding: '0 8px' }}
            onClick={() => navigate(`/distributor/orders?pump=${record.stationId}`)}
          >
            Plan Refill
          </Button>
          <Button
            size="small"
            style={{ borderRadius: 6, fontSize: 11.5, height: 26, padding: '0 8px' }}
            onClick={() => navigate(`/distributor/pumps/${record.stationId}`)}
          >
            Telemetry
          </Button>
        </div>
      ),
    },
  ];

  if (loading && !dashboard) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const risk = dashboard?.riskBreakdown;
  const firstName = (currentUser?.name || 'Distributor').split(' ')[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 2px', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 17, fontWeight: 700 }}>
            Good day, {firstName} ({dashboard?.distributorName || 'Distributor Network'})
          </h2>
          <Tag color={(dashboard?.pumpsAtRiskCount || 0) > 0 ? 'error' : 'success'} style={{ borderRadius: 100, fontWeight: 700, padding: '0 8px', fontSize: 11 }}>
            {dashboard?.pumpsAtRiskCount || 0} pumps at risk today
          </Tag>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            size="small"
            icon={<MapPin size={13} />}
            onClick={() => navigate('/distributor/dashboard/map')}
            style={{ borderRadius: 6, fontWeight: 600, height: 28, fontSize: 12 }}
          >
            Interactive Map
          </Button>
          <Button
            size="small"
            type="primary"
            icon={<Calendar size={13} />}
            onClick={() => navigate('/distributor/calendar')}
            style={{ borderRadius: 6, fontWeight: 600, height: 28, fontSize: 12 }}
          >
            Refill Calendar
          </Button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <Row gutter={[8, 8]}>
        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Card
            bordered={false}
            styles={{ body: { padding: '8px 12px', width: '100%' } }}
            style={{
              width: '100%',
              background: isDark
                ? 'radial-gradient(circle at top right, rgba(37, 99, 235, 0.32) 0%, transparent 65%), linear-gradient(145deg, rgba(15, 23, 42, 0.92) 0%, rgba(10, 15, 29, 0.96) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderBottom: '2.5px solid #2563EB',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isDark ? 'rgba(37, 99, 235, 0.35)' : '#EFF6FF' }}>
                <Fuel size={18} color={isDark ? '#60A5FA' : '#2563EB'} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>Total Monitored Pumps</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: isDark ? '#FFFFFF' : '#0F172A', lineHeight: 1.1 }}>
                  {dashboard?.totalMonitoredStations || 0}
                </div>
                <div style={{ fontSize: 10, color: '#10B981', fontWeight: 500, marginTop: 1 }}>
                  ● {dashboard?.activeTelemetryStations || 0} active telemetry
                </div>
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Card
            bordered={false}
            styles={{ body: { padding: '8px 12px', width: '100%' } }}
            style={{
              width: '100%',
              background: isDark
                ? 'radial-gradient(circle at top right, rgba(239, 68, 68, 0.28) 0%, transparent 65%), linear-gradient(145deg, rgba(15, 23, 42, 0.92) 0%, rgba(10, 15, 29, 0.96) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderBottom: '2.5px solid #EF4444',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FEF2F2' }}>
                <AlertTriangle size={18} color={isDark ? '#F87171' : '#DC2626'} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>Pumps at Risk</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#DC2626', lineHeight: 1.1 }}>
                  {dashboard?.pumpsAtRiskCount || 0}
                </div>
                <div style={{ fontSize: 10, color: '#EF4444', fontWeight: 500, marginTop: 1 }}>
                  ● Critical refill queue
                </div>
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Card
            bordered={false}
            styles={{ body: { padding: '8px 12px', width: '100%' } }}
            style={{
              width: '100%',
              background: isDark
                ? 'radial-gradient(circle at top right, rgba(245, 158, 11, 0.28) 0%, transparent 65%), linear-gradient(145deg, rgba(15, 23, 42, 0.92) 0%, rgba(10, 15, 29, 0.96) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderBottom: '2.5px solid #F59E0B',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isDark ? 'rgba(245, 158, 11, 0.35)' : '#FFFBEB' }}>
                <Clock size={17} color={isDark ? '#FBBF24' : '#D97706'} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>Refills This Week</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: isDark ? '#FFFFFF' : '#0F172A', lineHeight: 1.1 }}>
                  {dashboard?.refillsThisWeekCount || 0}
                </div>
                <div style={{ fontSize: 10, color: '#F59E0B', fontWeight: 500, marginTop: 1 }}>
                  ● {Math.round(Number(dashboard?.refillsThisWeekLiters || 0) / 1000)}k L in {dashboard?.refillsThisWeekTankers || 0} tankers
                </div>
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Card
            bordered={false}
            styles={{ body: { padding: '8px 12px', width: '100%' } }}
            style={{
              width: '100%',
              background: isDark
                ? 'radial-gradient(circle at top right, rgba(6, 182, 212, 0.32) 0%, transparent 65%), linear-gradient(145deg, rgba(15, 23, 42, 0.92) 0%, rgba(10, 15, 29, 0.96) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderBottom: '2.5px solid #06B6D4',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isDark ? 'rgba(6, 182, 212, 0.35)' : '#F0FDFA' }}>
                <TrendingDown size={18} color={isDark ? '#38BDF8' : '#0D9488'} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>Avg Tank Days Left</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: isDark ? '#FFFFFF' : '#0F172A', lineHeight: 1.1 }}>
                  {Number(dashboard?.avgTankDaysLeft || 0).toFixed(1)}{' '}
                  <span style={{ fontSize: 12, fontWeight: 600, color: isDark ? '#CBD5E1' : '#64748B' }}>days</span>
                </div>
                <div style={{ fontSize: 10, color: '#06B6D4', fontWeight: 500, marginTop: 1 }}>
                  ● Capacity: {Math.round(Number(dashboard?.totalNetworkCapacityLiters || 0) / 1000)}k L
                </div>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Depletion Visualizer & Risk Breakdown */}
      <Row gutter={[8, 8]} align="stretch">
        <Col xs={24} lg={16} style={{ display: 'flex' }}>
          <Card
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12.5 }}>
                  14-Day Network Stock Depletion &amp; AI Refill Forecast
                </span>
                <div style={{ display: 'flex', gap: 10, fontSize: 10.5, color: 'var(--text-secondary)', alignItems: 'center' }}>
                  <span>Speed (XP95)</span>
                  <span>Petrol (MS)</span>
                  <span>Diesel (HSD)</span>
                </div>
              </div>
            }
            bordered={false}
            styles={{ body: { flex: 1, padding: '6px 12px' }, header: { minHeight: 32, padding: '0 12px' } }}
            style={{
              width: '100%',
              background: 'var(--panel-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: 8,
            }}
          >
            <div style={{ width: '100%', height: 130 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dieselGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.65} />
                      <stop offset="95%" stopColor="#0284C7" stopOpacity={0.25} />
                    </linearGradient>
                    <linearGradient id="petrolGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34D399" stopOpacity={0.65} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.25} />
                    </linearGradient>
                    <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C084FC" stopOpacity={0.65} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.25} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border-color)" strokeDasharray="3 3" vertical={false} opacity={0.3} />
                  <XAxis dataKey="date" stroke="var(--text-secondary)" fontSize={9.5} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={9.5} tickLine={false} tickFormatter={(v: number) => `${Math.round(v / 1000)}k L`} />
                  <Tooltip content={<CustomStackedTooltip />} />
                  <ReferenceLine y={Number(dashboard?.totalBufferThresholdLiters || 7000)} stroke="#EF4444" strokeDasharray="3 3" />
                  <Area type="monotone" dataKey="diesel" stackId="fuel" stroke="#38BDF8" strokeWidth={1.8} fill="url(#dieselGrad)" />
                  <Area type="monotone" dataKey="petrol" stackId="fuel" stroke="#10B981" strokeWidth={1.8} fill="url(#petrolGrad)" />
                  <Area type="monotone" dataKey="speed" stackId="fuel" stroke="#A855F7" strokeWidth={1.8} fill="url(#speedGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingTop: 4, borderTop: '1px solid var(--border-color)', fontSize: 10 }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                Capacity: <strong style={{ color: 'var(--text-primary)' }}>{Number(dashboard?.totalNetworkCapacityLiters || 0).toLocaleString('en-IN')} L</strong> ({dashboard?.totalMonitoredStations || 0} stations)
              </span>
              <span style={{ color: '#EF4444' }}>
                Buffer Threshold: <strong>{Number(dashboard?.totalBufferThresholdLiters || 0).toLocaleString('en-IN')} L</strong>
              </span>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={8} style={{ display: 'flex' }}>
          <Card
            title={<span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12.5 }}>Pumps by Risk Status</span>}
            bordered={false}
            styles={{ body: { flex: 1, padding: '6px 12px' }, header: { minHeight: 32, padding: '0 12px' } }}
            style={{
              width: '100%',
              background: 'var(--panel-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 1 }}>
                  <span style={{ color: '#10B981', fontWeight: 600 }}>Safe (&gt; 5 days)</span>
                  <span style={{ fontWeight: 700 }}>{risk?.safeCount || 0} tanks ({Math.round(risk?.safePercent || 0)}%)</span>
                </div>
                <Progress percent={Math.round(risk?.safePercent || 0)} strokeColor="#10B981" showInfo={false} size="small" />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 1 }}>
                  <span style={{ color: '#f59e0b', fontWeight: 600 }}>Order soon (3 - 5 days)</span>
                  <span style={{ fontWeight: 700 }}>{risk?.orderSoonCount || 0} tanks ({Math.round(risk?.orderSoonPercent || 0)}%)</span>
                </div>
                <Progress percent={Math.round(risk?.orderSoonPercent || 0)} strokeColor="#f59e0b" showInfo={false} size="small" />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 1 }}>
                  <span style={{ color: '#ef4444', fontWeight: 600 }}>At risk (&lt; 3 days)</span>
                  <span style={{ fontWeight: 700, color: '#ef4444' }}>{risk?.atRiskCount || 0} tanks ({Math.round(risk?.atRiskPercent || 0)}%)</span>
                </div>
                <Progress percent={Math.round(risk?.atRiskPercent || 0)} strokeColor="#ef4444" showInfo={false} size="small" />
              </div>

              <div style={{ background: 'var(--hover-bg)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '6px 8px', marginTop: 2 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                    <MessageSquare size={11} style={{ marginRight: 4, verticalAlign: 'middle', color: '#25D366' }} />
                    Operations Alerts
                  </span>
                  <span style={{ fontSize: 10, color: '#EF4444', fontWeight: 600 }}>
                    {dashboard?.recentAlerts?.length || 0} active
                  </span>
                </div>
                <p style={{ fontSize: 10, color: 'var(--text-secondary)', margin: '2px 0 4px 0', lineHeight: 1.25 }}>
                  {dashboard?.recentAlerts?.[0]?.title || 'All stations nominal.'}
                </p>
                <Button size="small" block icon={<ArrowUpRight size={10} />} onClick={() => navigate('/distributor/alerts')} style={{ fontSize: 10, height: 22, padding: 0 }}>
                  View All Operations Alerts
                </Button>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Urgent Pumps Table */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12.5 }}>
              Most Urgent Pumps Requiring Action
            </span>
            <Button size="small" icon={<RefreshCw size={11} />} loading={refreshing} onClick={handleRefreshDips} style={{ fontSize: 11, height: 24 }}>
              Refresh Dips
            </Button>
          </div>
        }
        bordered={false}
        styles={{ body: { padding: '4px 8px' }, header: { minHeight: 32, padding: '0 12px' } }}
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 8 }}
      >
        <Table
          columns={urgentColumns}
          dataSource={dashboard?.urgentPumps || []}
          rowKey={(r) => `${r.stationId}-${r.tankId}`}
          pagination={{ pageSize: 5, size: 'small', showSizeChanger: false }}
          size="small"
        />
      </Card>
    </div>
  );
};

export default NetworkDashboard;
