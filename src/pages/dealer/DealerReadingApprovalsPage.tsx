// src/pages/dealer/DealerReadingApprovalsPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Input,
  InputNumber,
  Modal,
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
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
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
  BackendCorrectionStatus,
  CorrectionRequestResponse,
  MeterReadingResponse,
  ShiftHandoverResponse,
} from '../../types/api';

const { Title, Text } = Typography;

export const DealerReadingApprovalsPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canApprove = canApproveCorrections(currentUser);
  const { loading: stationsLoading, stations, selectedStationId, setSelectedStationId } = useAccessibleStations();

  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<BackendCorrectionStatus | 'ALL'>('ALL');
  const [corrections, setCorrections] = useState<CorrectionRequestResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);

  const [inspectItem, setInspectItem] = useState<CorrectionRequestResponse | null>(null);
  const [reviewModal, setReviewModal] = useState<{ item: CorrectionRequestResponse; approved: boolean } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [editWindowMinutes, setEditWindowMinutes] = useState<number>(30);
  const [reviewing, setReviewing] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedStationId) return;
    setLoading(true);
    try {
      const [corrList, readList, handoverList] = await Promise.all([
        retailerService.getCorrectionRequests(
          selectedStationId,
          statusFilter === 'ALL' ? undefined : statusFilter
        ),
        retailerService.getStationReadings(selectedStationId),
        retailerService.getStationHandovers(selectedStationId),
      ]);
      setCorrections(corrList);
      setReadings(readList);
      setHandovers(handoverList);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load reading approval requests'));
    } finally {
      setLoading(false);
    }
  }, [selectedStationId, statusFilter]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadData());
    }
  }, [selectedStationId, loadData]);

  const readingMap = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    readings.forEach((r) => map.set(r.id, r));
    return map;
  }, [readings]);

  const handoverByReadingMap = useMemo(() => {
    const map = new Map<string, ShiftHandoverResponse>();
    handovers.forEach((h) => {
      if (h.outgoingReadingId) map.set(h.outgoingReadingId, h);
      if (h.incomingReadingId) map.set(h.incomingReadingId, h);
    });
    return map;
  }, [handovers]);

  const getCorrectionDisplayStatus = (corr: CorrectionRequestResponse) => {
    const reading = readingMap.get(corr.meterReadingId);
    if (corr.status === 'PENDING') return { color: 'processing', label: 'PENDING' };
    if (corr.status === 'REJECTED') return { color: 'error', label: 'REJECTED' };
    if (reading && reading.revisionNumber && reading.revisionNumber > 0 && !reading.canEdit) {
      return { color: 'purple', label: 'APPLIED' };
    }
    if (reading && !reading.canEdit && reading.editExpiresAt && dayjs(reading.editExpiresAt).isBefore(dayjs())) {
      return { color: 'default', label: 'EXPIRED' };
    }
    return { color: 'success', label: 'APPROVED' };
  };

  const handleSubmitReview = async () => {
    if (!reviewModal) return;
    setReviewing(true);
    try {
      await retailerService.reviewCorrection(reviewModal.item.id, {
        approved: reviewModal.approved,
        reviewNotes: reviewNotes.trim() || undefined,
        editWindowMinutes: reviewModal.approved ? editWindowMinutes : undefined,
      });
      showToast.success(
        reviewModal.approved
          ? 'Correction approved! Staff now has a temporary edit window to submit the revision.'
          : 'Correction request rejected.'
      );
      setReviewModal(null);
      setReviewNotes('');
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit correction review'));
    } finally {
      setReviewing(false);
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
            <HugeIcon icon={Shield01Icon} size={24} color="var(--primary-color)" />
            Reading Edit Approvals
          </Title>
          <Text type="secondary">
            Review staff meter correction requests from normal shifts and handover discrepancies before unlocking edits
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
          <Select
            style={{ width: 150 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Requests' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
          />
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadData()} loading={loading}>
            Refresh
          </Button>
        </Space>
      </div>

      {!canApprove && (
        <Alert
          type="warning"
          showIcon
          message="Read-Only Access"
          description="Approve / Reject actions require Retailer or explicit READING_CORRECTION:APPROVE authority."
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={8}>
          <Card size="small">
            <Statistic
              title="Pending Review"
              value={corrections.filter((c) => c.status === 'PENDING').length}
              prefix={<HugeIcon icon={Clock01Icon} size={18} color="#2563eb" />}
            />
          </Card>
        </Col>
        <Col xs={8}>
          <Card size="small">
            <Statistic
              title="Approved / Applied"
              value={corrections.filter((c) => c.status === 'APPROVED').length}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={8}>
          <Card size="small">
            <Statistic
              title="Rejected"
              value={corrections.filter((c) => c.status === 'REJECTED').length}
              valueStyle={{ color: '#dc2626' }}
              prefix={<HugeIcon icon={CancelCircleIcon} size={18} color="#dc2626" />}
            />
          </Card>
        </Col>
      </Row>

      <Card title="Staff Reading Correction Queue & History">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : corrections.length === 0 ? (
          <Empty description="No reading correction requests found" />
        ) : (
          <Table
            rowKey="id"
            dataSource={corrections}
            scroll={{ x: 1120 }}
            pagination={{ pageSize: 10 }}
            columns={[
              {
                title: 'Requester & Timestamp',
                key: 'requester',
                render: (_, c) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.requesterName}</div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {dayjs(c.createdAt).format('DD MMM YYYY HH:mm')}
                    </Text>
                  </div>
                ),
              },
              {
                title: 'Nozzle & Linked Context',
                key: 'nozzle',
                render: (_, c) => {
                  const r = readingMap.get(c.meterReadingId);
                  const h = handoverByReadingMap.get(c.meterReadingId);
                  return (
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {r ? `${r.dispensingPointName} (${mapFuelTypeLabel(r.fuelType)})` : 'Meter Reading'}
                      </div>
                      <Space size={4} style={{ marginTop: 2 }}>
                        {r && <Tag>{r.status}</Tag>}
                        {h && (
                          <Tag color={h.status === 'DISCREPANCY' ? 'red' : 'purple'}>
                            Handover: {h.status}
                          </Tag>
                        )}
                      </Space>
                    </div>
                  );
                },
              },
              {
                title: 'Original Photo',
                key: 'photo',
                render: (_, c) => {
                  const r = readingMap.get(c.meterReadingId);
                  return (
                    <Space>
                      <AuthenticatedImage src={r?.closingImageUrl || r?.openingImageUrl} width={56} height={44} />
                      {c.evidenceImageUrl && <AuthenticatedImage src={c.evidenceImageUrl} width={56} height={44} />}
                    </Space>
                  );
                },
              },
              {
                title: 'Original vs Proposed (L)',
                key: 'values',
                render: (_, c) => (
                  <div style={{ fontSize: 12 }}>
                    <div>
                      Open: <Text delete={c.proposedOpeningLiters != null}>{c.originalOpeningLiters ?? '—'}</Text>
                      {c.proposedOpeningLiters != null && (
                        <Text strong style={{ color: '#2563eb', marginLeft: 6 }}>
                          → {c.proposedOpeningLiters} L
                        </Text>
                      )}
                    </div>
                    <div>
                      Close: <Text delete={c.proposedClosingLiters != null}>{c.originalClosingLiters ?? '—'}</Text>
                      {c.proposedClosingLiters != null && (
                        <Text strong style={{ color: '#2563eb', marginLeft: 6 }}>
                          → {c.proposedClosingLiters} L
                        </Text>
                      )}
                    </div>
                  </div>
                ),
              },
              {
                title: 'Reason',
                dataIndex: 'reason',
                key: 'reason',
                render: (reason: string) => <Text style={{ fontSize: 12 }}>{reason}</Text>,
              },
              {
                title: 'Status',
                key: 'status',
                render: (_, c) => {
                  const st = getCorrectionDisplayStatus(c);
                  return (
                    <div>
                      <Tag color={st.color}>{st.label}</Tag>
                      {c.approverName && (
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                          By {c.approverName}
                        </div>
                      )}
                    </div>
                  );
                },
              },
              {
                title: 'Actions',
                key: 'actions',
                render: (_, c) => {
                  const isSelf = c.requesterUserId === currentUser?.id;
                  return (
                    <Space size="small" wrap>
                      <Button size="small" icon={<HugeIcon icon={ViewIcon} size={14} />} onClick={() => setInspectItem(c)}>
                        View
                      </Button>
                      {canApprove && c.status === 'PENDING' && (
                        <>
                          <Button
                            size="small"
                            type="primary"
                            disabled={isSelf}
                            title={isSelf ? 'Self-approval is prohibited' : undefined}
                            onClick={() => {
                              setReviewModal({ item: c, approved: true });
                              setReviewNotes('');
                              setEditWindowMinutes(30);
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="small"
                            danger
                            disabled={isSelf}
                            onClick={() => {
                              setReviewModal({ item: c, approved: false });
                              setReviewNotes('');
                            }}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </Space>
                  );
                },
              },
            ]}
          />
        )}
      </Card>

      {/* Detail Modal */}
      <Modal
        open={Boolean(inspectItem)}
        title="Correction Request Details"
        onCancel={() => setInspectItem(null)}
        footer={<Button onClick={() => setInspectItem(null)}>Close</Button>}
        width={640}
      >
        {inspectItem && (() => {
          const reading = readingMap.get(inspectItem.meterReadingId);
          const handover = handoverByReadingMap.get(inspectItem.meterReadingId);
          const st = getCorrectionDisplayStatus(inspectItem);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Descriptions bordered column={1} size="small">
                <Descriptions.Item label="Requester">{inspectItem.requesterName}</Descriptions.Item>
                <Descriptions.Item label="Nozzle / Tank">
                  {reading ? `${reading.dispensingPointName} (${reading.tankName})` : '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Original Opening / Closing">
                  {inspectItem.originalOpeningLiters ?? '—'} L / {inspectItem.originalClosingLiters ?? '—'} L
                </Descriptions.Item>
                <Descriptions.Item label="Proposed Opening / Closing">
                  {inspectItem.proposedOpeningLiters ?? 'Unchanged'} / {inspectItem.proposedClosingLiters ?? 'Unchanged'}
                </Descriptions.Item>
                <Descriptions.Item label="Reason">{inspectItem.reason}</Descriptions.Item>
                <Descriptions.Item label="Approval Status">
                  <Tag color={st.color}>{st.label}</Tag>
                </Descriptions.Item>
                {inspectItem.reviewNotes && (
                  <Descriptions.Item label="Reviewer Notes">{inspectItem.reviewNotes}</Descriptions.Item>
                )}
                {handover && (
                  <Descriptions.Item label="Handover Status">
                    <Tag color={handover.status === 'DISCREPANCY' ? 'red' : 'green'}>{handover.status}</Tag>
                    {handover.discrepancyReason ? ` — ${handover.discrepancyReason}` : ''}
                  </Descriptions.Item>
                )}
              </Descriptions>
              <Row gutter={12}>
                <Col span={12}>
                  <Card size="small" title="Opening Meter Photo">
                    <AuthenticatedImage src={reading?.openingImageUrl} width="100%" height={160} />
                  </Card>
                </Col>
                <Col span={12}>
                  <Card size="small" title="Closing / Evidence Photo">
                    <AuthenticatedImage
                      src={reading?.closingImageUrl || inspectItem.evidenceImageUrl}
                      width="100%"
                      height={160}
                    />
                  </Card>
                </Col>
              </Row>
            </div>
          );
        })()}
      </Modal>

      {/* Approve / Reject Modal */}
      <Modal
        open={Boolean(reviewModal)}
        title={reviewModal?.approved ? 'Approve Reading Correction Request' : 'Reject Reading Correction Request'}
        onCancel={() => setReviewModal(null)}
        onOk={() => void handleSubmitReview()}
        confirmLoading={reviewing}
        okText={reviewModal?.approved ? 'Approve & Unlock Edit Window' : 'Reject Request'}
        okButtonProps={{ danger: !reviewModal?.approved }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {reviewModal?.approved && (
            <div>
              <Text strong>Authorized Edit Window (minutes)</Text>
              <InputNumber
                min={5}
                max={240}
                value={editWindowMinutes}
                onChange={(v) => setEditWindowMinutes(v || 30)}
                style={{ width: '100%', marginTop: 6 }}
              />
            </div>
          )}
          <div>
            <Text strong>Reviewer Notes</Text>
            <Input.TextArea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={
                reviewModal?.approved
                  ? 'Optional approval remarks...'
                  : 'Provide reason for rejecting this request...'
              }
              style={{ marginTop: 6 }}
            />
          </div>
        </Space>
      </Modal>
    </div>
  );
};

