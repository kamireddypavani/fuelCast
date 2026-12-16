// src/components/retailer/handovers/HandoverTable.tsx
import React from 'react';
import { Avatar, Button, Card, Empty, Flex, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { ArrowRight, Eye, Moon, ShieldAlert } from 'lucide-react';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import { formatCurrencyInr, getOperationalStatusTagColor } from '../../../utils/shiftCalculations';
import type { GroupedShiftHandover } from '../../../types/handoverMonitoring';

const { Text } = Typography;

interface HandoverTableProps {
  handovers: GroupedShiftHandover[];
  loading: boolean;
  onInspect: (handover: GroupedShiftHandover) => void;
}

export const HandoverTable: React.FC<HandoverTableProps> = ({ handovers, loading, onInspect }) => {
  const columns: ColumnsType<GroupedShiftHandover> = [
    {
      title: 'Shift Transition',
      key: 'transition',
      width: 220,
      render: (_, row) => (
        <Flex vertical gap={2}>
          <Space size={6} wrap>
            <Text strong style={{ fontSize: 13 }}>
              {row.outgoingShiftName}
            </Text>
            <ArrowRight size={13} color="var(--text-secondary)" />
            <Text strong style={{ fontSize: 13 }}>
              {row.incomingShiftName}
            </Text>
          </Space>
          <Space size={6} wrap>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {dayjs(row.businessDate).format('DD MMM YYYY')}
            </Text>
            {row.overnightHandover && (
              <Tag
                color="purple"
                style={{ marginInlineEnd: 0, fontSize: 11 }}
                icon={<Moon size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} />}
              >
                Overnight
              </Tag>
            )}
          </Space>
        </Flex>
      ),
    },
    {
      title: 'Pump & Nozzles',
      key: 'nozzles',
      width: 230,
      render: (_, row) => (
        <Flex vertical gap={4}>
          <Text strong style={{ fontSize: 12.5 }}>
            {row.pumpSummaryLabel}
          </Text>
          <Space size={[4, 4]} wrap>
            {row.nozzles.map((n) => (
              <Tag
                key={n.handoverItemId}
                style={{
                  marginInlineEnd: 0,
                  fontSize: 11,
                  borderColor: `${getFuelAccentColor(n.fuelType)}55`,
                  color: getFuelAccentColor(n.fuelType),
                  background: `${getFuelAccentColor(n.fuelType)}12`,
                }}
              >
                {n.nozzleCode} · {n.fuelLabel}
              </Tag>
            ))}
          </Space>
        </Flex>
      ),
    },
    {
      title: 'Staff Handover',
      key: 'staff',
      width: 220,
      render: (_, row) => (
        <Flex vertical gap={5}>
          <Space size={6}>
            <Avatar size={22} style={{ backgroundColor: '#1d4ed8', fontSize: 10 }}>
              {row.outgoingStaffInitials}
            </Avatar>
            <Text style={{ fontSize: 12.5 }}>{row.outgoingStaffName}</Text>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Out
            </Text>
          </Space>
          <Space size={6}>
            <Avatar size={22} style={{ backgroundColor: '#059669', fontSize: 10 }}>
              {row.incomingStaffInitials}
            </Avatar>
            <Text style={{ fontSize: 12.5 }}>{row.incomingStaffName}</Text>
            <Text type="secondary" style={{ fontSize: 11 }}>
              In
            </Text>
          </Space>
        </Flex>
      ),
    },
    {
      title: 'Metered Fuel & Audit',
      key: 'volume',
      width: 195,
      render: (_, row) => {
        const hasMeterMismatch = row.totalMeterDiscrepancyLiters > 0;
        const hasExcessTesting = row.totalTestingExcessLiters > 0;
        return (
          <Flex vertical gap={4}>
            <Text strong style={{ fontSize: 13 }}>
              {row.totalFuelSoldLiters.toLocaleString('en-IN')} L sold
            </Text>
            <Space size={4} wrap>
              {row.operationalStatus === 'Handover Pending' ? (
                <Tag color="gold" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                  Awaiting Incoming Check
                </Tag>
              ) : hasMeterMismatch ? (
                <Tag color="red" style={{ marginInlineEnd: 0, fontSize: 11, fontWeight: 600 }}>
                  Meter +{row.totalMeterDiscrepancyLiters} L
                </Tag>
              ) : (
                <Tag color="green" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                  Meters Matched
                </Tag>
              )}
              {hasExcessTesting && (
                <Tooltip title={`Authorized: ${row.totalTestingAuthorizedLiters} L | Actual: ${row.totalTestingActualLiters} L`}>
                  <Tag color="volcano" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                    Excess Test: {row.totalTestingExcessLiters} L
                  </Tag>
                </Tooltip>
              )}
            </Space>
          </Flex>
        );
      },
    },
    {
      title: 'Payment Reconciliation',
      key: 'payment',
      width: 210,
      render: (_, row) => {
        if (row.totalCollected == null) {
          return <Text type="secondary">Pending collection</Text>;
        }
        const diff = row.paymentDifference ?? 0;
        const matched = Math.abs(diff) < 1;
        return (
          <Flex vertical gap={3}>
            <Space size={6}>
              <Text strong style={{ fontSize: 13 }}>
                {formatCurrencyInr(row.totalCollected)}
              </Text>
              <Tag color={matched ? 'green' : 'red'} style={{ marginInlineEnd: 0, fontSize: 11 }}>
                {matched ? 'Reconciled' : `${diff > 0 ? '+' : ''}${formatCurrencyInr(diff)}`}
              </Tag>
            </Space>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Cash {formatCurrencyInr(row.cashAmount ?? 0)} · UPI {formatCurrencyInr(row.upiAmount ?? 0)} · Card{' '}
              {formatCurrencyInr(row.cardAmount ?? 0)}
            </Text>
          </Flex>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 155,
      render: (_, row) => (
        <Flex vertical gap={4} align="flex-start">
          <Tag
            color={getOperationalStatusTagColor(row.operationalStatus)}
            style={{ marginInlineEnd: 0, fontWeight: 600 }}
          >
            {row.operationalStatus}
          </Tag>
          {row.dataSource === 'STATION_SCHEDULE' && (
            <Text type="secondary" style={{ fontSize: 11 }}>
              Synced from schedule
            </Text>
          )}
        </Flex>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 110,
      fixed: 'right',
      render: (_, row) => (
        <Button
          size="small"
          type={row.operationalStatus === 'Discrepancy Reported' ? 'primary' : 'default'}
          danger={row.operationalStatus === 'Discrepancy Reported'}
          icon={
            row.operationalStatus === 'Discrepancy Reported' ? (
              <ShieldAlert size={13} />
            ) : (
              <Eye size={13} />
            )
          }
          onClick={(e) => {
            e.stopPropagation();
            onInspect(row);
          }}
        >
          {row.operationalStatus === 'Discrepancy Reported' ? 'Resolve' : 'Inspect'}
        </Button>
      ),
    },
  ];

  return (
    <Card
      style={{ borderRadius: 10, borderColor: 'var(--border-color)' }}
      styles={{ body: { padding: 0 } }}
    >
      {handovers.length === 0 && !loading ? (
        <div style={{ padding: '40px 16px' }}>
          <Empty description="No shift handovers match the selected filters" />
        </div>
      ) : (
        <Table<GroupedShiftHandover>
          rowKey="id"
          loading={loading}
          dataSource={handovers}
          columns={columns}
          scroll={{ x: 1180 }}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          onRow={(record) => ({
            onClick: () => onInspect(record),
            style: { cursor: 'pointer' },
          })}
        />
      )}
    </Card>
  );
};
