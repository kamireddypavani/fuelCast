// src/pages/staff/StaffMeterReadingsPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  InputNumber,
  Modal,
  Row,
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
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  Fuel,
  Play,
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
import { EndShiftPaymentModal } from '../../components/staff/EndShiftPaymentModal';
import {
  calculateFuelSold,
  formatCurrencyInr,
  getOperationalStatusTagColor,
  mapShiftOperationalStatus,
  validateClosingReading,
} from '../../utils/shiftCalculations';
import type {
  BackendFuelType,
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftHandoverResponse,
  StaffProfileResponse,
} from '../../types/api';
import type { ShiftPaymentCollection } from '../../types/shift';

const { Title, Text } = Typography;

export const StaffMeterReadingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [profile, setProfile] = useState<StaffProfileResponse | null>(null);
  const [shifts, setShifts] = useState<ShiftAssignmentResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [stationReadings, setStationReadings] = useState<MeterReadingResponse[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);
  const [fuelPriceMap, setFuelPriceMap] = useState<Record<BackendFuelType, number>>({
    PETROL: 104.2,
    POWER_PETROL: 111.5,
    DIESEL: 92.4,
    DEF: 58.0,
  });
  const [paymentCollections, setPaymentCollections] = useState<ShiftPaymentCollection[]>([]);

  const [ocrTarget, setOcrTarget] = useState<{
    mode: 'OPENING' | 'CLOSING';
    shift: ShiftAssignmentResponse;
    nozzle: DispensingPointResponse;
    reading?: MeterReadingResponse;
    prefillValue?: number;
  } | null>(null);

  const [verifyOpeningTarget, setVerifyOpeningTarget] = useState<{
    shift: ShiftAssignmentResponse;
    nozzle: DispensingPointResponse;
    prefillValue: number;
    imageUrl?: string;
  } | null>(null);
  const [verifiedOpeningInput, setVerifiedOpeningInput] = useState<number | null>(null);

  const [paymentModalShift, setPaymentModalShift] = useState<ShiftAssignmentResponse | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, myShifts, myReadings, myHandovers] = await Promise.all([
        staffService.getMyProfile(),
        staffService.getMyShifts(),
        staffService.getMyReadings(),
        staffService.getMyHandovers(),
      ]);
      setProfile(prof);
      setShifts(myShifts);
      setReadings(myReadings);
      setHandovers(myHandovers);

      if (prof.stationId) {
        const [points, stReadings] = await Promise.all([
          retailerService.getDispensingPoints(prof.stationId),
          retailerService.getStationReadings(prof.stationId).catch(() => [] as MeterReadingResponse[]),
        ]);
        setNozzles(points.filter((n) => n.isActive ?? n.active ?? true));
        setStationReadings(stReadings);
        setFuelPriceMap(shiftOperationsService.getFuelPriceMap(prof.stationId));
        setPaymentCollections(shiftOperationsService.getPaymentCollections(prof.stationId));
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load staff shifts and readings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const readingByKey = useMemo(() => {
    const map = new Map<string, MeterReadingResponse>();
    readings.forEach((r) => {
      if (r.shiftAssignmentId && r.dispensingPointId) {
        map.set(`${r.shiftAssignmentId}::${r.dispensingPointId}`, r);
      }
    });
    return map;
  }, [readings]);

  // Previous closing reading per nozzle (to prefill incoming staff opening reading)
  const previousClosingByNozzle = useMemo(() => {
    const map = new Map<string, { value: number; imageUrl?: string; capturedAt?: string }>();
    const combined = [...stationReadings, ...readings];
    combined
      .filter((r) => r.dispensingPointId && r.closingTotalizerLiters != null)
      .sort((a, b) => (b.closingCapturedAt || '').localeCompare(a.closingCapturedAt || ''))
      .forEach((r) => {
        if (r.dispensingPointId && !map.has(r.dispensingPointId)) {
          map.set(r.dispensingPointId, {
            value: Number(r.closingTotalizerLiters),
            imageUrl: r.closingImageUrl,
            capturedAt: r.closingCapturedAt,
          });
        }
      });

    nozzles.forEach((n) => {
      if (!map.has(n.id) && n.currentTotalizerLiters > 0) {
        map.set(n.id, { value: Number(n.currentTotalizerLiters) });
      }
    });
    return map;
  }, [stationReadings, readings, nozzles]);

  const paymentByShift = useMemo(() => {
    const map = new Map<string, ShiftPaymentCollection>();
    paymentCollections.forEach((p) => map.set(p.shiftAssignmentId, p));
    return map;
  }, [paymentCollections]);

  const handoverByAssignment = useMemo(() => {
    const map = new Map<string, ShiftHandoverResponse[]>();
    handovers.forEach((h) => {
      const list = map.get(h.outgoingShiftAssignmentId) || [];
      list.push(h);
      map.set(h.outgoingShiftAssignmentId, list);
    });
    return map;
  }, [handovers]);

  const getShiftStatus = useCallback(
    (shift: ShiftAssignmentResponse) => {
      const linkedHandovers = handoverByAssignment.get(shift.id) || [];
      return mapShiftOperationalStatus(shift.status, {
        handoverPending: linkedHandovers.some((h) => h.status === 'PENDING'),
        discrepancyReported: linkedHandovers.some((h) => h.status === 'DISCREPANCY'),
      });
    },
    [handoverByAssignment]
  );

  const activeAndUpcomingShifts = useMemo(
    () => shifts.filter((s) => s.status === 'SCHEDULED' || s.status === 'ACTIVE'),
    [shifts]
  );

  const historyShifts = useMemo(
    () => shifts.filter((s) => s.status === 'COMPLETED' || s.status === 'CANCELLED'),
    [shifts]
  );

  const handleStartShift = async (assignmentId: string) => {
    setActionBusy(assignmentId);
    try {
      await staffService.clockIn(assignmentId);
      showToast.success('Shift started. Capture or verify opening readings for your assigned nozzles.');
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to start shift'));
    } finally {
      setActionBusy(null);
    }
  };

  const handleOcrConfirm = async (output: OcrCaptureOutput) => {
    if (!ocrTarget) return;
    try {
      if (ocrTarget.mode === 'OPENING') {
        if (ocrTarget.shift.status === 'SCHEDULED') {
          await staffService.clockIn(ocrTarget.shift.id);
        }
        await staffService.captureOpeningReading({
          shiftAssignmentId: ocrTarget.shift.id,
          dispensingPointId: ocrTarget.nozzle.id,
          ocrDetectedValue: output.ocrDetectedValue,
          openingTotalizerLiters: output.verifiedValue,
          imageUrl: output.imageUrl,
        });
        showToast.success(`Opening reading (${output.verifiedValue.toLocaleString()} L) recorded`);
      } else if (ocrTarget.reading) {
        const check = validateClosingReading(
          ocrTarget.reading.openingTotalizerLiters,
          output.verifiedValue
        );
        if (!check.valid) {
          showToast.error(check.message || 'Invalid closing reading');
          return;
        }
        await staffService.captureClosingReading({
          readingId: ocrTarget.reading.id,
          ocrDetectedValue: output.ocrDetectedValue,
          closingTotalizerLiters: output.verifiedValue,
          imageUrl: output.imageUrl,
        });
        showToast.success(`Closing reading (${output.verifiedValue.toLocaleString()} L) recorded`);
      }
      setOcrTarget(null);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit meter reading'));
    }
  };

  const handleConfirmPrefilledOpening = async () => {
    if (!verifyOpeningTarget || verifiedOpeningInput === null) return;
    if (!verifyOpeningTarget.imageUrl) {
      // No previous image URL available; prompt OCR/photo capture prefilled with the value
      const target = verifyOpeningTarget;
      setVerifyOpeningTarget(null);
      setOcrTarget({
        mode: 'OPENING',
        shift: target.shift,
        nozzle: target.nozzle,
        prefillValue: verifiedOpeningInput,
      });
      return;
    }

    setActionBusy(verifyOpeningTarget.shift.id);
    try {
      if (verifyOpeningTarget.shift.status === 'SCHEDULED') {
        await staffService.clockIn(verifyOpeningTarget.shift.id);
      }
      await staffService.captureOpeningReading({
        shiftAssignmentId: verifyOpeningTarget.shift.id,
        dispensingPointId: verifyOpeningTarget.nozzle.id,
        ocrDetectedValue: verifyOpeningTarget.prefillValue,
        openingTotalizerLiters: verifiedOpeningInput,
        imageUrl: verifyOpeningTarget.imageUrl,
      });
      showToast.success(`Opening reading (${verifiedOpeningInput.toLocaleString()} L) verified & recorded`);
      setVerifyOpeningTarget(null);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to verify prefilled opening reading'));
    } finally {
      setActionBusy(null);
    }
  };

  const handleSubmitEndShiftPayment = async (payload: {
    cashAmount: number;
    upiAmount: number;
    cardAmount: number;
    totalCollected: number;
    expectedSalesAmount: number;
    paymentDifference: number;
    remarks?: string;
    nozzleBreakdown: ReturnType<typeof Array<never>> | Parameters<typeof shiftOperationsService.savePaymentCollection>[0]['nozzleBreakdown'];
  }) => {
    if (!paymentModalShift || !profile) return;
    shiftOperationsService.savePaymentCollection({
      shiftAssignmentId: paymentModalShift.id,
      stationId: paymentModalShift.stationId,
      businessDate: paymentModalShift.shiftDate,
      shiftName: paymentModalShift.shiftName,
      staffProfileId: profile.id,
      staffName: profile.fullName,
      cashAmount: payload.cashAmount,
      upiAmount: payload.upiAmount,
      cardAmount: payload.cardAmount,
      totalCollected: payload.totalCollected,
      expectedSalesAmount: payload.expectedSalesAmount,
      paymentDifference: payload.paymentDifference,
      remarks: payload.remarks,
      nozzleBreakdown: payload.nozzleBreakdown,
    });

    if (paymentModalShift.status === 'ACTIVE') {
      try {
        await staffService.clockOut(paymentModalShift.id);
      } catch (err) {
        showToast.warning(
          'Payment saved locally, clock-out note',
          getApiErrorMessage(err, 'Complete all closing readings before clocking out on backend.')
        );
      }
    }

    showToast.success('Shift payment collection saved & shift closing submitted');
    setPaymentModalShift(null);
    await loadData();
  };

  const renderShiftCard = (shift: ShiftAssignmentResponse) => {
    const targetNozzles = shift.dispensingPointId
      ? nozzles.filter((n) => n.id === shift.dispensingPointId)
      : nozzles;
    const opStatus = getShiftStatus(shift);
    const shiftPayment = paymentByShift.get(shift.id);

    const nozzleReadingsMap = new Map<string, MeterReadingResponse>();
    targetNozzles.forEach((n) => {
      const r = readingByKey.get(`${shift.id}::${n.id}`);
      if (r) nozzleReadingsMap.set(n.id, r);
    });

    const allClosingCaptured =
      targetNozzles.length > 0 &&
      targetNozzles.every((n) => nozzleReadingsMap.get(n.id)?.closingTotalizerLiters != null);
    const anyClosingCaptured = targetNozzles.some(
      (n) => nozzleReadingsMap.get(n.id)?.closingTotalizerLiters != null
    );

    const shiftTotalFuelSold = targetNozzles.reduce((sum, n) => {
      const r = nozzleReadingsMap.get(n.id);
      if (!r || r.openingTotalizerLiters == null || r.closingTotalizerLiters == null) return sum;
      return sum + (r.consumedLiters != null ? Number(r.consumedLiters) : calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters));
    }, 0);

    return (
      <Card
        key={shift.id}
        size="small"
        style={{ borderLeft: '4px solid var(--primary-color)' }}
        title={
          <Space wrap>
            <Text strong>{shift.shiftName}</Text>
            <Tag color="blue">{shift.shiftDate}</Tag>
            {(shift.isOvernight ?? shift.overnight) && <Tag color="purple">Overnight</Tag>}
            <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
          </Space>
        }
        extra={
          <Space wrap>
            {shift.status === 'SCHEDULED' && (
              <Button
                size="small"
                type="primary"
                icon={<Play size={13} />}
                loading={actionBusy === shift.id}
                onClick={() => void handleStartShift(shift.id)}
              >
                Start Shift
              </Button>
            )}
            {(shift.status === 'ACTIVE' || anyClosingCaptured) && (
              <Button
                size="small"
                type={allClosingCaptured && !shiftPayment ? 'primary' : 'default'}
                icon={<CreditCard size={13} />}
                disabled={!anyClosingCaptured}
                onClick={() => setPaymentModalShift(shift)}
              >
                {shiftPayment ? 'Update Payment & End Shift' : 'End Shift & Payment'}
              </Button>
            )}
            <Button
              size="small"
              icon={<ArrowLeftRight size={13} />}
              onClick={() => navigate('/staff/handovers')}
            >
              Handover
            </Button>
          </Space>
        }
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12, fontSize: 12, color: 'var(--text-secondary)' }}>
          <span>
            Timing: <strong style={{ color: 'var(--text-primary)' }}>{dayjs(shift.scheduledStartAt).format('hh:mm A')} – {dayjs(shift.scheduledEndAt).format('hh:mm A')}</strong>
          </span>
          <span>•</span>
          <span>
            Total Fuel Sold: <strong style={{ color: '#16a34a' }}>{shiftTotalFuelSold.toLocaleString()} L</strong>
          </span>
          {shiftPayment && (
            <>
              <span>•</span>
              <span>
                Collected: <strong style={{ color: 'var(--primary-color)' }}>{formatCurrencyInr(shiftPayment.totalCollected)}</strong>
                {' '}({shiftPayment.paymentDifference === 0 ? 'Balanced' : shiftPayment.paymentDifference < 0 ? `Shortage ${formatCurrencyInr(Math.abs(shiftPayment.paymentDifference))}` : `Excess +${formatCurrencyInr(shiftPayment.paymentDifference)}`})
              </span>
            </>
          )}
        </div>

        {targetNozzles.length === 0 ? (
          <Text type="secondary">No active nozzles assigned.</Text>
        ) : (
          <Row gutter={[12, 12]}>
            {targetNozzles.map((nozzle) => {
              const existing = nozzleReadingsMap.get(nozzle.id);
              const hasOpen = existing?.openingTotalizerLiters != null;
              const hasClose = existing?.closingTotalizerLiters != null;
              const prevClosing = previousClosingByNozzle.get(nozzle.id);
              const fuelSold =
                hasOpen && hasClose && existing
                  ? existing.consumedLiters != null
                    ? Number(existing.consumedLiters)
                    : calculateFuelSold(existing.openingTotalizerLiters!, existing.closingTotalizerLiters!)
                  : null;
              const rate = fuelPriceMap[nozzle.fuelType] ?? 0;

              return (
                <Col xs={24} md={12} lg={8} key={nozzle.id}>
                  <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <Space wrap size={4}>
                        <Tag color="blue">{nozzle.pointCode}</Tag>
                        <Text strong>{nozzle.name}</Text>
                      </Space>
                      <Tag>{mapFuelTypeLabel(nozzle.fuelType)} • ₹{rate.toFixed(2)}/L</Tag>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                      <div>
                        Opening:{' '}
                        <Text strong>
                          {hasOpen ? `${Number(existing?.openingTotalizerLiters).toLocaleString()} L` : 'Not Submitted'}
                        </Text>
                        {!hasOpen && prevClosing && (
                          <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
                            Previous closing: {prevClosing.value.toLocaleString()} L
                          </Text>
                        )}
                      </div>
                      <div>
                        Closing:{' '}
                        <Text strong>
                          {hasClose ? `${Number(existing?.closingTotalizerLiters).toLocaleString()} L` : 'Not Submitted'}
                        </Text>
                      </div>
                      <div>
                        Fuel Sold:{' '}
                        <Text strong style={{ color: '#16a34a' }}>
                          {fuelSold != null ? `${fuelSold.toLocaleString()} L (${formatCurrencyInr(fuelSold * rate)})` : '—'}
                        </Text>
                      </div>

                      {existing?.flagReason && (
                        <Text type="danger" style={{ fontSize: 11 }}>{existing.flagReason}</Text>
                      )}

                      <Space wrap style={{ marginTop: 8 }}>
                        {!hasOpen && shift.status !== 'CANCELLED' && (
                          <>
                            <Button
                              type="primary"
                              size="small"
                              icon={<Camera size={13} />}
                              onClick={() =>
                                setOcrTarget({
                                  mode: 'OPENING',
                                  shift,
                                  nozzle,
                                  prefillValue: prevClosing?.value,
                                })
                              }
                            >
                              Opening OCR
                            </Button>
                            {prevClosing && (
                              <Button
                                size="small"
                                icon={<CheckCircle2 size={13} />}
                                onClick={() => {
                                  setVerifyOpeningTarget({
                                    shift,
                                    nozzle,
                                    prefillValue: prevClosing.value,
                                    imageUrl: prevClosing.imageUrl,
                                  });
                                  setVerifiedOpeningInput(prevClosing.value);
                                }}
                              >
                                Verify ({prevClosing.value.toLocaleString()} L)
                              </Button>
                            )}
                          </>
                        )}

                        {hasOpen && !hasClose && existing && shift.status !== 'CANCELLED' && (
                          <Button
                            type="primary"
                            size="small"
                            icon={<Camera size={13} />}
                            onClick={() =>
                              setOcrTarget({
                                mode: 'CLOSING',
                                shift,
                                nozzle,
                                reading: existing,
                              })
                            }
                          >
                            Closing OCR
                          </Button>
                        )}

                        {existing && (
                          <Button
                            size="small"
                            icon={<Edit3 size={13} />}
                            onClick={() => navigate('/staff/edit-requests')}
                          >
                            {existing.canEdit ? 'Apply Edit' : 'Request Edit'}
                          </Button>
                        )}
                      </Space>
                    </div>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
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
            <Clock size={22} color="var(--primary-color)" />
            My Shift Operations &amp; Meter Readings
          </Title>
          <Text type="secondary">
            {profile ? `${profile.stationName} • ${profile.fullName} (${profile.employeeCode})` : 'Start shifts, submit opening/closing OCR readings, and record payment collection.'}
          </Text>
        </div>

        <Space wrap>
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadData()}>
            Refresh
          </Button>
          <Button icon={<ArrowLeftRight size={15} />} onClick={() => navigate('/staff/handovers')}>
            Shift Handover
          </Button>
          <Button icon={<Edit3 size={15} />} onClick={() => navigate('/staff/edit-requests')}>
            Edit Requests
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Assigned Shifts" value={shifts.length} prefix={<Clock size={17} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Active / Upcoming" value={activeAndUpcomingShifts.length} prefix={<Play size={17} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Readings Logged" value={readings.length} prefix={<Fuel size={17} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Total Fuel Dispensed"
              value={readings.reduce((acc, r) => acc + Number(r.consumedLiters || 0), 0)}
              suffix="L"
              precision={2}
              valueStyle={{ color: '#16a34a' }}
              prefix={<CheckCircle2 size={17} color="#16a34a" />}
            />
          </Card>
        </Col>
      </Row>

      <Tabs
        defaultActiveKey="current"
        items={[
          {
            key: 'current',
            label: `Active & Scheduled Shifts (${activeAndUpcomingShifts.length})`,
            children:
              activeAndUpcomingShifts.length === 0 ? (
                <Card>
                  <Empty description="No active or scheduled shifts assigned to you right now" />
                </Card>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {activeAndUpcomingShifts.map(renderShiftCard)}
                </div>
              ),
          },
          {
            key: 'history',
            label: `My Shift History (${historyShifts.length})`,
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {historyShifts.length === 0 ? (
                  <Card>
                    <Empty description="No completed shifts in your history yet" />
                  </Card>
                ) : (
                  historyShifts.map(renderShiftCard)
                )}

                <Card title="My Submitted Meter Readings & Evidence">
                  <Table
                    rowKey="id"
                    dataSource={readings}
                    scroll={{ x: 860 }}
                    pagination={{ pageSize: 8 }}
                    columns={[
                      {
                        title: 'Nozzle',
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
                        title: 'Opening Reading',
                        key: 'open',
                        render: (_, r) => (
                          <Space>
                            <AuthenticatedImage src={r.openingImageUrl} width={48} height={38} />
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {r.openingTotalizerLiters != null ? `${r.openingTotalizerLiters.toLocaleString()} L` : '—'}
                              </div>
                              <Text type="secondary" style={{ fontSize: 11 }}>OCR: {r.openingOcrValue ?? '—'} L</Text>
                            </div>
                          </Space>
                        ),
                      },
                      {
                        title: 'Closing Reading',
                        key: 'close',
                        render: (_, r) => (
                          <Space>
                            <AuthenticatedImage src={r.closingImageUrl} width={48} height={38} />
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {r.closingTotalizerLiters != null ? `${r.closingTotalizerLiters.toLocaleString()} L` : 'Pending'}
                              </div>
                              <Text type="secondary" style={{ fontSize: 11 }}>OCR: {r.closingOcrValue ?? '—'} L</Text>
                            </div>
                          </Space>
                        ),
                      },
                      {
                        title: 'Fuel Sold',
                        dataIndex: 'consumedLiters',
                        render: (v) => (v != null ? <Text strong style={{ color: '#16a34a' }}>{Number(v).toLocaleString()} L</Text> : '—'),
                      },
                      {
                        title: 'Status',
                        key: 'status',
                        render: (_, r) => (
                          <Tag color={r.flaggedInconsistent ? 'red' : r.closingTotalizerLiters != null ? 'green' : 'processing'}>
                            {r.status}
                          </Tag>
                        ),
                      },
                    ]}
                  />
                </Card>
              </div>
            ),
          },
        ]}
      />

      {/* Verify Prefilled Previous Closing Reading Modal */}
      <Modal
        open={Boolean(verifyOpeningTarget)}
        title={`Verify Opening Reading — ${verifyOpeningTarget?.nozzle.pointCode || ''}`}
        onCancel={() => setVerifyOpeningTarget(null)}
        footer={null}
        destroyOnClose
      >
        {verifyOpeningTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Alert
              type="info"
              showIcon
              message="Previous Shift Closing Reading Prefilled"
              description="Verify the nozzle totalizer matches the previous shift's closing reading before starting."
            />
            <div>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                Verified Opening Meter Reading (L)
              </Text>
              <InputNumber
                min={0}
                precision={2}
                size="large"
                style={{ width: '100%' }}
                value={verifiedOpeningInput}
                onChange={(v) => setVerifiedOpeningInput(v)}
              />
            </div>
            {!verifyOpeningTarget.imageUrl && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                No previous meter photo found; confirming will open the camera/upload dialog prefilled with this value.
              </Text>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button onClick={() => setVerifyOpeningTarget(null)}>Cancel</Button>
              <Button
                type="primary"
                loading={actionBusy === verifyOpeningTarget.shift.id}
                disabled={verifiedOpeningInput === null}
                onClick={() => void handleConfirmPrefilledOpening()}
              >
                {verifyOpeningTarget.imageUrl ? 'Verify & Record Opening Reading' : 'Capture / Upload Photo with Value'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* OCR Capture & Review Modal */}
      <OcrCameraCaptureModal
        open={Boolean(ocrTarget)}
        title={
          ocrTarget
            ? `${ocrTarget.mode === 'OPENING' ? 'Opening' : 'Closing'} Meter Reading — ${ocrTarget.nozzle.pointCode}`
            : 'Capture Meter Reading'
        }
        subtitle={
          ocrTarget
            ? `Shift: ${ocrTarget.shift.shiftName} (${ocrTarget.shift.shiftDate}) • Nozzle: ${ocrTarget.nozzle.name} (${mapFuelTypeLabel(ocrTarget.nozzle.fuelType)})`
            : undefined
        }
        prefillValue={ocrTarget?.prefillValue}
        minimumAllowedValue={
          ocrTarget?.mode === 'CLOSING' ? ocrTarget.reading?.openingTotalizerLiters : undefined
        }
        category="meter-reading"
        submitLabel={ocrTarget?.mode === 'OPENING' ? 'Submit Opening Reading' : 'Submit Closing Reading'}
        onCancel={() => setOcrTarget(null)}
        onConfirm={handleOcrConfirm}
      />

      {/* End Shift & Payment Collection Modal */}
      <EndShiftPaymentModal
        open={Boolean(paymentModalShift)}
        shift={paymentModalShift}
        nozzles={
          paymentModalShift?.dispensingPointId
            ? nozzles.filter((n) => n.id === paymentModalShift.dispensingPointId)
            : nozzles
        }
        readingsByNozzle={(() => {
          const map = new Map<string, MeterReadingResponse>();
          if (!paymentModalShift) return map;
          readings.forEach((r) => {
            if (r.shiftAssignmentId === paymentModalShift.id && r.dispensingPointId) {
              map.set(r.dispensingPointId, r);
            }
          });
          return map;
        })()}
        fuelPriceMap={fuelPriceMap}
        existingPayment={paymentModalShift ? paymentByShift.get(paymentModalShift.id) : undefined}
        onCancel={() => setPaymentModalShift(null)}
        onConfirmSubmit={handleSubmitEndShiftPayment}
      />
    </div>
  );
};
