// src/components/retailer/staff/StaffProfileDrawer.tsx
import React from 'react';
import {
  Avatar,
  Badge,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Flex,
  Space,
  Tag,
  Typography,
} from 'antd';
import { Edit3, ExternalLink, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getInitials } from '../../../utils/shiftTimeline';
import { StaffActivityTimeline } from './StaffActivityTimeline';
import type { StaffDirectoryItem } from '../../../types/staffManagement';

const { Title, Text } = Typography;

interface StaffProfileDrawerProps {
  staff: StaffDirectoryItem | null;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: (staff: StaffDirectoryItem) => void;
}

export const StaffProfileDrawer: React.FC<StaffProfileDrawerProps> = ({
  staff,
  canUpdate,
  onClose,
  onEdit,
}) => {
  const navigate = useNavigate();

  if (!staff) return null;

  return (
    <Drawer
      open={Boolean(staff)}
      onClose={onClose}
      width={560}
      title="Staff Profile"
      extra={
        canUpdate && (
          <Button
            size="small"
            icon={<Edit3 size={13} />}
            onClick={() => {
              onClose();
              onEdit(staff);
            }}
          >
            Edit Staff
          </Button>
        )
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Profile Header */}
        <Flex align="center" gap={14}>
          <Avatar
            size={56}
            style={{
              backgroundColor: staff.isActive ? 'var(--primary-color)' : '#64748b',
              fontSize: 20,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {getInitials(staff.fullName)}
          </Avatar>

          <div style={{ flex: 1 }}>
            <Flex align="center" gap={8} wrap="wrap">
              <Title level={5} style={{ margin: 0 }}>
                {staff.fullName}
              </Title>
              <Tag color={staff.isActive ? 'success' : 'default'} style={{ margin: 0 }}>
                {staff.isActive ? 'Active' : 'Inactive'}
              </Tag>
            </Flex>
            <Text type="secondary" style={{ fontSize: 13, display: 'block', marginTop: 2 }}>
              {staff.stationName}
            </Text>
            <Flex align="center" gap={12} wrap="wrap" style={{ marginTop: 6 }}>
              <Space size={5}>
                <MessageCircle size={13} color="#16a34a" />
                <Text style={{ fontSize: 12.5 }}>{staff.formattedWhatsApp}</Text>
              </Space>
              <Badge
                status={
                  staff.dutyStatus === 'On Duty'
                    ? 'success'
                    : staff.dutyStatus === 'Off Duty'
                      ? 'default'
                      : staff.dutyStatus === 'Scheduled'
                        ? 'processing'
                        : 'warning'
                }
                text={<span style={{ fontSize: 12.5 }}>{staff.dutyStatus}</span>}
              />
            </Flex>
          </div>
        </Flex>

        <Divider style={{ margin: '2px 0' }} />

        {/* Current Assignment */}
        <div>
          <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 10 }}>
            Current Assignment &amp; Operational Status
          </Text>
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Preferred Shift">
              {staff.preferredShiftName} ({staff.preferredShiftTimings})
            </Descriptions.Item>
            <Descriptions.Item label="Today's Assigned Shift">
              {staff.todayShiftName || 'Unassigned'}
            </Descriptions.Item>
            <Descriptions.Item label="Shift Timings">
              {staff.todayShiftTimings || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Assigned Pump(s)">
              {staff.currentPumpNames.length > 0 ? staff.currentPumpNames.join(', ') : 'Unassigned'}
            </Descriptions.Item>
            <Descriptions.Item label="Assigned Nozzles">
              {staff.currentNozzleLabels.length > 0 ? (
                <Space wrap size={[4, 4]}>
                  {staff.currentNozzleLabels.map((n) => (
                    <Tag key={n} color="blue" style={{ margin: 0 }}>
                      {n}
                    </Tag>
                  ))}
                </Space>
              ) : (
                'Unassigned'
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Opening Reading Verification">
              {staff.openingVerificationStatus}
            </Descriptions.Item>
            <Descriptions.Item label="Current Shift Status">
              {staff.currentShiftStatusLabel}
            </Descriptions.Item>
            <Descriptions.Item label="Handover Status">
              {staff.handoverStatusLabel}
            </Descriptions.Item>
          </Descriptions>
        </div>

        <Divider style={{ margin: '2px 0' }} />

        {/* Recent Activity */}
        <div>
          <Flex justify="space-between" align="center" style={{ marginBottom: 12 }}>
            <Text strong style={{ fontSize: 14 }}>
              Recent Activity
            </Text>
            <Space size={6}>
              <Button
                size="small"
                type="link"
                icon={<ExternalLink size={12} />}
                onClick={() => navigate('/dealer/handovers')}
              >
                Handovers
              </Button>
              <Button
                size="small"
                type="link"
                icon={<ExternalLink size={12} />}
                onClick={() => navigate('/dealer/approvals')}
              >
                Discrepancies
              </Button>
            </Space>
          </Flex>
          <StaffActivityTimeline activities={staff.activities} />
        </div>
      </div>
    </Drawer>
  );
};
