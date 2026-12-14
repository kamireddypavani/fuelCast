// src/pages/dealer/DealerHandoverMonitoringPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Eye,
  Moon,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { AuthenticatedImage } from '../../components/common/AuthenticatedImage';
import { useAccessibleStations } from '../../hooks/useAccessibleStations';
import { useAppSelector } from '../../redux/hooks';
import { canApproveCorrections } from '../../utils/permissions';
import {
  calculateFuelSold,
  formatCurrencyInr,
  getOperationalStatusTagColor,
  mapHandoverOperationalStatus,
} from '../../utils/shiftCalculations';
import type {
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftHandoverResponse,
} from '../../types/api';
import type { HandoverExtendedRecord, ShiftOperationalStatus, ShiftPaymentCollection } from '../../types/shift';

const { Title, Text } = Typography;

export const DealerHandoverMonitoringPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.auth.user);
  const canReview = canApproveCorrections(currentUser);
  const { loading: stationsLoading, stations, selectedStationId, setSelectedStationId } = useAccessibleStations();

  const [loading, setLoading] = useState(false);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [payments, setPayments] = useState<ShiftPaymentCollection[]>([]);
  const [handoverMeta, setHandoverMeta] = useState<Record<string, HandoverExtendedRecord>>({});

  // Required filters: date, shift, outgoing staff, incoming staff, status (+ nozzle & overnight)
  const [dateFilter, setDateFilter] = useState<dayjs.Dayjs | null>(null);
  const [statusFilter, setStatusFilter] = useState<ShiftOperationalStatus | 'ALL'>('ALL');
  const [nozzleFilter, setNozzleFilter] = useState<string>('ALL');
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');
  const [outgoingStaffFilter, setOutgoingStaffFilter] = useState<string>('');
  const [incomingStaffFilter, setIncomingStaffFilter] = useState<string>('');
  const [overnightOnly, setOvernightOnly] = useState<boolean>(false);

  const [detailItem, setDetailItem] = useState<ShiftHandoverResponse | null>(null);
  const [resolveTarget, setResolveTarget] = useState<ShiftHandoverResponse | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedStationId) return;
    setLoading(true);
    try {
      const [handoverList, nozzleList, readList] = await Promise.all([
        retailerService.getStationHandovers(selectedStationId, {
          date: dateFilter ? dateFilter.format('YYYY-MM-DD') : undefined,
          dispensingPointId: nozzleFilter === 'ALL' ? undefined : nozzleFilter,
          overnightOnly: overnightOnly ? true : undefined,
        }),
        retailerService.getDispensingPoints(selectedStationId),
        retailerService.getStationReadings(selectedStationId),
      ]);
      setHandovers(handoverList);
      setNozzles(nozzleList);
      setReadings(readList);
      setPayments(shiftOperationsService.getPaymentCollections(selectedStationId));
      setHandoverMeta(shiftOperationsService.getHandoverDetailsMap(selectedStationId));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to fetch station handovers'));
    } finally {
      setLoading(false);
    }
  }, [selectedStationId, dateFilter, nozzleFilter, overnightOnly]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadData());
    }
  }, [selectedStationId, loadData]);

  const readingById = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    readings.forEach((r) => map.set(r.id, r));
    return map;
  }, [readings]);

  const readingByAssignmentNozzle = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    readings.forEach((r) => {
      if (r.shiftAssignmentId && r.dispensingPointId) {
        map.set(`${r.shiftAssignmentId}::${r.dispensingPointId}`, r);
      }
    });
    return map;
  }, [readings]);

  const paymentByShift = useMemo(() => {
    const map = new Map<string, ShiftPaymentCollection>();
    payments.forEach((p) => map.set(p.shiftAssignmentId, p));
    return map;
  }, [payments]);

  const uniqueShifts = useMemo(() => {
    const names = new Set<string>();
    handovers.forEach((h) => {
      names.add(h.outgoingShiftName);
      names.add(h.incomingShiftName);
    });
    return Array.from(names);
  }, [handovers]);

  const filteredHandovers = useMemo(() => {
    return handovers.filter((h) => {
      const opStatus = mapHandoverOperationalStatus(h.status);
      if (statusFilter !== 'ALL' && opStatus !== statusFilter) return false;
      if (shiftFilter !== 'ALL' && h.outgoingShiftName !== shiftFilter && h.incomingShiftName !== shiftFilter) {
        return false;
      }
      if (outgoingStaffFilter.trim()) {
        const q = outgoingStaffFilter.trim().toLowerCase();
        if (!h.outgoingStaffName.toLowerCase().includes(q) && !h.outgoingEmployeeCode.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (incomingStaffFilter.trim()) {
        const q = incomingStaffFilter.trim().toLowerCase();
        if (!h.incomingStaffName.toLowerCase().includes(q) && !h.incomingEmployeeCode.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [handovers, statusFilter, shiftFilter, outgoingStaffFilter, incomingStaffFilter]);

  const stats = useMemo(() => {
    return {
      pending: filteredHandovers.filter((h) => h.status === 'PENDING').length,
      completed: filteredHandovers.filter((h) => h.status === 'COMPLETED' || h.status === 'RESOLVED').length,
      discrepancy: filteredHandovers.filter((h) => h.status === 'DISCREPANCY').length,
    };
  }, [filteredHandovers]);

  const getHandoverFinancials = useCallback(
    (h: ShiftHandoverResponse) => {
      const read =
        (h.outgoingReadingId ? readingById.get(h.outgoingReadingId) : undefined) ||
        readingByAssignmentNozzle.get(`${h.outgoingShiftAssignmentId}::${h.dispensingPointId}`);
      const pay = paymentByShift.get(h.outgoingShiftAssignmentId);
      const meta = handoverMeta[h.id];

      const opening = meta?.outgoingOpeningTotalLiters ?? read?.openingTotalizerLiters;
      const closing = meta?.outgoingClosingTotalLiters ?? h.outgoingClosingLiters ?? read?.closingTotalizerLiters;
      const fuelSold =
        meta?.totalFuelSoldLiters ??
        read?.consumedLiters ??
        (opening != null && closing != null ? calculateFuelSold(opening, closing) : undefined);

      return {
        opening,
        closing,
        fuelSold,
        cash: meta?.cashAmount ?? pay?.cashAmount,
        upi: meta?.upiAmount ?? pay?.upiAmount,
        card: meta?.cardAmount ?? pay?.cardAmount,
        totalCollected: meta?.totalCollected ?? pay?.totalCollected,
        paymentDifference: meta?.paymentDiscrepancy ?? pay?.paymentDifference,
        remarks: meta?.outgoingRemarks ?? pay?.remarks ?? h.notes,
        incomingRemarks: meta?.incomingRemarks,
      };
    },
    [readingById, readingByAssignmentNozzle, paymentByShift, handoverMeta]
  );

  const handleResolveDiscrepancy = async () => {
    if (!resolveTarget) return;
    setResolving(true);
    try {
      await retailerService.resolveHandoverDiscrepancy(resolveTarget.id, resolutionNotes.trim() || undefined);
      showToast.success('Handover discrepancy resolved');
      setResolveTarget(null);
      setResolutionNotes('');
      await loadData();
    } catch (err) {
      showToast.error(
        getApiErrorMessage(
          err,
          'Could not resolve discrepancy. Ensure reading corrections are approved and applied first.'
        )
      );
    } finally {
      setResolving(false);
    }
  };

  if (stationsLoading) {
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
            <ArrowLeftRight size={22} color="var(--primary-color)" />
            Shift Handover History &amp; Monitoring
          </Title>
          <Text type="secondary">
            Audit outgoing/incoming meter readings, fuel sold, payment collection breakdowns, and resolve handover discrepancies.
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={setSelectedStationId}
            options={stations.map((s) => ({
              value: s.id,
              label: s.stationCode ? `${s.name} (${s.stationCode})` : s.name,
            }))}
          />
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadData()} loading={loading}>
            Refresh
          </Button>
          {canReview && (
            <Button
              type="primary"
              icon={<Shield size={15} />}
              onClick={() => navigate(currentUser?.role === 'STAFF' ? '/staff/approvals' : '/dealer/approvals')}
            >
              Reading Approvals
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={8}>
          <Card size="small">
            <Statistic title="Handover Pending" value={stats.pending} prefix={<Clock size={17} color="#d97706" />} />
          </Card>
        </Col>
        <Col xs={8}>
          <Card size="small">
            <Statistic
              title="Completed"
              value={stats.completed}
              valueStyle={{ color: '#16a34a' }}
              prefix={<CheckCircle2 size={17} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={8}>
          <Card size="small">
            <Statistic
              title="Discrepancy Reported"
              value={stats.discrepancy}
              valueStyle={{ color: '#dc2626' }}
              prefix={<AlertTriangle size={17} color="#dc2626" />}
            />
          </Card>
        </Col>
      </Row>

      <Card size="small">
        <Space wrap size="middle">
          <DatePicker placeholder="Filter Date" value={dateFilter} onChange={setDateFilter} allowClear />
          <Select
            style={{ width: 165 }}
            value={shiftFilter}
            onChange={setShiftFilter}
            options={[
              { value: 'ALL', label: 'All Shifts' },
              ...uniqueShifts.map((name) => ({ value: name, label: name })),
            ]}
          />
          <Input
            allowClear
            placeholder="Outgoing staff..."
            value={outgoingStaffFilter}
            onChange={(e) => setOutgoingStaffFilter(e.target.value)}
            style={{ width: 170 }}
          />
          <Input
            allowClear
            placeholder="Incoming staff..."
            value={incomingStaffFilter}
            onChange={(e) => setIncomingStaffFilter(e.target.value)}
            style={{ width: 170 }}
          />
          <Select
            style={{ width: 185 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Handover Pending', label: 'Handover Pending' },
              { value: 'Completed', label: 'Completed' },
              { value: 'Discrepancy Reported', label: 'Discrepancy Reported' },
            ]}
          />
          <Select
            style={{ width: 180 }}
            value={nozzleFilter}
            onChange={setNozzleFilter}
            options={[
              { value: 'ALL', label: 'All Nozzles' },
              ...nozzles.map((n) => ({ value: n.id, label: `${n.pointCode} — ${n.name}` })),
            ]}
          />
          <Space size={6}>
            <Switch checked={overnightOnly} onChange={setOvernightOnly} size="small" />
            <Text style={{ fontSize: 13 }}>Overnight Only</Text>
          </Space>
        </Space>
      </Card>

      <Card title="Shift Handover Records">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : filteredHandovers.length === 0 ? (
          <Empty description="No shift handovers match the selected filters" />
        ) : (
          <Table
            rowKey="id"
            dataSource={filteredHandovers}
            scroll={{ x: 1220 }}
            pagination={{ pageSize: 10 }}
            columns={[
              {
                title: 'Nozzle & Shift Pair',
                key: 'nozzle',
                render: (_, h) => (
                  <div>
                    <Space size={4}>
                      <Tag color="blue">{h.dispensingPointCode}</Tag>
                      <Tag>{mapFuelTypeLabel(h.fuelType)}</Tag>
                      {h.overnightHandover && (
                        <Tag color="purple" icon={<Moon size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />}>
                          Overnight
                        </Tag>
                      )}
                    </Space>
                    <div style={{ fontWeight: 600, marginTop: 4 }}>{h.dispensingPointName}</div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {h.outgoingShiftName} ({h.outgoingBusinessDate}) → {h.incomingShiftName} ({h.incomingBusinessDate})
                    </Text>
                  </div>
                ),
              },
              {
                title: 'Outgoing Staff & Closing',
                key: 'outgoing',
                render: (_, h) => {
                  const fin = getHandoverFinancials(h);
                  return (
                    <Space align="start">
                      <AuthenticatedImage src={h.outgoingImageUrl} width={48} height={38} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{h.outgoingStaffName}</div>
                        <Text style={{ fontSize: 12 }}>
                          Open: {fin.opening != null ? `${fin.opening.toLocaleString()} L` : '—'} • Close:{' '}
                          <strong>{h.outgoingClosingLiters != null ? `${h.outgoingClosingLiters.toLocaleString()} L` : 'Pending'}</strong>
                        </Text>
                        {fin.fuelSold != null && (
                          <div style={{ fontSize: 11, color: '#16a34a' }}>Sold: {fin.fuelSold.toLocaleString()} L</div>
                        )}
                      </div>
                    </Space>
                  );
                },
              },
              {
                title: 'Incoming Staff & Verification',
                key: 'incoming',
                render: (_, h) => (
                  <Space align="start">
                    <AuthenticatedImage src={h.incomingImageUrl} width={48} height={38} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{h.incomingStaffName}</div>
                      <Text strong>
                        {h.incomingOpeningLiters != null ? `${h.incomingOpeningLiters.toLocaleString()} L` : 'Pending'}
                      </Text>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {h.incomingConfirmed ? 'Verified & Accepted' : 'Unconfirmed'}
                      </div>
                    </div>
                  </Space>
                ),
              },
              {
                title: 'Payment Collection',
                key: 'payment',
                render: (_, h) => {
                  const fin = getHandoverFinancials(h);
                  if (fin.totalCollected == null) return <Text type="secondary">—</Text>;
                  return (
                    <div style={{ fontSize: 12 }}>
                      <Text strong>{formatCurrencyInr(fin.totalCollected)}</Text>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        C:{fin.cash || 0} / U:{fin.upi || 0} / Cd:{fin.card || 0}
                      </div>
                      {fin.paymentDifference != null && (
                        <Tag color={Math.abs(fin.paymentDifference) < 0.01 ? 'green' : 'red'} style={{ marginTop: 2 }}>
                          Diff: {fin.paymentDifference > 0 ? '+' : ''}{formatCurrencyInr(fin.paymentDifference)}
                        </Tag>
                      )}
                    </div>
                  );
                },
              },
              {
                title: 'Meter Diff (L)',
                key: 'diff',
                render: (_, h) => {
                  if (h.discrepancyLiters == null) return <Text type="secondary">—</Text>;
                  const mismatch = h.discrepancyLiters !== 0;
                  return (
                    <Tag color={mismatch ? 'red' : 'green'} style={{ fontWeight: 700 }}>
                      {h.discrepancyLiters > 0 ? `+${h.discrepancyLiters}` : h.discrepancyLiters} L
                    </Tag>
                  );
                },
              },
              {
                title: 'Status',
                key: 'status',
                render: (_, h) => {
                  const opStatus = mapHandoverOperationalStatus(h.status);
                  return (
                    <div>
                      <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
                      {h.discrepancyReason && (
                        <div style={{ fontSize: 11, color: '#dc2626', maxWidth: 190 }}>{h.discrepancyReason}</div>
                      )}
                    </div>
                  );
                },
              },
              {
                title: 'Actions',
                key: 'actions',
                render: (_, h) => (
                  <Space size="small" wrap>
                    <Button size="small" icon={<Eye size={13} />} onClick={() => setDetailItem(h)}>
                      Inspect
                    </Button>
                    {canReview && h.status === 'DISCREPANCY' && (
                      <Button
                        size="small"
                        type="primary"
                        danger
                        onClick={() => {
                          setResolveTarget(h);
                          setResolutionNotes('');
                        }}
                      >
                        Resolve
                      </Button>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* Handover Inspection Drawer */}
      <Drawer
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={`Shift Handover — ${detailItem?.dispensingPointCode || ''}`}
        width={640}
      >
        {detailItem && (() => {
          const fin = getHandoverFinancials(detailItem);
          const opStatus = mapHandoverOperationalStatus(detailItem.status);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {opStatus === 'Discrepancy Reported' && (
                <Alert
                  type="error"
                  showIcon
                  message={`Meter Reading Mismatch: ${detailItem.discrepancyLiters ?? 0} L`}
                  description={detailItem.discrepancyReason || fin.incomingRemarks}
                />
              )}
              <Descriptions bordered column={1} size="small">
                <Descriptions.Item label="Station">{detailItem.stationName}</Descriptions.Item>
                <Descriptions.Item label="Nozzle">
                  {detailItem.dispensingPointCode} — {detailItem.dispensingPointName} ({mapFuelTypeLabel(detailItem.fuelType)})
                </Descriptions.Item>
                <Descriptions.Item label="Outgoing Shift">
                  {detailItem.outgoingShiftName} ({detailItem.outgoingBusinessDate}) • {detailItem.outgoingStaffName}
                </Descriptions.Item>
                <Descriptions.Item label="Incoming Shift">
                  {detailItem.incomingShiftName} ({detailItem.incomingBusinessDate}) • {detailItem.incomingStaffName}
                </Descriptions.Item>
                <Descriptions.Item label="Opening / Closing / Sold">
                  {fin.opening ?? '—'} L / {fin.closing ?? '—'} L /{' '}
                  <Text strong style={{ color: '#16a34a' }}>{fin.fuelSold ?? '—'} L</Text>
                </Descriptions.Item>
                <Descriptions.Item label="Payment Breakdown">
                  {fin.totalCollected != null
                    ? `Cash: ${formatCurrencyInr(fin.cash || 0)} • UPI: ${formatCurrencyInr(fin.upi || 0)} • Card: ${formatCurrencyInr(fin.card || 0)} • Total: ${formatCurrencyInr(fin.totalCollected)}`
                    : 'Not submitted'}
                </Descriptions.Item>
                {fin.paymentDifference != null && (
                  <Descriptions.Item label="Payment Discrepancy">
                    <Tag color={Math.abs(fin.paymentDifference) < 0.01 ? 'green' : 'red'}>
                      {fin.paymentDifference > 0 ? `+${formatCurrencyInr(fin.paymentDifference)}` : formatCurrencyInr(fin.paymentDifference)}
                    </Tag>
                  </Descriptions.Item>
                )}
                {fin.remarks && <Descriptions.Item label="Handover Remarks">{fin.remarks}</Descriptions.Item>}
                <Descriptions.Item label="Status">
                  <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
                </Descriptions.Item>
                {detailItem.resolvedByName && (
                  <Descriptions.Item label="Resolved By">
                    {detailItem.resolvedByName} ({dayjs(detailItem.resolvedAt).format('DD MMM YYYY HH:mm')})
                    {detailItem.resolutionNotes ? ` — ${detailItem.resolutionNotes}` : ''}
                  </Descriptions.Item>
                )}
              </Descriptions>

              <Row gutter={16}>
                <Col span={12}>
                  <Card size="small" title="Outgoing Closing Reading">
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <AuthenticatedImage src={detailItem.outgoingImageUrl} width="100%" height={180} />
                      <Text strong>
                        Submitted: {detailItem.outgoingClosingLiters != null ? `${detailItem.outgoingClosingLiters} L` : 'Pending'}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        OCR Value: {detailItem.outgoingOcrValue ?? '—'} L
                      </Text>
                    </Space>
                  </Card>
                </Col>
                <Col span={12}>
                  <Card size="small" title="Incoming Verification Reading">
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <AuthenticatedImage src={detailItem.incomingImageUrl} width="100%" height={180} />
                      <Text strong>
                        Submitted: {detailItem.incomingOpeningLiters != null ? `${detailItem.incomingOpeningLiters} L` : 'Pending'}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        OCR Value: {detailItem.incomingOcrValue ?? '—'} L
                      </Text>
                    </Space>
                  </Card>
                </Col>
              </Row>
            </div>
          );
        })()}
      </Drawer>

      {/* Resolve Discrepancy Modal */}
      <Modal
        open={Boolean(resolveTarget)}
        title="Resolve Handover Discrepancy"
        onCancel={() => setResolveTarget(null)}
        onOk={() => void handleResolveDiscrepancy()}
        confirmLoading={resolving}
        okText="Resolve Handover"
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Correction Verification Required"
          description="Both outgoing closing and incoming opening readings must match before marking this discrepancy resolved."
        />
        <Input.TextArea
          rows={3}
          placeholder="Manager resolution notes..."
          value={resolutionNotes}
          onChange={(e) => setResolutionNotes(e.target.value)}
        />
      </Modal>
    </div>
  );
};
