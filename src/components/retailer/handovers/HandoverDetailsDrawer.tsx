// src/components/retailer/handovers/HandoverDetailsDrawer.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Flex,
  Input,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { AlertTriangle, CheckCircle2, Moon, Shield } from 'lucide-react';
import { AuthenticatedImage } from '../../common/AuthenticatedImage';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import { formatCurrencyInr, getOperationalStatusTagColor } from '../../../utils/shiftCalculations';
import type { GroupedShiftHandover, HandoverNozzleBreakdown } from '../../../types/handoverMonitoring';

const { Text, Title } = Typography;

interface HandoverDetailsDrawerProps {
  handover: GroupedShiftHandover | null;
  canReview: boolean;
  resolving: boolean;
  onClose: () => void;
  onResolve: (handover: GroupedShiftHandover, notes: string) => Promise<void>;
  onOpenApprovals: () => void;
}

interface BodyProps {
  handover: GroupedShiftHandover;
  canReview: boolean;
  resolving: boolean;
  onClose: () => void;
  onResolve: (handover: GroupedShiftHandover, notes: string) => Promise<void>;
  onOpenApprovals: () => void;
}

const HandoverDetailsBody: React.FC<BodyProps> = ({
  handover,
  canReview,
  resolving,
  onClose,
  onResolve,
  onOpenApprovals,
}) => {
  const [resolutionNotes, setResolutionNotes] = useState('');

  const nozzleColumns: ColumnsType<HandoverNozzleBreakdown> = [
    {
      title: 'Nozzle & Pump',
      key: 'nozzle',
      render: (_, n) => (
        <Flex vertical gap={2}>
          <Space size={6}>
            <Tag
              style={{
                marginInlineEnd: 0,
                borderColor: `${getFuelAccentColor(n.fuelType)}55`,
                color: getFuelAccentColor(n.fuelType),
                background: `${getFuelAccentColor(n.fuelType)}12`,
              }}
            >
              {n.nozzleCode} · {n.fuelLabel}
            </Tag>
          </Space>
          <Text type="secondary" style={{ fontSize: 11.5 }}>
            {n.pumpName} ({n.nozzleName})
          </Text>
        </Flex>
      ),
    },
    {
      title: 'Outgoing (Open -> Close)',
      key: 'outgoing',
      render: (_, n) => (
        <Space size={8} align="center">
          {n.outgoingImageUrl && <AuthenticatedImage src={n.outgoingImageUrl} width={44} height={34} />}
          <Flex vertical gap={1}>
            <Text style={{ fontSize: 12.5 }}>
              {n.outgoingOpeningLiters != null ? n.outgoingOpeningLiters.toLocaleString('en-IN') : '—'} →{' '}
              <Text strong>
                {n.outgoingClosingLiters != null ? `${n.outgoingClosingLiters.toLocaleString('en-IN')} L` : 'Pending'}
              </Text>
            </Text>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Sold: {n.fuelSoldLiters != null ? `${n.fuelSoldLiters.toLocaleString('en-IN')} L` : '—'}
            </Text>
          </Flex>
        </Space>
      ),
    },
    {
      title: 'Incoming Opening',
      key: 'incoming',
      render: (_, n) => (
        <Space size={8} align="center">
          {n.incomingImageUrl && <AuthenticatedImage src={n.incomingImageUrl} width={44} height={34} />}
          <Flex vertical gap={1}>
            <Text strong style={{ fontSize: 12.5 }}>
              {n.incomingOpeningLiters != null
                ? `${n.incomingOpeningLiters.toLocaleString('en-IN')} L`
                : 'Awaiting check'}
            </Text>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {n.incomingConfirmed ? 'Verified & accepted' : 'Unconfirmed'}
            </Text>
          </Flex>
        </Space>
      ),
    },
    {
      title: 'Meter Diff',
      key: 'diff',
      width: 110,
      render: (_, n) => {
        if (n.meterDiscrepancyLiters == null) {
          return <Text type="secondary">Pending</Text>;
        }
        const mismatch = Math.abs(n.meterDiscrepancyLiters) > 0;
        return (
          <Tag color={mismatch ? 'red' : 'green'} style={{ marginInlineEnd: 0, fontWeight: 600 }}>
            {n.meterDiscrepancyLiters > 0 ? `+${n.meterDiscrepancyLiters}` : n.meterDiscrepancyLiters} L
          </Tag>
        );
      },
    },
  ];

  const isDiscrepancy = handover.operationalStatus === 'Discrepancy Reported';

  return (
    <Flex vertical gap={16} style={{ paddingBottom: 16 }}>
      {isDiscrepancy && (
        <Alert
          type="error"
          showIcon
          icon={<AlertTriangle size={16} />}
          message="Shift Handover Discrepancy Reported"
          description={
            handover.discrepancyReason ||
            'Meter reading mismatch or payment collection variance requires review before marking this handover resolved.'
          }
        />
      )}

      {handover.totalTestingExcessLiters > 0 && (
        <Alert
          type="warning"
          showIcon
          message={`Excess Fuel Testing During Shift (${handover.totalTestingActualLiters} L dispensed vs ${handover.totalTestingAuthorizedLiters} L authorized)`}
          description="Excess testing fuel is tracked separately as an operational discrepancy for audit and is not classified as evaporation."
        />
      )}

      <Descriptions bordered size="small" column={2}>
        <Descriptions.Item label="Outgoing Shift">
          <Text strong>{handover.outgoingShiftName}</Text> ({handover.outgoingShiftTimings})
        </Descriptions.Item>
        <Descriptions.Item label="Incoming Shift">
          <Text strong>{handover.incomingShiftName}</Text> ({handover.incomingShiftTimings})
        </Descriptions.Item>
        <Descriptions.Item label="Outgoing Staff">
          {handover.outgoingStaffName} ({handover.outgoingEmployeeCode})
        </Descriptions.Item>
        <Descriptions.Item label="Incoming Staff">
          {handover.incomingStaffName} ({handover.incomingEmployeeCode})
        </Descriptions.Item>
        <Descriptions.Item label="Business Date">
          {dayjs(handover.businessDate).format('DD MMM YYYY')}
        </Descriptions.Item>
        <Descriptions.Item label="Total Fuel Sold">
          <Text strong>{handover.totalFuelSoldLiters.toLocaleString('en-IN')} L</Text>
        </Descriptions.Item>
      </Descriptions>

      <div>
        <Title level={5} style={{ margin: '0 0 8px 0', fontSize: 14 }}>
          Assigned Nozzle Continuity
        </Title>
        <Table<HandoverNozzleBreakdown>
          rowKey="handoverItemId"
          size="small"
          pagination={false}
          dataSource={handover.nozzles}
          columns={nozzleColumns}
        />
      </div>

      <Divider style={{ margin: '4px 0' }} />

      <div>
        <Title level={5} style={{ margin: '0 0 8px 0', fontSize: 14 }}>
          Payment Collection Reconciliation
        </Title>
        <Descriptions bordered size="small" column={3}>
          <Descriptions.Item label="Cash">
            {handover.cashAmount != null ? formatCurrencyInr(handover.cashAmount) : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="UPI">
            {handover.upiAmount != null ? formatCurrencyInr(handover.upiAmount) : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Card">
            {handover.cardAmount != null ? formatCurrencyInr(handover.cardAmount) : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Total Collected">
            <Text strong>
              {handover.totalCollected != null ? formatCurrencyInr(handover.totalCollected) : '—'}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="Expected Sales">
            <Text strong>
              {handover.expectedSalesAmount != null ? formatCurrencyInr(handover.expectedSalesAmount) : '—'}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="Shortage / Excess">
            {handover.paymentDifference == null ? (
              '—'
            ) : Math.abs(handover.paymentDifference) < 1 ? (
              <Tag color="green">Exact Match</Tag>
            ) : (
              <Tag color="red" style={{ fontWeight: 600 }}>
                {handover.paymentDifference > 0 ? '+' : ''}
                {formatCurrencyInr(handover.paymentDifference)}
              </Tag>
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Outgoing Remarks" span={3}>
            {handover.outgoingRemarks || '—'}
          </Descriptions.Item>
          {handover.incomingRemarks && (
            <Descriptions.Item label="Incoming Remarks" span={3}>
              {handover.incomingRemarks}
            </Descriptions.Item>
          )}
          {handover.resolutionNotes && (
            <Descriptions.Item label="Resolution Audit" span={3}>
              <Space orientation="vertical" size={2}>
                <Text>{handover.resolutionNotes}</Text>
                {handover.resolvedByName && (
                  <Text type="secondary" style={{ fontSize: 11.5 }}>
                    Resolved by {handover.resolvedByName}
                    {handover.resolvedAt ? ` on ${dayjs(handover.resolvedAt).format('DD MMM YYYY, hh:mm A')}` : ''}
                  </Text>
                )}
              </Space>
            </Descriptions.Item>
          )}
        </Descriptions>
      </div>

      {isDiscrepancy && canReview && (
        <div
          style={{
            padding: 14,
            borderRadius: 8,
            border: '1px solid var(--border-color)',
            background: 'var(--bg-secondary)',
          }}
        >
          <Flex vertical gap={10}>
            <Text strong style={{ fontSize: 13 }}>
              Resolve Discrepancy
            </Text>
            <Input.TextArea
              rows={2}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Enter audit verification or reconciliation notes..."
            />
            <Flex justify="space-between" align="center" wrap gap={8}>
              <Button size="small" icon={<Shield size={13} />} onClick={onOpenApprovals}>
                Review Reading Approvals
              </Button>
              <Space>
                <Button onClick={onClose}>Close</Button>
                <Button
                  type="primary"
                  icon={<CheckCircle2 size={14} />}
                  loading={resolving}
                  onClick={() => void onResolve(handover, resolutionNotes)}
                >
                  Mark Discrepancy Resolved
                </Button>
              </Space>
            </Flex>
          </Flex>
        </div>
      )}
    </Flex>
  );
};

export const HandoverDetailsDrawer: React.FC<HandoverDetailsDrawerProps> = ({
  handover,
  canReview,
  resolving,
  onClose,
  onResolve,
  onOpenApprovals,
}) => {
  return (
    <Drawer
      width={780}
      open={Boolean(handover)}
      onClose={onClose}
      title={
        handover ? (
          <Flex align="center" justify="space-between" wrap gap={8} style={{ paddingRight: 16 }}>
            <Space size={8} wrap>
              <Text strong style={{ fontSize: 15 }}>
                {handover.outgoingShiftName} → {handover.incomingShiftName}
              </Text>
              <Tag color={getOperationalStatusTagColor(handover.operationalStatus)} style={{ marginInlineEnd: 0 }}>
                {handover.operationalStatus}
              </Tag>
              {handover.overnightHandover && (
                <Tag
                  color="purple"
                  style={{ marginInlineEnd: 0 }}
                  icon={<Moon size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />}
                >
                  Overnight
                </Tag>
              )}
            </Space>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 400 }}>
              {handover.stationName} · {dayjs(handover.businessDate).format('DD MMM YYYY')}
            </Text>
          </Flex>
        ) : null
      }
    >
      {handover && (
        <HandoverDetailsBody
          key={handover.id}
          handover={handover}
          canReview={canReview}
          resolving={resolving}
          onClose={onClose}
          onResolve={onResolve}
          onOpenApprovals={onOpenApprovals}
        />
      )}
    </Drawer>
  );
};
