// src/pages/staff/StaffShiftHandoverPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AutoComplete,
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
  Tag,
  Tabs,
  Typography,
} from 'antd';
import {
  AddCircleIcon,
  Alert02Icon,
  ArrowLeftRightIcon,
  Camera01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Edit02Icon,
  Moon02Icon,
  RefreshIcon,
} from '../../components/common/hugeIcons';
import { staffService } from '../../services/staffService';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { AuthenticatedImage } from '../../components/common/AuthenticatedImage';
import { OcrCameraCaptureModal, type OcrCaptureOutput } from '../../components/common/OcrCameraCaptureModal';
import type {
  BackendHandoverStatus,
  DispensingPointResponse,
  ShiftAssignmentResponse,
  ShiftHandoverResponse,
  StaffProfileResponse,
} from '../../types/api';

const { Title, Text } = Typography;

const STATUS_COLORS: Record<BackendHandoverStatus, string> = {
  PENDING: 'processing',
  COMPLETED: 'success',
  DISCREPANCY: 'error',
  RESOLVED: 'purple',
};

export const StaffShiftHandoverPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState<StaffProfileResponse | null>(null);
  const [myShifts, setMyShifts] = useState<ShiftAssignmentResponse[]>([]);
  const [myHandovers, setMyHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [stationHandovers, setStationHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

  const [initiateOpen, setInitiateOpen] = useState(false);
  const [initiateForm] = Form.useForm();

  const [ocrTarget, setOcrTarget] = useState<{
    party: 'OUTGOING' | 'INCOMING';
    handover: ShiftHandoverResponse;
  } | null>(null);

  const [correctionTarget, setCorrectionTarget] = useState<{
    readingId: string;
    label: string;
    isOpening: boolean;
    currentValue?: number;
  } | null>(null);
  const [correctionForm] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, shifts, handovers] = await Promise.all([
        staffService.getMyProfile(),
        staffService.getMyShifts(),
        staffService.getMyHandovers(),
      ]);
      setProfile(prof);
      setMyShifts(shifts);
      setMyHandovers(handovers);

      if (prof.stationId) {
        const [points, stHandovers] = await Promise.all([
          retailerService.getDispensingPoints(prof.stationId),
          retailerService.getStationHandovers(prof.stationId),
        ]);
        setNozzles(points.filter((n) => n.isActive ?? n.active ?? true));
        setStationHandovers(stHandovers);
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load shift handovers'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const outgoingHandovers = useMemo(
    () => myHandovers.filter((h) => h.outgoingStaffUserId === profile?.userId),
    [myHandovers, profile?.userId]
  );

  const incomingHandovers = useMemo(
    () => myHandovers.filter((h) => h.incomingStaffUserId === profile?.userId),
    [myHandovers, profile?.userId]
  );

  // Known candidate shift assignments collected from visible station handovers & own shifts
  const knownShiftOptions = useMemo(() => {
    const map = new Map<string, string>();
    myShifts.forEach((s) => map.set(s.id, `${s.shiftName} (${s.shiftDate}) — ${s.staffName}`));
    stationHandovers.forEach((h) => {
      map.set(
        h.outgoingShiftAssignmentId,
        `${h.outgoingShiftName} (${h.outgoingBusinessDate}) — ${h.outgoingStaffName}`
      );
      map.set(
        h.incomingShiftAssignmentId,
        `${h.incomingShiftName} (${h.incomingBusinessDate}) — ${h.incomingStaffName}`
      );
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [myShifts, stationHandovers]);

  const completedCount = useMemo(
    () => myHandovers.filter((h) => h.status === 'COMPLETED' || h.status === 'RESOLVED').length,
    [myHandovers]
  );
  const progressPct = myHandovers.length > 0 ? Math.round((completedCount / myHandovers.length) * 100) : 0;

  const handleInitiateHandover = async (values: {
    outgoingShiftAssignmentId: string;
    incomingShiftAssignmentId: string;
    dispensingPointId: string;
    notes?: string;
  }) => {
    setSubmitting(true);
    try {
      await staffService.initiateHandover(values);
      showToast.success('Shift handover initiated for nozzle');
      setInitiateOpen(false);
      initiateForm.resetFields();
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to initiate shift handover'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOcrSubmit = async (output: OcrCaptureOutput) => {
    if (!ocrTarget) return;
    const { party, handover } = ocrTarget;
    try {
      if (party === 'OUTGOING') {
        const res = await staffService.submitOutgoingReading(
          {
            ocrDetectedValue: output.ocrDetectedValue,
            closingTotalizerLiters: output.ocrDetectedValue,
            imageUrl: output.imageUrl,
            confirm: true,
          },
          handover.id
        );
        showToast.success(`Outgoing closing reading (${output.ocrDetectedValue} L) submitted & confirmed. Status: ${res.status}`);
      } else {
        const res = await staffService.submitIncomingReading(
          {
            ocrDetectedValue: output.ocrDetectedValue,
            openingTotalizerLiters: output.ocrDetectedValue,
            imageUrl: output.imageUrl,
            confirm: true,
          },
          handover.id
        );
        if (res.status === 'DISCREPANCY') {
          showToast.warning(
            'Handover Mismatch Detected',
            res.discrepancyReason || `Discrepancy of ${res.discrepancyLiters} L detected. Raise a reading correction request.`
          );
        } else {
          showToast.success(`Incoming opening reading (${output.ocrDetectedValue} L) submitted. Handover status: ${res.status}`);
        }
      }
      setOcrTarget(null);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit handover OCR reading'));
    }
  };

  const handleConfirmParty = async (handoverId: string, party: 'OUTGOING' | 'INCOMING') => {
    setSubmitting(true);
    try {
      const updated = await staffService.confirmHandover(handoverId, { party });
      showToast.success(`Confirmed ${party.toLowerCase()} side (${updated.status})`);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to confirm handover'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCorrection = async (values: { proposedValue: number; reason: string }) => {
    if (!correctionTarget) return;
    setSubmitting(true);
    try {
      await staffService.requestCorrection(correctionTarget.readingId, {
        ...(correctionTarget.isOpening
          ? { proposedOpeningLiters: values.proposedValue }
          : { proposedClosingLiters: values.proposedValue }),
        reason: values.reason,
      });
      showToast.success('Correction request submitted to Retailer / Bunk Manager for review');
      setCorrectionTarget(null);
      correctionForm.resetFields();
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit reading correction request'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderHandoverCard = (h: ShiftHandoverResponse, perspective: 'OUTGOING' | 'INCOMING') => {
    const bothSubmitted = h.outgoingClosingLiters != null && h.incomingOpeningLiters != null;
    const isDiscrepancy = h.status === 'DISCREPANCY';
    const isCompleted = h.status === 'COMPLETED' || h.status === 'RESOLVED';

    return (
      <Card
        key={`${perspective}-${h.id}`}
        size="small"
        style={{
          borderLeft: `4px solid ${
            isDiscrepancy ? '#dc2626' : isCompleted ? '#16a34a' : 'var(--primary-color)'
          }`,
        }}
        title={
          <Space wrap>
            <Tag color="blue">{h.dispensingPointCode}</Tag>
            <Text strong>{h.dispensingPointName}</Text>
            <Tag>{mapFuelTypeLabel(h.fuelType)}</Tag>
            {h.overnightHandover && (
              <Tag color="purple" icon={<HugeIcon icon={Moon02Icon} size={12} />}>
                Overnight Handover
              </Tag>
            )}
            <Tag color={STATUS_COLORS[h.status]}>{h.status}</Tag>
          </Space>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {h.outgoingShiftName} ({h.outgoingBusinessDate} • Outgoing: {h.outgoingStaffName}) →{' '}
            {h.incomingShiftName} ({h.incomingBusinessDate} • Incoming: {h.incomingStaffName})
          </Text>

          {isDiscrepancy && (
            <Alert
              type="error"
              showIcon
              icon={<HugeIcon icon={Alert02Icon} size={18} color="#dc2626" />}
              message={`Meter Reading Mismatch (${h.discrepancyLiters} L)`}
              description={h.discrepancyReason}
            />
          )}

          <Row gutter={[12, 12]}>
            <Col xs={24} md={12}>
              <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                <Text strong>Outgoing Closing Reading</Text>
                <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <AuthenticatedImage src={h.outgoingImageUrl} width={64} height={50} />
                  <div>
                    <div>
                      Reading:{' '}
                      <Text strong>
                        {bothSubmitted || perspective === 'OUTGOING'
                          ? h.outgoingClosingLiters != null
                            ? `${h.outgoingClosingLiters.toLocaleString()} L`
                            : 'Pending OCR Capture'
                          : h.outgoingClosingLiters != null
                            ? 'Submitted (hidden until your independent OCR capture)'
                            : 'Pending Outgoing Capture'}
                      </Text>
                    </div>
                    <Tag color={h.outgoingConfirmed ? 'green' : 'default'} style={{ marginTop: 4 }}>
                      {h.outgoingConfirmed ? 'Outgoing Confirmed' : 'Awaiting Confirmation'}
                    </Tag>
                  </div>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={12}>
              <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                <Text strong>Incoming Opening Reading (Independent)</Text>
                <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <AuthenticatedImage src={h.incomingImageUrl} width={64} height={50} />
                  <div>
                    <div>
                      Reading:{' '}
                      <Text strong>
                        {h.incomingOpeningLiters != null
                          ? `${h.incomingOpeningLiters.toLocaleString()} L`
                          : 'Pending Independent OCR'}
                      </Text>
                    </div>
                    <Tag color={h.incomingConfirmed ? 'green' : 'default'} style={{ marginTop: 4 }}>
                      {h.incomingConfirmed ? 'Incoming Confirmed' : 'Awaiting Confirmation'}
                    </Tag>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>

          {bothSubmitted && h.discrepancyLiters === 0 && (
            <Alert
              type="success"
              showIcon
              icon={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
              message="Readings Match (0 L discrepancy)"
              description={
                isCompleted
                  ? 'Handover completed and verified by both staff members.'
                  : 'Both readings match. Waiting for dual confirmation to complete handover.'
              }
            />
          )}

          <Space wrap>
            {perspective === 'OUTGOING' && h.outgoingClosingLiters == null && h.status !== 'COMPLETED' && (
              <Button
                type="primary"
                icon={<HugeIcon icon={Camera01Icon} size={15} />}
                onClick={() => setOcrTarget({ party: 'OUTGOING', handover: h })}
              >
                Capture Closing OCR & Submit
              </Button>
            )}
            {perspective === 'OUTGOING' &&
              h.outgoingClosingLiters != null &&
              !h.outgoingConfirmed &&
              h.status === 'PENDING' && (
                <Button
                  type="primary"
                  loading={submitting}
                  onClick={() => void handleConfirmParty(h.id, 'OUTGOING')}
                >
                  Confirm Handover (Outgoing)
                </Button>
              )}

            {perspective === 'INCOMING' && h.incomingOpeningLiters == null && h.status !== 'COMPLETED' && (
              <Button
                type="primary"
                icon={<HugeIcon icon={Camera01Icon} size={15} />}
                onClick={() => setOcrTarget({ party: 'INCOMING', handover: h })}
              >
                Independently Capture Opening OCR & Confirm
              </Button>
            )}
            {perspective === 'INCOMING' &&
              h.incomingOpeningLiters != null &&
              !h.incomingConfirmed &&
              h.status === 'PENDING' && (
                <Button
                  type="primary"
                  loading={submitting}
                  onClick={() => void handleConfirmParty(h.id, 'INCOMING')}
                >
                  Confirm Handover (Incoming)
                </Button>
              )}

            {isDiscrepancy && perspective === 'OUTGOING' && h.outgoingReadingId && (
              <Button
                danger
                icon={<HugeIcon icon={Edit02Icon} size={15} />}
                onClick={() =>
                  setCorrectionTarget({
                    readingId: h.outgoingReadingId!,
                    label: `${h.dispensingPointCode} Outgoing Closing Reading`,
                    isOpening: false,
                    currentValue: h.outgoingClosingLiters,
                  })
                }
              >
                Raise Correction Request (Closing)
              </Button>
            )}
            {isDiscrepancy && perspective === 'INCOMING' && h.incomingReadingId && (
              <Button
                danger
                icon={<HugeIcon icon={Edit02Icon} size={15} />}
                onClick={() =>
                  setCorrectionTarget({
                    readingId: h.incomingReadingId!,
                    label: `${h.dispensingPointCode} Incoming Opening Reading`,
                    isOpening: true,
                    currentValue: h.incomingOpeningLiters,
                  })
                }
              >
                Raise Correction Request (Opening)
              </Button>
            )}
          </Space>
        </div>
      </Card>
    );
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
            <HugeIcon icon={ArrowLeftRightIcon} size={24} color="var(--primary-color)" />
            Shift Handover Workflow
          </Title>
          <Text type="secondary">
            Dual-verified nozzle handovers with independent OCR capture by outgoing and incoming staff
          </Text>
        </div>

        <Space wrap>
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadData()}>
            Refresh
          </Button>
          <Button
            type="primary"
            icon={<HugeIcon icon={AddCircleIcon} size={16} />}
            onClick={() => {
              initiateForm.resetFields();
              if (myShifts[0]) initiateForm.setFieldsValue({ outgoingShiftAssignmentId: myShifts[0].id });
              setInitiateOpen(true);
            }}
            disabled={myShifts.length === 0}
          >
            Initiate Handover
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Nozzle Handover Progress" value={`${completedCount} / ${myHandovers.length}`} />
            <Progress percent={progressPct} size="small" style={{ marginTop: 4 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Pending"
              value={myHandovers.filter((h) => h.status === 'PENDING').length}
              prefix={<HugeIcon icon={Clock01Icon} size={18} color="#2563eb" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Completed / Resolved"
              value={completedCount}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Discrepancies"
              value={myHandovers.filter((h) => h.status === 'DISCREPANCY').length}
              valueStyle={{ color: '#dc2626' }}
              prefix={<HugeIcon icon={Alert02Icon} size={18} color="#dc2626" />}
            />
          </Card>
        </Col>
      </Row>

      <Tabs
        defaultActiveKey="incoming"
        items={[
          {
            key: 'incoming',
            label: `Incoming Staff Handovers (${incomingHandovers.length})`,
            children:
              incomingHandovers.length === 0 ? (
                <Empty description="No pending or past incoming shift handovers assigned to you" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {incomingHandovers.map((h) => renderHandoverCard(h, 'INCOMING'))}
                </div>
              ),
          },
          {
            key: 'outgoing',
            label: `Outgoing Staff Handovers (${outgoingHandovers.length})`,
            children:
              outgoingHandovers.length === 0 ? (
                <Empty description="No outgoing shift handovers initiated for you yet" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {outgoingHandovers.map((h) => renderHandoverCard(h, 'OUTGOING'))}
                </div>
              ),
          },
        ]}
      />

      {/* Initiate Handover Modal */}
      <Modal
        open={initiateOpen}
        title="Initiate Nozzle Shift Handover"
        onCancel={() => setInitiateOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Next Shift Assignment ID"
          description="Select or paste the Incoming Shift Assignment ID created by your Station Retailer for the next shift."
        />
        <Form form={initiateForm} layout="vertical" onFinish={handleInitiateHandover}>
          <Form.Item name="outgoingShiftAssignmentId" label="Your Outgoing Shift" rules={[{ required: true }]}>
            <Select
              options={myShifts.map((s) => ({
                value: s.id,
                label: `${s.shiftName} (${s.shiftDate}) • ${s.dispensingPointName || 'Station'}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="incomingShiftAssignmentId"
            label="Incoming Shift Assignment ID"
            rules={[{ required: true, message: 'Enter or select incoming shift assignment ID' }]}
          >
            <AutoComplete
              allowClear
              placeholder="Select known shift or paste incoming Shift Assignment UUID"
              options={knownShiftOptions.filter((o) => o.value !== initiateForm.getFieldValue('outgoingShiftAssignmentId'))}
              filterOption={(inputValue, option) =>
                (option?.label ?? '').toString().toLowerCase().includes(inputValue.toLowerCase()) ||
                (option?.value ?? '').toString().toLowerCase().includes(inputValue.toLowerCase())
              }
            />
          </Form.Item>
          <Form.Item name="dispensingPointId" label="Nozzle" rules={[{ required: true }]}>
            <Select options={nozzles.map((n) => ({ value: n.id, label: `${n.pointCode} — ${n.name}` }))} />
          </Form.Item>
          <Form.Item name="notes" label="Handover Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setInitiateOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Initiate Handover
            </Button>
          </div>
        </Form>
      </Modal>

      {/* OCR Modal */}
      <OcrCameraCaptureModal
        open={Boolean(ocrTarget)}
        title={
          ocrTarget
            ? `${ocrTarget.party === 'OUTGOING' ? 'Outgoing Closing' : 'Incoming Opening'} Handover OCR — ${ocrTarget.handover.dispensingPointCode}`
            : 'Handover OCR'
        }
        subtitle={
          ocrTarget
            ? `${ocrTarget.handover.dispensingPointName} • ${
                ocrTarget.party === 'OUTGOING'
                  ? 'Capture closing totalizer before handing over'
                  : 'Independently capture opening totalizer from the meter'
              }`
            : undefined
        }
        category="handover-meter"
        submitLabel={
          ocrTarget?.party === 'OUTGOING'
            ? 'Submit Closing Reading & Confirm'
            : 'Submit Independent Opening OCR & Confirm'
        }
        onCancel={() => setOcrTarget(null)}
        onConfirm={handleOcrSubmit}
      />

      {/* Discrepancy Correction Request Modal */}
      <Modal
        open={Boolean(correctionTarget)}
        title={`Raise Reading Correction Request — ${correctionTarget?.label || ''}`}
        onCancel={() => setCorrectionTarget(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={correctionForm} layout="vertical" onFinish={handleSubmitCorrection}>
          <Form.Item label="Current Submitted Value">
            <Input
              disabled
              value={
                correctionTarget?.currentValue != null
                  ? `${correctionTarget.currentValue.toLocaleString()} L`
                  : 'N/A'
              }
            />
          </Form.Item>
          <Form.Item
            name="proposedValue"
            label="Proposed Corrected Reading (L)"
            rules={[{ required: true, message: 'Enter proposed corrected reading' }]}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Discrepancy Explanation / Reason"
            rules={[{ required: true, message: 'Please enter a reason' }]}
          >
            <Input.TextArea rows={3} placeholder="Explain meter mismatch or OCR misread..." />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setCorrectionTarget(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Submit for Approval
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
