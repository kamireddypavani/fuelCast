// src/components/retailer/nozzles/NozzleReadingHistory.tsx
import React, { useMemo, useState } from 'react';
import {
  Button,
  Col,
  DatePicker,
  Descriptions,
  Empty,
  Flex,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { Eye } from 'lucide-react';
import { AuthenticatedImage } from '../../common/AuthenticatedImage';
import type { NozzleMeterReadingDetail, VerificationBadgeStatus } from '../../../types/nozzleManagement';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface NozzleReadingHistoryProps {
  records: NozzleMeterReadingDetail[];
}

const STATUS_TAG_COLORS: Record<VerificationBadgeStatus, string> = {
  Verified: 'success',
  'Pending Verification': 'warning',
  Discrepancy: 'error',
  'No Readings': 'default',
};

export const NozzleReadingHistory: React.FC<NozzleReadingHistoryProps> = ({ records }) => {
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [statusFilter, setStatusFilter] = useState<VerificationBadgeStatus | 'ALL'>('ALL');
  const [inspecting, setInspecting] = useState<NozzleMeterReadingDetail | null>(null);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.verificationStatus !== statusFilter) {
        return false;
      }
      if (dateRange && dateRange[0] && dateRange[1] && rec.shiftDate !== '—') {
        const d = dayjs(rec.shiftDate, 'YYYY-MM-DD');
        if (d.isValid()) {
          if (d.isBefore(dateRange[0], 'day') || d.isAfter(dateRange[1], 'day')) {
            return false;
          }
        }
      }
      return true;
    });
  }, [records, statusFilter, dateRange]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Flex wrap="wrap" gap={8} justify="space-between" align="center">
        <Space wrap size={8}>
          <RangePicker
            size="small"
            value={dateRange}
            onChange={(vals) => setDateRange(vals)}
            allowClear
          />
          <Select
            size="small"
            style={{ width: 170 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Verification Status' },
              { value: 'Verified', label: 'Verified' },
              { value: 'Pending Verification', label: 'Pending Verification' },
              { value: 'Discrepancy', label: 'Discrepancy' },
            ]}
          />
        </Space>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Historical readings are read-only
        </Text>
      </Flex>

      {filteredRecords.length === 0 ? (
        <Empty description="No historical nozzle readings match the selected filters" />
      ) : (
        <Table
          rowKey="id"
          size="small"
          scroll={{ x: 760 }}
          pagination={{ pageSize: 8 }}
          dataSource={filteredRecords}
          columns={[
            { title: 'Date', dataIndex: 'shiftDate' },
            { title: 'Shift', dataIndex: 'shiftName' },
            { title: 'Staff', dataIndex: 'staffName' },
            {
              title: 'Opening (L)',
              dataIndex: 'openingReadingLiters',
              render: (v?: number) => (v != null ? `${v.toLocaleString('en-IN')} L` : '—'),
            },
            {
              title: 'Closing (L)',
              dataIndex: 'closingReadingLiters',
              render: (v?: number) => (v != null ? `${v.toLocaleString('en-IN')} L` : 'Ongoing'),
            },
            {
              title: 'Dispensed (L)',
              dataIndex: 'totalMeteredDispensingLiters',
              render: (v?: number) => (v != null ? <Text strong>{v.toLocaleString('en-IN')} L</Text> : '—'),
            },
            {
              title: 'Testing (L)',
              dataIndex: 'testingQuantityLiters',
              render: (v: number) => `${v} L`,
            },
            {
              title: 'Status',
              dataIndex: 'verificationStatus',
              render: (st: VerificationBadgeStatus) => (
                <Tag color={STATUS_TAG_COLORS[st]} style={{ margin: 0 }}>
                  {st}
                </Tag>
              ),
            },
            {
              title: 'Evidence',
              key: 'evidence',
              render: (_, rec) => (
                <Button size="small" type="text" icon={<Eye size={13} />} onClick={() => setInspecting(rec)}>
                  Inspect
                </Button>
              ),
            },
          ]}
        />
      )}

      <Modal
        open={Boolean(inspecting)}
        title={`Reading Record — ${inspecting?.shiftDate || ''} (${inspecting?.shiftName || ''})`}
        onCancel={() => setInspecting(null)}
        footer={<Button onClick={() => setInspecting(null)}>Close</Button>}
        width={600}
      >
        {inspecting && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Staff">{inspecting.staffName}</Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_TAG_COLORS[inspecting.verificationStatus]}>
                  {inspecting.verificationStatus}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Opening Reading">
                {inspecting.openingReadingLiters != null ? `${inspecting.openingReadingLiters.toLocaleString('en-IN')} L` : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Closing Reading">
                {inspecting.closingReadingLiters != null ? `${inspecting.closingReadingLiters.toLocaleString('en-IN')} L` : 'Pending'}
              </Descriptions.Item>
              <Descriptions.Item label="Total Dispensed">
                {inspecting.totalMeteredDispensingLiters != null
                  ? `${inspecting.totalMeteredDispensingLiters.toLocaleString('en-IN')} L`
                  : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Source">{inspecting.readingSource}</Descriptions.Item>
            </Descriptions>

            <Row gutter={12}>
              <Col span={12}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Opening Meter Image</div>
                <AuthenticatedImage src={inspecting.openingImageUrl} width="100%" height={150} />
              </Col>
              <Col span={12}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Closing Meter Image</div>
                <AuthenticatedImage src={inspecting.closingImageUrl} width="100%" height={150} />
              </Col>
            </Row>
          </div>
        )}
      </Modal>
    </div>
  );
};
