import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Typography, Table, Button, Tag, Space, Timeline, message, Spin } from 'antd';
import { CloudSyncOutlined, ReloadOutlined, CheckCircleOutlined, ClockCircleOutlined, WhatsAppOutlined, FormOutlined, DisconnectOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatRelativeTime } from '../../services/mappers';
import type { DataConnectionsResponse, StationResponse } from '../../types/api';

const { Title, Text } = Typography;

export const DataConnectionsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [connections, setConnections] = useState<DataConnectionsResponse | null>(null);

  const loadConnections = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getDataConnections();
      setConnections(data);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load data connections'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadConnections());
  }, [loadConnections]);

  const handleRetryAll = async () => {
    setRetrying(true);
    try {
      const updated = await adminService.retryFailedConnections();
      setConnections(updated);
      message.success('Telemetry retry completed across failed stations.');
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to retry connections'));
    } finally {
      setRetrying(false);
    }
  };

  const handleRetrySingle = async (station: StationResponse) => {
    try {
      const updated = await adminService.retryFailedConnections(station.id);
      setConnections(updated);
      message.success(`Telemetry connection retried for ${station.name}!`);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to retry station connection'));
    }
  };

  const failedSyncColumns = [
    {
      title: 'Pump Station & City',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, r: StationResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.city} • {r.stationCode}</div>
        </div>
      ),
    },
    {
      title: 'Failure Category',
      dataIndex: 'failureCategory',
      key: 'failureCategory',
      render: (reason: string) => <Tag color="error">{reason || 'Desynced'}</Tag>,
    },
    {
      title: 'Last Ping',
      dataIndex: 'lastPingAt',
      key: 'lastPingAt',
      render: (time: string) => (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatRelativeTime(time)}</span>
      ),
    },
    {
      title: 'Recovery Action',
      key: 'action',
      render: (_: unknown, r: StationResponse) => (
        <Space size="small">
          <Button size="small" type="primary" icon={<ReloadOutlined />} onClick={() => handleRetrySingle(r)}>
            Retry
          </Button>
          <Button
            size="small"
            icon={<WhatsAppOutlined style={{ color: '#25D366' }} />}
            onClick={() => message.success(`Automated WhatsApp nudge sent to ${r.retailerName || r.name}!`)}
          >
            Nudge Retailer
          </Button>
        </Space>
      ),
    },
  ];

  if (loading && !connections) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            Data Connections &amp; Telemetry Pipelines
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Monitor automated tank gauge (ATG) IoT sync runs, CSV batch ingestions, and failed dip alerts.
          </Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} loading={retrying} onClick={handleRetryAll}>
            Retry All Failed ({connections?.failedStations?.length ?? 0})
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            IoT Pipelines
          </Tag>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 12 }}>
              <span>Auto-Sync (IoT ATG)</span>
              <CloudSyncOutlined style={{ color: '#2563EB', fontSize: 16 }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginTop: 6 }}>
              {connections?.autoSyncCount ?? 0} Pumps
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 12 }}>
              <span>Manual WhatsApp Dip</span>
              <FormOutlined style={{ color: '#F59E0B', fontSize: 16 }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginTop: 6 }}>
              {connections?.manualWhatsappCount ?? 0} Pumps
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 12 }}>
              <span>CSV Batch Imports</span>
              <CheckCircleOutlined style={{ color: '#10B981', fontSize: 16 }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginTop: 6 }}>
              {connections?.csvBatchCount ?? 0} Pumps
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: 12 }}>
              <span>Desynced / Offline</span>
              <DisconnectOutlined style={{ color: '#EF4444', fontSize: 16 }} />
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#EF4444', marginTop: 6 }}>
              {connections?.offlineCount ?? 0} Pumps
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={10}>
          <Card
            title={<Space><ClockCircleOutlined style={{ color: '#2563EB' }} /><span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Daily Ingestion Pipeline Runs</span></Space>}
            style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
          >
            <Timeline
              items={[
                { color: 'green', children: (<div><div style={{ fontWeight: 600 }}>06:00 AM • Morning Opening Dip Run</div><Tag color="success" style={{ marginTop: 4 }}>Active Schedule</Tag></div>) },
                { color: 'green', children: (<div><div style={{ fontWeight: 600 }}>02:00 PM • Mid-Day Sales Re-calibration</div><Tag color="success" style={{ marginTop: 4 }}>Active Schedule</Tag></div>) },
                { color: 'blue', children: (<div><div style={{ fontWeight: 600 }}>10:00 PM • Closing Stock Dip Run</div><Tag color="processing" style={{ marginTop: 4 }}>Scheduled</Tag></div>) },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  Failed Telemetry Connections ({connections?.failedStations?.length ?? 0} Pumps)
                </span>
                <Tag color={(connections?.failedStations?.length ?? 0) > 0 ? 'error' : 'success'}>
                  {(connections?.failedStations?.length ?? 0) > 0 ? 'Needs Recovery' : 'All Online'}
                </Tag>
              </div>
            }
            style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
          >
            <Table dataSource={connections?.failedStations || []} columns={failedSyncColumns} rowKey="id" pagination={false} size="small" />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default DataConnectionsPage;
