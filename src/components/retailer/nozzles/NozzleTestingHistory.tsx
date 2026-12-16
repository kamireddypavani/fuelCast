// src/components/retailer/nozzles/NozzleTestingHistory.tsx
import React from 'react';
import { Alert, Button, Card, Descriptions, Empty, Flex, Space, Tag, Tooltip, Typography } from 'antd';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AuthenticatedImage } from '../../common/AuthenticatedImage';
import type { NozzleTestingRecord } from '../../../types/nozzleManagement';

const { Text } = Typography;

interface NozzleTestingHistoryProps {
  records: NozzleTestingRecord[];
}

export const NozzleTestingHistory: React.FC<NozzleTestingHistoryProps> = ({ records }) => {
  const navigate = useNavigate();

  if (records.length === 0) {
    return <Empty description="No fuel testing records found for this nozzle" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {records.map((rec) => {
        const total = Math.max(1, rec.actualLiters);
        const authPct = Math.min(100, Math.round((rec.authorizedLiters / total) * 100));
        const excessPct = Math.max(0, 100 - authPct);
        const hasExcess = rec.excessLiters > 0;

        return (
          <Card
            key={rec.id}
            size="small"
            style={{
              borderRadius: 8,
              borderColor: hasExcess ? 'rgba(220, 38, 38, 0.45)' : 'var(--border-color)',
            }}
            title={
              <Flex justify="space-between" align="center" wrap="wrap" gap={8}>
                <Space size={6}>
                  <Text strong>{rec.testedAt}</Text>
                  <Tag style={{ margin: 0 }}>{rec.shiftName}</Tag>
                </Space>
                <Tag
                  color={hasExcess ? 'error' : rec.verificationStatus === 'Approved' ? 'success' : 'warning'}
                  style={{ margin: 0 }}
                >
                  {rec.verificationStatus}
                </Tag>
              </Flex>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {hasExcess && (
                <Alert
                  type="error"
                  showIcon
                  icon={<AlertTriangle size={15} />}
                  message={`Excess Testing Discrepancy: ${rec.excessLiters.toLocaleString('en-IN')} L requires investigation`}
                  description="Excess testing is flagged as an operational discrepancy for manager review—it is not automatically classified as evaporation or confirmed theft."
                  action={
                    <Button
                      size="small"
                      icon={<ExternalLink size={12} />}
                      onClick={() => navigate('/dealer/approvals')}
                    >
                      Review Queue
                    </Button>
                  }
                />
              )}

              {/* Segmented Horizontal Visualization: Authorized vs Excess */}
              <div>
                <Flex justify="space-between" style={{ fontSize: 12, marginBottom: 4 }}>
                  <Text type="secondary">
                    Authorized: <strong style={{ color: '#16a34a' }}>{rec.authorizedLiters} L</strong>
                  </Text>
                  <Text type="secondary">
                    Actual: <strong>{rec.actualLiters} L</strong>
                  </Text>
                  <Text type="secondary">
                    Excess: <strong style={{ color: hasExcess ? '#dc2626' : '#16a34a' }}>{rec.excessLiters} L</strong>
                  </Text>
                </Flex>
                <Tooltip
                  title={`Authorized: ${rec.authorizedLiters} L | Excess: ${rec.excessLiters} L | Returned to Tank: ${rec.returnedToTankLiters} L`}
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
                    <div style={{ width: `${authPct}%`, background: '#16a34a' }} />
                    {hasExcess && <div style={{ width: `${excessPct}%`, background: '#dc2626' }} />}
                  </div>
                </Tooltip>
              </div>

              <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                <Descriptions.Item label="Staff Member">{rec.staffName}</Descriptions.Item>
                <Descriptions.Item label="Shift">{rec.shiftName}</Descriptions.Item>
                <Descriptions.Item label="Before-Testing Reading">
                  {rec.beforeReadingLiters.toLocaleString('en-IN')} L
                </Descriptions.Item>
                <Descriptions.Item label="After-Testing Reading">
                  {rec.afterReadingLiters.toLocaleString('en-IN')} L
                </Descriptions.Item>
                <Descriptions.Item label="Actual Testing Qty">
                  <Text strong>{rec.actualLiters.toLocaleString('en-IN')} L</Text>
                </Descriptions.Item>
                <Descriptions.Item label="Verified Fuel Returned">
                  {rec.returnedToTankLiters.toLocaleString('en-IN')} L
                </Descriptions.Item>
                <Descriptions.Item label="Testing Reason" span={2}>
                  {rec.reason}
                </Descriptions.Item>
              </Descriptions>

              {(rec.beforeImageUrl || rec.afterImageUrl) && (
                <Flex gap={10}>
                  {rec.beforeImageUrl && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Before Testing</Text>
                      <AuthenticatedImage src={rec.beforeImageUrl} width={110} height={80} />
                    </div>
                  )}
                  {rec.afterImageUrl && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>After Testing</Text>
                      <AuthenticatedImage src={rec.afterImageUrl} width={110} height={80} />
                    </div>
                  )}
                </Flex>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
};
