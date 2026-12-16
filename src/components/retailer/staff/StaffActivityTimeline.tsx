// src/components/retailer/staff/StaffActivityTimeline.tsx
import React from 'react';
import { Empty, Timeline, Typography } from 'antd';
import type { StaffActivityItem } from '../../../types/staffManagement';

const { Text } = Typography;

interface StaffActivityTimelineProps {
  activities: StaffActivityItem[];
}

export const StaffActivityTimeline: React.FC<StaffActivityTimelineProps> = ({ activities }) => {
  if (activities.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No recent shift, meter reading, or handover activity recorded yet"
      />
    );
  }

  return (
    <Timeline
      items={activities.map((item) => ({
        color: item.statusColor,
        children: (
          <div>
            <Text strong style={{ display: 'block', fontSize: 13 }}>
              {item.title}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {item.description} • {item.timestamp}
            </Text>
          </div>
        ),
      }))}
    />
  );
};
