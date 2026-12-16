// src/components/retailer/staff/StaffFormDrawer.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Drawer,
  Flex,
  Form,
  Input,
  Select,
  Space,
  Spin,
  Typography,
} from 'antd';
import { Clock, Moon, Sun, Sunrise, UserPlus } from 'lucide-react';
import { staffManagementService } from '../../../services/staffManagementService';
import { getApiErrorMessage } from '../../../services/apiClient';
import { showToast } from '../../../utils/toast';
import { formatTime12h } from '../../../utils/shiftCalculations';
import { formatDurationHours } from '../../../utils/shiftTimeline';
import type { BackendShiftType, StationResponse } from '../../../types/api';
import type {
  ShiftConfigurationItem,
  StaffDirectoryItem,
  StaffFormPayload,
} from '../../../types/staffManagement';

const { Text } = Typography;

interface StaffFormDrawerProps {
  open: boolean;
  editingStaff: StaffDirectoryItem | null;
  stations: StationResponse[];
  defaultStationId?: string;
  initialShifts: ShiftConfigurationItem[];
  onClose: () => void;
  onGoToShifts: () => void;
  onSubmit: (payload: StaffFormPayload, editingStaff: StaffDirectoryItem | null) => Promise<void>;
}

const COUNTRY_CODES = [
  { value: '+91', label: '+91 (IN)' },
  { value: '+971', label: '+971 (AE)' },
  { value: '+1', label: '+1 (US)' },
  { value: '+44', label: '+44 (UK)' },
  { value: '+65', label: '+65 (SG)' },
];

function getShiftIcon(shiftType: BackendShiftType) {
  switch (shiftType) {
    case 'MORNING':
      return <Sunrise size={14} color="#16a34a" />;
    case 'AFTERNOON':
    case 'EVENING':
      return <Sun size={14} color="#2563eb" />;
    case 'NIGHT':
      return <Moon size={14} color="#7c3aed" />;
    default:
      return <Clock size={14} color="#d97706" />;
  }
}

export const StaffFormDrawer: React.FC<StaffFormDrawerProps> = (props) => {
  const { open, editingStaff, defaultStationId, onClose } = props;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={480}
      destroyOnClose
      title={
        <Flex align="center" gap={10}>
          <UserPlus size={18} color="var(--primary-color)" />
          <div>
            <div>{editingStaff ? 'Edit Staff Member' : 'Onboard Staff Member'}</div>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 400 }}>
              {editingStaff
                ? 'Update station assignment, WhatsApp number, and preferred shift.'
                : 'Add station personnel for daily shift and nozzle duty allocation.'}
            </Text>
          </div>
        </Flex>
      }
      styles={{
        body: { display: 'flex', flexDirection: 'column', paddingBottom: 0 },
      }}
    >
      {open && (
        <StaffFormDrawerBody
          key={editingStaff ? editingStaff.id : `new-staff-${defaultStationId || 'none'}`}
          {...props}
        />
      )}
    </Drawer>
  );
};

const StaffFormDrawerBody: React.FC<StaffFormDrawerProps> = ({
  editingStaff,
  stations,
  defaultStationId,
  initialShifts,
  onClose,
  onGoToShifts,
  onSubmit,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [stationShifts, setStationShifts] = useState<ShiftConfigurationItem[]>(initialShifts);

  const activeShifts = stationShifts.filter((s) => s.isActive);

  const handleStationChange = async (nextStationId: string) => {
    form.setFieldValue('preferredShiftId', undefined);
    setShiftsLoading(true);
    try {
      const loaded = await staffManagementService.getStationShiftsOnly(nextStationId);
      setStationShifts(loaded);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load shifts for selected station'));
      setStationShifts([]);
    } finally {
      setShiftsLoading(false);
    }
  };

  const handleFinish = async (values: {
    fullName: string;
    countryCode: string;
    phoneNumber: string;
    stationId: string;
    preferredShiftId: string;
  }) => {
    const selectedShift = activeShifts.find((s) => s.id === values.preferredShiftId);
    if (!selectedShift) {
      showToast.error('Please select a valid active shift for this station.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          fullName: values.fullName.trim(),
          countryCode: values.countryCode,
          phoneNumber: values.phoneNumber.trim(),
          stationId: values.stationId,
          preferredShiftId: selectedShift.id,
          preferredShiftType: selectedShift.shiftType,
        },
        editingStaff
      );
      form.resetFields();
      onClose();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save staff member'));
    } finally {
      setSubmitting(false);
    }
  };

  const initialStationId = editingStaff?.stationId || defaultStationId || stations[0]?.id;
  const initialActiveShiftId =
    editingStaff?.preferredShiftId && activeShifts.some((s) => s.id === editingStaff.preferredShiftId)
      ? editingStaff.preferredShiftId
      : activeShifts[0]?.id;

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleFinish}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}
      initialValues={
        editingStaff
          ? {
              fullName: editingStaff.fullName,
              countryCode: editingStaff.countryCode,
              phoneNumber: editingStaff.phoneNumber,
              stationId: initialStationId,
              preferredShiftId: initialActiveShiftId,
            }
          : {
              countryCode: '+91',
              stationId: initialStationId,
              preferredShiftId: activeShifts[0]?.id,
            }
      }
    >
      <div>
        {editingStaff?.hasActiveShiftOrPendingHandover && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message="Active Shift or Handover In Progress"
            description="Station transfer is blocked until current shifts and handovers are completed."
          />
        )}

        <Form.Item
          name="fullName"
          label="Full Name"
          rules={[
            { required: true, message: 'Enter staff full name' },
            { min: 2, message: 'Name must be at least 2 characters' },
          ]}
        >
          <Input placeholder="e.g. Ramesh Kumar" size="large" />
        </Form.Item>

        <Form.Item label="WhatsApp Number" required style={{ marginBottom: 18 }}>
          <Space.Compact style={{ width: '100%' }}>
            <Form.Item name="countryCode" noStyle rules={[{ required: true }]}>
              <Select style={{ width: 115 }} size="large" options={COUNTRY_CODES} />
            </Form.Item>
            <Form.Item
              name="phoneNumber"
              noStyle
              rules={[
                { required: true, message: 'Enter WhatsApp number' },
                { pattern: /^\d{7,15}$/, message: 'Enter 7 to 15 digits' },
              ]}
            >
              <Input placeholder="9876543210" size="large" maxLength={15} />
            </Form.Item>
          </Space.Compact>
        </Form.Item>

        <Form.Item
          name="stationId"
          label="Assigned Station"
          rules={[{ required: true, message: 'Select a station' }]}
        >
          <Select
            size="large"
            disabled={Boolean(editingStaff?.hasActiveShiftOrPendingHandover)}
            onChange={(val) => void handleStationChange(val)}
            options={stations.map((s) => ({
              value: s.id,
              label: `${s.name} (${s.stationCode})`,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="preferredShiftId"
          label="Preferred Shift"
          rules={[{ required: true, message: 'Select an active preferred shift' }]}
        >
          <Select
            size="large"
            loading={shiftsLoading}
            notFoundContent={shiftsLoading ? <Spin size="small" /> : 'No active shifts configured'}
            placeholder="Select preferred shift"
            optionLabelProp="label"
          >
            {activeShifts.map((s) => (
              <Select.Option key={s.id} value={s.id} label={s.name}>
                <Flex align="center" gap={10} style={{ padding: '4px 0' }}>
                  {getShiftIcon(s.shiftType)}
                  <div>
                    <div style={{ fontWeight: 600, lineHeight: 1.2 }}>{s.name}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {formatTime12h(s.startTime)} – {formatTime12h(s.endTime)} · {formatDurationHours(s.durationMinutes)}
                    </Text>
                  </div>
                </Flex>
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        {!shiftsLoading && activeShifts.length === 0 && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 14 }}
            message="No Active Shifts Configured"
            description="Configure at least one active shift for this station before onboarding staff."
            action={
              <Button
                size="small"
                type="primary"
                onClick={() => {
                  onClose();
                  onGoToShifts();
                }}
              >
                Configure Shifts
              </Button>
            }
          />
        )}

        <Alert
          type="info"
          showIcon
          message="Daily pump and nozzle assignments can be managed through the Duty Roster."
          style={{ marginTop: 4 }}
        />
      </div>

      {/* Sticky Footer */}
      <div
        style={{
          position: 'sticky',
          bottom: 0,
          background: 'var(--panel-bg)',
          borderTop: '1px solid var(--border-color)',
          padding: '12px 0',
          marginTop: 20,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 8,
        }}
      >
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="primary"
          htmlType="submit"
          loading={submitting}
          disabled={activeShifts.length === 0}
        >
          {editingStaff ? 'Save Changes' : 'Onboard Staff'}
        </Button>
      </div>
    </Form>
  );
};
