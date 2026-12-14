// src/pages/dealer/DealerDailySalesPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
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
import dayjs from 'dayjs';
import {
  Alert02Icon,
  Analytics01Icon,
  ArrowLeftRightIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Fuel01Icon,
  FuelStationIcon,
  RefreshIcon,
} from '../../components/common/hugeIcons';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { useAppSelector } from '../../redux/hooks';
import { canApproveCorrections } from '../../utils/permissions';
import type {
  DailySalesSummaryResponse,
  DispensingPointResponse,
  FuelTankResponse,
  MeterReadingResponse,
  ShiftHandoverResponse,
  StationResponse,
} from '../../types/api';

const { Title, Text } = Typography;

export const DealerDailySalesPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canFinalize = canApproveCorrections(currentUser);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [businessDate, setBusinessDate] = useState<dayjs.Dayjs>(dayjs());

  const [dailySales, setDailySales] = useState<DailySalesSummaryResponse | null>(null);
  const [history, setHistory] = useState<DailySalesSummaryResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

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

  const loadDailyData = useCallback(async () => {
    if (!selectedStationId) return;
    setRefreshing(true);
    try {
      const dateStr = businessDate.format('YYYY-MM-DD');
      const [sales, hist, readList, handoverList, nozzleList, updatedStations] = await Promise.all([
        retailerService.getDailySales(selectedStationId, dateStr),
        retailerService.getDailySalesHistory(selectedStationId),
        retailerService.getStationReadings(selectedStationId),
        retailerService.getStationHandovers(selectedStationId, { date: dateStr }),
        retailerService.getDispensingPoints(selectedStationId),
        retailerService.getStations(),
      ]);
      setDailySales(sales);
      setHistory(hist);
      setReadings(readList);
      setHandovers(handoverList);
      setNozzles(nozzleList);
      setStations(updatedStations);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to fetch daily sales summary'));
    } finally {
      setRefreshing(false);
    }
  }, [selectedStationId, businessDate]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadDailyData());
    }
  }, [selectedStationId, loadDailyData]);

  const currentStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) || stations[0],
    [stations, selectedStationId]
  );

  const tanks: FuelTankResponse[] = useMemo(() => currentStation?.tanks || [], [currentStation]);

  // Tank-wise breakdown mapped using backend nozzleWiseSales items and tank associations from dispensing points
  const tankWiseConsumption = useMemo(() => {
    const nozzleToTank = new Map<string, { tankId: string; tankName: string }>();
    nozzles.forEach((n) => {
      if (n.tankId) nozzleToTank.set(n.id, { tankId: n.tankId, tankName: n.tankName || n.tankId });
    });
    const totals = new Map<string, { tankName: string; fuelType: string; litersSold: number }>();
    tanks.forEach((t) => {
      totals.set(t.id, { tankName: t.tankName, fuelType: t.fuelType, litersSold: 0 });
    });
    (dailySales?.nozzleWiseSales || []).forEach((item) => {
      const linked = nozzleToTank.get(item.dispensingPointId);
      if (linked && totals.has(linked.tankId)) {
        const entry = totals.get(linked.tankId)!;
        entry.litersSold += Number(item.litersSold || 0);
      }
    });
    return Array.from(totals.entries()).map(([tankId, data]) => ({ tankId, ...data }));
  }, [dailySales, nozzles, tanks]);

  const dateReadings = useMemo(() => {
    const dateStr = businessDate.format('YYYY-MM-DD');
    return readings.filter((r) => {
      const capDate = r.openingCapturedAt ? dayjs(r.openingCapturedAt).format('YYYY-MM-DD') : '';
      return capDate === dateStr;
    });
  }, [readings, businessDate]);

  const handoverSummary = useMemo(() => {
    return {
      completed: handovers.filter((h) => h.status === 'COMPLETED' || h.status === 'RESOLVED').length,
      unresolved: handovers.filter((h) => h.status === 'DISCREPANCY').length,
      pending: handovers.filter((h) => h.status === 'PENDING').length,
    };
  }, [handovers]);

  const handleRecalculate = async () => {
    if (!selectedStationId) return;
    setActionLoading(true);
    try {
      const updated = await retailerService.recalculateDailySales(selectedStationId, businessDate.format('YYYY-MM-DD'));
      setDailySales(updated);
      showToast.success('Daily sales recalculated from backend meter readings');
      await loadDailyData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to recalculate daily sales'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleFinalize = async () => {
    if (!selectedStationId) return;
    setActionLoading(true);
    try {
      const updated = await retailerService.finalizeDailySales(selectedStationId, businessDate.format('YYYY-MM-DD'));
      setDailySales(updated);
      showToast.success('Daily sales finalized!');
      await loadDailyData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Cannot finalize daily sales'));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const isFinalized = dailySales?.status === 'FINALIZED';
  const pendingShifts = Math.max(
    0,
    (dailySales?.totalShiftsConfigured || 0) - (dailySales?.completedShiftsCount || 0)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <HugeIcon icon={Analytics01Icon} size={24} color="var(--primary-color)" />
            Daily Sales Dashboard
          </Title>
          <Text type="secondary">
            Backend-verified daily fuel sales, nozzle/shift/fuel breakdowns, handover readiness, and live tank inventory
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={setSelectedStationId}
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <DatePicker value={businessDate} onChange={(d) => d && setBusinessDate(d)} allowClear={false} />
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadDailyData()} loading={refreshing}>
            Refresh
          </Button>
          <Button onClick={() => void handleRecalculate()} loading={actionLoading}>
            Recalculate
          </Button>
          {canFinalize && (
            <Button
              type="primary"
              disabled={Boolean(dailySales?.finalizationBlocked) || isFinalized}
              loading={actionLoading}
              onClick={() => void handleFinalize()}
            >
              {isFinalized ? 'Finalized' : 'Finalize Day'}
            </Button>
          )}
        </Space>
      </div>

      {dailySales?.finalizationBlocked && (
        <Alert
          type="error"
          showIcon
          icon={<HugeIcon icon={Alert02Icon} size={18} color="#dc2626" />}
          message="Daily Sales Finalization Blocked"
          description={dailySales.finalizationBlockReason || `${dailySales.unresolvedDiscrepancyCount} unresolved handover discrepancies exist.`}
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic
              title="Total Daily Fuel Sales"
              value={Number(dailySales?.totalSalesLiters || 0)}
              suffix="L"
              precision={2}
              prefix={<HugeIcon icon={FuelStationIcon} size={18} color="var(--primary-color)" />}
            />
            <Tag color={isFinalized ? 'green' : 'gold'} style={{ marginTop: 8 }}>
              {dailySales?.status || 'PROVISIONAL'}
            </Tag>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic
              title="Shifts Completed vs Pending"
              value={`${dailySales?.completedShiftsCount || 0} / ${dailySales?.totalShiftsConfigured || 0}`}
              suffix={pendingShifts > 0 ? `(${pendingShifts} pending)` : '(All Done)'}
              prefix={<HugeIcon icon={Clock01Icon} size={18} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic
              title="Completed Handovers"
              value={handoverSummary.completed}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>Pending: {handoverSummary.pending}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic
              title="Unresolved Discrepancies"
              value={dailySales?.unresolvedDiscrepancyCount ?? handoverSummary.unresolved}
              valueStyle={{ color: (dailySales?.unresolvedDiscrepancyCount || 0) > 0 ? '#dc2626' : '#16a34a' }}
              prefix={<HugeIcon icon={ArrowLeftRightIcon} size={18} />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Fuel-Type Consumption" size="small">
            {(dailySales?.fuelTypeWiseSales || []).length === 0 ? (
              <Empty description="No closed sales for this date" />
            ) : (
              <Table
                rowKey="fuelType"
                size="small"
                pagination={false}
                dataSource={dailySales?.fuelTypeWiseSales || []}
                columns={[
                  { title: 'Fuel Type', dataIndex: 'fuelType', render: (f) => <Tag color="blue">{mapFuelTypeLabel(f)}</Tag> },
                  { title: 'Sold (L)', dataIndex: 'litersSold', render: (v: number) => <Text strong>{Number(v).toLocaleString()} L</Text> },
                ]}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Shift-Wise Consumption" size="small">
            {(dailySales?.shiftWiseSales || []).length === 0 ? (
              <Empty description="No shift consumption recorded" />
            ) : (
              <Table
                rowKey="shiftConfigId"
                size="small"
                pagination={false}
                dataSource={dailySales?.shiftWiseSales || []}
                columns={[
                  { title: 'Shift', dataIndex: 'shiftName' },
                  { title: 'Sold (L)', dataIndex: 'litersSold', render: (v: number) => <Text strong>{Number(v).toLocaleString()} L</Text> },
                ]}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Tank-Wise Consumption & Stock" size="small">
            {tankWiseConsumption.length === 0 ? (
              <Empty description="No tank data" />
            ) : (
              <Table
                rowKey="tankId"
                size="small"
                pagination={false}
                dataSource={tankWiseConsumption}
                columns={[
                  { title: 'Tank', dataIndex: 'tankName', render: (n, r) => `${n} (${mapFuelTypeLabel(r.fuelType)})` },
                  { title: 'Dispensed (L)', dataIndex: 'litersSold', render: (v: number) => <Text strong>{Number(v).toLocaleString()} L</Text> },
                ]}
              />
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Nozzle-Wise Sales (Backend Breakdown)">
            <Table
              rowKey="dispensingPointId"
              size="small"
              pagination={false}
              dataSource={dailySales?.nozzleWiseSales || []}
              columns={[
                { title: 'Code', dataIndex: 'pointCode', render: (c: string) => <Tag color="blue">{c}</Tag> },
                { title: 'Nozzle', dataIndex: 'pointName' },
                { title: 'Fuel', dataIndex: 'fuelType', render: (f) => mapFuelTypeLabel(f) },
                { title: 'Liters Sold', dataIndex: 'litersSold', render: (v: number) => <Text strong>{Number(v).toLocaleString()} L</Text> },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Updated Tank Inventory" extra={<HugeIcon icon={Fuel01Icon} size={18} color="var(--primary-color)" />}>
            <Row gutter={[12, 12]}>
              {tanks.map((t) => (
                <Col span={24} key={t.id}>
                  <Card size="small">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text strong>
                        {t.tankName} ({mapFuelTypeLabel(t.fuelType)})
                      </Text>
                      <Tag color={t.riskStatus === 'AT_RISK' ? 'red' : t.riskStatus === 'ORDER_SOON' ? 'orange' : 'green'}>
                        {t.riskStatus} • {t.daysLeft}d left
                      </Tag>
                    </div>
                    <Progress percent={Math.round(t.fillPercentage)} size="small" />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {t.currentVolumeLiters.toLocaleString()} L / {t.capacityLiters.toLocaleString()} L
                    </Text>
                  </Card>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>

      <Card title={`Nozzle Opening & Closing Meter Readings (${businessDate.format('YYYY-MM-DD')})`}>
        {dateReadings.length === 0 ? (
          <Empty description="No meter readings captured on this business date" />
        ) : (
          <Table
            rowKey="id"
            size="small"
            dataSource={dateReadings}
            scroll={{ x: 840 }}
            columns={[
              { title: 'Nozzle', dataIndex: 'dispensingPointName', render: (v) => <Text strong>{v}</Text> },
              { title: 'Fuel', dataIndex: 'fuelType', render: (f) => <Tag>{mapFuelTypeLabel(f)}</Tag> },
              { title: 'Opening (L)', dataIndex: 'openingTotalizerLiters', render: (v) => (v != null ? `${Number(v).toLocaleString()} L` : '—') },
              { title: 'Closing (L)', dataIndex: 'closingTotalizerLiters', render: (v) => (v != null ? `${Number(v).toLocaleString()} L` : 'Pending') },
              { title: 'Consumed (L)', dataIndex: 'consumedLiters', render: (v) => (v != null ? <Text strong>{Number(v).toLocaleString()} L</Text> : '—') },
              { title: 'Status', dataIndex: 'status', render: (s) => <Tag color={s === 'FLAGGED_INCONSISTENT' ? 'red' : 'green'}>{s}</Tag> },
            ]}
          />
        )}
      </Card>

      {history.length > 0 && (
        <Card title="Recent Daily Sales History">
          <Table
            rowKey={(r) => `${r.stationId}-${r.businessDate}`}
            size="small"
            dataSource={history}
            pagination={{ pageSize: 7 }}
            columns={[
              { title: 'Date', dataIndex: 'businessDate' },
              { title: 'Total Sales (L)', dataIndex: 'totalSalesLiters', render: (v: number) => `${Number(v).toLocaleString()} L` },
              { title: 'Shifts', render: (_, r) => `${r.completedShiftsCount} / ${r.totalShiftsConfigured}` },
              { title: 'Status', dataIndex: 'status', render: (s) => <Tag color={s === 'FINALIZED' ? 'green' : 'gold'}>{s}</Tag> },
            ]}
          />
        </Card>
      )}
    </div>
  );
};

