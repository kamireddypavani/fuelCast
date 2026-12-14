// src/pages/dealer/DealerShiftConfigurationPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  TimePicker,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Fuel,
  Moon,
  Plus,
  Power,
  RefreshCw,
  Users,
} from 'lucide-react';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import {
  calculateShiftDurationMinutes,
  findAssignmentConflicts,
  findOverlappingShifts,
  formatShiftDuration,
  formatTime12h,
  getOperationalStatusTagColor,
  isOvernightShift,
  mapShiftOperationalStatus,
} from '../../utils/shiftCalculations';
import type {
  BackendShiftStatus,
  BackendShiftType,
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  ShiftHandoverResponse,
  StaffProfileResponse,
  StationResponse,
} from '../../types/api';

const { Title, Text } = Typography;

type AssignmentViewMode = 'grouped-shift' | 'grouped-nozzle' | 'table';

export const DealerShiftConfigurationPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canEdit =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'DEALER' ||
    hasPermission(currentUser, 'STAFF_MANAGEMENT:CREATE') ||
    hasPermission(currentUser, 'STAFF_MANAGEMENT:UPDATE');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());
  const [viewMode, setViewMode] = useState<AssignmentViewMode>('grouped-shift');

  const [configs, setConfigs] = useState<ShiftConfigResponse[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignmentResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ShiftConfigResponse | null>(null);
  const [viewingConfig, setViewingConfig] = useState<ShiftConfigResponse | null>(null);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<ShiftAssignmentResponse | null>(null);
  const [assignmentConflictError, setAssignmentConflictError] = useState<string | null>(null);

  const [configForm] = Form.useForm();
  const [assignForm] = Form.useForm();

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

  const loadShiftData = useCallback(async () => {
    if (!selectedStationId) return;
    try {
      const dateStr = selectedDate.format('YYYY-MM-DD');
      const [cfgList, assignList, readList, handoverList, stfList, nozList] = await Promise.all([
        retailerService.getShiftConfigs(selectedStationId),
        retailerService.getShiftAssignments(selectedStationId, dateStr),
        retailerService.getStationReadings(selectedStationId),
        retailerService.getStationHandovers(selectedStationId, { date: dateStr }),
        retailerService.getStaffList({ stationId: selectedStationId, isActive: true }),
        retailerService.getDispensingPoints(selectedStationId),
      ]);
      setConfigs(shiftOperationsService.mergeShiftConfigs(cfgList));
      setAssignments(assignList);
      setReadings(readList);
      setHandovers(handoverList);
      setStaffList(stfList);
      setNozzles(nozList.filter((n) => n.isActive ?? n.active ?? true));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load shift configuration data'));
    }
  }, [selectedStationId, selectedDate]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadShiftData());
    }
  }, [selectedStationId, loadShiftData]);

  const readingByAssignment = useMemo(() => {
    const map = new Map<string, MeterReadingResponse[]>();
    readings.forEach((r) => {
      if (!r.shiftAssignmentId) return;
      const list = map.get(r.shiftAssignmentId) || [];
      list.push(r);
      map.set(r.shiftAssignmentId, list);
    });
    return map;
  }, [readings]);

  const handoverByAssignment = useMemo(() => {
    const map = new Map<string, ShiftHandoverResponse[]>();
    handovers.forEach((h) => {
      const outList = map.get(h.outgoingShiftAssignmentId) || [];
      outList.push(h);
      map.set(h.outgoingShiftAssignmentId, outList);
    });
    return map;
  }, [handovers]);

  const activeConfigs = useMemo(
    () => configs.filter((c) => c.isActive ?? c.active ?? true),
    [configs]
  );

  const visibleAssignments = useMemo(
    () => assignments.filter((a) => a.status !== 'CANCELLED'),
    [assignments]
  );

  const completedConfigCount = useMemo(() => {
    const completedIds = new Set(visibleAssignments.filter((a) => a.status === 'COMPLETED').map((a) => a.shiftConfigId));
    return activeConfigs.filter((c) => completedIds.has(c.id)).length;
  }, [visibleAssignments, activeConfigs]);

  const getAssignmentDisplayStatus = useCallback(
    (assignment: ShiftAssignmentResponse) => {
      const linkedHandovers = handoverByAssignment.get(assignment.id) || [];
      const discrepancyReported = linkedHandovers.some((h) => h.status === 'DISCREPANCY');
      const handoverPending = linkedHandovers.some((h) => h.status === 'PENDING');
      return mapShiftOperationalStatus(assignment.status, { handoverPending, discrepancyReported });
    },
    [handoverByAssignment]
  );

  const openCreateConfig = () => {
    setEditingConfig(null);
    configForm.resetFields();
    configForm.setFieldsValue({
      shiftType: 'CUSTOM',
      startTime: dayjs('06:00', 'HH:mm'),
      endTime: dayjs('14:00', 'HH:mm'),
    });
    setConfigModalOpen(true);
  };

  const openEditConfig = (cfg: ShiftConfigResponse) => {
    setEditingConfig(cfg);
    configForm.setFieldsValue({
      name: cfg.name,
      shiftType: cfg.shiftType,
      startTime: dayjs(cfg.startTime, 'HH:mm:ss'),
      endTime: dayjs(cfg.endTime, 'HH:mm:ss'),
    });
    setConfigModalOpen(true);
  };

  const watchedStart = Form.useWatch('startTime', configForm) as dayjs.Dayjs | undefined;
  const watchedEnd = Form.useWatch('endTime', configForm) as dayjs.Dayjs | undefined;

  const formTimingPreview = useMemo(() => {
    if (!watchedStart || !watchedEnd) return null;
    const startStr = watchedStart.format('HH:mm:ss');
    const endStr = watchedEnd.format('HH:mm:ss');
    const durationMinutes = calculateShiftDurationMinutes(startStr, endStr);
    const overnight = isOvernightShift(startStr, endStr);
    const overlaps = findOverlappingShifts(startStr, endStr, configs, editingConfig?.id);
    return { durationMinutes, overnight, overlaps };
  }, [watchedStart, watchedEnd, configs, editingConfig?.id]);

  const handleSaveConfig = async (values: {
    name: string;
    shiftType: BackendShiftType;
    startTime: dayjs.Dayjs;
    endTime: dayjs.Dayjs;
  }) => {
    if (!selectedStationId) return;
    const startTime = values.startTime.format('HH:mm:ss');
    const endTime = values.endTime.format('HH:mm:ss');

    const overlaps = findOverlappingShifts(startTime, endTime, configs, editingConfig?.id);
    if (overlaps.length > 0) {
      showToast.error(
        'Shift Timing Overlap',
        `Overlaps with active shift: ${overlaps.map((o) => `${o.name} (${formatTime12h(o.startTime)} – ${formatTime12h(o.endTime)})`).join(', ')}`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: values.name.trim(),
        shiftType: values.shiftType,
        startTime,
        endTime,
      };
      if (editingConfig) {
        await retailerService.updateShiftConfig(selectedStationId, editingConfig.id, payload);
        showToast.success('Shift configuration updated');
      } else {
        await retailerService.createShiftConfig(selectedStationId, payload);
        showToast.success('Shift configuration created');
      }
      setConfigModalOpen(false);
      await loadShiftData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save shift template'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleConfigActive = async (cfg: ShiftConfigResponse) => {
    if (!selectedStationId) return;
    const currentlyActive = cfg.isActive ?? cfg.active ?? true;
    const nextActive = !currentlyActive;

    if (nextActive) {
      const overlaps = findOverlappingShifts(cfg.startTime, cfg.endTime, configs, cfg.id);
      if (overlaps.length > 0) {
        showToast.error(
          'Cannot Activate Shift',
          `Timings overlap with active shift "${overlaps[0].name}". Adjust timings before activating.`
        );
        return;
      }
    }

    const res = await shiftOperationsService.toggleShiftConfigStatus(selectedStationId, cfg, nextActive);
    if (res.persistedToBackend) {
      showToast.success(`Shift "${cfg.name}" ${nextActive ? 'activated' : 'deactivated'}`);
    } else {
      showToast.info(
        `Shift "${cfg.name}" ${nextActive ? 'activated' : 'deactivated'} (local session)`,
        'Backend shift configuration endpoint does not persist active toggles separately; state is stored locally for this browser session.'
      );
    }
    await loadShiftData();
  };

  const openCreateAssignment = (prefillShiftId?: string, prefillNozzleId?: string) => {
    setEditingAssignment(null);
    setAssignmentConflictError(null);
    assignForm.resetFields();
    assignForm.setFieldsValue({
      shiftDate: selectedDate,
      shiftConfigId: prefillShiftId || activeConfigs[0]?.id,
      nozzleIds: prefillNozzleId ? [prefillNozzleId] : [],
    });
    setAssignModalOpen(true);
  };

  const openEditAssignment = (record: ShiftAssignmentResponse) => {
    setEditingAssignment(record);
    setAssignmentConflictError(null);
    assignForm.resetFields();
    assignForm.setFieldsValue({
      shiftDate: dayjs(record.shiftDate),
      shiftConfigId: record.shiftConfigId,
      staffProfileId: record.staffProfileId,
      nozzleIds: record.dispensingPointId ? [record.dispensingPointId] : [],
      status: record.status,
      notes: record.notes,
    });
    setAssignModalOpen(true);
  };

  const handleSaveAssignment = async (values: {
    shiftDate: dayjs.Dayjs;
    shiftConfigId: string;
    staffProfileId: string;
    nozzleIds?: string[];
    status?: BackendShiftStatus;
    notes?: string;
  }) => {
    if (!selectedStationId) return;
    setAssignmentConflictError(null);

    const targetConfig = configs.find((c) => c.id === values.shiftConfigId);
    if (!targetConfig) {
      setAssignmentConflictError('Please select a valid shift configuration.');
      return;
    }

    const shiftDateStr = values.shiftDate.format('YYYY-MM-DD');
    const selectedNozzleIds = values.nozzleIds && values.nozzleIds.length > 0 ? values.nozzleIds : [];

    // Fetch assignments for the target date if different from current view date
    let dateAssignments = visibleAssignments;
    if (shiftDateStr !== selectedDate.format('YYYY-MM-DD')) {
      try {
        const fetched = await retailerService.getShiftAssignments(selectedStationId, shiftDateStr);
        dateAssignments = fetched.filter((a) => a.status !== 'CANCELLED');
      } catch {
        dateAssignments = visibleAssignments;
      }
    }

    const { staffConflicts, nozzleConflicts } = findAssignmentConflicts({
      shiftDate: shiftDateStr,
      shiftConfig: targetConfig,
      staffProfileId: values.staffProfileId,
      nozzleIds: selectedNozzleIds,
      existingAssignments: dateAssignments,
      shiftConfigs: configs,
      excludeAssignmentId: editingAssignment?.id,
    });

    if (staffConflicts.length > 0 || nozzleConflicts.length > 0) {
      const messages: string[] = [];
      if (staffConflicts.length > 0) {
        const first = staffConflicts[0];
        messages.push(
          `Staff member is already assigned to "${first.shiftName}" (${first.dispensingPointName || 'Station-wide'}) during overlapping hours.`
        );
      }
      if (nozzleConflicts.length > 0) {
        const first = nozzleConflicts[0];
        messages.push(
          `Nozzle "${first.dispensingPointName}" is already assigned to ${first.staffName} on "${first.shiftName}".`
        );
      }
      setAssignmentConflictError(messages.join(' '));
      return;
    }

    setSubmitting(true);
    try {
      if (editingAssignment) {
        const coreChanged =
          editingAssignment.shiftConfigId !== values.shiftConfigId ||
          editingAssignment.staffProfileId !== values.staffProfileId ||
          editingAssignment.shiftDate !== shiftDateStr ||
          (editingAssignment.dispensingPointId || '') !== (selectedNozzleIds[0] || '') ||
          selectedNozzleIds.length > 1;

        if (coreChanged) {
          await retailerService.updateShiftStatus(editingAssignment.id, 'CANCELLED');
          if (selectedNozzleIds.length === 0) {
            await retailerService.createShiftAssignment({
              stationId: selectedStationId,
              shiftConfigId: values.shiftConfigId,
              staffProfileId: values.staffProfileId,
              shiftDate: shiftDateStr,
              notes: values.notes,
            });
          } else {
            await Promise.all(
              selectedNozzleIds.map((nozzleId) =>
                retailerService.createShiftAssignment({
                  stationId: selectedStationId,
                  shiftConfigId: values.shiftConfigId,
                  staffProfileId: values.staffProfileId,
                  dispensingPointId: nozzleId,
                  shiftDate: shiftDateStr,
                  notes: values.notes,
                })
              )
            );
          }
          showToast.success('Shift assignment updated');
        } else if (values.status && values.status !== editingAssignment.status) {
          await retailerService.updateShiftStatus(editingAssignment.id, values.status);
          showToast.success('Assignment status updated');
        } else {
          showToast.info('No changes detected');
        }
      } else {
        if (selectedNozzleIds.length === 0) {
          await retailerService.createShiftAssignment({
            stationId: selectedStationId,
            shiftConfigId: values.shiftConfigId,
            staffProfileId: values.staffProfileId,
            shiftDate: shiftDateStr,
            notes: values.notes,
          });
        } else {
          await Promise.all(
            selectedNozzleIds.map((nozzleId) =>
              retailerService.createShiftAssignment({
                stationId: selectedStationId,
                shiftConfigId: values.shiftConfigId,
                staffProfileId: values.staffProfileId,
                dispensingPointId: nozzleId,
                shiftDate: shiftDateStr,
                notes: values.notes,
              })
            )
          );
        }
        showToast.success(
          selectedNozzleIds.length > 1
            ? `Assigned staff to ${selectedNozzleIds.length} nozzles`
            : 'Shift assignment created'
        );
      }
      setAssignModalOpen(false);
      await loadShiftData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save shift assignment'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (assignmentId: string, status: BackendShiftStatus) => {
    try {
      await retailerService.updateShiftStatus(assignmentId, status);
      showToast.success(`Shift status changed to ${status}`);
      await loadShiftData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update shift status'));
    }
  };

  const assignmentsByShift = useMemo(() => {
    return configs.map((cfg) => ({
      config: cfg,
      items: visibleAssignments.filter((a) => a.shiftConfigId === cfg.id),
    }));
  }, [configs, visibleAssignments]);

  const assignmentsByNozzle = useMemo(() => {
    const list = nozzles.map((n) => ({
      nozzle: n,
      items: visibleAssignments.filter((a) => a.dispensingPointId === n.id),
    }));
    const stationWide = visibleAssignments.filter((a) => !a.dispensingPointId);
    if (stationWide.length > 0) {
      list.push({
        nozzle: {
          id: 'station-wide',
          stationId: selectedStationId || '',
          tankId: '',
          pointCode: 'ALL',
          name: 'Station-Wide (No Specific Nozzle)',
          fuelType: 'PETROL',
          currentTotalizerLiters: 0,
        },
        items: stationWide,
      });
    }
    return list;
  }, [nozzles, visibleAssignments, selectedStationId]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const dailyPct = activeConfigs.length > 0 ? Math.round((completedConfigCount / activeConfigs.length) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Clock size={22} color="var(--primary-color)" />
            Shift Configuration &amp; Staff Assignment
          </Title>
          <Text type="secondary">
            Configure common station shift timings (including overnight shifts) and assign staff to one or multiple nozzles without conflicts.
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={setSelectedStationId}
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <DatePicker
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
          />
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadShiftData()}>
            Refresh
          </Button>
          {canEdit && (
            <Button icon={<Plus size={15} />} onClick={openCreateConfig}>
              Add Shift
            </Button>
          )}
          {canEdit && (
            <Button
              type="primary"
              icon={<Users size={15} />}
              onClick={() => openCreateAssignment()}
              disabled={activeConfigs.length === 0 || staffList.length === 0}
            >
              Assign Staff &amp; Nozzles
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Active Shifts Configured"
              value={activeConfigs.length}
              suffix={configs.length > activeConfigs.length ? `/ ${configs.length} total` : undefined}
              prefix={<Clock size={18} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title={`Daily Shift Progress (${selectedDate.format('DD MMM')})`}
              value={`${completedConfigCount} / ${activeConfigs.length}`}
              prefix={<CheckCircle2 size={18} color="#16a34a" />}
            />
            <Progress percent={dailyPct} size="small" style={{ marginTop: 6 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Active Assignments"
              value={visibleAssignments.length}
              prefix={<Users size={18} />}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title={`Station Shift Schedule (${configs.length} shifts)`}
        extra={<Text type="secondary" style={{ fontSize: 12 }}>Common shift timings apply across all nozzles at the station</Text>}
      >
        {configs.length === 0 ? (
          <Empty description="No shifts configured yet. Add shifts like Morning (06:00 AM – 02:00 PM), Afternoon (02:00 PM – 10:00 PM), Night (10:00 PM – 06:00 AM)." />
        ) : (
          <Row gutter={[16, 16]}>
            {configs.map((cfg) => {
              const overnight = isOvernightShift(cfg.startTime, cfg.endTime) || Boolean(cfg.isOvernight ?? cfg.overnight);
              const durationMins = calculateShiftDurationMinutes(cfg.startTime, cfg.endTime);
              const isActive = cfg.isActive ?? cfg.active ?? true;

              return (
                <Col xs={24} md={12} lg={8} key={cfg.id}>
                  <Card
                    size="small"
                    style={{
                      opacity: isActive ? 1 : 0.72,
                      borderLeft: `4px solid ${!isActive ? '#94a3b8' : overnight ? '#7c3aed' : 'var(--primary-color)'}`,
                    }}
                    title={
                      <Space wrap size={6}>
                        <span>{cfg.name}</span>
                        {overnight && (
                          <Tag color="purple" icon={<Moon size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />}>
                            Overnight
                          </Tag>
                        )}
                      </Space>
                    }
                    extra={
                      <Space size={4}>
                        <Button
                          size="small"
                          type="text"
                          icon={<Eye size={14} />}
                          onClick={() => setViewingConfig(cfg)}
                          title="View shift details"
                        />
                        {canEdit && (
                          <Button
                            size="small"
                            type="text"
                            icon={<Edit3 size={14} />}
                            onClick={() => openEditConfig(cfg)}
                            title="Edit shift"
                          />
                        )}
                        {canEdit && (
                          <Popconfirm
                            title={`${isActive ? 'Deactivate' : 'Activate'} "${cfg.name}"?`}
                            onConfirm={() => void handleToggleConfigActive(cfg)}
                          >
                            <Button
                              size="small"
                              type="text"
                              danger={isActive}
                              icon={<Power size={14} />}
                              title={isActive ? 'Deactivate shift' : 'Activate shift'}
                            />
                          </Popconfirm>
                        )}
                      </Space>
                    }
                  >
                    <Space direction="vertical" size={6} style={{ width: '100%' }}>
                      <div>
                        <Text type="secondary">Timings: </Text>
                        <Text strong>
                          {formatTime12h(cfg.startTime)} – {formatTime12h(cfg.endTime)}
                        </Text>
                      </div>
                      <div>
                        <Text type="secondary">Duration: </Text>
                        <Tag color="blue">{formatShiftDuration(durationMins)}</Tag>
                      </div>
                      <Space wrap size={4}>
                        <Tag>{cfg.shiftType}</Tag>
                        <Tag color={isActive ? 'green' : 'default'}>{isActive ? 'ACTIVE' : 'INACTIVE'}</Tag>
                      </Space>
                    </Space>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Card>

      <Card
        title={`Staff Assignments (${selectedDate.format('DD MMM YYYY')})`}
        extra={
          <Segmented
            value={viewMode}
            onChange={(val) => setViewMode(val as AssignmentViewMode)}
            options={[
              { label: 'Grouped by Shift', value: 'grouped-shift' },
              { label: 'Grouped by Nozzle', value: 'grouped-nozzle' },
              { label: 'Table View', value: 'table' },
            ]}
          />
        }
      >
        {viewMode === 'grouped-shift' && (
          assignmentsByShift.length === 0 ? (
            <Empty description="No shifts configured" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {assignmentsByShift.map(({ config: cfg, items }) => (
                <Card
                  key={cfg.id}
                  size="small"
                  title={
                    <Space wrap>
                      <Text strong>{cfg.name}</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {formatTime12h(cfg.startTime)} – {formatTime12h(cfg.endTime)} ({formatShiftDuration(calculateShiftDurationMinutes(cfg.startTime, cfg.endTime))})
                      </Text>
                      <Tag color="blue">{items.length} assigned</Tag>
                    </Space>
                  }
                  extra={
                    canEdit && (cfg.isActive ?? cfg.active ?? true) && (
                      <Button size="small" icon={<Plus size={13} />} onClick={() => openCreateAssignment(cfg.id)}>
                        Assign to {cfg.name}
                      </Button>
                    )
                  }
                >
                  {items.length === 0 ? (
                    <Text type="secondary" style={{ fontSize: 12 }}>No staff assigned to this shift on {selectedDate.format('DD MMM')}.</Text>
                  ) : (
                    <Row gutter={[12, 12]}>
                      {items.map((a) => {
                        const opStatus = getAssignmentDisplayStatus(a);
                        return (
                          <Col xs={24} md={12} lg={8} key={a.id}>
                            <Card size="small" style={{ background: 'var(--bg-primary)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                                <div>
                                  <div style={{ fontWeight: 600 }}>{a.staffName}</div>
                                  <Text type="secondary" style={{ fontSize: 11 }}>{a.employeeCode}</Text>
                                </div>
                                <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
                              </div>
                              <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Tag color="blue" icon={<Fuel size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />}>
                                  {a.dispensingPointName || 'Station-wide'}
                                </Tag>
                                {canEdit && (
                                  <Button size="small" type="link" icon={<Edit3 size={13} />} onClick={() => openEditAssignment(a)}>
                                    Modify
                                  </Button>
                                )}
                              </div>
                            </Card>
                          </Col>
                        );
                      })}
                    </Row>
                  )}
                </Card>
              ))}
            </div>
          )
        )}

        {viewMode === 'grouped-nozzle' && (
          assignmentsByNozzle.length === 0 ? (
            <Empty description="No nozzles configured for this station" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {assignmentsByNozzle.map(({ nozzle, items }) => (
                <Card
                  key={nozzle.id}
                  size="small"
                  title={
                    <Space wrap>
                      <Tag color="blue">{nozzle.pointCode}</Tag>
                      <Text strong>{nozzle.name}</Text>
                      {nozzle.id !== 'station-wide' && <Tag>{mapFuelTypeLabel(nozzle.fuelType)}</Tag>}
                      <Tag>{items.length} shift(s)</Tag>
                    </Space>
                  }
                  extra={
                    canEdit && nozzle.id !== 'station-wide' && (
                      <Button size="small" icon={<Plus size={13} />} onClick={() => openCreateAssignment(undefined, nozzle.id)}>
                        Assign Staff
                      </Button>
                    )
                  }
                >
                  {items.length === 0 ? (
                    <Text type="secondary" style={{ fontSize: 12 }}>Unassigned for {selectedDate.format('DD MMM')}.</Text>
                  ) : (
                    <Space direction="vertical" style={{ width: '100%' }} size={8}>
                      {items.map((a) => {
                        const opStatus = getAssignmentDisplayStatus(a);
                        return (
                          <div
                            key={a.id}
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              padding: '8px 12px',
                              borderRadius: 8,
                              background: 'var(--bg-primary)',
                              border: '1px solid var(--border-color)',
                            }}
                          >
                            <Space wrap>
                              <Tag color="geekblue">{a.shiftName}</Tag>
                              <Text strong>{a.staffName}</Text>
                              <Text type="secondary" style={{ fontSize: 12 }}>({a.employeeCode})</Text>
                            </Space>
                            <Space>
                              <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
                              {canEdit && (
                                <Button size="small" icon={<Edit3 size={13} />} onClick={() => openEditAssignment(a)}>
                                  Modify
                                </Button>
                              )}
                            </Space>
                          </div>
                        );
                      })}
                    </Space>
                  )}
                </Card>
              ))}
            </div>
          )
        )}

        {viewMode === 'table' && (
          visibleAssignments.length === 0 ? (
            <Empty description="No staff/nozzle assignments for this date" />
          ) : (
            <Table
              rowKey="id"
              dataSource={visibleAssignments}
              scroll={{ x: 960 }}
              pagination={{ pageSize: 10 }}
              columns={[
                {
                  title: 'Shift',
                  key: 'shift',
                  render: (_, r) => (
                    <div>
                      <Space>
                        <Text strong>{r.shiftName}</Text>
                        {(r.isOvernight ?? r.overnight) && <Tag color="purple">Overnight</Tag>}
                      </Space>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {dayjs(r.scheduledStartAt).format('hh:mm A')} – {dayjs(r.scheduledEndAt).format('hh:mm A')}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Assigned Staff',
                  key: 'staff',
                  render: (_, r) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.staffName}</div>
                      <Text type="secondary" style={{ fontSize: 11 }}>{r.employeeCode}</Text>
                    </div>
                  ),
                },
                {
                  title: 'Assigned Nozzle',
                  key: 'nozzle',
                  render: (_, r) => <Tag color="blue">{r.dispensingPointName || 'Station-wide'}</Tag>,
                },
                {
                  title: 'Readings',
                  key: 'readings',
                  render: (_, r) => {
                    const list = readingByAssignment.get(r.id) || [];
                    if (list.length === 0) return <Tag>No Readings</Tag>;
                    return (
                      <Space direction="vertical" size={2}>
                        {list.map((mr) => (
                          <Tag
                            key={mr.id}
                            color={
                              mr.status === 'CLOSED_LOCKED' || mr.status === 'CORRECTED_LOCKED'
                                ? 'green'
                                : mr.status === 'FLAGGED_INCONSISTENT'
                                  ? 'red'
                                  : 'orange'
                            }
                          >
                            {mr.dispensingPointName}: {mr.consumedLiters != null ? `${mr.consumedLiters} L` : mr.status}
                          </Tag>
                        ))}
                      </Space>
                    );
                  },
                },
                {
                  title: 'Status',
                  key: 'status',
                  render: (_, r) => {
                    const opStatus = getAssignmentDisplayStatus(r);
                    return (
                      <Space wrap>
                        <Tag color={getOperationalStatusTagColor(opStatus)}>{opStatus}</Tag>
                        {canEdit && (
                          <Select
                            size="small"
                            value={r.status}
                            style={{ width: 120 }}
                            onChange={(val) => void handleStatusChange(r.id, val)}
                            options={(['SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as BackendShiftStatus[]).map((s) => ({
                              value: s,
                              label: s,
                            }))}
                          />
                        )}
                      </Space>
                    );
                  },
                },
                {
                  title: 'Actions',
                  key: 'actions',
                  render: (_, r) =>
                    canEdit ? (
                      <Button size="small" icon={<Edit3 size={13} />} onClick={() => openEditAssignment(r)}>
                        Modify
                      </Button>
                    ) : null,
                },
              ]}
            />
          )
        )}
      </Card>

      {/* View Shift Details Modal */}
      <Modal
        open={Boolean(viewingConfig)}
        title={`Shift Details — ${viewingConfig?.name || ''}`}
        onCancel={() => setViewingConfig(null)}
        footer={<Button onClick={() => setViewingConfig(null)}>Close</Button>}
      >
        {viewingConfig && (
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Shift Name">{viewingConfig.name}</Descriptions.Item>
            <Descriptions.Item label="Category">{viewingConfig.shiftType}</Descriptions.Item>
            <Descriptions.Item label="Start Time">{formatTime12h(viewingConfig.startTime)}</Descriptions.Item>
            <Descriptions.Item label="End Time">{formatTime12h(viewingConfig.endTime)}</Descriptions.Item>
            <Descriptions.Item label="Duration">
              {formatShiftDuration(calculateShiftDurationMinutes(viewingConfig.startTime, viewingConfig.endTime))}
            </Descriptions.Item>
            <Descriptions.Item label="Overnight">
              {isOvernightShift(viewingConfig.startTime, viewingConfig.endTime) ? 'Yes (crosses midnight)' : 'No'}
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag color={(viewingConfig.isActive ?? viewingConfig.active ?? true) ? 'green' : 'default'}>
                {(viewingConfig.isActive ?? viewingConfig.active ?? true) ? 'ACTIVE' : 'INACTIVE'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Scope">Common across all nozzles at this station</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      {/* Shift Config Create / Edit Modal */}
      <Modal
        open={configModalOpen}
        title={editingConfig ? `Edit Shift: ${editingConfig.name}` : 'Create Shift Configuration'}
        onCancel={() => setConfigModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={configForm} layout="vertical" onFinish={handleSaveConfig}>
          <Form.Item name="name" label="Shift Name" rules={[{ required: true, message: 'Enter shift name' }]}>
            <Input placeholder="e.g. Morning Shift, Afternoon Shift, Night Shift" />
          </Form.Item>
          <Form.Item name="shiftType" label="Shift Category" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'MORNING', label: 'Morning' },
                { value: 'AFTERNOON', label: 'Afternoon' },
                { value: 'EVENING', label: 'Evening' },
                { value: 'NIGHT', label: 'Night' },
                { value: 'CUSTOM', label: 'Custom' },
              ]}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="startTime" label="Start Time" rules={[{ required: true }]}>
                <TimePicker format="hh:mm A" use12Hours style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="endTime" label="End Time" rules={[{ required: true }]}>
                <TimePicker format="hh:mm A" use12Hours style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          {formTimingPreview && (
            <Space direction="vertical" style={{ width: '100%', marginBottom: 14 }} size={8}>
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text type="secondary">Calculated Shift Duration</Text>
                <Space>
                  <Tag color="blue">{formatShiftDuration(formTimingPreview.durationMinutes)}</Tag>
                  {formTimingPreview.overnight && (
                    <Tag color="purple" icon={<Moon size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />}>
                      Overnight
                    </Tag>
                  )}
                </Space>
              </div>

              {formTimingPreview.overlaps.length > 0 && (
                <Alert
                  type="error"
                  showIcon
                  icon={<AlertTriangle size={16} />}
                  message="Overlapping Shift Timings Detected"
                  description={`Conflicts with: ${formTimingPreview.overlaps
                    .map((o) => `${o.name} (${formatTime12h(o.startTime)} – ${formatTime12h(o.endTime)})`)
                    .join(', ')}`}
                />
              )}
            </Space>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setConfigModalOpen(false)}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              disabled={Boolean(formTimingPreview && formTimingPreview.overlaps.length > 0)}
            >
              {editingConfig ? 'Update Shift' : 'Create Shift'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Create / Modify Assignment Modal */}
      <Modal
        open={assignModalOpen}
        title={
          <Space>
            <Calendar size={18} color="var(--primary-color)" />
            <span>{editingAssignment ? 'Modify Staff & Nozzle Assignment' : 'Assign Staff & Nozzles to Shift'}</span>
          </Space>
        }
        onCancel={() => setAssignModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={assignForm} layout="vertical" onFinish={handleSaveAssignment}>
          {assignmentConflictError && (
            <Alert
              type="error"
              showIcon
              icon={<AlertTriangle size={16} />}
              message="Assignment Conflict"
              description={assignmentConflictError}
              style={{ marginBottom: 14 }}
            />
          )}

          <Form.Item name="shiftDate" label="Assignment Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="shiftConfigId" label="Shift" rules={[{ required: true }]}>
            <Select
              options={activeConfigs.map((c) => ({
                value: c.id,
                label: `${c.name} (${formatTime12h(c.startTime)} – ${formatTime12h(c.endTime)})${
                  isOvernightShift(c.startTime, c.endTime) ? ' [Overnight]' : ''
                }`,
              }))}
            />
          </Form.Item>

          <Form.Item name="staffProfileId" label="Staff Member" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={staffList.map((s) => ({
                value: s.id,
                label: `${s.fullName} (${s.employeeCode})`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="nozzleIds"
            label="Assigned Nozzles (Select one or multiple)"
            extra="Leave empty for station-wide shift supervision, or select multiple nozzles to create individual nozzle assignments."
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="Select one or more nozzles"
              options={nozzles.map((n) => ({
                value: n.id,
                label: `${n.pointCode} — ${n.name} (${mapFuelTypeLabel(n.fuelType)})`,
              }))}
            />
          </Form.Item>

          {editingAssignment && (
            <Form.Item name="status" label="Assignment Status">
              <Select
                options={(['SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as BackendShiftStatus[]).map((s) => ({
                  value: s,
                  label: s,
                }))}
              />
            </Form.Item>
          )}

          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} placeholder="Optional shift instructions..." />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setAssignModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingAssignment ? 'Save Assignment Changes' : 'Assign Shift'}
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
