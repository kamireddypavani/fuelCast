// src/components/retailer/nozzles/NozzleDetailsDrawer.tsx
import React from 'react';
import {
  Alert,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Flex,
  Row,
  Space,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { AuthenticatedImage } from '../../common/AuthenticatedImage';
import { NozzleTestingHistory } from './NozzleTestingHistory';
import { NozzleReadingHistory } from './NozzleReadingHistory';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import type {
  ManagedNozzle,
  NozzleMeterReadingDetail,
  NozzleTestingRecord,
  VerificationBadgeStatus,
} from '../../../types/nozzleManagement';

const { Text } = Typography;

interface NozzleDetailsDrawerProps {
  nozzle: ManagedNozzle | null;
  readingRecords: NozzleMeterReadingDetail[];
  testingRecords: NozzleTestingRecord[];
  onClose: () => void;
}

const VERIFICATION_COLORS: Record<VerificationBadgeStatus, string> = {
  Verified: 'success',
  'Pending Verification': 'warning',
  Discrepancy: 'error',
  'No Readings': 'default',
};

export const NozzleDetailsDrawer: React.FC<NozzleDetailsDrawerProps> = ({
  nozzle,
  readingRecords,
  testingRecords,
  onClose,
}) => {
  if (!nozzle) return null;

  const latestRecord = readingRecords[0];

  return (
    <Drawer
      open={Boolean(nozzle)}
      onClose={onClose}
      width={760}
      title={
        <div>
          <Flex align="center" gap={8} wrap="wrap">
            <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>{nozzle.pointCode}</Tag>
            <span>{nozzle.name}</span>
            <Tag color={nozzle.isActive ? 'success' : 'default'} style={{ margin: 0 }}>
              {nozzle.isActive ? 'Active' : 'Inactive'}
            </Tag>
          </Flex>
          <Flex gap={10} wrap="wrap" style={{ marginTop: 4, fontSize: 12, fontWeight: 400, color: 'var(--text-secondary)' }}>
            <span>Pump: <strong style={{ color: 'var(--text-primary)' }}>{nozzle.pumpName} ({nozzle.pumpCode})</strong></span>
            <span>•</span>
            <Space size={5}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: getFuelAccentColor(nozzle.fuelType),
                  display: 'inline-block',
                }}
              />
              <span>Fuel: <strong style={{ color: 'var(--text-primary)' }}>{nozzle.fuelLabel}</strong></span>
            </Space>
            <span>•</span>
            <span>Tank: <strong style={{ color: 'var(--text-primary)' }}>{nozzle.tankName}</strong></span>
          </Flex>
        </div>
      }
    >
      <Tabs
        defaultActiveKey="overview"
        items={[
          {
            key: 'overview',
            label: 'Overview',
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {nozzle.pendingDiscrepanciesCount > 0 && (
                  <Alert
                    type="error"
                    showIcon
                    message={`${nozzle.pendingDiscrepanciesCount} pending reading discrepancy`}
                    description="Review this discrepancy under Reading Approvals before finalizing daily reconciliation."
                  />
                )}

                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                    Configuration
                  </Text>
                  <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                    <Descriptions.Item label="Nozzle Code">{nozzle.pointCode}</Descriptions.Item>
                    <Descriptions.Item label="Pump">
                      {nozzle.pumpName} ({nozzle.pumpCode})
                    </Descriptions.Item>
                    <Descriptions.Item label="Fuel Type">{nozzle.fuelLabel}</Descriptions.Item>
                    <Descriptions.Item label="Linked Storage Tank">{nozzle.tankName}</Descriptions.Item>
                    <Descriptions.Item label="Initial Meter Reading">
                      {nozzle.initialTotalizerLiters.toLocaleString('en-IN')} L
                    </Descriptions.Item>
                    <Descriptions.Item label="Configuration Status">
                      <Tag color={nozzle.isActive ? 'success' : 'default'}>
                        {nozzle.isActive ? 'Active' : 'Inactive'}
                      </Tag>
                    </Descriptions.Item>
                  </Descriptions>
                </div>

                <Divider style={{ margin: '2px 0' }} />

                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                    Current Assignment (Duty Roster)
                  </Text>
                  <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                    <Descriptions.Item label="Assigned Staff">
                      {nozzle.assignedStaffName || 'Unassigned'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Assigned Shift">
                      {nozzle.currentShiftName || 'Unassigned'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Shift Timings">
                      {nozzle.currentShiftTimings || '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Assignment Date">
                      {nozzle.assignmentDate || '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Duty Status" span={2}>
                      {nozzle.dutyStatus ? (
                        <Tag color="blue">{nozzle.dutyStatus}</Tag>
                      ) : (
                        <Text type="secondary">No active duty assignment today</Text>
                      )}
                    </Descriptions.Item>
                  </Descriptions>
                </div>

                <Divider style={{ margin: '2px 0' }} />

                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                    Latest Verified Reading (Read-Only)
                  </Text>
                  <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                    <Descriptions.Item label="Reading Value">
                      {nozzle.latestVerifiedReadingLiters != null ? (
                        <Text strong>{nozzle.latestVerifiedReadingLiters.toLocaleString('en-IN')} L</Text>
                      ) : (
                        <Text type="secondary">Not Recorded</Text>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label="Reading Timestamp">
                      {nozzle.latestReadingTimestamp
                        ? dayjs(nozzle.latestReadingTimestamp).format('DD MMM YYYY, hh:mm A')
                        : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Reading Source">
                      {nozzle.latestReadingSource || '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Verification Status">
                      <Tag color={VERIFICATION_COLORS[nozzle.verificationStatus]}>
                        {nozzle.verificationStatus}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Submitted Staff" span={2}>
                      {nozzle.latestSubmittedByStaff || '—'}
                    </Descriptions.Item>
                  </Descriptions>
                </div>
              </div>
            ),
          },
          {
            key: 'readings',
            label: 'Meter Readings',
            children: !latestRecord ? (
              <Empty description="No shift meter readings submitted for this nozzle yet">
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Initial configured cumulative reading: {nozzle.initialTotalizerLiters.toLocaleString('en-IN')} L
                </Text>
              </Empty>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {!latestRecord.isShiftFinalized && (
                  <Alert
                    type="warning"
                    showIcon
                    message="Ongoing Shift — Closing Reading Not Yet Finalized"
                    description="Displaying the latest recorded opening/available reading without treating it as a finalized shift closing."
                  />
                )}

                <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                  <Descriptions.Item label="Previous Verified Closing">
                    {latestRecord.previousShiftClosingLiters != null
                      ? `${latestRecord.previousShiftClosingLiters.toLocaleString('en-IN')} L`
                      : 'Not available'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Current Shift Opening">
                    {latestRecord.openingReadingLiters != null
                      ? `${latestRecord.openingReadingLiters.toLocaleString('en-IN')} L`
                      : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Latest Verified Reading">
                    <Text strong>{latestRecord.latestAvailableReadingLiters.toLocaleString('en-IN')} L</Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Closing Meter Reading">
                    {latestRecord.closingReadingLiters != null
                      ? `${latestRecord.closingReadingLiters.toLocaleString('en-IN')} L`
                      : 'Pending Closing'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Total Metered Dispensing">
                    <Text strong style={{ color: '#16a34a' }}>
                      {latestRecord.totalMeteredDispensingLiters != null
                        ? `${latestRecord.totalMeteredDispensingLiters.toLocaleString('en-IN')} L`
                        : 'Pending Closing'}
                    </Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Opening Reading Difference">
                    {latestRecord.openingDifferenceLiters != null ? (
                      <Tag color={latestRecord.openingDifferenceLiters === 0 ? 'success' : 'error'}>
                        {latestRecord.openingDifferenceLiters > 0 ? `+${latestRecord.openingDifferenceLiters}` : latestRecord.openingDifferenceLiters} L
                      </Tag>
                    ) : (
                      '—'
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="Reading Source">{latestRecord.readingSource}</Descriptions.Item>
                  <Descriptions.Item label="Submitted Staff">{latestRecord.staffName}</Descriptions.Item>
                  <Descriptions.Item label="Submission Timestamp">
                    {latestRecord.submittedAt
                      ? dayjs(latestRecord.submittedAt).format('DD MMM YYYY, hh:mm A')
                      : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Verification Status">
                    <Tag color={VERIFICATION_COLORS[latestRecord.verificationStatus]}>
                      {latestRecord.verificationStatus}
                    </Tag>
                  </Descriptions.Item>
                </Descriptions>

                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, padding: 10 }}>
                      <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                        Opening Meter Image {latestRecord.openingOcrValue != null ? `(OCR: ${latestRecord.openingOcrValue.toLocaleString('en-IN')} L)` : ''}
                      </Text>
                      <AuthenticatedImage src={latestRecord.openingImageUrl} width="100%" height={160} />
                    </div>
                  </Col>
                  <Col xs={24} sm={12}>
                    <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, padding: 10 }}>
                      <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                        Closing Meter Image {latestRecord.closingOcrValue != null ? `(OCR: ${latestRecord.closingOcrValue.toLocaleString('en-IN')} L)` : ''}
                      </Text>
                      <AuthenticatedImage src={latestRecord.closingImageUrl} width="100%" height={160} />
                    </div>
                  </Col>
                </Row>

                <Text type="secondary" style={{ fontSize: 11 }}>
                  Note: Cumulative nozzle meter readings measure total dispensed volume and are distinct from physical fuel stock inside the linked storage tank.
                </Text>
              </div>
            ),
          },
          {
            key: 'testing',
            label: `Fuel Testing (${testingRecords.length})`,
            children: <NozzleTestingHistory records={testingRecords} />,
          },
          {
            key: 'history',
            label: `History (${readingRecords.length})`,
            children: <NozzleReadingHistory records={readingRecords} />,
          },
        ]}
      />
    </Drawer>
  );
};
