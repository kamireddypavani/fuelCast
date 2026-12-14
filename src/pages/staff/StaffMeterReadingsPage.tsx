// src/pages/staff/StaffMeterReadingsPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import {
  AiLockIcon,
  Camera01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Edit02Icon,
  FuelStationIcon,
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
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  StaffProfileResponse,
} from '../../types/api';

const { Title, Text } = Typography;

export const StaffMeterReadingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [profile, setProfile] = useState<StaffProfileResponse | null>(null);
  const [shifts, setShifts] = useState<ShiftAssignmentResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

  const [ocrTarget, setOcrTarget] = useState<{
    mode: 'OPENING' | 'CLOSING';
    shift: ShiftAssignmentResponse;
    nozzle: DispensingPointResponse;
    reading?: MeterReadingResponse;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, myShifts, myReadings] = await Promise.all([
        staffService.getMyProfile(),
        staffService.getMyShifts(),
        staffService.getMyReadings(),
      ]);
      setProfile(prof);
      setShifts(myShifts);
      setReadings(myReadings);
      if (prof.stationId) {
        const points = await retailerService.getDispensingPoints(prof.stationId);
        setNozzles(points.filter((n) => n.isActive ?? n.active ?? true));
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load staff shifts and meter readings'));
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

  const handleClockIn = async (assignmentId: string) => {
    setActionBusy(assignmentId);
    try {
      await staffService.clockIn(assignmentId);
      showToast.success('Clocked in to shift');
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to clock in'));
    } finally {
      setActionBusy(null);
    }
  };

  const handleClockOut = async (assignmentId: string) => {
    setActionBusy(assignmentId);
    try {
      await staffService.clockOut(assignmentId);
      showToast.success('Clocked out of shift');
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to clock out'));
    } finally {
      setActionBusy(null);
    }
  };

  const handleOcrConfirm = async (output: OcrCaptureOutput) => {
    if (!ocrTarget) return;
    try {
      if (ocrTarget.mode === 'OPENING') {
        await staffService.captureOpeningReading({
          shiftAssignmentId: ocrTarget.shift.id,
          dispensingPointId: ocrTarget.nozzle.id,
          ocrDetectedValue: output.ocrDetectedValue,
          openingTotalizerLiters: output.ocrDetectedValue,
          imageUrl: output.imageUrl,
        });
        showToast.success(`Opening reading (${output.ocrDetectedValue} L) submitted & locked`);
      } else if (ocrTarget.reading) {
        await staffService.captureClosingReading({
          readingId: ocrTarget.reading.id,
          ocrDetectedValue: output.ocrDetectedValue,
          closingTotalizerLiters: output.ocrDetectedValue,
          imageUrl: output.imageUrl,
        });
        showToast.success(`Closing reading (${output.ocrDetectedValue} L) submitted & consumption posted`);
      }
      setOcrTarget(null);
      await loadData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to submit OCR meter reading'));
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
            <HugeIcon icon={Camera01Icon} size={24} color="var(--primary-color)" />
            OCR Meter Readings
          </Title>
          <Text type="secondary">
            {profile ? `${profile.stationName} • ${profile.fullName} (${profile.employeeCode})` : 'Assigned shifts & live OCR meter capture'}
          </Text>
        </div>

        <Space wrap>
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadData()}>
            Refresh
          </Button>
          <Button icon={<HugeIcon icon={Edit02Icon} size={16} />} onClick={() => navigate('/staff/edit-requests')}>
            My Edit Requests
          </Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        icon={<HugeIcon icon={AiLockIcon} size={18} color="var(--primary-color)" />}
        message="OCR Integrity Enforcement Active"
        description="Totalizer readings are extracted directly by OCR from captured meter photos and locked against manual tampering. If a reading needs adjustment after submission, submit a Reading Edit Request for approval."
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={8}>
          <Card size="small">
            <Statistic title="Assigned Shifts" value={shifts.length} prefix={<HugeIcon icon={Clock01Icon} size={18} />} />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card size="small">
            <Statistic
              title="Submitted Readings"
              value={readings.length}
              prefix={<HugeIcon icon={FuelStationIcon} size={18} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Total Dispensed (Logged)"
              value={readings.reduce((acc, r) => acc + Number(r.consumedLiters || 0), 0)}
              suffix="L"
              precision={2}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
          </Card>
        </Col>
      </Row>

      <Card title="My Assigned Shifts & Nozzle OCR Capture">
        {shifts.length === 0 ? (
          <Empty description="No shifts assigned to your profile yet" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {shifts.map((shift) => {
              const targetNozzles = shift.dispensingPointId
                ? nozzles.filter((n) => n.id === shift.dispensingPointId)
                : nozzles;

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
                      <Tag color={shift.status === 'ACTIVE' ? 'processing' : shift.status === 'COMPLETED' ? 'success' : 'default'}>
                        {shift.status}
                      </Tag>
                    </Space>
                  }
                  extra={
                    <Space wrap>
                      {shift.status === 'SCHEDULED' && (
                        <Button
                          size="small"
                          type="primary"
                          loading={actionBusy === shift.id}
                          onClick={() => void handleClockIn(shift.id)}
                        >
                          Clock In
                        </Button>
                      )}
                      {shift.status === 'ACTIVE' && (
                        <Button
                          size="small"
                          loading={actionBusy === shift.id}
                          onClick={() => void handleClockOut(shift.id)}
                        >
                          Clock Out
                        </Button>
                      )}
                    </Space>
                  }
                >
                  <div style={{ marginBottom: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
                    Window: {dayjs(shift.scheduledStartAt).format('DD MMM HH:mm')} –{' '}
                    {dayjs(shift.scheduledEndAt).format('DD MMM HH:mm')}
                    {shift.provisionalConsumptionLiters != null &&
                      ` • Shift Consumption: ${Number(shift.provisionalConsumptionLiters).toLocaleString()} L`}
                  </div>

                  {targetNozzles.length === 0 ? (
                    <Text type="secondary">No active nozzles assigned.</Text>
                  ) : (
                    <Row gutter={[12, 12]}>
                      {targetNozzles.map((nozzle) => {
                        const existing = readingByKey.get(`${shift.id}::${nozzle.id}`);
                        const hasOpen = Boolean(existing?.openingTotalizerLiters != null);
                        const hasClose = Boolean(existing?.closingTotalizerLiters != null);

                        return (
                          <Col xs={24} md={12} lg={8} key={nozzle.id}>
                            <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <Space>
                                  <Tag color="blue">{nozzle.pointCode}</Tag>
                                  <Text strong>{nozzle.name}</Text>
                                </Space>
                                <Tag>{mapFuelTypeLabel(nozzle.fuelType)}</Tag>
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                                <div>
                                  Opening:{' '}
                                  <Text strong>
                                    {hasOpen ? `${Number(existing?.openingTotalizerLiters).toLocaleString()} L` : 'Not Captured'}
                                  </Text>
                                </div>
                                <div>
                                  Closing:{' '}
                                  <Text strong>
                                    {hasClose ? `${Number(existing?.closingTotalizerLiters).toLocaleString()} L` : 'Not Captured'}
                                  </Text>
                                </div>
                                <div>
                                  Fuel Consumption:{' '}
                                  <Text strong style={{ color: '#16a34a' }}>
                                    {existing?.consumedLiters != null
                                      ? `${Number(existing.consumedLiters).toLocaleString()} L`
                                      : '—'}
                                  </Text>
                                </div>
                                {existing && (
                                  <Space wrap style={{ marginTop: 4 }}>
                                    <Tag color={existing.flaggedInconsistent ? 'red' : hasClose ? 'green' : 'orange'}>
                                      {existing.status}
                                    </Tag>
                                    {existing.revisionNumber ? <Tag color="purple">Rev #{existing.revisionNumber}</Tag> : null}
                                  </Space>
                                )}
                                {existing?.flagReason && (
                                  <Text type="danger" style={{ fontSize: 11 }}>{existing.flagReason}</Text>
                                )}

                                <Space wrap style={{ marginTop: 8 }}>
                                  {!hasOpen && shift.status !== 'CANCELLED' && (
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<HugeIcon icon={Camera01Icon} size={14} />}
                                      onClick={() => setOcrTarget({ mode: 'OPENING', shift, nozzle })}
                                    >
                                      Capture Opening OCR
                                    </Button>
                                  )}
                                  {hasOpen && !hasClose && existing && shift.status !== 'CANCELLED' && (
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<HugeIcon icon={Camera01Icon} size={14} />}
                                      onClick={() =>
                                        setOcrTarget({ mode: 'CLOSING', shift, nozzle, reading: existing })
                                      }
                                    >
                                      Capture Closing OCR
                                    </Button>
                                  )}
                                  {existing && (
                                    <Button
                                      size="small"
                                      icon={<HugeIcon icon={Edit02Icon} size={14} />}
                                      onClick={() => navigate('/staff/edit-requests')}
                                    >
                                      {existing.canEdit ? 'Apply Approved Edit' : 'Request Edit'}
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
            })}
          </div>
        )}
      </Card>

      <Card title="My Submitted Meter Readings & Evidence">
        <Table
          rowKey="id"
          dataSource={readings}
          scroll={{ x: 980 }}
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
              title: 'Opening Evidence & OCR',
              key: 'open',
              render: (_, r) => (
                <Space>
                  <AuthenticatedImage src={r.openingImageUrl} width={52} height={42} />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {r.openingTotalizerLiters != null ? `${r.openingTotalizerLiters.toLocaleString()} L` : '—'}
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      OCR: {r.openingOcrValue ?? '—'} L
                    </Text>
                  </div>
                </Space>
              ),
            },
            {
              title: 'Closing Evidence & OCR',
              key: 'close',
              render: (_, r) => (
                <Space>
                  <AuthenticatedImage src={r.closingImageUrl} width={52} height={42} />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {r.closingTotalizerLiters != null ? `${r.closingTotalizerLiters.toLocaleString()} L` : 'Pending'}
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      OCR: {r.closingOcrValue ?? '—'} L
                    </Text>
                  </div>
                </Space>
              ),
            },
            {
              title: 'Consumption (Backend)',
              dataIndex: 'consumedLiters',
              key: 'consumed',
              render: (v) => (v != null ? <Text strong style={{ color: '#16a34a' }}>{Number(v).toLocaleString()} L</Text> : '—'),
            },
            {
              title: 'Validation Status',
              key: 'status',
              render: (_, r) => (
                <Space direction="vertical" size={2}>
                  <Tag color={r.flaggedInconsistent ? 'red' : r.closingTotalizerLiters != null ? 'green' : 'processing'}>
                    {r.status}
                  </Tag>
                  {r.canEdit && <Tag color="blue">Edit Window Unlocked</Tag>}
                  {r.flagReason && <Text type="danger" style={{ fontSize: 11 }}>{r.flagReason}</Text>}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <OcrCameraCaptureModal
        open={Boolean(ocrTarget)}
        title={
          ocrTarget
            ? `${ocrTarget.mode === 'OPENING' ? 'Opening' : 'Closing'} Meter OCR — ${ocrTarget.nozzle.pointCode}`
            : 'Capture Meter Reading'
        }
        subtitle={
          ocrTarget
            ? `Shift: ${ocrTarget.shift.shiftName} (${ocrTarget.shift.shiftDate}) • Nozzle: ${ocrTarget.nozzle.name}`
            : undefined
        }
        category="meter-reading"
        submitLabel={ocrTarget?.mode === 'OPENING' ? 'Submit Opening OCR Reading' : 'Submit Closing OCR Reading'}
        onCancel={() => setOcrTarget(null)}
        onConfirm={handleOcrConfirm}
      />
    </div>
  );
};

