// src/pages/dealer/DealerStaffManagementPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Col, DatePicker, Empty, Form, Input, Modal, Popconfirm, Row, Select, Space, Spin, Statistic, Switch, Table, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import {
  AddCircleIcon,
  Calendar01Icon,
  CheckmarkCircle02Icon,
  Edit02Icon,
  RefreshIcon,
  Search01Icon,
  Shield01Icon,
  UserGroupIcon,
} from '../../components/common/hugeIcons';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import { findAssignmentConflicts, formatTime12h, isOvernightShift } from '../../utils/shiftCalculations';
import type {
  BackendShiftType,
  DispensingPointResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  StaffProfileResponse,
  StationResponse,
} from '../../types/api';

const { Title, Text } = Typography;

const SHIFT_TYPE_OPTIONS: { value: BackendShiftType; label: string }[] = [
  { value: 'MORNING', label: 'Morning Shift' },
  { value: 'AFTERNOON', label: 'Afternoon Shift' },
  { value: 'EVENING', label: 'Evening Shift' },
  { value: 'NIGHT', label: 'Night Shift' },
  { value: 'CUSTOM', label: 'Custom Shift' },
];

export const DealerStaffManagementPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canCreate = currentUser?.role === 'ADMIN' || currentUser?.role === 'DEALER' || hasPermission(currentUser, 'STAFF_MANAGEMENT:CREATE');
  const canUpdate = currentUser?.role === 'ADMIN' || currentUser?.role === 'DEALER' || hasPermission(currentUser, 'STAFF_MANAGEMENT:UPDATE');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [staffList, setStaffList] = useState<StaffProfileResponse[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignmentResponse[]>([]);
  const [shiftConfigs, setShiftConfigs] = useState<ShiftConfigResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffProfileResponse | null>(null);
  const [assignModalStaff, setAssignModalStaff] = useState<StaffProfileResponse | null>(null);
  const [assignConflictError, setAssignConflictError] = useState<string | null>(null);

  const [staffForm] = Form.useForm();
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

  const loadStationStaffData = useCallback(async () => {
    try {
      const staff = await retailerService.getStaffList({
        stationId: selectedStationId,
        isActive: statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE',
        search: search.trim() || undefined,
      });
      setStaffList(staff);

      if (selectedStationId) {
        const [assigns, configs, points] = await Promise.all([
          retailerService.getShiftAssignments(selectedStationId),
          retailerService.getShiftConfigs(selectedStationId),
          retailerService.getDispensingPoints(selectedStationId),
        ]);
        setAssignments(assigns);
        setShiftConfigs(shiftOperationsService.mergeShiftConfigs(configs));
        setNozzles(points);
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load staff roster'));
    }
  }, [selectedStationId, statusFilter, search]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadStationStaffData());
    }
  }, [selectedStationId, loadStationStaffData]);

  const assignmentMap = useMemo(() => {
    const map = new Map<string, ShiftAssignmentResponse[]>();
    assignments.forEach((a) => {
      const list = map.get(a.staffProfileId) || [];
      list.push(a);
      map.set(a.staffProfileId, list);
    });
    return map;
  }, [assignments]);

  const openOnboardModal = () => {
    setEditingStaff(null);
    staffForm.resetFields();
    staffForm.setFieldsValue({
      stationId: selectedStationId,
      designation: 'Pump Attendant',
      preferredShiftType: 'MORNING',
      bunkManager: false,
      grantCorrectionApproval: false,
      sendActivationEmail: false,
    });
    setStaffModalOpen(true);
  };

  const openEditModal = (record: StaffProfileResponse) => {
    setEditingStaff(record);
    staffForm.setFieldsValue({
      stationId: record.stationId,
      firstName: record.firstName,
      lastName: record.lastName,
      email: record.email,
      phoneNumber: record.phoneNumber,
      designation: record.designation,
      preferredShiftType: record.preferredShiftType,
      emergencyContact: record.emergencyContact,
      bunkManager: Boolean(record.isBunkManager ?? record.bunkManager),
      grantCorrectionApproval: Boolean(record.hasCorrectionApprovalPermission),
    });
    setStaffModalOpen(true);
  };

  const handleSaveStaff = async (values: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      if (editingStaff) {
        await retailerService.updateStaff(editingStaff.id, {
          stationId: values.stationId as string,
          firstName: values.firstName as string,
          lastName: values.lastName as string,
          phoneNumber: values.phoneNumber as string,
          designation: values.designation as string,
          preferredShiftType: values.preferredShiftType as BackendShiftType,
          emergencyContact: values.emergencyContact as string,
          isBunkManager: Boolean(values.bunkManager),
          grantCorrectionApproval: Boolean(values.grantCorrectionApproval),
        });
        showToast.success('Staff profile & permissions updated');
      } else {
        await retailerService.onboardStaff({
          stationId: values.stationId as string,
          firstName: values.firstName as string,
          lastName: (values.lastName as string) || undefined,
          email: values.email as string,
          phoneNumber: (values.phoneNumber as string) || undefined,
          employeeCode: (values.employeeCode as string) || undefined,
          designation: (values.designation as string) || 'Pump Attendant',
          preferredShiftType: values.preferredShiftType as BackendShiftType,
          emergencyContact: (values.emergencyContact as string) || undefined,
          joiningDate: values.joiningDate ? (values.joiningDate as dayjs.Dayjs).format('YYYY-MM-DD') : undefined,
          bunkManager: Boolean(values.bunkManager),
          grantCorrectionApproval: Boolean(values.grantCorrectionApproval),
          initialPassword: (values.initialPassword as string) || undefined,
          sendActivationEmail: Boolean(values.sendActivationEmail),
        });
        showToast.success('Staff onboarded and user account provisioned');
      }
      setStaffModalOpen(false);
      await loadStationStaffData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save staff member'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (record: StaffProfileResponse) => {
    const active = record.isActive ?? record.active ?? true;
    try {
      await retailerService.updateStaffStatus(record.id, !active);
      showToast.success(`${record.fullName} ${!active ? 'activated' : 'deactivated'}`);
      await loadStationStaffData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update staff status'));
    }
  };

  const handleOpenAssignModal = (record: StaffProfileResponse) => {
    setAssignModalStaff(record);
    setAssignConflictError(null);
    assignForm.resetFields();
    const firstActiveConfig = shiftConfigs.find((c) => c.isActive ?? c.active ?? true) || shiftConfigs[0];
    assignForm.setFieldsValue({
      shiftConfigId: firstActiveConfig?.id,
      nozzleIds: [],
      shiftDate: dayjs(),
    });
  };

  const handleCreateAssignment = async (values: {
    shiftConfigId: string;
    nozzleIds?: string[];
    shiftDate: dayjs.Dayjs;
    notes?: string;
  }) => {
    if (!assignModalStaff || !selectedStationId) return;
    setAssignConflictError(null);

    const targetCfg = shiftConfigs.find((c) => c.id === values.shiftConfigId);
    if (!targetCfg) {
      setAssignConflictError('Please select a valid shift template.');
      return;
    }

    const shiftDateStr = values.shiftDate.format('YYYY-MM-DD');
    const selectedNozzleIds = values.nozzleIds && values.nozzleIds.length > 0 ? values.nozzleIds : [];

    const { staffConflicts, nozzleConflicts } = findAssignmentConflicts({
      shiftDate: shiftDateStr,
      shiftConfig: targetCfg,
      staffProfileId: assignModalStaff.id,
      nozzleIds: selectedNozzleIds,
      existingAssignments: assignments,
      shiftConfigs,
    });

    if (staffConflicts.length > 0 || nozzleConflicts.length > 0) {
      const msgs: string[] = [];
      if (staffConflicts.length > 0) {
        msgs.push(`${assignModalStaff.fullName} already has an overlapping shift (${staffConflicts[0].shiftName}) on ${shiftDateStr}.`);
      }
      if (nozzleConflicts.length > 0) {
        msgs.push(`Nozzle "${nozzleConflicts[0].dispensingPointName}" is already assigned to ${nozzleConflicts[0].staffName}.`);
      }
      setAssignConflictError(msgs.join(' '));
      return;
    }

    setSubmitting(true);
    try {
      if (selectedNozzleIds.length === 0) {
        await retailerService.createShiftAssignment({
          stationId: selectedStationId,
          shiftConfigId: values.shiftConfigId,
          staffProfileId: assignModalStaff.id,
          shiftDate: shiftDateStr,
          notes: values.notes,
        });
      } else {
        await Promise.all(
          selectedNozzleIds.map((nozzleId) =>
            retailerService.createShiftAssignment({
              stationId: selectedStationId,
              shiftConfigId: values.shiftConfigId,
              staffProfileId: assignModalStaff.id,
              dispensingPointId: nozzleId,
              shiftDate: shiftDateStr,
              notes: values.notes,
            })
          )
        );
      }
      showToast.success(`Shift & nozzle(s) assigned to ${assignModalStaff.fullName}`);
      setAssignModalStaff(null);
      await loadStationStaffData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to assign shift and nozzle'));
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
            <HugeIcon icon={UserGroupIcon} size={24} color="var(--primary-color)" />
            Staff Management
          </Title>
          <Text type="secondary">
            Onboard pump attendants & bunk managers, manage approval authority, and assign shifts & nozzles
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={setSelectedStationId}
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadStationStaffData()}>
            Refresh
          </Button>
          {canCreate && (
            <Button type="primary" icon={<HugeIcon icon={AddCircleIcon} size={16} />} onClick={openOnboardModal}>
              Onboard Staff
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Total Staff" value={staffList.length} prefix={<HugeIcon icon={UserGroupIcon} size={18} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Active Staff"
              value={staffList.filter((s) => s.isActive ?? s.active ?? true).length}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Bunk Managers"
              value={staffList.filter((s) => s.isBunkManager ?? s.bunkManager).length}
              prefix={<HugeIcon icon={Shield01Icon} size={18} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Approval Authorities"
              value={staffList.filter((s) => s.hasCorrectionApprovalPermission).length}
              valueStyle={{ color: '#2563eb' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="Station Staff Directory"
        extra={
          <Space wrap>
            <Input
              allowClear
              prefix={<HugeIcon icon={Search01Icon} size={15} />}
              placeholder="Search name, email or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 220 }}
            />
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 130 }}
              options={[
                { value: 'ALL', label: 'All Status' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
            />
          </Space>
        }
      >
        {staffList.length === 0 ? (
          <Empty description="No staff members onboarded for this station" />
        ) : (
          <Table
            rowKey="id"
            dataSource={staffList}
            scroll={{ x: 1050 }}
            pagination={{ pageSize: 10 }}
            columns={[
              {
                title: 'Employee & Contact',
                key: 'employee',
                render: (_, r) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {r.fullName} <Tag style={{ marginLeft: 4 }}>{r.employeeCode}</Tag>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {r.email} {r.phoneNumber ? `• ${r.phoneNumber}` : ''}
                    </Text>
                  </div>
                ),
              },
              {
                title: 'Station & Designation',
                key: 'station',
                render: (_, r) => (
                  <div>
                    <div>{r.stationName}</div>
                    <Space size={4} style={{ marginTop: 2 }}>
                      <Tag>{r.designation}</Tag>
                      {(r.isBunkManager ?? r.bunkManager) && <Tag color="purple">Bunk Manager</Tag>}
                      {r.hasCorrectionApprovalPermission && <Tag color="blue">Can Approve</Tag>}
                    </Space>
                  </div>
                ),
              },
              {
                title: 'Preferred Shift & Assigned Nozzles',
                key: 'assignments',
                render: (_, r) => {
                  const staffAssigns = assignmentMap.get(r.id) || [];
                  const recent = staffAssigns.slice(0, 2);
                  return (
                    <div>
                      <Tag color="cyan">{r.preferredShiftType}</Tag>
                      {recent.length > 0 ? (
                        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {recent.map((a) => (
                            <Text key={a.id} type="secondary" style={{ fontSize: 11 }}>
                              {a.shiftDate}: {a.shiftName} • {a.dispensingPointName || 'Station-wide'} ({a.status})
                            </Text>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>No shift assigned</div>
                      )}
                    </div>
                  );
                },
              },
              {
                title: 'Status',
                key: 'status',
                render: (_, r) => {
                  const active = r.isActive ?? r.active ?? true;
                  return <Tag color={active ? 'green' : 'default'}>{active ? 'ACTIVE' : 'INACTIVE'}</Tag>;
                },
              },
              {
                title: 'Actions',
                key: 'actions',
                render: (_, r) => {
                  const active = r.isActive ?? r.active ?? true;
                  return (
                    <Space size="small" wrap>
                      {canUpdate && (
                        <Button
                          size="small"
                          icon={<HugeIcon icon={Calendar01Icon} size={14} />}
                          onClick={() => handleOpenAssignModal(r)}
                        >
                          Assign Shift
                        </Button>
                      )}
                      {canUpdate && (
                        <Button size="small" icon={<HugeIcon icon={Edit02Icon} size={14} />} onClick={() => openEditModal(r)}>
                          Edit
                        </Button>
                      )}
                      {canUpdate && (
                        <Popconfirm
                          title={`${active ? 'Deactivate' : 'Activate'} ${r.fullName}?`}
                          onConfirm={() => void handleToggleActive(r)}
                        >
                          <Button size="small" danger={active}>
                            {active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </Popconfirm>
                      )}
                    </Space>
                  );
                },
              },
            ]}
          />
        )}
      </Card>

      {/* Onboard / Edit Staff Modal */}
      <Modal
        open={staffModalOpen}
        title={editingStaff ? `Edit Staff — ${editingStaff.fullName}` : 'Onboard New Staff Member'}
        onCancel={() => setStaffModalOpen(false)}
        footer={null}
        width={640}
        destroyOnClose
      >
        <Form form={staffForm} layout="vertical" onFinish={handleSaveStaff}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="firstName" label="First Name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="lastName" label="Last Name">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="email" label="Email (Login Username)" rules={[{ required: true, type: 'email' }]}>
                <Input disabled={Boolean(editingStaff)} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phoneNumber" label="Phone Number">
                <Input placeholder="+91 ..." />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="stationId" label="Assigned Station" rules={[{ required: true }]}>
                <Select options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="preferredShiftType" label="Preferred Shift">
                <Select options={SHIFT_TYPE_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="designation" label="Designation">
                <Input placeholder="Pump Attendant / Shift Lead" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="emergencyContact" label="Emergency Contact">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          {!editingStaff && (
            <Row gutter={12}>
              <Col span={8}>
                <Form.Item name="employeeCode" label="Employee Code">
                  <Input placeholder="Auto if empty" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="joiningDate" label="Joining Date">
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="initialPassword" label="Initial Password">
                  <Input.Password placeholder="Auto if empty" />
                </Form.Item>
              </Col>
            </Row>
          )}

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="bunkManager" label="Bunk Manager Role" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="grantCorrectionApproval"
                label="Correction Approval Permission"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
            {!editingStaff && (
              <Col span={8}>
                <Form.Item name="sendActivationEmail" label="Send Activation Email" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
            )}
          </Row>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Button onClick={() => setStaffModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingStaff ? 'Save Changes' : 'Onboard Staff'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Assign Shift & Nozzle Modal */}
      <Modal
        open={Boolean(assignModalStaff)}
        title={`Assign Shift & Nozzle — ${assignModalStaff?.fullName || ''}`}
        onCancel={() => setAssignModalStaff(null)}
        footer={null}
        destroyOnClose
      >
        <Form form={assignForm} layout="vertical" onFinish={handleCreateAssignment}>
          {assignConflictError && (
            <Alert type="error" showIcon message="Assignment Conflict" description={assignConflictError} style={{ marginBottom: 12 }} />
          )}
          <Form.Item name="shiftDate" label="Shift Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="shiftConfigId" label="Shift Template" rules={[{ required: true }]}>
            <Select
              placeholder="Select configured shift"
              options={shiftConfigs
                .filter((sc) => sc.isActive ?? sc.active ?? true)
                .map((sc) => ({
                  value: sc.id,
                  label: `${sc.name} (${formatTime12h(sc.startTime)} - ${formatTime12h(sc.endTime)})${
                    isOvernightShift(sc.startTime, sc.endTime) ? ' [Overnight]' : ''
                  }`,
                }))}
            />
          </Form.Item>
          <Form.Item name="nozzleIds" label="Assigned Nozzles (Select one or multiple)">
            <Select
              mode="multiple"
              allowClear
              placeholder="Select nozzle(s) (optional)"
              options={nozzles
                .filter((n) => n.isActive ?? n.active ?? true)
                .map((n) => ({ value: n.id, label: `${n.pointCode} — ${n.name}` }))}
            />
          </Form.Item>
          <Form.Item name="notes" label="Assignment Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setAssignModalStaff(null)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Assign Staff to Shift
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

