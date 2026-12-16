// src/components/retailer/dashboard/FuelTestingSummary.tsx
import React from 'react';
import {
  Alert,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Flex,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { AlertTriangle, FlaskConical } from 'lucide-react';
import { AuthenticatedImage } from '../../common/AuthenticatedImage';
import type {
  FuelTestingEvaporationSummaryRow,
  FuelTestingRecord,
  RetailerDashboardData,
} from '../../../types/retailerDashboard';

const { Text } = Typography;

interface FuelTestingSummaryProps {
  totals: RetailerDashboardData['totals'];
  summaryRows: FuelTestingEvaporationSummaryRow[];
  testingRecords: FuelTestingRecord[];
  selectedTestingRecord: FuelTestingRecord | null;
  onSelectTestingRecord: (rec: FuelTestingRecord | null) => void;
}

export const FuelTestingSummary: React.FC<FuelTestingSummaryProps> = ({
  totals,
  summaryRows,
  testingRecords,
  selectedTestingRecord,
  onSelectTestingRecord,
}) => {
  const totalTesting = Math.max(1, totals.testingTotalLiters);
  const authorizedPct = Math.round((totals.testingAuthorizedLiters / totalTesting) * 100);
  const excessPct = Math.max(0, 100 - authorizedPct);

  const handleRowClick = (fuelType: string) => {
    const match =
      testingRecords.find((r) => r.fuelType === fuelType && r.excessLiters > 0) ||
      testingRecords.find((r) => r.fuelType === fuelType) ||
      null;
    onSelectTestingRecord(match);
  };

  return (
    <>
      <Card
        size="small"
        style={{ height: '100%', borderRadius: 10 }}
        title={
          <Flex align="center" gap={8}>
            <FlaskConical size={17} color={totals.testingExcessLiters > 0 ? '#dc2626' : '#2563eb'} />
            <span>Fuel Testing &amp; Evaporation</span>
          </Flex>
        }
        extra={
          totals.testingExcessLiters > 0 ? (
            <Tag color="error" style={{ margin: 0, fontWeight: 600 }}>
              Excess Testing: {totals.testingExcessLiters} L
            </Tag>
          ) : (
            <Tag color="success" style={{ margin: 0 }}>Within Authorized Limit</Tag>
          )
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Compact Top Metrics Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 8,
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              fontSize: 12,
            }}
          >
            <div>
              <Text type="secondary" style={{ fontSize: 11 }}>Authorized</Text>
              <div style={{ fontWeight: 700, color: '#16a34a' }}>{totals.testingAuthorizedLiters} L</div>
            </div>
            <div>
              <Text type="secondary" style={{ fontSize: 11 }}>Actual Testing</Text>
              <div style={{ fontWeight: 700 }}>{totals.testingTotalLiters} L</div>
            </div>
            <div>
              <Text type="secondary" style={{ fontSize: 11 }}>Excess Testing</Text>
              <div style={{ fontWeight: 700, color: totals.testingExcessLiters > 0 ? '#dc2626' : 'var(--text-primary)' }}>
                {totals.testingExcessLiters} L
              </div>
            </div>
            <div>
              <Text type="secondary" style={{ fontSize: 11 }}>Returned to Tank</Text>
              <div style={{ fontWeight: 700 }}>{totals.testingReturnedLiters} L</div>
            </div>
          </div>

          {/* Horizontal Segmented Visualization: Authorized vs Excess Testing */}
          <div>
            <Flex justify="space-between" style={{ fontSize: 11, marginBottom: 4 }}>
              <Text type="secondary">Authorized ({totals.testingAuthorizedLiters} L) vs Excess ({totals.testingExcessLiters} L)</Text>
              <Text type="secondary">
                Evaporation: {totals.evaporationVerifiedLiters} L Verified / {totals.evaporationPendingLiters} L Pending
              </Text>
            </Flex>
            <Tooltip
              title={`Authorized: ${totals.testingAuthorizedLiters} L | Excess: ${totals.testingExcessLiters} L | Returned: ${totals.testingReturnedLiters} L`}
            >
              <div
                style={{
                  display: 'flex',
                  height: 10,
                  borderRadius: 5,
                  overflow: 'hidden',
                  background: 'rgba(148, 163, 184, 0.2)',
                }}
              >
                <div style={{ width: `${authorizedPct}%`, background: '#16a34a', transition: 'width 0.3s ease' }} />
                {totals.testingExcessLiters > 0 && (
                  <div style={{ width: `${excessPct}%`, background: '#dc2626', transition: 'width 0.3s ease' }} />
                )}
              </div>
            </Tooltip>
          </div>

          {summaryRows.length === 0 ? (
            <Empty description="No testing or evaporation records for this date" />
          ) : (
            <Table
              rowKey="fuelType"
              size="small"
              pagination={false}
              scroll={{ x: 640 }}
              dataSource={summaryRows}
              onRow={(record) => ({
                onClick: () => handleRowClick(record.fuelType),
                style: { cursor: 'pointer' },
              })}
              columns={[
                {
                  title: 'Fuel Type',
                  dataIndex: 'fuelLabel',
                  render: (label: string) => <Text strong>{label}</Text>,
                },
                {
                  title: 'Authorized',
                  dataIndex: 'authorizedTestingLiters',
                  render: (v: number) => `${v} L`,
                },
                {
                  title: 'Actual',
                  dataIndex: 'actualTestingLiters',
                  render: (v: number) => <Text strong>{v} L</Text>,
                },
                {
                  title: 'Excess',
                  dataIndex: 'excessTestingLiters',
                  render: (v: number) => (
                    <Text strong style={{ color: v > 0 ? '#dc2626' : '#16a34a' }}>
                      {v} L
                    </Text>
                  ),
                },
                {
                  title: 'Returned',
                  dataIndex: 'returnedLiters',
                  render: (v: number) => `${v} L`,
                },
                {
                  title: 'Reported Evap.',
                  dataIndex: 'reportedEvaporationLiters',
                  render: (v: number) => `${v} L`,
                },
                {
                  title: 'Verified Evap.',
                  dataIndex: 'verifiedEvaporationLiters',
                  render: (v: number) => `${v} L`,
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  render: (st: FuelTestingEvaporationSummaryRow['status']) => (
                    <Tag
                      color={st === 'Discrepancy' ? 'error' : st === 'Pending Review' ? 'warning' : 'success'}
                      style={{ margin: 0 }}
                    >
                      {st}
                    </Tag>
                  ),
                },
              ]}
            />
          )}

          <Text type="secondary" style={{ fontSize: 11 }}>
            Click a fuel row to inspect testing meter logs and staff explanation. Excess testing and evaporation are tracked separately.
          </Text>
        </div>
      </Card>

      {/* Testing Discrepancy Inspection Drawer */}
      <Drawer
        open={Boolean(selectedTestingRecord)}
        onClose={() => onSelectTestingRecord(null)}
        title={
          selectedTestingRecord
            ? `Fuel Testing Record — ${selectedTestingRecord.pumpName} (${selectedTestingRecord.nozzleCode})`
            : 'Fuel Testing Details'
        }
        width={560}
      >
        {selectedTestingRecord && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {selectedTestingRecord.excessLiters > 0 && (
              <Alert
                type="error"
                showIcon
                icon={<AlertTriangle size={16} />}
                message={`Excess Testing Discrepancy: ${selectedTestingRecord.excessLiters} L`}
                description={`Authorized limit is ${selectedTestingRecord.authorizedLiters} L, actual dispensed was ${selectedTestingRecord.actualLiters} L.`}
              />
            )}

            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Staff Member">{selectedTestingRecord.staffName}</Descriptions.Item>
              <Descriptions.Item label="Shift">{selectedTestingRecord.shiftName}</Descriptions.Item>
              <Descriptions.Item label="Pump & Nozzle">
                {selectedTestingRecord.pumpName} • {selectedTestingRecord.nozzleCode} ({selectedTestingRecord.nozzleName})
              </Descriptions.Item>
              <Descriptions.Item label="Fuel Type">{selectedTestingRecord.fuelLabel}</Descriptions.Item>
              <Descriptions.Item label="Before-Testing Reading">
                {selectedTestingRecord.beforeReadingLiters.toLocaleString('en-IN')} L
              </Descriptions.Item>
              <Descriptions.Item label="After-Testing Reading">
                {selectedTestingRecord.afterReadingLiters.toLocaleString('en-IN')} L
              </Descriptions.Item>
              <Descriptions.Item label="Authorized Quantity">
                {selectedTestingRecord.authorizedLiters} L
              </Descriptions.Item>
              <Descriptions.Item label="Actual Quantity">
                <Text strong>{selectedTestingRecord.actualLiters} L</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Excess Quantity">
                <Tag color={selectedTestingRecord.excessLiters > 0 ? 'error' : 'success'}>
                  {selectedTestingRecord.excessLiters} L
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Returned to Tank">
                {selectedTestingRecord.returnedToTankLiters} L
              </Descriptions.Item>
              <Descriptions.Item label="Staff Explanation">
                {selectedTestingRecord.staffExplanation}
              </Descriptions.Item>
              <Descriptions.Item label="Review Status">
                <Tag color={selectedTestingRecord.reviewStatus === 'Flagged Excess' ? 'error' : selectedTestingRecord.reviewStatus === 'Approved' ? 'success' : 'warning'}>
                  {selectedTestingRecord.reviewStatus}
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            {(selectedTestingRecord.beforeOcrImageUrl || selectedTestingRecord.afterOcrImageUrl) && (
              <Flex gap={12}>
                {selectedTestingRecord.beforeOcrImageUrl && (
                  <Card size="small" title="Before Testing OCR" style={{ flex: 1 }}>
                    <AuthenticatedImage src={selectedTestingRecord.beforeOcrImageUrl} width="100%" height={140} />
                  </Card>
                )}
                {selectedTestingRecord.afterOcrImageUrl && (
                  <Card size="small" title="After Testing OCR" style={{ flex: 1 }}>
                    <AuthenticatedImage src={selectedTestingRecord.afterOcrImageUrl} width="100%" height={140} />
                  </Card>
                )}
              </Flex>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
};
