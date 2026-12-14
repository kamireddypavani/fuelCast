import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Typography, Progress, Table, Tag, Button, Badge, Space, message, Spin } from 'antd';
import {
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  SendOutlined,
  DatabaseOutlined,
  ReloadOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatRelativeTime } from '../../services/mappers';
import type { AdminDashboardResponse, DistributorResponse, StationResponse } from '../../types/api';

const { Title, Text } = Typography;

export const PlatformDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getDashboard();
      setDashboard(data);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load admin dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadDashboard());
  }, [loadDashboard]);

  const handleRetrySync = async (stationId?: string, pumpName?: string) => {
    setRetrying(true);
    try {
      await adminService.retryFailedConnections(stationId);
      message.success(
        pumpName
          ? `Telemetry sync restored for ${pumpName}!`
          : 'Telemetry pipelines refreshed across all distributors!'
      );
      await loadDashboard();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to retry telemetry sync'));
    } finally {
      setRetrying(false);
    }
  };

  const distributorColumns = [
    {
      title: 'Distributor Partner',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, r: DistributorResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {r.region} • Code: {r.code}
          </div>
        </div>
      ),
    },
    {
      title: 'Plan Tier',
      dataIndex: 'planTier',
      key: 'planTier',
      render: (tier: string) => (
        <Tag color={tier === 'ENTERPRISE' ? 'purple' : 'blue'}>{tier}</Tag>
      ),
    },
    {
      title: 'Pumps Monitored',
      key: 'pumps',
      render: (_: unknown, r: DistributorResponse) => {
        const quota = Math.max(r.maxPumpsQuota || 40, 1);
        const percent = Math.round((r.stationCount / quota) * 100);
        return (
          <div style={{ width: 140 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
              <span style={{ color: 'var(--text-primary)' }}>{r.stationCount} / {r.maxPumpsQuota}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{percent}%</span>
            </div>
            <Progress percent={percent} size="small" strokeColor={percent > 90 ? '#FAAD14' : '#2563EB'} showInfo={false} />
          </div>
        );
      },
    },
    {
      title: 'Monthly Run-Rate',
      dataIndex: 'monthlyRunRate',
      key: 'monthlyRunRate',
      render: (fee: number) => (
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          ₹{Number(fee || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      title: 'Health',
      key: 'status',
      render: (_: unknown, r: DistributorResponse) => {
        const active = r.isActive ?? r.active ?? true;
        return (
          <Badge status={active ? 'success' : 'warning'} text={<span style={{ color: 'var(--text-primary)' }}>{active ? 'Active' : 'Suspended'}</span>} />
        );
      },
    },
  ];

  const failedSyncColumns = [
    {
      title: 'Pump Station',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, r: StationResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.city}</div>
        </div>
      ),
    },
    {
      title: 'Failure Reason',
      dataIndex: 'failureCategory',
      key: 'failureCategory',
      render: (reason: string) => <Tag color="error">{reason || 'Desynced'}</Tag>,
    },
    {
      title: 'Last Reading Attempt',
      dataIndex: 'lastPingAt',
      key: 'lastPingAt',
      render: (time: string) => (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatRelativeTime(time)}</span>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: unknown, r: StationResponse) => (
        <Button size="small" type="primary" icon={<ReloadOutlined />} onClick={() => handleRetrySync(r.id, r.name)}>
          Retry Sync
        </Button>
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

  return (
    <div style={{ paddingBottom: 40 }}>
      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            Platform Executive Overview
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            SaaS Administration • Multi-Tenant Telemetry Monitor &amp; System Health.
          </Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} loading={retrying} onClick={() => handleRetrySync()}>
            Refresh All
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            Super Admin Dashboard
          </Tag>
        </Space>
      </div>

      {/* Top 4 Platform KPIs */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 13 }}>
              <span>Distributor Partners</span>
              <SafetyCertificateOutlined style={{ color: '#2563EB', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', marginTop: 8 }}>
              {dashboard?.totalDistributors ?? 0}
            </div>
            <div style={{ fontSize: 12, color: '#10B981', marginTop: 4 }}>
              {dashboard?.totalRetailers ?? 0} Retailers Connected
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 13 }}>
              <span>Monitored Pumps</span>
              <DatabaseOutlined style={{ color: '#38BDF8', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', marginTop: 8 }}>
              {dashboard?.totalStations ?? 0}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {dashboard?.livePumpsCount ?? 0} Live • {dashboard?.setupPumpsCount ?? 0} Setup • {dashboard?.inactivePumpsCount ?? 0} Inactive
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 13 }}>
              <span>Readings Compliance</span>
              <ThunderboltOutlined style={{ color: '#F59E0B', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', marginTop: 8 }}>
              {Number(dashboard?.readingsCompliancePercent || 0).toFixed(1)}%
            </div>
            <div style={{ fontSize: 12, color: '#10B981', marginTop: 4 }}>
              {dashboard?.offlinePumpsCount ?? 0} offline stations
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 13 }}>
              <span>Active Platform Users</span>
              <SendOutlined style={{ color: '#10B981', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', marginTop: 8 }}>
              {dashboard?.totalActiveUsers ?? 0}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              Includes {dashboard?.totalStaff ?? 0} station staff
            </div>
          </Card>
        </Col>
      </Row>

      {/* Background Services Status Bar */}
      <Card style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12, marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center', justifyContent: 'space-between' }}>
          <Space size="large">
            <div>
              <Text style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block' }}>Telemetry Sync Engine</Text>
              <Badge status="processing" text={<span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Healthy</span>} />
            </div>
            <div>
              <Text style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block' }}>AI Forecasting</Text>
              <Badge status="success" text={<span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Active</span>} />
            </div>
            <div>
              <Text style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block' }}>WhatsApp Cloud API</Text>
              <Badge status="success" text={<span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Connected</span>} />
            </div>
          </Space>
          <Button size="small" icon={<SettingOutlined />} onClick={() => navigate('/admin/connections')}>
            Configure Pipelines
          </Button>
        </div>
      </Card>

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Active Distributor Partners</span>
                <Button size="small" onClick={() => navigate('/admin/distributors')}>
                  View All ({dashboard?.distributors?.length || 0})
                </Button>
              </div>
            }
            style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
          >
            <Table dataSource={dashboard?.distributors || []} columns={distributorColumns} rowKey="id" pagination={false} size="middle" />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  Failed Syncs Requiring Action ({dashboard?.failedSyncStations?.length || 0})
                </span>
                <Tag color={(dashboard?.failedSyncStations?.length || 0) > 0 ? 'error' : 'success'}>
                  {(dashboard?.failedSyncStations?.length || 0) > 0 ? 'Action Needed' : 'All Clear'}
                </Tag>
              </div>
            }
            style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
          >
            <Table dataSource={dashboard?.failedSyncStations || []} columns={failedSyncColumns} rowKey="id" pagination={false} size="small" />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default PlatformDashboard;
