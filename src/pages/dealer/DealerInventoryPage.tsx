// src/pages/dealer/DealerInventoryPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Fuel,
  RefreshCw,
  Settings,
  Truck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { getTankStockStatus } from '../../utils/shiftCalculations';
import type {
  BackendOrderUrgency,
  MeterReadingResponse,
  StationResponse,
} from '../../types/api';
import type { StockStatus, TankConfigExtension } from '../../types/shift';

const { Title, Text } = Typography;

interface TankInventoryRow extends TankConfigExtension {
  consumedLiters: number;
  availablePct: number;
  stockStatus: StockStatus;
  recommendedOrderLiters: number;
}

const STOCK_STATUS_COLORS: Record<StockStatus, string> = {
  Normal: 'success',
  'Low Stock': 'warning',
  'Critical Stock': 'error',
};

export const DealerInventoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [tankConfigs, setTankConfigs] = useState<TankConfigExtension[]>([]);

  const [thresholdTarget, setThresholdTarget] = useState<TankInventoryRow | null>(null);
  const [thresholdForm] = Form.useForm();

  const [refillTarget, setRefillTarget] = useState<TankInventoryRow | null>(null);
  const [refillForm] = Form.useForm();

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const list = await retailerService.getStations();
      setStations(list);
      setSelectedStationId((prev) => prev || list[0]?.id);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load stations'));
    } finally {
      setLoading(false);
    }
  }, []);

  const currentStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) || stations[0],
    [stations, selectedStationId]
  );

  const loadInventoryData = useCallback(async () => {
    if (!selectedStationId) return;
    try {
      const [stationReadings, updatedStations] = await Promise.all([
        retailerService.getStationReadings(selectedStationId),
        retailerService.getStations(),
      ]);
      setReadings(stationReadings);
      setStations(updatedStations);
      const st = updatedStations.find((s) => s.id === selectedStationId) || updatedStations[0];
      setTankConfigs(shiftOperationsService.getStationTankConfigs(selectedStationId, st?.tanks || []));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load fuel inventory'));
    }
  }, [selectedStationId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadInventoryData());
    }
  }, [selectedStationId, loadInventoryData]);

  const consumedByTank = useMemo(() => {
    const map = new Map<string, number>();
    readings.forEach((r) => {
      if (!r.tankId || r.consumedLiters == null) return;
      map.set(r.tankId, (map.get(r.tankId) || 0) + Number(r.consumedLiters || 0));
    });
    return map;
  }, [readings]);

  const inventoryRows: TankInventoryRow[] = useMemo(() => {
    return tankConfigs.map((tank) => {
      const consumed = Math.round((consumedByTank.get(tank.tankId) || 0) * 100) / 100;
      const pct = tank.capacityLiters > 0 ? Math.round((tank.currentVolumeLiters / tank.capacityLiters) * 100) : 0;
      const stockStatus = getTankStockStatus(
        tank.currentVolumeLiters,
        tank.minOperationalLiters,
        tank.reorderThresholdLiters
      );
      const freeUllage = Math.max(0, tank.capacityLiters - tank.currentVolumeLiters);
      const recommendedOrderLiters = Math.max(4000, Math.floor(freeUllage / 4000) * 4000 || 4000);
      return {
        ...tank,
        consumedLiters: consumed,
        availablePct: Math.min(100, Math.max(0, pct)),
        stockStatus,
        recommendedOrderLiters,
      };
    });
  }, [tankConfigs, consumedByTank]);

  const reorderAlerts = useMemo(
    () => inventoryRows.filter((t) => t.isActive && t.currentVolumeLiters <= t.reorderThresholdLiters),
    [inventoryRows]
  );

  const isRealtimeTelemetry = Boolean(
    currentStation?.telemetryActive && currentStation?.connectionStatus?.toUpperCase() === 'LIVE'
  );

  const openThresholdModal = (tank: TankInventoryRow) => {
    setThresholdTarget(tank);
    thresholdForm.setFieldsValue({
      minOperationalLiters: tank.minOperationalLiters,
      reorderThresholdLiters: tank.reorderThresholdLiters,
    });
  };

  const handleSaveThresholds = async (values: { minOperationalLiters: number; reorderThresholdLiters: number }) => {
    if (!thresholdTarget || !selectedStationId) return;
    if (values.reorderThresholdLiters < values.minOperationalLiters) {
      showToast.error('Reorder threshold must be greater than or equal to minimum operational level.');
      return;
    }
    shiftOperationsService.saveTankExtension(selectedStationId, {
      ...thresholdTarget,
      minOperationalLiters: values.minOperationalLiters,
      reorderThresholdLiters: values.reorderThresholdLiters,
    });
    showToast.success(`Updated reorder thresholds for ${thresholdTarget.tankName}`);
    setThresholdTarget(null);
    setTankConfigs(shiftOperationsService.getStationTankConfigs(selectedStationId, currentStation?.tanks || []));
  };

  const openRefillModal = (tank: TankInventoryRow) => {
    setRefillTarget(tank);
    refillForm.setFieldsValue({
      requestedQuantityLiters: tank.recommendedOrderLiters,
      urgency: tank.stockStatus === 'Critical Stock' ? 'CRITICAL' : 'HIGH',
      notes: `Reorder requested for ${tank.tankName} (Current stock: ${tank.currentVolumeLiters.toLocaleString()} L, Threshold: ${tank.reorderThresholdLiters.toLocaleString()} L)`,
    });
  };

  const handleSubmitRefill = async (values: {
    requestedQuantityLiters: number;
    urgency: BackendOrderUrgency;
    notes?: string;
  }) => {
    if (!selectedStationId || !refillTarget) return;
    setSubmitting(true);
    try {
      await retailerService.requestRefill({
        stationId: selectedStationId,
        tankId: refillTarget.isLocalOnly ? undefined : refillTarget.tankId,
        fuelType: refillTarget.fuelType,
        requestedQuantityLiters: values.requestedQuantityLiters,
        urgency: values.urgency,
        notes: values.notes,
      });
      showToast.success(`Fuel request raised for ${refillTarget.tankName}`);
      setRefillTarget(null);
      await loadInventoryData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to raise fuel request'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Database size={22} color="var(--primary-color)" />
            Fuel Inventory &amp; Reorder Alerts
          </Title>
          <Text type="secondary">
            Monitor available storage tank stock, fuel consumed from shift readings, and raise manual refill requests when thresholds are reached.
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={setSelectedStationId}
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <Tag color={isRealtimeTelemetry ? 'green' : 'default'}>
            {isRealtimeTelemetry ? 'Telemetry Connected' : 'Last Recorded / Manual Stock'}
          </Tag>
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadInventoryData()}>
            Refresh
          </Button>
          <Button icon={<Truck size={15} />} onClick={() => navigate('/dealer/orders')}>
            Refill Orders
          </Button>
        </Space>
      </div>

      {reorderAlerts.length > 0 && (
        <Alert
          type="warning"
          showIcon
          icon={<AlertTriangle size={18} color="#d97706" />}
          message={`${reorderAlerts.length} Storage Tank(s) Reached Reorder Threshold`}
          description="Review the tanks below and raise a fuel request manually using the Refill Orders module when ready."
          action={
            <Button size="small" type="primary" onClick={() => openRefillModal(reorderAlerts[0])}>
              Raise Fuel Request
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Total Storage Capacity" value={inventoryRows.reduce((s, t) => s + t.capacityLiters, 0)} suffix="L" />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Available Stock"
              value={inventoryRows.reduce((s, t) => s + t.currentVolumeLiters, 0)}
              suffix="L"
              prefix={<Fuel size={17} color="var(--primary-color)" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Logged Fuel Consumed"
              value={inventoryRows.reduce((s, t) => s + t.consumedLiters, 0)}
              suffix="L"
              precision={2}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Reorder Alerts"
              value={reorderAlerts.length}
              valueStyle={{ color: reorderAlerts.length > 0 ? '#dc2626' : '#16a34a' }}
              prefix={
                reorderAlerts.length > 0 ? <AlertTriangle size={17} color="#dc2626" /> : <CheckCircle2 size={17} color="#16a34a" />
              }
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        {inventoryRows.map((tank) => {
          const needsReorder = tank.isActive && tank.currentVolumeLiters <= tank.reorderThresholdLiters;
          return (
            <Col xs={24} md={12} xl={8} key={tank.tankId}>
              <Card
                size="small"
                title={
                  <Space wrap>
                    <Text strong>{tank.tankName}</Text>
                    <Tag color="geekblue">{mapFuelTypeLabel(tank.fuelType)}</Tag>
                  </Space>
                }
                extra={<Tag color={STOCK_STATUS_COLORS[tank.stockStatus]}>{tank.stockStatus}</Tag>}
                style={{
                  borderLeft: `4px solid ${
                    tank.stockStatus === 'Critical Stock'
                      ? '#dc2626'
                      : tank.stockStatus === 'Low Stock'
                        ? '#d97706'
                        : '#16a34a'
                  }`,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text strong style={{ fontSize: 16 }}>
                        {tank.currentVolumeLiters.toLocaleString()} L
                      </Text>
                      <Text type="secondary">
                        {tank.availablePct}% of {tank.capacityLiters.toLocaleString()} L
                      </Text>
                    </div>
                    <Progress
                      percent={tank.availablePct}
                      size="small"
                      status={tank.stockStatus === 'Critical Stock' ? 'exception' : 'normal'}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                    <div>
                      <Text type="secondary">Fuel Consumed</Text>
                      <div style={{ fontWeight: 600 }}>{tank.consumedLiters.toLocaleString()} L</div>
                    </div>
                    <div>
                      <Text type="secondary">Min Operational</Text>
                      <div style={{ fontWeight: 600 }}>{tank.minOperationalLiters.toLocaleString()} L</div>
                    </div>
                    <div>
                      <Text type="secondary">Reorder Threshold</Text>
                      <div style={{ fontWeight: 600 }}>{tank.reorderThresholdLiters.toLocaleString()} L</div>
                    </div>
                    <div>
                      <Text type="secondary">Available Space</Text>
                      <div style={{ fontWeight: 600 }}>{Math.max(0, tank.capacityLiters - tank.currentVolumeLiters).toLocaleString()} L</div>
                    </div>
                  </div>

                  <Space wrap style={{ marginTop: 4 }}>
                    <Button size="small" icon={<Settings size={13} />} onClick={() => openThresholdModal(tank)}>
                      Set Threshold
                    </Button>
                    {needsReorder && (
                      <Button size="small" type="primary" danger={tank.stockStatus === 'Critical Stock'} icon={<Truck size={13} />} onClick={() => openRefillModal(tank)}>
                        Raise Fuel Request
                      </Button>
                    )}
                  </Space>
                </div>
              </Card>
            </Col>
          );
        })}
      </Row>

      <Card title="Storage Tank Inventory Breakdown">
        {inventoryRows.length === 0 ? (
          <Empty description="No storage tanks found for this station" />
        ) : (
          <Table
            rowKey="tankId"
            dataSource={inventoryRows}
            scroll={{ x: 980 }}
            pagination={false}
            columns={[
              {
                title: 'Tank',
                key: 'tankName',
                render: (_, r) => (
                  <div>
                    <Text strong>{r.tankName}</Text>
                    <div>
                      <Tag color="geekblue">{mapFuelTypeLabel(r.fuelType)}</Tag>
                    </div>
                  </div>
                ),
              },
              {
                title: 'Capacity (L)',
                dataIndex: 'capacityLiters',
                render: (v: number) => `${v.toLocaleString()} L`,
              },
              {
                title: 'Available Stock (L)',
                dataIndex: 'currentVolumeLiters',
                render: (v: number, r) => (
                  <div>
                    <Text strong>{v.toLocaleString()} L</Text>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.availablePct}%</div>
                  </div>
                ),
              },
              {
                title: 'Fuel Consumed (L)',
                dataIndex: 'consumedLiters',
                render: (v: number) => `${v.toLocaleString()} L`,
              },
              {
                title: 'Min Operational (L)',
                dataIndex: 'minOperationalLiters',
                render: (v: number) => `${v.toLocaleString()} L`,
              },
              {
                title: 'Reorder Threshold (L)',
                dataIndex: 'reorderThresholdLiters',
                render: (v: number) => <Text strong>{v.toLocaleString()} L</Text>,
              },
              {
                title: 'Status',
                dataIndex: 'stockStatus',
                render: (s: StockStatus) => <Tag color={STOCK_STATUS_COLORS[s]}>{s}</Tag>,
              },
              {
                title: 'Action',
                key: 'action',
                render: (_, r) => (
                  <Space>
                    <Button size="small" onClick={() => openThresholdModal(r)}>
                      Threshold
                    </Button>
                    <Button
                      size="small"
                      type={r.currentVolumeLiters <= r.reorderThresholdLiters ? 'primary' : 'default'}
                      onClick={() => openRefillModal(r)}
                    >
                      Raise Fuel Request
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* Configure Reorder Threshold Modal */}
      <Modal
        open={Boolean(thresholdTarget)}
        title={`Configure Tank Thresholds — ${thresholdTarget?.tankName || ''}`}
        onCancel={() => setThresholdTarget(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={thresholdForm} layout="vertical" onFinish={handleSaveThresholds}>
          <Form.Item name="minOperationalLiters" label="Minimum Operational Level (L)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reorderThresholdLiters" label="Reorder Alert Threshold (L)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setThresholdTarget(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit">
              Save Thresholds
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Raise Fuel Request Modal */}
      <Modal
        open={Boolean(refillTarget)}
        title={`Raise Fuel Request — ${refillTarget?.tankName || ''}`}
        onCancel={() => setRefillTarget(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={refillForm} layout="vertical" onFinish={handleSubmitRefill}>
          <Form.Item name="requestedQuantityLiters" label="Requested Quantity (Litres)" rules={[{ required: true }]}>
            <InputNumber min={1000} step={1000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="urgency" label="Urgency" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'CRITICAL', label: 'Critical' },
                { value: 'HIGH', label: 'High (Low Stock)' },
                { value: 'NORMAL', label: 'Normal' },
              ]}
            />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setRefillTarget(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Submit Fuel Request
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
