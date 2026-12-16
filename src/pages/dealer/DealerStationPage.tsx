// src/pages/dealer/DealerStationPage.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  InputNumber,
  Modal,
  Row,
  Select,
  Skeleton,
  Space,
  message,
} from 'antd';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeToApi, mapUrgencyToApi } from '../../services/mappers';
import { useRetailerDashboard } from '../../hooks/useRetailerDashboard';
import { DashboardHeader } from '../../components/retailer/dashboard/DashboardHeader';
import { DashboardSummaryCards } from '../../components/retailer/dashboard/DashboardSummaryCards';
import { StorageTankOverview } from '../../components/retailer/dashboard/StorageTankOverview';
import { DipReadingComparison } from '../../components/retailer/dashboard/DipReadingComparison';
import { FuelTestingSummary } from '../../components/retailer/dashboard/FuelTestingSummary';
import { PumpOverview } from '../../components/retailer/dashboard/PumpOverview';
import { OperationalAlerts } from '../../components/retailer/dashboard/OperationalAlerts';
import { TankDetailsDrawer } from '../../components/retailer/dashboard/TankDetailsDrawer';
import { PumpDetailsDrawer } from '../../components/retailer/dashboard/PumpDetailsDrawer';
import type {
  DashboardPumpModel,
  DashboardTankModel,
  FuelTestingRecord,
  OperationalDashboardAlert,
} from '../../types/retailerDashboard';

export const DealerStationPage: React.FC = () => {
  const {
    loading,
    refreshing,
    error,
    stations,
    selectedStationId,
    setSelectedStationId,
    selectedDate,
    setSelectedDate,
    dashboardData,
    reload,
    updateTankCutoff,
  } = useRetailerDashboard();

  const [selectedTankId, setSelectedTankId] = useState<string | null>(null);
  const [selectedPumpId, setSelectedPumpId] = useState<string | null>(null);
  const [selectedTestingRecord, setSelectedTestingRecord] = useState<FuelTestingRecord | null>(null);

  const [isDipModalOpen, setIsDipModalOpen] = useState(false);
  const [submittingDip, setSubmittingDip] = useState(false);
  const [dipForm] = Form.useForm();

  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderForm] = Form.useForm();

  const activeTank =
    dashboardData?.tanks.find((t) => t.id === selectedTankId) || null;
  const activePump =
    dashboardData?.pumps.find((p) => p.id === selectedPumpId) || null;

  const openDipModal = (prefillTankId?: string) => {
    const defaultTank = prefillTankId || dashboardData?.tanks[0]?.id;
    dipForm.resetFields();
    if (defaultTank) {
      dipForm.setFieldsValue({ tankId: defaultTank });
    }
    setIsDipModalOpen(true);
  };

  const openRefillModal = (tank?: DashboardTankModel) => {
    orderForm.resetFields();
    if (tank) {
      const suggestedQty = Math.max(4000, Math.floor(tank.remainingCapacityLiters / 4000) * 4000 || 4000);
      orderForm.setFieldsValue({
        tankId: tank.id,
        fuelType: tank.fuelLabel,
        quantity: suggestedQty,
        urgency: tank.status === 'Low Stock' ? 'Critical' : 'Warning',
      });
    } else if (dashboardData?.tanks[0]) {
      const first = dashboardData.tanks[0];
      orderForm.setFieldsValue({
        tankId: first.id,
        fuelType: first.fuelLabel,
        quantity: 12000,
        urgency: 'Critical',
      });
    }
    setIsOrderModalOpen(true);
  };

  const handleRecordDip = async (values: { tankId: string; stockLiters: number }) => {
    setSubmittingDip(true);
    try {
      await retailerService.recordDipReading(values.tankId, values.stockLiters);
      message.success('Manual dip reading recorded.');
      setIsDipModalOpen(false);
      await reload();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to record manual dip reading'));
    } finally {
      setSubmittingDip(false);
    }
  };

  const handleRequestRefill = async (values: {
    tankId?: string;
    fuelType: string;
    quantity: number;
    urgency?: string;
  }) => {
    if (!dashboardData) return;
    setSubmittingOrder(true);
    try {
      const apiFuel = mapFuelTypeToApi(values.fuelType);
      const matchingTank =
        dashboardData.tanks.find((t) => t.id === values.tankId) ||
        dashboardData.tanks.find((t) => t.fuelType === apiFuel);

      await retailerService.requestRefill({
        stationId: dashboardData.stationId,
        tankId: matchingTank?.id,
        fuelType: matchingTank?.fuelType || apiFuel,
        requestedQuantityLiters: values.quantity,
        urgency: mapUrgencyToApi(values.urgency || 'Critical'),
      });
      message.success(
        `Fuel request submitted for ${values.quantity.toLocaleString('en-IN')} L of ${values.fuelType}.`
      );
      setIsOrderModalOpen(false);
      await reload();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to submit fuel request'));
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleInspectAlert = (alert: OperationalDashboardAlert) => {
    if (!dashboardData) return;
    if (alert.targetType === 'tank') {
      setSelectedTankId(alert.targetId);
    } else if (alert.targetType === 'pump') {
      setSelectedPumpId(alert.targetId);
    } else if (alert.targetType === 'testing') {
      const rec =
        dashboardData.testingRecords.find((r) => r.id === alert.targetId) ||
        dashboardData.testingRecords[0] ||
        null;
      setSelectedTestingRecord(rec);
    }
  };

  const handleUpdateCutoff = async (tankId: string, cutoffLiters: number) => {
    await updateTankCutoff(tankId, cutoffLiters);
    message.success(`Tank cutoff updated to ${cutoffLiters.toLocaleString('en-IN')} L.`);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card size="small"><Skeleton active paragraph={{ rows: 1 }} /></Card>
        <Row gutter={[14, 14]}>
          {[1, 2, 3, 4].map((k) => (
            <Col xs={24} sm={12} lg={6} key={k}>
              <Card size="small"><Skeleton active paragraph={{ rows: 2 }} /></Card>
            </Col>
          ))}
        </Row>
        <Card size="small"><Skeleton active paragraph={{ rows: 6 }} /></Card>
      </div>
    );
  }

  if (error && !dashboardData) {
    return (
      <Alert
        type="error"
        showIcon
        message="Unable to load Retailer Dashboard"
        description={error}
        action={
          <Button size="small" onClick={() => void reload()}>
            Retry
          </Button>
        }
      />
    );
  }

  if (!dashboardData) {
    return (
      <Card>
        <Empty description="No petrol stations configured for this account yet." />
      </Card>
    );
  }

  return (
    <div style={{ paddingBottom: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Compact Header */}
      <DashboardHeader
        stations={stations}
        selectedStationId={selectedStationId}
        onStationChange={(id) => {
          setSelectedTankId(null);
          setSelectedPumpId(null);
          setSelectedStationId(id);
        }}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        lastUpdatedAt={dashboardData.lastUpdatedAt}
        telemetryConnected={dashboardData.telemetryConnected}
        refreshing={refreshing}
        onRefresh={() => void reload()}
        onOpenRecordDip={() => openDipModal()}
      />

      {error && (
        <Alert type="warning" showIcon message="Partial refresh error" description={error} />
      )}

      {/* Row 1: Key Summary Cards */}
      <DashboardSummaryCards totals={dashboardData.totals} />

      {/* Row 2: Full-Width Industrial Storage Tank Visualization */}
      <StorageTankOverview
        tanks={dashboardData.tanks}
        onInspectTank={(tank: DashboardTankModel) => setSelectedTankId(tank.id)}
        onRaiseFuelRequest={(tank: DashboardTankModel) => openRefillModal(tank)}
      />

      {/* Row 3: Manual & Sensor Dip Reading Comparison (Left) + Fuel Testing & Evaporation (Right) */}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}>
          <DipReadingComparison
            rows={dashboardData.dipComparisons}
            onInspectTank={(tankId) => setSelectedTankId(tankId)}
          />
        </Col>
        <Col xs={24} xl={12}>
          <FuelTestingSummary
            totals={dashboardData.totals}
            summaryRows={dashboardData.testingSummaryRows}
            testingRecords={dashboardData.testingRecords}
            selectedTestingRecord={selectedTestingRecord}
            onSelectTestingRecord={setSelectedTestingRecord}
          />
        </Col>
      </Row>

      {/* Row 4: Pump & Nozzle Overview */}
      <PumpOverview
        pumps={dashboardData.pumps}
        onSelectPump={(pump: DashboardPumpModel) => setSelectedPumpId(pump.id)}
      />

      {/* Row 5: Operational Alerts & Required Actions */}
      <OperationalAlerts
        alerts={dashboardData.alerts}
        onInspectAlert={handleInspectAlert}
        onRaiseFuelRequestForTank={(tankId) => {
          const tank = dashboardData.tanks.find((t) => t.id === tankId);
          openRefillModal(tank);
        }}
      />

      {/* Tank Details Drawer */}
      <TankDetailsDrawer
        tank={activeTank}
        pumps={dashboardData.pumps}
        deliveries={dashboardData.recentDeliveries}
        onClose={() => setSelectedTankId(null)}
        onRaiseFuelRequest={(tank) => openRefillModal(tank)}
        onLogDip={(tankId) => openDipModal(tankId)}
        onUpdateCutoff={(tankId, cutoff) => void handleUpdateCutoff(tankId, cutoff)}
      />

      {/* Pump Details Drawer */}
      <PumpDetailsDrawer
        pump={activePump}
        testingRecords={dashboardData.testingRecords}
        onClose={() => setSelectedPumpId(null)}
      />

      {/* Record Manual Dip Modal */}
      <Modal
        title="Record Manual Dip Reading"
        open={isDipModalOpen}
        onCancel={() => setIsDipModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={dipForm} layout="vertical" onFinish={handleRecordDip} style={{ marginTop: 12 }}>
          <Form.Item label="Storage Tank" name="tankId" rules={[{ required: true }]}>
            <Select
              options={dashboardData.tanks.map((t) => ({
                value: t.id,
                label: `${t.tankCode} — ${t.tankName} (${t.currentStockLiters.toLocaleString('en-IN')} L)`,
              }))}
            />
          </Form.Item>
          <Form.Item
            label="Calibrated Fuel Volume (Litres)"
            name="stockLiters"
            rules={[{ required: true, message: 'Enter measured volume in litres' }]}
          >
            <InputNumber min={0} max={100000} style={{ width: '100%' }} placeholder="e.g. 14520" />
          </Form.Item>
          <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={() => setIsDipModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submittingDip}>
              Save Dip Reading
            </Button>
          </Space>
        </Form>
      </Modal>

      {/* Raise Fuel Request Modal (Connected to Existing Fuel Requests Module) */}
      <Modal
        title="Raise Fuel Request"
        open={isOrderModalOpen}
        onCancel={() => setIsOrderModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={orderForm} layout="vertical" onFinish={handleRequestRefill} style={{ marginTop: 12 }}>
          <Form.Item label="Target Storage Tank" name="tankId">
            <Select
              options={dashboardData.tanks.map((t) => ({
                value: t.id,
                label: `${t.tankCode} — ${t.tankName} (${t.currentStockLiters.toLocaleString('en-IN')} / ${t.capacityLiters.toLocaleString('en-IN')} L)`,
              }))}
              onChange={(tankId) => {
                const match = dashboardData.tanks.find((t) => t.id === tankId);
                if (match) {
                  orderForm.setFieldsValue({ fuelType: match.fuelLabel });
                }
              }}
            />
          </Form.Item>
          <Form.Item label="Fuel Type" name="fuelType" rules={[{ required: true }]}>
            <Select
              options={Array.from(new Set(dashboardData.tanks.map((t) => t.fuelLabel))).map((label) => ({
                value: label,
                label,
              }))}
            />
          </Form.Item>
          <Form.Item label="Order Quantity (Litres)" name="quantity" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 4000, label: '4,000 L (1 Compartment)' },
                { value: 8000, label: '8,000 L (2 Compartments)' },
                { value: 12000, label: '12,000 L (3 Compartments)' },
                { value: 16000, label: '16,000 L (4 Compartments)' },
                { value: 20000, label: '20,000 L (5 Compartments)' },
              ]}
            />
          </Form.Item>
          <Form.Item label="Urgency" name="urgency">
            <Select
              options={[
                { value: 'Critical', label: 'Critical (Below Cutoff)' },
                { value: 'Warning', label: 'Warning (Low Stock)' },
                { value: 'Routine', label: 'Routine' },
              ]}
            />
          </Form.Item>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message={`Request will be sent to ${dashboardData.depotName} (lead time: ${dashboardData.deliveryLeadDays} days).`}
          />
          <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={() => setIsOrderModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submittingOrder}>
              Submit Fuel Request
            </Button>
          </Space>
        </Form>
      </Modal>
    </div>
  );
};

export default DealerStationPage;
