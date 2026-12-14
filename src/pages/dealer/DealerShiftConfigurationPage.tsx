// src/pages/dealer/DealerShiftConfigurationPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  Modal,
  Progress,
  Row,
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
  AddCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Edit02Icon,
  Moon02Icon,
  RefreshIcon,
  UserGroupIcon,
} from '../../components/common/hugeIcons';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import type {
  BackendShiftStatus,
  BackendShiftType,
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  StaffProfileResponse,
  StationResponse,
} from '../../types/api';

const { Title, Text } = Typography;

const SHIFT_STATUS_COLORS: Record<BackendShiftStatus, string> = {
  SCHEDULED: 'default',
  ACTIVE: 'processing',
  COMPLETED: 'success',
  CANCELLED: 'error',
};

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

  const [configs, setConfigs] = useState<ShiftConfigResponse[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignmentResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ShiftConfigResponse | null>(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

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
      const [cfgList, assignList, readList, stfList, nozList] = await Promise.all([
        retailerService.getShiftConfigs(selectedStationId),
        retailerService.getShiftAssignments(selectedStationId, dateStr),
        retailerService.getStationReadings(selectedStationId),
        retailerService.getStaffList({ stationId: selectedStationId, isActive: true }),
        retailerService.getDispensingPoints(selectedStationId),
      ]);
      setConfigs(cfgList);
      setAssignments(assignList);
      setReadings(readList);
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

  const completedConfigCount = useMemo(() => {
    const completedIds = new Set(assignments.filter((a) => a.status === 'COMPLETED').map((a) => a.shiftConfigId));
    return configs.filter((c) => completedIds.has(c.id)).length;
  }, [assignments, configs]);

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

  const handleSaveConfig = async (values: {
    name: string;
    shiftType: BackendShiftType;
    startTime: dayjs.Dayjs;
    endTime: dayjs.Dayjs;
  }) => {
    if (!selectedStationId) return;
    setSubmitting(true);
    try {
      const payload = {
        name: values.name,
        shiftType: values.shiftType,
        startTime: values.startTime.format('HH:mm:ss'),
        endTime: values.endTime.format('HH:mm:ss'),
      };
      if (editingConfig) {
        await retailerService.updateShiftConfig(selectedStationId, editingConfig.id, payload);
        showToast.success('Shift template updated');
      } else {
        await retailerService.createShiftConfig(selectedStationId, payload);
        showToast.success('Shift template created');
      }
      setConfigModalOpen(false);
      await loadShiftData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save shift template'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAssignment = async (values: {
    shiftConfigId: string;
    staffProfileId: string;
    dispensingPointId?: string;
    notes?: string;
  }) => {
    if (!selectedStationId) return;
    setSubmitting(true);
    try {
      await retailerService.createShiftAssignment({
        stationId: selectedStationId,
        shiftConfigId: values.shiftConfigId,
        staffProfileId: values.staffProfileId,
        dispensingPointId: values.dispensingPointId,
        shiftDate: selectedDate.format('YYYY-MM-DD'),
        notes: values.notes,
      });
      showToast.success('Shift assignment created');
      setAssignModalOpen(false);
      await loadShiftData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to create shift assignment'));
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

  const watchedStart = Form.useWatch('startTime', configForm) as dayjs.Dayjs | undefined;
  const watchedEnd = Form.useWatch('endTime', configForm) as dayjs.Dayjs | undefined;
  const isFormOvernight = Boolean(
    watchedStart &&
      watchedEnd &&
      (watchedEnd.format('HH:mm') <= watchedStart.format('HH:mm'))
  );

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const dailyPct = configs.length > 0 ? Math.round((completedConfigCount / configs.length) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <HugeIcon icon={Clock01Icon} size={24} color="var(--primary-color)" />
            Shift Configuration & Daily Roster
          </Title>
          <Text type="secondary">
            Configure 2 or 3 daily shifts including overnight schedules, assign staff & nozzles, and monitor reading submissions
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
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadShiftData()}>
            Refresh
          </Button>
          {canEdit && (
            <Button icon={<HugeIcon icon={AddCircleIcon} size={16} />} onClick={openCreateConfig}>
              Add Shift Template
            </Button>
          )}
          {canEdit && (
            <Button
              type="primary"
              icon={<HugeIcon icon={UserGroupIcon} size={16} />}
              onClick={() => {
                assignForm.resetFields();
                assignForm.setFieldsValue({ shiftConfigId: configs[0]?.id });
                setAssignModalOpen(true);
              }}
              disabled={configs.length === 0 || staffList.length === 0}
            >
              Assign Staff & Nozzle
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic title="Configured Shifts / Day" value={configs.length} prefix={<HugeIcon icon={Clock01Icon} size={18} />} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title={`Daily Shift Progress (${selectedDate.format('DD MMM')})`}
              value={`${completedConfigCount} / ${configs.length}`}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
            <Progress percent={dailyPct} size="small" style={{ marginTop: 6 }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic title="Staff Assignments Today" value={assignments.length} prefix={<HugeIcon icon={UserGroupIcon} size={18} />} />
          </Card>
        </Col>
      </Row>

      <Card title={`Shift Templates (${configs.length} shifts configured)`}>
        {configs.length === 0 ? (
          <Empty description="No shift templates configured yet" />
        ) : (
          <Row gutter={[16, 16]}>
            {configs.map((cfg) => {
              const overnight = Boolean(cfg.isOvernight ?? cfg.overnight);
              return (
                <Col xs={24} md={8} key={cfg.id}>
                  <Card
                    size="small"
                    style={{ borderLeft: `4px solid ${overnight ? '#7c3aed' : 'var(--primary-color)'}` }}
                    extra={
                      canEdit && (
                        <Button
                          size="small"
                          type="text"
                          icon={<HugeIcon icon={Edit02Icon} size={14} />}
                          onClick={() => openEditConfig(cfg)}
                        >
                          Edit
                        </Button>
                      )
                    }
                    title={
                      <Space>
                        <span>{cfg.name}</span>
                        {overnight && (
                          <Tag color="purple" icon={<HugeIcon icon={Moon02Icon} size={12} />}>
                            Overnight
                          </Tag>
                        )}
                      </Space>
                    }
                  >
                    <Space direction="vertical" size={4}>
                      <Text>
                        Timing: <Text strong>{cfg.startTime}</Text> – <Text strong>{cfg.endTime}</Text>
                      </Text>
                      <Space>
                        <Tag>{cfg.shiftType}</Tag>
                        <Tag color={(cfg.isActive ?? cfg.active ?? true) ? 'green' : 'default'}>
                          {(cfg.isActive ?? cfg.active ?? true) ? 'ACTIVE' : 'INACTIVE'}
                        </Tag>
                      </Space>
                    </Space>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Card>

      <Card title={`Daily Assignments & Reading Submission Status (${selectedDate.format('YYYY-MM-DD')})`}>
        {assignments.length === 0 ? (
          <Empty description="No staff/nozzle assignments for this date" />
        ) : (
          <Table
            rowKey="id"
            dataSource={assignments}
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
                      {dayjs(r.scheduledStartAt).format('HH:mm')} – {dayjs(r.scheduledEndAt).format('HH:mm')}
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
                title: 'Reading Submission Status',
                key: 'readings',
                render: (_, r) => {
                  const list = readingByAssignment.get(r.id) || [];
                  if (list.length === 0) return <Tag color="default">No Readings Submitted</Tag>;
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
                          {mr.dispensingPointName}: {mr.status}
                          {mr.consumedLiters != null ? ` (${mr.consumedLiters} L)` : ''}
                        </Tag>
                      ))}
                    </Space>
                  );
                },
              },
              {
                title: 'Shift Status',
                key: 'status',
                render: (_, r) => (
                  <Space>
                    <Tag color={SHIFT_STATUS_COLORS[r.status]}>{r.status}</Tag>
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
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* Shift Config Modal */}
      <Modal
        open={configModalOpen}
        title={editingConfig ? `Edit Shift: ${editingConfig.name}` : 'Create Daily Shift Template'}
        onCancel={() => setConfigModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={configForm} layout="vertical" onFinish={handleSaveConfig}>
          <Form.Item name="name" label="Shift Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Morning Shift / Night Shift" />
          </Form.Item>
          <Form.Item name="shiftType" label="Shift Category" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'MORNING', label: 'MORNING' },
                { value: 'AFTERNOON', label: 'AFTERNOON' },
                { value: 'EVENING', label: 'EVENING' },
                { value: 'NIGHT', label: 'NIGHT' },
                { value: 'CUSTOM', label: 'CUSTOM' },
              ]}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="startTime" label="Start Time" rules={[{ required: true }]}>
                <TimePicker format="HH:mm" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="endTime" label="End Time" rules={[{ required: true }]}>
                <TimePicker format="HH:mm" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          {isFormOvernight && (
            <Alert
              type="info"
              showIcon
              icon={<HugeIcon icon={Moon02Icon} size={16} />}
              message="Overnight Shift Detected"
              description="End time is at or before start time; the backend will mark this shift as crossing midnight (next calendar day end)."
              style={{ marginBottom: 14 }}
            />
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setConfigModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingConfig ? 'Update Shift' : 'Create Shift'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Create Assignment Modal */}
      <Modal
        open={assignModalOpen}
        title={`Assign Staff to Shift (${selectedDate.format('YYYY-MM-DD')})`}
        onCancel={() => setAssignModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={assignForm} layout="vertical" onFinish={handleSaveAssignment}>
          <Form.Item name="shiftConfigId" label="Shift Template" rules={[{ required: true }]}>
            <Select
              options={configs.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.startTime} – ${c.endTime})${c.isOvernight || c.overnight ? ' [Overnight]' : ''}`,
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
          <Form.Item name="dispensingPointId" label="Nozzle / Dispensing Point">
            <Select
              allowClear
              options={nozzles.map((n) => ({ value: n.id, label: `${n.pointCode} — ${n.name}` }))}
            />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setAssignModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Assign Shift
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

