// src/pages/staff/StaffEditRequestsPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  Upload,
} from 'antd';
import dayjs from 'dayjs';
import {
  AiLockIcon,
  CheckmarkCircle02Icon,
  Edit02Icon,
  RefreshIcon,
  Upload01Icon,
} from '../../components/common/hugeIcons';
import { staffService } from '../../services/staffService';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { AuthenticatedImage } from '../../components/common/AuthenticatedImage';
import type {
  CorrectionRequestResponse,
  MeterReadingResponse,
  StaffProfileResponse,
} from '../../types/api';

const { Title, Text } = Typography;

export const StaffEditRequestsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState<StaffProfileResponse | null>(null);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRequestResponse[]>([]);

  const [requestTarget, setRequestTarget] = useState<MeterReadingResponse | null>(null);
  const [editTarget, setEditTarget] = useState<MeterReadingResponse | null>(null);
  const [evidenceUrl, setEvidenceUrl] = useState<string | undefined>();

  const [reqForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, myReadings] = await Promise.all([
        staffService.getMyProfile(),
        staffService.getMyReadings(),
      ]);
      setProfile(prof);
      setReadings(myReadings);

      if (prof.stationId) {
        const stationCorrections = await retailerService.getCorrectionRequests(prof.stationId);
        setCorrections(stationCorrections.filter((c) => c.requesterUserId === prof.userId));
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load readings and edit requests'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const readingById = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    readings.forEach((r) => map.set(r.id, r));
    return map;
  }, [readings]);

  const getCorrectionDisplayStatus = (c: CorrectionRequestResponse) => {
    const linked = readingById.get(c.meterReadingId);
    if (c.status === 'PENDING') return { color: 'processing', label: 'Pending' };
    if (c.status === 'REJECTED') return { color: 'error', label: 'Rejected' };
    if (linked && (linked.revisionNumber || 0) > 0 && !linked.canEdit) {
      return { color: 'purple', label: 'Applied' };
    }
    if (linked && !linked.canEdit && linked.editExpiresAt && dayjs(linked.editExpiresAt).isBefore(dayjs())) {
      return { color: 'default', label: 'Expired' };
    }
    return { color: 'success', label: 'Approved' };
  };

  const handleUploadEvidence = async (file: Blob & { name?: string }) => {
    try {
      const res = await staffService.uploadEvidenceFile(file, file.name || `evidence_${Date.now()}.jpg`, 'correction');
      setEvidenceUrl(res.url);
      showToast.success('Evidence image uploaded');
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to upload evidence image'));
    }
  };

  const handleRequestEdit = async (values: {
    proposedOpeningLiters?: number;
    proposedClosingLiters?: number;
    reason: string;
  }) => {
    if (!requestTarget) return;
    setSubmitting(true);
    try {
      await staffService.requestCorrection(requestTarget.id, {
        proposedOpeningLiters: values.proposedOpeningLiters,
        proposedClosingLiters: values.proposedClosingLiters,
        reason: values.reason,
        evidenceImageUrl: evidenceUrl,
      });
      showToast.success('Reading correction request submitted');
      setRequestTarget(null);
      setEvidenceUrl(undefined);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit edit request'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyEdit = async (values: {
    correctedOpeningLiters?: number;
    correctedClosingLiters?: number;
  }) => {
    if (!editTarget) return;
    setSubmitting(true);
    try {
      await staffService.applyApprovedRevision(editTarget.id, {
        correctedOpeningLiters: values.correctedOpeningLiters,
        correctedClosingLiters: values.correctedClosingLiters,
        evidenceImageUrl: evidenceUrl,
      });
      showToast.success('Approved correction applied and reading re-locked!');
      setEditTarget(null);
      setEvidenceUrl(undefined);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to apply approved revision'));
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
            <HugeIcon icon={Edit02Icon} size={24} color="var(--primary-color)" />
            Reading Edit Requests
          </Title>
          <Text type="secondary">
            {profile ? `${profile.stationName} • ` : ''}Request manager approval for meter corrections and apply authorized revisions
          </Text>
        </div>

        <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadData()}>
          Refresh
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        icon={<HugeIcon icon={AiLockIcon} size={18} color="var(--primary-color)" />}
        message="Single-Use Approval-Gated Editing"
        description="The Edit button stays disabled until a Retailer or authorized Bunk Manager approves your request (backend returns canEdit: true). Once you apply the revision, the reading immediately re-locks."
      />

      <Card title="My Submitted Meter Readings">
        {readings.length === 0 ? (
          <Empty description="No meter readings submitted yet" />
        ) : (
          <Table
            rowKey="id"
            dataSource={readings}
            scroll={{ x: 960 }}
            pagination={{ pageSize: 8 }}
            columns={[
              {
                title: 'Nozzle & Tank',
                key: 'nozzle',
                render: (_, r) => (
                  <div>
                    <Text strong>{r.dispensingPointName}</Text>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {r.tankName} • {mapFuelTypeLabel(r.fuelType)}
                    </div>
                  </div>
                ),
              },
              {
                title: 'Opening (L)',
                dataIndex: 'openingTotalizerLiters',
                render: (v) => (v != null ? `${Number(v).toLocaleString()} L` : '—'),
              },
              {
                title: 'Closing (L)',
                dataIndex: 'closingTotalizerLiters',
                render: (v) => (v != null ? `${Number(v).toLocaleString()} L` : 'Pending'),
              },
              {
                title: 'Consumed (L)',
                dataIndex: 'consumedLiters',
                render: (v) => (v != null ? <Text strong>{Number(v).toLocaleString()} L</Text> : '—'),
              },
              {
                title: 'Status & Revision History',
                key: 'status',
                render: (_, r) => (
                  <Space direction="vertical" size={2}>
                    <Tag color={r.flaggedInconsistent ? 'red' : 'green'}>{r.status}</Tag>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      Revisions applied: {r.revisionNumber || 0}
                      {r.canEdit && r.editExpiresAt
                        ? ` • Window expires ${dayjs(r.editExpiresAt).format('HH:mm:ss')}`
                        : ''}
                    </Text>
                  </Space>
                ),
              },
              {
                title: 'Actions',
                key: 'actions',
                render: (_, r) => (
                  <Space size="small">
                    <Button
                      size="small"
                      onClick={() => {
                        setRequestTarget(r);
                        setEvidenceUrl(undefined);
                        reqForm.resetFields();
                        reqForm.setFieldsValue({
                          proposedOpeningLiters: r.openingTotalizerLiters,
                          proposedClosingLiters: r.closingTotalizerLiters,
                        });
                      }}
                    >
                      Request Edit
                    </Button>
                    <Button
                      size="small"
                      type="primary"
                      disabled={!r.canEdit}
                      icon={<HugeIcon icon={r.canEdit ? Edit02Icon : AiLockIcon} size={14} />}
                      onClick={() => {
                        setEditTarget(r);
                        setEvidenceUrl(undefined);
                        editForm.setFieldsValue({
                          correctedOpeningLiters: r.openingTotalizerLiters,
                          correctedClosingLiters: r.closingTotalizerLiters,
                        });
                      }}
                    >
                      {r.canEdit ? 'Edit Reading' : 'Edit Locked'}
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Card title="Edit Request History (Original vs Corrected)">
        {corrections.length === 0 ? (
          <Empty description="No edit requests submitted yet" />
        ) : (
          <Table
            rowKey="id"
            dataSource={corrections}
            scroll={{ x: 960 }}
            pagination={{ pageSize: 8 }}
            columns={[
              {
                title: 'Requested At',
                dataIndex: 'createdAt',
                render: (d: string) => dayjs(d).format('DD MMM YYYY HH:mm'),
              },
              {
                title: 'Nozzle & Original Values',
                key: 'orig',
                render: (_, c) => {
                  const linked = readingById.get(c.meterReadingId);
                  return (
                    <div style={{ fontSize: 12 }}>
                      <Text strong>{linked?.dispensingPointName || 'Nozzle'}</Text>
                      <div>
                        Original Open: {c.originalOpeningLiters ?? '—'} L • Close: {c.originalClosingLiters ?? '—'} L
                      </div>
                    </div>
                  );
                },
              },
              {
                title: 'Proposed / Current Corrected',
                key: 'prop',
                render: (_, c) => {
                  const linked = readingById.get(c.meterReadingId);
                  return (
                    <div style={{ fontSize: 12 }}>
                      <div>
                        Proposed: Open {c.proposedOpeningLiters ?? '—'} L • Close {c.proposedClosingLiters ?? '—'} L
                      </div>
                      {linked && (linked.revisionNumber || 0) > 0 && (
                        <Text strong style={{ color: '#16a34a' }}>
                          Active Revision #{linked.revisionNumber}: Open {linked.openingTotalizerLiters} L / Close{' '}
                          {linked.closingTotalizerLiters ?? '—'} L
                        </Text>
                      )}
                    </div>
                  );
                },
              },
              {
                title: 'Evidence',
                key: 'evidence',
                render: (_, c) => <AuthenticatedImage src={c.evidenceImageUrl} width={48} height={38} />,
              },
              {
                title: 'Reason & Reviewer Notes',
                key: 'reason',
                render: (_, c) => (
                  <div style={{ fontSize: 12 }}>
                    <div>{c.reason}</div>
                    {c.reviewNotes && (
                      <Text type="secondary">
                        Review ({c.approverName}): {c.reviewNotes}
                      </Text>
                    )}
                  </div>
                ),
              },
              {
                title: 'Status',
                key: 'status',
                render: (_, c) => {
                  const st = getCorrectionDisplayStatus(c);
                  return <Tag color={st.color}>{st.label}</Tag>;
                },
              },
            ]}
          />
        )}
      </Card>

      {/* Request Edit Modal */}
      <Modal
        open={Boolean(requestTarget)}
        title={`Request Edit — ${requestTarget?.dispensingPointName || ''}`}
        onCancel={() => setRequestTarget(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={reqForm} layout="vertical" onFinish={handleRequestEdit}>
          <Form.Item name="proposedOpeningLiters" label="Proposed Corrected Opening Reading (L)">
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          {requestTarget?.closingTotalizerLiters != null && (
            <Form.Item name="proposedClosingLiters" label="Proposed Corrected Closing Reading (L)">
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item name="reason" label="Reason for Correction" rules={[{ required: true }]}>
            <Input.TextArea rows={3} placeholder="Explain why this submitted reading requires adjustment..." />
          </Form.Item>
          <Form.Item label="Supporting Meter Photo (Optional)">
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={(f) => {
                void handleUploadEvidence(f);
                return false;
              }}
            >
              <Button icon={<HugeIcon icon={Upload01Icon} size={15} />}>Upload Evidence Photo</Button>
            </Upload>
            {evidenceUrl && (
              <Tag color="green" style={{ marginLeft: 8 }} icon={<HugeIcon icon={CheckmarkCircle02Icon} size={13} />}>
                Uploaded
              </Tag>
            )}
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setRequestTarget(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Submit Request
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Apply Approved Edit Modal */}
      <Modal
        open={Boolean(editTarget)}
        title={`Submit Approved Reading Correction — ${editTarget?.dispensingPointName || ''}`}
        onCancel={() => setEditTarget(null)}
        footer={null}
        destroyOnClose
      >
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: 14 }}
          message="Single-Use Edit Window Active"
          description={
            editTarget?.editExpiresAt
              ? `Submit your corrected values before ${dayjs(editTarget.editExpiresAt).format('DD MMM HH:mm:ss')}.`
              : 'Editing will automatically re-lock after submission.'
          }
        />
        <Form form={editForm} layout="vertical" onFinish={handleApplyEdit}>
          <Form.Item name="correctedOpeningLiters" label="Corrected Opening Totalizer (L)" rules={[{ required: true }]}>
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          {editTarget?.closingTotalizerLiters != null && (
            <Form.Item name="correctedClosingLiters" label="Corrected Closing Totalizer (L)" rules={[{ required: true }]}>
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Apply Approved Correction
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

