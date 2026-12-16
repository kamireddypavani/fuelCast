// src/components/retailer/staff/ShiftFormDrawer.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Col,
  Divider,
  Drawer,
  Flex,
  Form,
  Input,
  Row,
  Segmented,
  Space,
  Switch,
  Tag,
  TimePicker,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { Clock, Moon, Sun, Sunrise } from 'lucide-react';
import {
  calculateShiftDurationMinutes,
  doShiftTimesOverlap,
  isOvernightShift,
} from '../../../utils/shiftCalculations';
import { formatDurationHours } from '../../../utils/shiftTimeline';
import { getApiErrorMessage } from '../../../services/apiClient';
import { showToast } from '../../../utils/toast';
import type { BackendShiftType } from '../../../types/api';
import type { ShiftConfigFormPayload, ShiftConfigurationItem } from '../../../types/staffManagement';

const { Text } = Typography;

interface ShiftFormDrawerProps {
  open: boolean;
  editingShift: ShiftConfigurationItem | null;
  existingShifts: ShiftConfigurationItem[];
  onClose: () => void;
  onSubmit: (payload: ShiftConfigFormPayload, editingShift: ShiftConfigurationItem | null) => Promise<void>;
}

const SHIFT_TYPES: { value: BackendShiftType; label: React.ReactNode }[] = [
  {
    value: 'MORNING',
    label: (
      <Space size={5}>
        <Sunrise size={13} color="#16a34a" />
        <span>Morning</span>
      </Space>
    ),
  },
  {
    value: 'AFTERNOON',
    label: (
      <Space size={5}>
        <Sun size={13} color="#2563eb" />
        <span>Afternoon</span>
      </Space>
    ),
  },
  {
    value: 'NIGHT',
    label: (
      <Space size={5}>
        <Moon size={13} color="#7c3aed" />
        <span>Night</span>
      </Space>
    ),
  },
  {
    value: 'CUSTOM',
    label: (
      <Space size={5}>
        <Clock size={13} color="#d97706" />
        <span>Custom</span>
      </Space>
    ),
  },
];

export const ShiftFormDrawer: React.FC<ShiftFormDrawerProps> = (props) => {
  const { open, editingShift, onClose } = props;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={460}
      destroyOnClose
      title={
        <Flex align="center" gap={8}>
          <Clock size={18} color="var(--primary-color)" />
          <span>{editingShift ? `Edit Shift — ${editingShift.name}` : 'Add Shift Configuration'}</span>
        </Flex>
      }
      styles={{ body: { display: 'flex', flexDirection: 'column', paddingBottom: 0 } }}
    >
      {open && (
        <ShiftFormDrawerBody
          key={editingShift ? editingShift.id : 'new-shift'}
          {...props}
        />
      )}
    </Drawer>
  );
};

const ShiftFormDrawerBody: React.FC<ShiftFormDrawerProps> = ({
  editingShift,
  existingShifts,
  onClose,
  onSubmit,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const watchedStart = Form.useWatch('startTime', form) as dayjs.Dayjs | undefined;
  const watchedEnd = Form.useWatch('endTime', form) as dayjs.Dayjs | undefined;

  const startStr = watchedStart ? watchedStart.format('HH:mm:ss') : undefined;
  const endStr = watchedEnd ? watchedEnd.format('HH:mm:ss') : undefined;
  const isZeroDuration = Boolean(startStr && endStr && startStr === endStr);
  const durationMins = startStr && endStr && !isZeroDuration ? calculateShiftDurationMinutes(startStr, endStr) : 0;
  const overnight = Boolean(startStr && endStr && !isZeroDuration && isOvernightShift(startStr, endStr));

  const overlappingShifts =
    startStr && endStr && !isZeroDuration
      ? existingShifts.filter(
          (s) => s.id !== editingShift?.id && s.isActive && doShiftTimesOverlap(startStr, endStr, s.startTime, s.endTime)
        )
      : [];

  const handleFinish = async (values: {
    name: string;
    shiftType: BackendShiftType;
    startTime: dayjs.Dayjs;
    endTime: dayjs.Dayjs;
    isActive: boolean;
  }) => {
    const startFormatted = values.startTime.format('HH:mm:ss');
    const endFormatted = values.endTime.format('HH:mm:ss');
    if (startFormatted === endFormatted) {
      showToast.error('Start time and end time cannot be the same (zero-duration shift).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          name: values.name.trim(),
          shiftType: values.shiftType,
          startTime: startFormatted,
          endTime: endFormatted,
          isActive: Boolean(values.isActive),
        },
        editingShift
      );
      onClose();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save shift configuration'));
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
      initialValues={
        editingShift
          ? {
              name: editingShift.name,
              shiftType: editingShift.shiftType === 'EVENING' ? 'CUSTOM' : editingShift.shiftType,
              startTime: dayjs(editingShift.startTime, 'HH:mm:ss'),
              endTime: dayjs(editingShift.endTime, 'HH:mm:ss'),
              isActive: editingShift.isActive,
            }
          : {
              shiftType: 'MORNING',
              startTime: dayjs('06:00', 'HH:mm'),
              endTime: dayjs('14:00', 'HH:mm'),
              isActive: true,
            }
      }
    >
      <div>
        {editingShift && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message="Historical Records Preserved"
            description="Updating shift timings applies to upcoming assignments and does not alter past completed shift logs."
          />
        )}

        <Form.Item
          name="name"
          label="Shift Name"
          rules={[
            { required: true, message: 'Enter shift name' },
            {
              validator: async (_, val: string) => {
                if (!val) return;
                const norm = val.trim().toLowerCase();
                if (existingShifts.some((s) => s.id !== editingShift?.id && s.name.trim().toLowerCase() === norm)) {
                  throw new Error('A shift with this name already exists');
                }
              },
            },
          ]}
        >
          <Input placeholder="e.g. Morning Shift, Additional Staffing" size="large" />
        </Form.Item>

        <Form.Item
          name="shiftType"
          label="Shift Type"
          rules={[{ required: true, message: 'Select shift type' }]}
        >
          <Segmented block options={SHIFT_TYPES} />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="startTime" label="Start Time" rules={[{ required: true }]}>
              <TimePicker format="hh:mm A" use12Hours size="large" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="endTime" label="End Time" rules={[{ required: true }]}>
              <TimePicker format="hh:mm A" use12Hours size="large" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        {isZeroDuration ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 14 }}
            message="Invalid Shift Timings"
            description="Start time and end time cannot be identical."
          />
        ) : (
          startStr &&
          endStr && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                marginBottom: 14,
              }}
            >
              <Flex justify="space-between" align="center">
                <Text type="secondary" style={{ fontSize: 13 }}>Calculated Duration</Text>
                <Flex align="center" gap={6}>
                  <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                    {formatDurationHours(durationMins)}
                  </Tag>
                  {overnight && (
                    <Tag color="purple" icon={<Moon size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />} style={{ margin: 0 }}>
                      Next Day
                    </Tag>
                  )}
                </Flex>
              </Flex>
            </div>
          )
        )}

        {overlappingShifts.length > 0 && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message={`Overlaps with ${overlappingShifts.map((s) => s.name).join(', ')}`}
            description="Overlapping shift templates are permitted for additional peak-hour staffing. Daily Duty Roster will still prevent individual staff or nozzle double-booking."
          />
        )}

        <Form.Item name="isActive" label="Active Status" valuePropName="checked">
          <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
        </Form.Item>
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
          Cancel
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting} disabled={isZeroDuration}>
          {editingShift ? 'Save Shift Changes' : 'Save Shift'}
        </Button>
      </div>
    </Form>
  );
};
