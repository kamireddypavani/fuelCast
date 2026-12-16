// src/components/retailer/staff/DutyAssignmentDrawer.tsx
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Divider,
  Drawer,
  Flex,
  Form,
  Input,
  Select,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { CalendarPlus } from 'lucide-react';
import { formatTime12h } from '../../../utils/shiftCalculations';
import { checkDutyAssignmentConflicts } from '../../../utils/shiftTimeline';
import { getApiErrorMessage } from '../../../services/apiClient';
import { showToast } from '../../../utils/toast';
import type { ManagedPump } from '../../../types/nozzleManagement';
import type {
  DutyAssignmentFormPayload,
  DutyAssignmentItem,
  ShiftConfigurationItem,
  StaffDirectoryItem,
} from '../../../types/staffManagement';

const { Text } = Typography;

interface DutyAssignmentDrawerProps {
  open: boolean;
  editingAssignment: DutyAssignmentItem | null;
  prefillDate: string;
  prefillPumpId?: string;
  prefillShiftConfigId?: string;
  shifts: ShiftConfigurationItem[];
  staffList: StaffDirectoryItem[];
  pumps: ManagedPump[];
  existingAssignments: DutyAssignmentItem[];
  onClose: () => void;
  onSubmit: (
    payload: DutyAssignmentFormPayload,
    editingAssignment: DutyAssignmentItem | null
  ) => Promise<void>;
}

export const DutyAssignmentDrawer: React.FC<DutyAssignmentDrawerProps> = (props) => {
  const { open, editingAssignment, prefillDate, prefillPumpId, prefillShiftConfigId, onClose } = props;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      destroyOnClose
      title={
        <Flex align="center" gap={8}>
          <CalendarPlus size={18} color="var(--primary-color)" />
          <span>
            {editingAssignment
              ? `Duty Assignment — ${editingAssignment.staffName}`
              : 'Assign Staff to Shift & Nozzles'}
          </span>
        </Flex>
      }
      styles={{ body: { display: 'flex', flexDirection: 'column', paddingBottom: 0 } }}
    >
      {open && (
        <DutyAssignmentDrawerBody
          key={
            editingAssignment
              ? editingAssignment.id
              : `new-${prefillDate}-${prefillPumpId || 'any'}-${prefillShiftConfigId || 'any'}`
          }
          {...props}
        />
      )}
    </Drawer>
  );
};

const DutyAssignmentDrawerBody: React.FC<DutyAssignmentDrawerProps> = ({
  editingAssignment,
  prefillDate,
  prefillPumpId,
  prefillShiftConfigId,
  shifts,
  staffList,
  pumps,
  existingAssignments,
  onClose,
  onSubmit,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const isLocked = Boolean(
    editingAssignment &&
      (editingAssignment.backendStatus === 'COMPLETED' || editingAssignment.backendStatus === 'ACTIVE')
  );

  const activeShifts = shifts.filter((s) => s.isActive);
  const activeStaff = staffList.filter((s) => s.isActive);
  const activePumps = pumps.filter((p) => p.isActive);

  const initialShiftId =
    editingAssignment?.shiftConfigId || prefillShiftConfigId || activeShifts[0]?.id;
  const initialPumpIds = editingAssignment?.pumpId
    ? [editingAssignment.pumpId]
    : prefillPumpId
      ? [prefillPumpId]
      : activePumps[0]
        ? [activePumps[0].id]
        : [];
  const initialNozzles = editingAssignment?.dispensingPointId
    ? [editingAssignment.dispensingPointId]
    : [];

  const watchedDate = Form.useWatch('shiftDate', form) as dayjs.Dayjs | undefined;
  const watchedShiftId = Form.useWatch('shiftConfigId', form) as string | undefined;
  const watchedStaffId = Form.useWatch('staffProfileId', form) as string | undefined;
  const rawWatchedPumpIds = Form.useWatch('pumpIds', form) as string[] | undefined;
  const watchedPumpIds = useMemo(() => rawWatchedPumpIds || [], [rawWatchedPumpIds]);
  const rawWatchedNozzleIds = Form.useWatch('nozzleIds', form) as string[] | undefined;
  const watchedNozzleIds = useMemo(() => rawWatchedNozzleIds || [], [rawWatchedNozzleIds]);

  const selectedShift = shifts.find((s) => s.id === watchedShiftId);
  const selectedStaff = staffList.find((s) => s.id === watchedStaffId);
  const selectedPumps = useMemo(
    () => pumps.filter((p) => watchedPumpIds.includes(p.id)),
    [pumps, watchedPumpIds]
  );

  const activeNozzlesAcrossSelectedPumps = useMemo(
    () => selectedPumps.flatMap((p) => p.nozzles.filter((n) => n.isActive)),
    [selectedPumps]
  );

  const { preferredStaff, otherStaff } = useMemo(() => {
    const pref: StaffDirectoryItem[] = [];
    const other: StaffDirectoryItem[] = [];
    activeStaff.forEach((st) => {
      const matchesPref =
        selectedShift &&
        (st.preferredShiftId === selectedShift.id || st.preferredShiftType === selectedShift.shiftType);
      if (matchesPref) pref.push(st);
      else other.push(st);
    });
    return { preferredStaff: pref, otherStaff: other };
  }, [activeStaff, selectedShift]);

  const nozzleAvailability = useMemo(() => {
    const map = new Map<string, { available: boolean; assignedTo?: string }>();
    if (!selectedShift || !watchedDate) return map;

    const dateStr = watchedDate.format('YYYY-MM-DD');
    activeNozzlesAcrossSelectedPumps.forEach((n) => {
      const { nozzleConflicts } = checkDutyAssignmentConflicts({
        shiftDate: dateStr,
        shiftConfig: selectedShift,
        staffProfileId: watchedStaffId || '',
        nozzleIds: [n.id],
        existingAssignments,
        shiftConfigs: shifts,
        excludeAssignmentId: editingAssignment?.id,
      });
      if (nozzleConflicts.length > 0) {
        map.set(n.id, { available: false, assignedTo: nozzleConflicts[0].staffName });
      } else {
        map.set(n.id, { available: true });
      }
    });
    return map;
  }, [
    selectedShift,
    watchedDate,
    activeNozzlesAcrossSelectedPumps,
    watchedStaffId,
    existingAssignments,
    shifts,
    editingAssignment?.id,
  ]);

  const liveConflictWarning = useMemo(() => {
    if (!selectedShift || !watchedDate || !watchedStaffId) return null;
    const { staffConflicts, nozzleConflicts } = checkDutyAssignmentConflicts({
      shiftDate: watchedDate.format('YYYY-MM-DD'),
      shiftConfig: selectedShift,
      staffProfileId: watchedStaffId,
      nozzleIds: watchedNozzleIds,
      existingAssignments,
      shiftConfigs: shifts,
      excludeAssignmentId: editingAssignment?.id,
    });
    if (staffConflicts.length > 0) {
      return `${selectedStaff?.fullName || 'Staff'} already has an overlapping shift (${staffConflicts[0].shiftName}).`;
    }
    if (nozzleConflicts.length > 0) {
      return `Nozzle "${nozzleConflicts[0].nozzleCode || ''}" is already assigned to ${nozzleConflicts[0].staffName}.`;
    }
    return null;
  }, [
    selectedShift,
    watchedDate,
    watchedStaffId,
    watchedNozzleIds,
    existingAssignments,
    shifts,
    editingAssignment?.id,
    selectedStaff?.fullName,
  ]);

  const handlePumpSelectionChange = (nextPumpIds: string[]) => {
    const allowedNozzles = new Set(
      pumps
        .filter((p) => nextPumpIds.includes(p.id))
        .flatMap((p) => p.nozzles.map((n) => n.id))
    );
    const retainedNozzles = watchedNozzleIds.filter((id) => allowedNozzles.has(id));
    form.setFieldValue('nozzleIds', retainedNozzles);
  };

  const handleFinish = async (values: {
    shiftDate: dayjs.Dayjs;
    shiftConfigId: string;
    staffProfileId: string;
    pumpIds: string[];
    nozzleIds: string[];
    notes?: string;
  }) => {
    if (isLocked) return;
    setSubmitting(true);
    try {
      await onSubmit(
        {
          shiftDate: values.shiftDate.format('YYYY-MM-DD'),
          shiftConfigId: values.shiftConfigId,
          staffProfileId: values.staffProfileId,
          pumpIds: values.pumpIds,
          nozzleIds: values.nozzleIds,
          notes: values.notes,
        },
        editingAssignment
      );
      onClose();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save duty assignment'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleFinish}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}
      initialValues={{
        shiftDate: dayjs(editingAssignment?.shiftDate || prefillDate, 'YYYY-MM-DD'),
        shiftConfigId: initialShiftId,
        staffProfileId: editingAssignment?.staffProfileId,
        pumpIds: initialPumpIds,
        nozzleIds: initialNozzles,
        notes: editingAssignment?.notes,
      }}
    >
      <div>
        {isLocked && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 14 }}
            message={`Assignment ${editingAssignment?.operationalStatus}`}
            description="Completed or ongoing shift assignments cannot be modified here."
          />
        )}

        {liveConflictWarning && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 14 }}
            message="Assignment Conflict"
            description={liveConflictWarning}
          />
        )}

        <Form.Item name="shiftDate" label="Assignment Date" rules={[{ required: true }]}>
          <DatePicker style={{ width: '100%' }} disabled={isLocked} />
        </Form.Item>

        <Form.Item name="shiftConfigId" label="Shift" rules={[{ required: true, message: 'Select a shift' }]}>
          <Select
            disabled={isLocked}
            placeholder="Select configured shift"
            options={activeShifts.map((s) => ({
              value: s.id,
              label: `${s.name} (${formatTime12h(s.startTime)} – ${formatTime12h(s.endTime)})${s.isOvernight ? ' · Overnight' : ''}`,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="staffProfileId"
          label="Staff Member"
          rules={[{ required: true, message: 'Select an active staff member' }]}
        >
          <Select
            showSearch
            disabled={isLocked}
            optionFilterProp="label"
            placeholder="Select active staff member"
            options={[
              ...(preferredStaff.length > 0
                ? [
                    {
                      label: 'Preferred for Selected Shift',
                      options: preferredStaff.map((s) => ({
                        value: s.id,
                        label: `${s.fullName} (${s.formattedWhatsApp})`,
                      })),
                    },
                  ]
                : []),
              ...(otherStaff.length > 0
                ? [
                    {
                      label: 'Other Active Staff',
                      options: otherStaff.map((s) => ({
                        value: s.id,
                        label: `${s.fullName} (Prefers: ${s.preferredShiftName})`,
                      })),
                    },
                  ]
                : []),
            ]}
          />
        </Form.Item>

        <Form.Item
          name="pumpIds"
          label="Pump Selection (Single or Multiple Pumps)"
          rules={[{ required: true, message: 'Select at least one pump' }]}
        >
          <Select
            mode="multiple"
            disabled={isLocked}
            placeholder="Select active pump(s)"
            onChange={handlePumpSelectionChange}
            options={activePumps.map((p) => ({
              value: p.id,
              label: `${p.pumpName} (${p.pumpCode}) · ${p.nozzles.filter((n) => n.isActive).length} active nozzles`,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="nozzleIds"
          label="Assign Nozzles"
          rules={[{ required: true, message: 'Select at least one nozzle' }]}
        >
          <Select
            mode="multiple"
            disabled={isLocked || selectedPumps.length === 0}
            placeholder="Select one or more active nozzles"
            optionLabelProp="label"
          >
            {selectedPumps.map((pump) => (
              <Select.OptGroup key={pump.id} label={`${pump.pumpName} (${pump.pumpCode})`}>
                {pump.nozzles
                  .filter((n) => n.isActive)
                  .map((n) => {
                    const avail = nozzleAvailability.get(n.id);
                    const disabled = avail ? !avail.available : false;
                    return (
                      <Select.Option
                        key={n.id}
                        value={n.id}
                        disabled={disabled}
                        label={`${n.pointCode} – ${n.fuelLabel}`}
                      >
                        <Flex justify="space-between" align="center" gap={6}>
                          <span>
                            <strong>{n.pointCode}</strong> ({n.name}) — {n.fuelLabel} · {n.tankName}
                          </span>
                          <Tag color={disabled ? 'error' : 'success'} style={{ margin: 0, fontSize: 11 }}>
                            {disabled ? `Assigned (${avail?.assignedTo})` : 'Available'}
                          </Tag>
                        </Flex>
                      </Select.Option>
                    );
                  })}
              </Select.OptGroup>
            ))}
          </Select>
        </Form.Item>

        <Form.Item name="notes" label="Assignment Remarks (Optional)">
          <Input.TextArea rows={2} disabled={isLocked} placeholder="Shift handover or pump notes..." />
        </Form.Item>

        {/* Compact Assignment Summary */}
        {selectedStaff && selectedShift && selectedPumps.length > 0 && watchedNozzleIds.length > 0 && (
          <Descriptions
            bordered
            column={1}
            size="small"
            title={<Text strong style={{ fontSize: 13 }}>Assignment Summary</Text>}
            style={{ marginBottom: 14 }}
          >
            <Descriptions.Item label="Staff">{selectedStaff.fullName}</Descriptions.Item>
            <Descriptions.Item label="Date">
              {watchedDate ? watchedDate.format('DD MMMM YYYY') : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Shift">
              {selectedShift.name} ({formatTime12h(selectedShift.startTime)} – {formatTime12h(selectedShift.endTime)})
            </Descriptions.Item>
            <Descriptions.Item label="Pump(s)">
              {selectedPumps.map((p) => p.pumpName).join(', ')}
            </Descriptions.Item>
            <Descriptions.Item label={`Assigned Nozzles (${watchedNozzleIds.length})`}>
              {watchedNozzleIds
                .map((id) => {
                  const nz = activeNozzlesAcrossSelectedPumps.find((n) => n.id === id);
                  return nz ? `${nz.pointCode} – ${nz.fuelLabel}` : id;
                })
                .join(', ')}
            </Descriptions.Item>
          </Descriptions>
        )}
      </div>

      <Divider style={{ margin: '12px 0 0' }} />
      <div
        style={{
          position: 'sticky',
          bottom: 0,
          background: 'var(--panel-bg)',
          padding: '12px 0',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 8,
        }}
      >
        <Button onClick={onClose} disabled={submitting}>
          {isLocked ? 'Close' : 'Cancel'}
        </Button>
        {!isLocked && (
          <Button
            type="primary"
            htmlType="submit"
            loading={submitting}
            disabled={Boolean(liveConflictWarning)}
          >
            {editingAssignment ? 'Save Assignment' : 'Assign Staff'}
          </Button>
        )}
      </div>
    </Form>
  );
};
