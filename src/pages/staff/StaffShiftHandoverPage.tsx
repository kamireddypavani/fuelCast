// src/pages/staff/StaffShiftHandoverPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AutoComplete,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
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
  Tabs,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  Moon,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { staffService } from '../../services/staffService';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { AuthenticatedImage } from '../../components/common/AuthenticatedImage';
import { OcrCameraCaptureModal, type OcrCaptureOutput } from '../../components/common/OcrCameraCaptureModal';
import {
  calculateFuelSold,
  formatCurrencyInr,
  getOperationalStatusTagColor,
  mapHandoverOperationalStatus,
} from '../../utils/shiftCalculations';
import type {
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftHandoverResponse,
  StaffProfileResponse,
} from '../../types/api';
import type { HandoverExtendedRecord, ShiftOperationalStatus, ShiftPaymentCollection } from '../../types/shift';

const { Title, Text } = Typography;

export const StaffShiftHandoverPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState<StaffProfileResponse | null>(null);
  const [myShifts, setMyShifts] = useState<ShiftAssignmentResponse[]>([]);
  const [myHandovers, setMyHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [stationHandovers, setStationHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [stationReadings, setStationReadings] = useState<MeterReadingResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);
  const [payments, setPayments] = useState<ShiftPaymentCollection[]>([]);
  const [handoverMeta, setHandoverMeta] = useState<Record<string, HandoverExtendedRecord>>({});

  // History filters
  const [histDate, setHistDate] = useState<dayjs.Dayjs | null>(null);
  const [histShift, setHistShift] = useState<string>('ALL');
  const [histOutgoing, setHistOutgoing] = useState<string>('');
  const [histIncoming, setHistIncoming] = useState<string>('');
  const [histStatus, setHistStatus] = useState<ShiftOperationalStatus | 'ALL'>('ALL');

  const [initiateOpen, setInitiateOpen] = useState(false);
  const [initiateForm] = Form.useForm();

  const [outgoingSubmitTarget, setOutgoingSubmitTarget] = useState<ShiftHandoverResponse | null>(null);
  const [outgoingForm] = Form.useForm();

  const [ocrTarget, setOcrTarget] = useState<{
    party: 'OUTGOING' | 'INCOMING';
    handover: ShiftHandoverResponse;
    remarks?: string;
    prefillValue?: number;
  } | null>(null);

  const [discrepancyTarget, setDiscrepancyTarget] = useState<ShiftHandoverResponse | null>(null);
  const [discrepancyForm] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, shifts, handovers, myReads] = await Promise.all([
        staffService.getMyProfile(),
        staffService.getMyShifts(),
        staffService.getMyHandovers(),
        staffService.getMyReadings(),
      ]);
      setProfile(prof);
      setMyShifts(shifts);
      setMyHandovers(handovers);

      if (prof.stationId) {
        const [points, stHandovers, stReadings] = await Promise.all([
          retailerService.getDispensingPoints(prof.stationId),
          retailerService.getStationHandovers(prof.stationId).catch(() => [] as ShiftHandoverResponse[]),
          retailerService.getStationReadings(prof.stationId).catch(() => myReads),
        ]);
        setNozzles(points.filter((n) => n.isActive ?? n.active ?? true));
        setStationHandovers(stHandovers);
        setStationReadings(stReadings);
        setPayments(shiftOperationsService.getPaymentCollections(prof.stationId));
        setHandoverMeta(shiftOperationsService.getHandoverDetailsMap(prof.stationId));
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

  const readingById = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    stationReadings.forEach((r) => map.set(r.id, r));
    return map;
  }, [stationReadings]);

  const readingByAssignmentNozzle = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    stationReadings.forEach((r) => {
      if (r.shiftAssignmentId && r.dispensingPointId) {
        map.set(`${r.shiftAssignmentId}::${r.dispensingPointId}`, r);
      }
    });
    return map;
  }, [stationReadings]);

  const paymentByShift = useMemo(() => {
    const map = new Map<string, ShiftPaymentCollection>();
    payments.forEach((p) => map.set(p.shiftAssignmentId, p));
    return map;
  }, [payments]);

  const shiftMap = useMemo(() => {
    const map = new Map<string, ShiftAssignmentResponse>();
    myShifts.forEach((s) => map.set(s.id, s));
    return map;
  }, [myShifts]);

  const outgoingHandovers = useMemo(
    () => myHandovers.filter((h) => h.outgoingStaffUserId === profile?.userId),
    [myHandovers, profile?.userId]
  );

  const incomingHandovers = useMemo(
    () => myHandovers.filter((h) => h.incomingStaffUserId === profile?.userId),
    [myHandovers, profile?.userId]
  );

  const knownShiftOptions = useMemo(() => {
    const map = new Map<string, string>();
    myShifts.forEach((s) => map.set(s.id, `${s.shiftName} (${s.shiftDate}) — ${s.staffName}`));
    stationHandovers.forEach((h) => {
      map.set(h.outgoingShiftAssignmentId, `${h.outgoingShiftName} (${h.outgoingBusinessDate}) — ${h.outgoingStaffName}`);
      map.set(h.incomingShiftAssignmentId, `${h.incomingShiftName} (${h.incomingBusinessDate}) — ${h.incomingStaffName}`);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [myShifts, stationHandovers]);

  const uniqueShiftNames = useMemo(() => {
    const names = new Set<string>();
    myHandovers.forEach((h) => {
      names.add(h.outgoingShiftName);
      names.add(h.incomingShiftName);
    });
    return Array.from(names);
  }, [myHandovers]);

  const filteredHistory = useMemo(() => {
    return myHandovers.filter((h) => {
      const opStatus = mapHandoverOperationalStatus(h.status);
      if (histDate) {
        const dStr = histDate.format('YYYY-MM-DD');
        if (h.outgoingBusinessDate !== dStr && h.incomingBusinessDate !== dStr) return false;
      }
      if (histShift !== 'ALL' && h.outgoingShiftName !== histShift && h.incomingShiftName !== histShift) {
        return false;
      }
      if (histOutgoing.trim() && !h.outgoingStaffName.toLowerCase().includes(histOutgoing.trim().toLowerCase())) {
        return false;
      }
      if (histIncoming.trim() && !h.incomingStaffName.toLowerCase().includes(histIncoming.trim().toLowerCase())) {
        return false;
      }
      if (histStatus !== 'ALL' && opStatus !== histStatus) {
        return false;
      }
      return true;
    });
  }, [myHandovers, histDate, histShift, histOutgoing, histIncoming, histStatus]);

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
      const created = await staffService.initiateHandover(values);
      const pay = paymentByShift.get(values.outgoingShiftAssignmentId);
      const read = readingByAssignmentNozzle.get(`${values.outgoingShiftAssignmentId}::${values.dispensingPointId}`);
      shiftOperationsService.saveHandoverDetails(created.id, {
        stationId: created.stationId,
        outgoingOpeningTotalLiters: read?.openingTotalizerLiters,
        outgoingClosingTotalLiters: read?.closingTotalizerLiters,
        totalFuelSoldLiters: read?.consumedLiters,
        cashAmount: pay?.cashAmount,
        upiAmount: pay?.upiAmount,
        cardAmount: pay?.cardAmount,
        totalCollected: pay?.totalCollected,
        expectedSalesAmount: pay?.expectedSalesAmount,
        paymentDiscrepancy: pay?.paymentDifference,
        outgoingRemarks: values.notes,
      });
      showToast.success('Shift handover initiated');
      setInitiateOpen(false);
      initiateForm.resetFields();
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to initiate shift handover'));
    } finally {
      setSubmitting(false);
    }
  };

  const openOutgoingDetailsModal = (h: ShiftHandoverResponse) => {
    const read =
      (h.outgoingReadingId ? readingById.get(h.outgoingReadingId) : undefined) ||
      readingByAssignmentNozzle.get(`${h.outgoingShiftAssignmentId}::${h.dispensingPointId}`);
    const pay = paymentByShift.get(h.outgoingShiftAssignmentId);
    const meta = handoverMeta[h.id];

    const opening = meta?.outgoingOpeningTotalLiters ?? read?.openingTotalizerLiters ?? 0;
    const closing = meta?.outgoingClosingTotalLiters ?? h.outgoingClosingLiters ?? read?.closingTotalizerLiters ?? opening;
    const fuelSold = meta?.totalFuelSoldLiters ?? read?.consumedLiters ?? Math.max(0, calculateFuelSold(opening, closing));

    outgoingForm.setFieldsValue({
      openingReading: opening,
      closingReading: closing,
      totalFuelSold: fuelSold,
      cashAmount: meta?.cashAmount ?? pay?.cashAmount ?? 0,
      upiAmount: meta?.upiAmount ?? pay?.upiAmount ?? 0,
      cardAmount: meta?.cardAmount ?? pay?.cardAmount ?? 0,
      expectedSalesAmount: meta?.expectedSalesAmount ?? pay?.expectedSalesAmount ?? 0,
      remarks: meta?.outgoingRemarks ?? pay?.remarks ?? h.notes ?? '',
    });
    setOutgoingSubmitTarget(h);
  };

  const handleSaveOutgoingHandoverDetails = async (values: {
    openingReading: number;
    closingReading: number;
    totalFuelSold: number;
    cashAmount: number;
    upiAmount: number;
    cardAmount: number;
    expectedSalesAmount: number;
    remarks?: string;
  }) => {
    if (!outgoingSubmitTarget) return;
    const totalCollected = (values.cashAmount || 0) + (values.upiAmount || 0) + (values.cardAmount || 0);
    const paymentDiscrepancy = Math.round((totalCollected - (values.expectedSalesAmount || 0)) * 100) / 100;

    shiftOperationsService.saveHandoverDetails(outgoingSubmitTarget.id, {
      stationId: outgoingSubmitTarget.stationId,
      outgoingOpeningTotalLiters: values.openingReading,
      outgoingClosingTotalLiters: values.closingReading,
      totalFuelSoldLiters: values.totalFuelSold,
      cashAmount: values.cashAmount,
      upiAmount: values.upiAmount,
      cardAmount: values.cardAmount,
      totalCollected,
      expectedSalesAmount: values.expectedSalesAmount,
      paymentDiscrepancy,
      outgoingRemarks: values.remarks,
    });

    const target = outgoingSubmitTarget;
    setOutgoingSubmitTarget(null);

    if (target.outgoingClosingLiters == null) {
      setOcrTarget({
        party: 'OUTGOING',
        handover: target,
        remarks: values.remarks,
        prefillValue: values.closingReading,
      });
    } else {
      showToast.success('Handover summary and remarks saved');
      await loadData();
    }
  };

  const handleOcrSubmit = async (output: OcrCaptureOutput) => {
    if (!ocrTarget) return;
    const { party, handover, remarks } = ocrTarget;
    try {
      if (party === 'OUTGOING') {
        const res = await staffService.submitOutgoingReading(
          {
            ocrDetectedValue: output.ocrDetectedValue,
            closingTotalizerLiters: output.verifiedValue,
            imageUrl: output.imageUrl,
            confirm: true,
            notes: remarks,
          },
          handover.id
        );
        showToast.success(`Outgoing closing reading (${output.verifiedValue.toLocaleString()} L) submitted. Status: ${res.status}`);
      } else {
        const res = await staffService.submitIncomingReading(
          {
            ocrDetectedValue: output.ocrDetectedValue,
            openingTotalizerLiters: output.verifiedValue,
            imageUrl: output.imageUrl,
            confirm: true,
          },
          handover.id
        );
        shiftOperationsService.saveHandoverDetails(handover.id, {
          stationId: handover.stationId,
          verifiedByIncoming: res.status !== 'DISCREPANCY',
          discrepancyReportedByIncoming: res.status === 'DISCREPANCY',
        });
        if (res.status === 'DISCREPANCY') {
          showToast.warning(
            'Discrepancy Reported',
            res.discrepancyReason || `Mismatch of ${res.discrepancyLiters} L detected.`
          );
        } else {
          showToast.success(`Handover accepted (${output.verifiedValue.toLocaleString()} L). Status: ${res.status}`);
        }
      }
      setOcrTarget(null);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit handover reading'));
    }
  };

  const handleAcceptHandover = async (h: ShiftHandoverResponse) => {
    setSubmitting(true);
    try {
      const updated = await staffService.confirmHandover(h.id, { party: 'INCOMING' });
      shiftOperationsService.saveHandoverDetails(h.id, {
        stationId: h.stationId,
        verifiedByIncoming: true,
      });
      showToast.success(`Handover accepted (${mapHandoverOperationalStatus(updated.status)})`);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to accept handover'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartIncomingShift = async (h: ShiftHandoverResponse) => {
    const incomingShift = shiftMap.get(h.incomingShiftAssignmentId);
    if (incomingShift && incomingShift.status === 'SCHEDULED') {
      setSubmitting(true);
      try {
        await staffService.clockIn(incomingShift.id);
        showToast.success(`Started shift: ${incomingShift.shiftName}`);
      } catch (err) {
        showToast.error(getApiErrorMessage(err, 'Failed to start shift'));
      } finally {
        setSubmitting(false);
      }
    }
    navigate('/staff/readings');
  };

  const handleReportDiscrepancy = async (values: { proposedValue: number; reason: string }) => {
    if (!discrepancyTarget) return;
    setSubmitting(true);
    try {
      const targetReadingId = discrepancyTarget.incomingReadingId || discrepancyTarget.outgoingReadingId;
      if (targetReadingId) {
        await staffService.requestCorrection(targetReadingId, {
          ...(discrepancyTarget.incomingReadingId
            ? { proposedOpeningLiters: values.proposedValue }
            : { proposedClosingLiters: values.proposedValue }),
          reason: values.reason,
        });
      }
      shiftOperationsService.saveHandoverDetails(discrepancyTarget.id, {
        stationId: discrepancyTarget.stationId,
        discrepancyReportedByIncoming: true,
        discrepancyDetails: values.reason,
        incomingRemarks: values.reason,
      });
      showToast.success('Handover discrepancy reported for retailer review');
      setDiscrepancyTarget(null);
      discrepancyForm.resetFields();
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to report handover discrepancy'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderHandoverCard = (h: ShiftHandoverResponse, perspective: 'OUTGOING' | 'INCOMING') => {
    const read =
      (h.outgoingReadingId ? readingById.get(h.outgoingReadingId) : undefined) ||
      readingByAssignmentNozzle.get(`${h.outgoingShiftAssignmentId}::${h.dispensingPointId}`);
    const pay = paymentByShift.get(h.outgoingShiftAssignmentId);
    const meta = handoverMeta[h.id];
    const opStatus = mapHandoverOperationalStatus(h.status);

    const openingVal = meta?.outgoingOpeningTotalLiters ?? read?.openingTotalizerLiters;
    const closingVal = meta?.outgoingClosingTotalLiters ?? h.outgoingClosingLiters ?? read?.closingTotalizerLiters;
    const fuelSold =
      meta?.totalFuelSoldLiters ??
      read?.consumedLiters ??
      (openingVal != null && closingVal != null ? calculateFuelSold(openingVal, closingVal) : undefined);

    const cash = meta?.cashAmount ?? pay?.cashAmount;
    const upi = meta?.upiAmount ?? pay?.upiAmount;
    const card = meta?.cardAmount ?? pay?.cardAmount;
    const totalCollected = meta?.totalCollected ?? pay?.totalCollected;
    const paymentDiff = meta?.paymentDiscrepancy ?? pay?.paymentDifference;
    const remarks = meta?.outgoingRemarks ?? pay?.remarks ?? h.notes;

    const incomingShift = shiftMap.get(h.incomingShiftAssignmentId);
    const isDiscrepancy = opStatus === 'Discrepancy Reported';
    const isCompleted = opStatus === 'Completed';

    return (
      <Card
        key={`${perspective}-${h.id}`}
        size="small"
        style={{
          borderLeft: `4px solid ${isDiscrepancy ? '#dc2626' : isCompleted ? '#16a34a' : 'var(--primary-color)'}`,
        }}
        title={
          <Space wrap>
            <Tag color="blue">{h.dispensingPointCode}</Tag>
            <Text strong>{h.dispensingPointName}</Text>
            <Tag>{mapFuelTypeLabel(h.fuelType)}</Tag>
            {h.overnightHandover && (
              <Tag color="purple" icon={<Moon size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />}>
                Overnight
              </Tag>
            )}
            <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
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
              icon={<AlertTriangle size={17} color="#dc2626" />}
              message={`Discrepancy Reported (${h.discrepancyLiters ?? 0} L)`}
              description={h.discrepancyReason || meta?.discrepancyDetails}
            />
          )}

          <Descriptions bordered column={{ xs: 1, sm: 3 }} size="small">
            <Descriptions.Item label="Opening Reading">
              {openingVal != null ? `${Number(openingVal).toLocaleString()} L` : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Previous / Closing Reading">
              <Text strong>{closingVal != null ? `${Number(closingVal).toLocaleString()} L` : 'Pending'}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Total Fuel Sold">
              <Text strong style={{ color: '#16a34a' }}>
                {fuelSold != null ? `${Number(fuelSold).toLocaleString()} L` : '—'}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="Payment Breakdown">
              {totalCollected != null
                ? `Cash ${formatCurrencyInr(cash || 0)} • UPI ${formatCurrencyInr(upi || 0)} • Card ${formatCurrencyInr(card || 0)}`
                : 'Not submitted'}
            </Descriptions.Item>
            <Descriptions.Item label="Total Collection">
              {totalCollected != null ? <Text strong>{formatCurrencyInr(totalCollected)}</Text> : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Payment Discrepancy">
              {paymentDiff != null ? (
                <Tag color={Math.abs(paymentDiff) < 0.01 ? 'green' : 'red'}>
                  {paymentDiff > 0 ? `+${formatCurrencyInr(paymentDiff)}` : formatCurrencyInr(paymentDiff)}
                </Tag>
              ) : (
                '—'
              )}
            </Descriptions.Item>
            {remarks && (
              <Descriptions.Item label="Handover Remarks" span={3}>
                {remarks}
              </Descriptions.Item>
            )}
          </Descriptions>

          <Row gutter={[12, 12]}>
            <Col xs={24} md={12}>
              <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                <Text strong>Outgoing Closing Reading</Text>
                <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <AuthenticatedImage src={h.outgoingImageUrl} width={60} height={48} />
                  <div>
                    <div>
                      Closing:{' '}
                      <Text strong>
                        {h.outgoingClosingLiters != null ? `${h.outgoingClosingLiters.toLocaleString()} L` : 'Pending Capture'}
                      </Text>
                    </div>
                    <Tag color={h.outgoingConfirmed ? 'green' : 'default'} style={{ marginTop: 4 }}>
                      {h.outgoingConfirmed ? 'Outgoing Confirmed' : 'Awaiting Outgoing'}
                    </Tag>
                  </div>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={12}>
              <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                <Text strong>Incoming Verification Reading</Text>
                <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <AuthenticatedImage src={h.incomingImageUrl} width={60} height={48} />
                  <div>
                    <div>
                      Verified Opening:{' '}
                      <Text strong>
                        {h.incomingOpeningLiters != null ? `${h.incomingOpeningLiters.toLocaleString()} L` : 'Pending Verification'}
                      </Text>
                    </div>
                    <Tag color={h.incomingConfirmed ? 'green' : 'default'} style={{ marginTop: 4 }}>
                      {h.incomingConfirmed ? 'Verified & Accepted' : 'Awaiting Incoming Verification'}
                    </Tag>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>

          <Space wrap>
            {perspective === 'OUTGOING' && h.status !== 'COMPLETED' && (
              <Button
                type="primary"
                icon={<Camera size={14} />}
                onClick={() => openOutgoingDetailsModal(h)}
              >
                {h.outgoingClosingLiters == null ? 'Submit Handover Details & Closing Reading' : 'Update Handover Summary'}
              </Button>
            )}

            {perspective === 'INCOMING' && h.incomingOpeningLiters == null && h.status !== 'COMPLETED' && (
              <Button
                type="primary"
                icon={<Camera size={14} />}
                onClick={() =>
                  setOcrTarget({
                    party: 'INCOMING',
                    handover: h,
                    prefillValue: h.outgoingClosingLiters,
                  })
                }
              >
                Verify Nozzle Reading &amp; Accept
              </Button>
            )}

            {perspective === 'INCOMING' && h.incomingOpeningLiters != null && !h.incomingConfirmed && h.status === 'PENDING' && (
              <Button type="primary" loading={submitting} onClick={() => void handleAcceptHandover(h)}>
                Accept Shift Handover
              </Button>
            )}

            {perspective === 'INCOMING' && (h.incomingConfirmed || isCompleted) && (
              <Button
                type="primary"
                icon={<Play size={14} />}
                loading={submitting}
                onClick={() => void handleStartIncomingShift(h)}
              >
                {incomingShift?.status === 'SCHEDULED' ? 'Start Assigned Shift' : 'Go to Shift Operations'}
              </Button>
            )}

            {perspective === 'INCOMING' && h.status !== 'COMPLETED' && (
              <Button
                danger
                icon={<Edit3 size={14} />}
                onClick={() => {
                  discrepancyForm.setFieldsValue({
                    proposedValue: h.incomingOpeningLiters ?? h.outgoingClosingLiters,
                  });
                  setDiscrepancyTarget(h);
                }}
              >
                Report Discrepancy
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
            <ArrowLeftRight size={22} color="var(--primary-color)" />
            Shift Handover
          </Title>
          <Text type="secondary">
            Submit outgoing shift readings &amp; payment collections, verify incoming readings, and track handover history.
          </Text>
        </div>

        <Space wrap>
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadData()}>
            Refresh
          </Button>
          <Button
            type="primary"
            icon={<Plus size={15} />}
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
            <Statistic title="Completed Handovers" value={`${completedCount} / ${myHandovers.length}`} />
            <Progress percent={progressPct} size="small" style={{ marginTop: 4 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Handover Pending"
              value={myHandovers.filter((h) => h.status === 'PENDING').length}
              prefix={<Clock size={17} color="#d97706" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Completed"
              value={completedCount}
              valueStyle={{ color: '#16a34a' }}
              prefix={<CheckCircle2 size={17} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Discrepancy Reported"
              value={myHandovers.filter((h) => h.status === 'DISCREPANCY').length}
              valueStyle={{ color: '#dc2626' }}
              prefix={<AlertTriangle size={17} color="#dc2626" />}
            />
          </Card>
        </Col>
      </Row>

      <Tabs
        defaultActiveKey="incoming"
        items={[
          {
            key: 'incoming',
            label: `Incoming Handovers (${incomingHandovers.length})`,
            children:
              incomingHandovers.length === 0 ? (
                <Card><Empty description="No incoming shift handovers assigned to you" /></Card>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {incomingHandovers.map((h) => renderHandoverCard(h, 'INCOMING'))}
                </div>
              ),
          },
          {
            key: 'outgoing',
            label: `Outgoing Handovers (${outgoingHandovers.length})`,
            children:
              outgoingHandovers.length === 0 ? (
                <Card><Empty description="No outgoing shift handovers initiated yet" /></Card>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {outgoingHandovers.map((h) => renderHandoverCard(h, 'OUTGOING'))}
                </div>
              ),
          },
          {
            key: 'history',
            label: `Handover History (${filteredHistory.length})`,
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Card size="small">
                  <Space wrap size="middle">
                    <DatePicker placeholder="Date" value={histDate} onChange={setHistDate} allowClear />
                    <Select
                      style={{ width: 160 }}
                      value={histShift}
                      onChange={setHistShift}
                      options={[{ value: 'ALL', label: 'All Shifts' }, ...uniqueShiftNames.map((s) => ({ value: s, label: s }))]}
                    />
                    <Input
                      allowClear
                      placeholder="Outgoing staff..."
                      value={histOutgoing}
                      onChange={(e) => setHistOutgoing(e.target.value)}
                      style={{ width: 170 }}
                    />
                    <Input
                      allowClear
                      placeholder="Incoming staff..."
                      value={histIncoming}
                      onChange={(e) => setHistIncoming(e.target.value)}
                      style={{ width: 170 }}
                    />
                    <Select
                      style={{ width: 185 }}
                      value={histStatus}
                      onChange={setHistStatus}
                      options={[
                        { value: 'ALL', label: 'All Statuses' },
                        { value: 'Handover Pending', label: 'Handover Pending' },
                        { value: 'Completed', label: 'Completed' },
                        { value: 'Discrepancy Reported', label: 'Discrepancy Reported' },
                      ]}
                    />
                  </Space>
                </Card>

                <Card>
                  {filteredHistory.length === 0 ? (
                    <Empty description="No handovers match the selected filters" />
                  ) : (
                    <Table
                      rowKey="id"
                      dataSource={filteredHistory}
                      scroll={{ x: 960 }}
                      pagination={{ pageSize: 10 }}
                      columns={[
                        {
                          title: 'Date & Shift',
                          key: 'shift',
                          render: (_, h) => (
                            <div>
                              <Text strong>{h.outgoingShiftName} → {h.incomingShiftName}</Text>
                              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{h.outgoingBusinessDate}</div>
                            </div>
                          ),
                        },
                        {
                          title: 'Nozzle',
                          key: 'nozzle',
                          render: (_, h) => (
                            <Space size={4}>
                              <Tag color="blue">{h.dispensingPointCode}</Tag>
                              <span>{mapFuelTypeLabel(h.fuelType)}</span>
                            </Space>
                          ),
                        },
                        { title: 'Outgoing Staff', dataIndex: 'outgoingStaffName' },
                        { title: 'Incoming Staff', dataIndex: 'incomingStaffName' },
                        {
                          title: 'Readings (Out / In)',
                          key: 'readings',
                          render: (_, h) => (
                            <span>
                              {h.outgoingClosingLiters ?? '—'} L / {h.incomingOpeningLiters ?? '—'} L
                            </span>
                          ),
                        },
                        {
                          title: 'Collection',
                          key: 'collection',
                          render: (_, h) => {
                            const total = handoverMeta[h.id]?.totalCollected ?? paymentByShift.get(h.outgoingShiftAssignmentId)?.totalCollected;
                            return total != null ? formatCurrencyInr(total) : '—';
                          },
                        },
                        {
                          title: 'Status',
                          key: 'status',
                          render: (_, h) => {
                            const st = mapHandoverOperationalStatus(h.status);
                            return <Tag color={getOperationalStatusTagColor(st)}>{st}</Tag>;
                          },
                        },
                      ]}
                    />
                  )}
                </Card>
              </div>
            ),
          },
        ]}
      />

      {/* Initiate Handover Modal */}
      <Modal
        open={initiateOpen}
        title="Initiate Shift Handover"
        onCancel={() => setInitiateOpen(false)}
        footer={null}
        destroyOnClose
      >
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
            label="Incoming Shift Assignment"
            rules={[{ required: true, message: 'Select or enter incoming shift assignment ID' }]}
          >
            <AutoComplete
              allowClear
              placeholder="Select incoming shift or paste ID"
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
          <Form.Item name="notes" label="Handover Remarks">
            <Input.TextArea rows={2} placeholder="Shift handover notes..." />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setInitiateOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Initiate Handover
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Outgoing Handover Submission Details Modal */}
      <Modal
        open={Boolean(outgoingSubmitTarget)}
        title={`Outgoing Shift Handover — ${outgoingSubmitTarget?.dispensingPointCode || ''}`}
        onCancel={() => setOutgoingSubmitTarget(null)}
        footer={null}
        width={620}
        destroyOnClose
      >
        <Form form={outgoingForm} layout="vertical" onFinish={handleSaveOutgoingHandoverDetails}>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="openingReading" label="Opening Reading (L)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="closingReading" label="Closing Reading (L)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="totalFuelSold" label="Total Fuel Sold (L)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={6}>
              <Form.Item name="cashAmount" label="Cash (₹)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="upiAmount" label="UPI (₹)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="cardAmount" label="Card (₹)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="expectedSalesAmount" label="Expected Sales (₹)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="remarks" label="Handover Remarks">
            <Input.TextArea rows={2} placeholder="Any pump notes, cash/UPI remarks, or equipment status..." />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setOutgoingSubmitTarget(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit">
              {outgoingSubmitTarget?.outgoingClosingLiters == null ? 'Continue to Closing Meter OCR' : 'Save Handover Summary'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* OCR Modal */}
      <OcrCameraCaptureModal
        open={Boolean(ocrTarget)}
        title={
          ocrTarget
            ? `${ocrTarget.party === 'OUTGOING' ? 'Outgoing Closing' : 'Incoming Verification'} Reading — ${ocrTarget.handover.dispensingPointCode}`
            : 'Handover Reading'
        }
        subtitle={
          ocrTarget
            ? `${ocrTarget.handover.dispensingPointName} • ${
                ocrTarget.party === 'OUTGOING'
                  ? 'Capture/upload closing meter reading before handing over'
                  : `Previous closing reading: ${ocrTarget.handover.outgoingClosingLiters ?? 'Pending'} L. Verify nozzle reading.`
              }`
            : undefined
        }
        prefillValue={ocrTarget?.prefillValue}
        category="handover-meter"
        submitLabel={
          ocrTarget?.party === 'OUTGOING'
            ? 'Submit Outgoing Handover Reading'
            : 'Verify & Accept Handover'
        }
        onCancel={() => setOcrTarget(null)}
        onConfirm={handleOcrSubmit}
      />

      {/* Report Discrepancy Modal */}
      <Modal
        open={Boolean(discrepancyTarget)}
        title={`Report Handover Discrepancy — ${discrepancyTarget?.dispensingPointCode || ''}`}
        onCancel={() => setDiscrepancyTarget(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={discrepancyForm} layout="vertical" onFinish={handleReportDiscrepancy}>
          <Form.Item label="Previous Shift Closing Reading">
            <Input
              disabled
              value={
                discrepancyTarget?.outgoingClosingLiters != null
                  ? `${discrepancyTarget.outgoingClosingLiters.toLocaleString()} L`
                  : 'Not Submitted'
              }
            />
          </Form.Item>
          <Form.Item
            name="proposedValue"
            label="Observed Nozzle Reading (L)"
            rules={[{ required: true, message: 'Enter observed reading' }]}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Discrepancy Details / Remarks"
            rules={[{ required: true, message: 'Please describe the discrepancy' }]}
          >
            <Input.TextArea rows={3} placeholder="Explain why the nozzle reading or collection does not match..." />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setDiscrepancyTarget(null)}>Cancel</Button>
            <Button type="primary" danger htmlType="submit" loading={submitting}>
              Report Discrepancy
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
