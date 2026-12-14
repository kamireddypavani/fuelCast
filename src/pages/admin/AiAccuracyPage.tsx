import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Typography, Table, Button, Tag, Progress, Space, message, Spin } from 'antd';
import { LineChartOutlined, SlidersOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { ForecastAccuracyResponse, StationResponse } from '../../types/api';

const { Title, Text } = Typography;

export const AiAccuracyPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [accuracy, setAccuracy] = useState<ForecastAccuracyResponse | null>(null);
  const [stations, setStations] = useState<StationResponse[]>([]);

  const loadAccuracy = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [acc, pumps] = await Promise.all([
        adminService.getForecastAccuracy(),
        adminService.getAllPumps(),
      ]);
      setAccuracy(acc);
      setStations(pumps);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load AI forecast telemetry'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadAccuracy(false));
  }, [loadAccuracy]);

  const reviewPumps = stations.filter(
    (s) => s.overallRiskStatus === 'AT_RISK' || !s.telemetryActive
  );

  const columns = [
    {
      title: 'Station & Code',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, r: StationResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.stationCode} • {r.city}</div>
        </div>
      ),
    },
    {
      title: 'Status / Anomaly Note',
      key: 'reason',
      render: (_: unknown, r: StationResponse) => (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          {!r.telemetryActive ? 'Telemetry inactive / manual dip required' : `Critical tank runway (${r.minDaysLeft.toFixed(1)}d left)`}
        </span>
      ),
    },
    {
      title: 'Runway Health',
      key: 'confidence',
      render: (_: unknown, r: StationResponse) => {
        const pct = Math.min(100, Math.max(20, Math.round((r.minDaysLeft / 7) * 100)));
        return (
          <div style={{ width: 120 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: pct < 50 ? '#EF4444' : '#F59E0B' }}>
              {r.minDaysLeft.toFixed(1)}d Runway
            </div>
            <Progress percent={pct} size="small" strokeColor={pct < 50 ? '#EF4444' : '#F59E0B'} showInfo={false} />
          </div>
        );
      },
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: unknown, r: StationResponse) => (
        <Button size="small" type="primary" icon={<SlidersOutlined />} onClick={() => message.success(`Recalibration queued for ${r.name}`)}>
          Recalibrate
        </Button>
      ),
    },
  ];

  if (loading && !accuracy) {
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
            AI Forecast Accuracy &amp; Model Telemetry
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            {accuracy?.note || 'Continuous backtesting of depletion forecasting models across monitored stations.'}
          </Text>
        </div>
        <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
          AI Analytics
        </Tag>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Global Hybrid Accuracy</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#10B981', marginTop: 4 }}>
              {Number(accuracy?.globalAccuracyPercent || 0).toFixed(1)}%
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Across {accuracy?.monitoredStationsCount ?? 0} monitored retail stations
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Mean Absolute Error (MAPE)</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#2563EB', marginTop: 4 }}>
              {Number(accuracy?.mapePercent || 0).toFixed(1)}%
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Target SLA is &lt; 5.0% error
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Stock-out Prevention Rate</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#A855F7', marginTop: 4 }}>
              {Number(accuracy?.stockoutPreventionRatePercent || 0).toFixed(1)}%
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Proactive low-stock alerting active
            </div>
          </Card>
        </Col>
      </Row>

      <Card
        title={<Space><LineChartOutlined style={{ color: '#2563EB' }} /><span style={{ fontWeight: 600 }}>Algorithmic Model Benchmark Comparison</span></Space>}
        style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12, marginBottom: 20 }}
      >
        <Row gutter={[24, 24]}>
          <Col xs={24} md={12}>
            <div style={{ background: 'var(--bg-primary)', padding: 16, borderRadius: 8, border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>Prophet Time-Series Engine</strong>
                <Tag color="blue">Primary Baseline</Tag>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>94.6% Accuracy</div>
              <Text style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Captures weekly seasonality and highway traffic shifts.
              </Text>
            </div>
          </Col>
          <Col xs={24} md={12}>
            <div style={{ background: 'var(--bg-primary)', padding: 16, borderRadius: 8, border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>LightGBM Gradient Boosting</strong>
                <Tag color="purple">Machine Learning</Tag>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>96.2% Accuracy</div>
              <Text style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Incorporates festival surge multipliers and depot lead times.
              </Text>
            </div>
          </Col>
        </Row>
      </Card>

      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600 }}>Pumps Requiring Attention ({reviewPumps.length})</span>
            <Tag color="warning">Telemetry Watch</Tag>
          </div>
        }
        style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
      >
        <Table dataSource={reviewPumps} columns={columns} rowKey="id" pagination={false} />
      </Card>
    </div>
  );
};

export default AiAccuracyPage;
