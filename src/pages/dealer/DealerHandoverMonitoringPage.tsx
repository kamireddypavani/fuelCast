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
  Alert02Icon,
  ArrowLeftRightIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Moon02Icon,
  RefreshIcon,
  Shield01Icon,
  ViewIcon,
} from '../../components/common/hugeIcons';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { AuthenticatedImage } from '../../components/common/AuthenticatedImage';
import { useAccessibleStations } from '../../hooks/useAccessibleStations';
import { useAppSelector } from '../../redux/hooks';
import { canApproveCorrections } from '../../utils/permissions';
import type {
  BackendHandoverStatus,
  DispensingPointResponse,
  ShiftHandoverResponse,
} from '../../types/api';

const { Title, Text } = Typography;

const STATUS_TAG_MAP: Record<BackendHandoverStatus, { color: string; label: string }> = {
  PENDING: { color: 'processing', label: 'PENDING' },
  COMPLETED: { color: 'success', label: 'COMPLETED' },
  DISCREPANCY: { color: 'error', label: 'DISCREPANCY' },
  RESOLVED: { color: 'purple', label: 'RESOLVED' },
};

export const DealerHandoverMonitoringPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.auth.user);
  const canReview = canApproveCorrections(currentUser);
  const { loading: stationsLoading, stations, selectedStationId, setSelectedStationId } = useAccessibleStations();

  const [loading, setLoading] = useState(false);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

  const [dateFilter, setDateFilter] = useState<dayjs.Dayjs | null>(null);
  const [statusFilter, setStatusFilter] = useState<BackendHandoverStatus | 'ALL'>('ALL');
  const [nozzleFilter, setNozzleFilter] = useState<string>('ALL');
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');
  const [staffFilter, setStaffFilter] = useState<string>('');
  const [overnightOnly, setOvernightOnly] = useState<boolean>(false);

  const [detailItem, setDetailItem] = useState<ShiftHandoverResponse | null>(null);
  const [resolveTarget, setResolveTarget] = useState<ShiftHandoverResponse | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedStationId) return;
    setLoading(true);
    try {
      const [handoverList, nozzleList] = await Promise.all([
        retailerService.getStationHandovers(selectedStationId, {
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          date: dateFilter ? dateFilter.format('YYYY-MM-DD') : undefined,
          dispensingPointId: nozzleFilter === 'ALL' ? undefined : nozzleFilter,
          overnightOnly: overnightOnly ? true : undefined,
        }),
        retailerService.getDispensingPoints(selectedStationId),
      ]);
      setHandovers(handoverList);
      setNozzles(nozzleList);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to fetch station handovers'));
    } finally {
      setLoading(false);
    }
  }, [selectedStationId, statusFilter, dateFilter, nozzleFilter, overnightOnly]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadData());
    }
  }, [selectedStationId, loadData]);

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
      if (shiftFilter !== 'ALL' && h.outgoingShiftName !== shiftFilter && h.incomingShiftName !== shiftFilter) {
        return false;
      }
      if (staffFilter.trim()) {
        const q = staffFilter.trim().toLowerCase();
        const matchStaff =
          h.outgoingStaffName.toLowerCase().includes(q) ||
          h.incomingStaffName.toLowerCase().includes(q) ||
          h.outgoingEmployeeCode.toLowerCase().includes(q) ||
          h.incomingEmployeeCode.toLowerCase().includes(q);
        if (!matchStaff) return false;
      }
      return true;
    });
  }, [handovers, shiftFilter, staffFilter]);

  const stats = useMemo(() => {
    return {
      pending: filteredHandovers.filter((h) => h.status === 'PENDING').length,
      completed: filteredHandovers.filter((h) => h.status === 'COMPLETED').length,
      discrepancy: filteredHandovers.filter((h) => h.status === 'DISCREPANCY').length,
      resolved: filteredHandovers.filter((h) => h.status === 'RESOLVED').length,
    };
  }, [filteredHandovers]);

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
            <HugeIcon icon={ArrowLeftRightIcon} size={24} color="var(--primary-color)" />
            Shift Handover Monitoring
          </Title>
          <Text type="secondary">
            Audit outgoing/incoming OCR readings, captured meter photos, and resolve nozzle handover discrepancies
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
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadData()} loading={loading}>
            Refresh
          </Button>
          {canReview && (
            <Button
              type="primary"
              icon={<HugeIcon icon={Shield01Icon} size={16} />}
              onClick={() => navigate(currentUser?.role === 'STAFF' ? '/staff/approvals' : '/dealer/approvals')}
            >
              Open Reading Approvals
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Pending" value={stats.pending} prefix={<HugeIcon icon={Clock01Icon} size={18} color="#2563eb" />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Completed"
              value={stats.completed}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Discrepancies"
              value={stats.discrepancy}
              valueStyle={{ color: '#dc2626' }}
              prefix={<HugeIcon icon={Alert02Icon} size={18} color="#dc2626" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Resolved" value={stats.resolved} valueStyle={{ color: '#7c3aed' }} />
          </Card>
        </Col>
      </Row>

      <Card size="small">
        <Space wrap size="middle">
          <DatePicker
            placeholder="Filter Date"
            value={dateFilter}
            onChange={setDateFilter}
            allowClear
          />
          <Select
            style={{ width: 160 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'PENDING', label: 'PENDING' },
              { value: 'COMPLETED', label: 'COMPLETED' },
              { value: 'DISCREPANCY', label: 'DISCREPANCY' },
              { value: 'RESOLVED', label: 'RESOLVED' },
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
          <Select
            style={{ width: 170 }}
            value={shiftFilter}
            onChange={setShiftFilter}
            options={[
              { value: 'ALL', label: 'All Shifts' },
              ...uniqueShifts.map((name) => ({ value: name, label: name })),
            ]}
          />
          <Input
            allowClear
            placeholder="Filter staff name or code..."
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            style={{ width: 200 }}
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
            scroll={{ x: 1180 }}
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
                        <Tag color="purple" icon={<HugeIcon icon={Moon02Icon} size={12} />}>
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
                title: 'Outgoing Staff & Closing OCR',
                key: 'outgoing',
                render: (_, h) => (
                  <Space align="start">
                    <AuthenticatedImage src={h.outgoingImageUrl} width={52} height={42} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{h.outgoingStaffName}</div>
                      <Text strong>
                        {h.outgoingClosingLiters != null ? `${h.outgoingClosingLiters.toLocaleString()} L` : 'Pending'}
                      </Text>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {h.outgoingConfirmed ? 'Confirmed' : 'Unconfirmed'}
                        {h.outgoingSubmittedAt ? ` • ${dayjs(h.outgoingSubmittedAt).format('HH:mm')}` : ''}
                      </div>
                    </div>
                  </Space>
                ),
              },
              {
                title: 'Incoming Staff & Opening OCR',
                key: 'incoming',
                render: (_, h) => (
                  <Space align="start">
                    <AuthenticatedImage src={h.incomingImageUrl} width={52} height={42} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{h.incomingStaffName}</div>
                      <Text strong>
                        {h.incomingOpeningLiters != null ? `${h.incomingOpeningLiters.toLocaleString()} L` : 'Pending'}
                      </Text>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {h.incomingConfirmed ? 'Confirmed' : 'Unconfirmed'}
                        {h.incomingSubmittedAt ? ` • ${dayjs(h.incomingSubmittedAt).format('HH:mm')}` : ''}
                      </div>
                    </div>
                  </Space>
                ),
              },
              {
                title: 'Difference (L)',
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
                  const cfg = STATUS_TAG_MAP[h.status] || { color: 'default', label: h.status };
                  return (
                    <div>
                      <Tag color={cfg.color}>{cfg.label}</Tag>
                      {h.discrepancyReason && (
                        <div style={{ fontSize: 11, color: '#dc2626', maxWidth: 200 }}>{h.discrepancyReason}</div>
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
                    <Button size="small" icon={<HugeIcon icon={ViewIcon} size={14} />} onClick={() => setDetailItem(h)}>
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
        width={620}
      >
        {detailItem && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {detailItem.status === 'DISCREPANCY' && (
              <Alert
                type="error"
                showIcon
                message={`Meter Reading Mismatch: ${detailItem.discrepancyLiters} L`}
                description={detailItem.discrepancyReason}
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
              <Descriptions.Item label="Status">
                <Tag color={STATUS_TAG_MAP[detailItem.status]?.color}>{detailItem.status}</Tag>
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
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Confirmed:{' '}
                      {detailItem.outgoingConfirmedAt
                        ? dayjs(detailItem.outgoingConfirmedAt).format('DD MMM HH:mm:ss')
                        : 'No'}
                    </Text>
                  </Space>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" title="Incoming Opening Reading">
                  <Space direction="vertical" style={{ width: '100%' }}>
                    <AuthenticatedImage src={detailItem.incomingImageUrl} width="100%" height={180} />
                    <Text strong>
                      Submitted: {detailItem.incomingOpeningLiters != null ? `${detailItem.incomingOpeningLiters} L` : 'Pending'}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      OCR Value: {detailItem.incomingOcrValue ?? '—'} L
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Confirmed:{' '}
                      {detailItem.incomingConfirmedAt
                        ? dayjs(detailItem.incomingConfirmedAt).format('DD MMM HH:mm:ss')
                        : 'No'}
                    </Text>
                  </Space>
                </Card>
              </Col>
            </Row>
          </div>
        )}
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
          description="Both outgoing closing and incoming opening readings must match (via an approved and applied Reading Correction) before the backend marks this discrepancy resolved."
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

