// src/components/staff/EndShiftPaymentModal.tsx
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Input,
  InputNumber,
  Modal,
  Row,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { AlertTriangle, CheckCircle2, CreditCard, IndianRupee } from 'lucide-react';
import { mapFuelTypeLabel } from '../../services/mappers';
import { calculateFuelSold, calculatePaymentSummary, formatCurrencyInr } from '../../utils/shiftCalculations';
import type { BackendFuelType, DispensingPointResponse, MeterReadingResponse, ShiftAssignmentResponse } from '../../types/api';
import type { NozzleReadingEntry, ShiftPaymentCollection } from '../../types/shift';

const { Text } = Typography;

interface EndShiftPaymentModalProps {
  open: boolean;
  shift: ShiftAssignmentResponse | null;
  nozzles: DispensingPointResponse[];
  readingsByNozzle: Map<string, MeterReadingResponse>;
  fuelPriceMap: Record<BackendFuelType, number>;
  existingPayment?: ShiftPaymentCollection;
  onCancel: () => void;
  onConfirmSubmit: (payload: {
    cashAmount: number;
    upiAmount: number;
    cardAmount: number;
    totalCollected: number;
    expectedSalesAmount: number;
    paymentDifference: number;
    remarks?: string;
    nozzleBreakdown: NozzleReadingEntry[];
  }) => Promise<void> | void;
}

export const EndShiftPaymentModal: React.FC<EndShiftPaymentModalProps> = (props) => {
  const { open, shift, onCancel } = props;
  return (
    <Modal
      open={open}
      onCancel={onCancel}
      width={760}
      title={
        <Space>
          <CreditCard size={19} color="var(--primary-color)" />
          <span>End Shift &amp; Payment Collection — {shift?.shiftName || ''}</span>
        </Space>
      }
      footer={null}
      destroyOnClose
    >
      {open && (
        <EndShiftPaymentFormBody
          key={`${shift?.id || 'none'}-${props.existingPayment?.submittedAt || 'new'}`}
          {...props}
        />
      )}
    </Modal>
  );
};

const EndShiftPaymentFormBody: React.FC<EndShiftPaymentModalProps> = ({
  shift,
  nozzles,
  readingsByNozzle,
  fuelPriceMap,
  existingPayment,
  onCancel,
  onConfirmSubmit,
}) => {
  const [cashAmount, setCashAmount] = useState<number>(existingPayment?.cashAmount ?? 0);
  const [upiAmount, setUpiAmount] = useState<number>(existingPayment?.upiAmount ?? 0);
  const [cardAmount, setCardAmount] = useState<number>(existingPayment?.cardAmount ?? 0);
  const [remarks, setRemarks] = useState<string>(existingPayment?.remarks ?? '');
  const [reviewStep, setReviewStep] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const nozzleBreakdown: NozzleReadingEntry[] = useMemo(() => {
    return nozzles
      .map((nozzle) => {
        const reading = readingsByNozzle.get(nozzle.id);
        const opening = Number(reading?.openingTotalizerLiters ?? 0);
        const closing = Number(reading?.closingTotalizerLiters ?? opening);
        const fuelSold =
          reading?.consumedLiters != null
            ? Number(reading.consumedLiters)
            : calculateFuelSold(opening, closing);
        const rate = fuelPriceMap[nozzle.fuelType] ?? 0;
        const expectedAmount = Math.round(Math.max(0, fuelSold) * rate * 100) / 100;
        return {
          dispensingPointId: nozzle.id,
          pointCode: nozzle.pointCode,
          pointName: nozzle.name,
          fuelType: nozzle.fuelType,
          openingLiters: opening,
          closingLiters: closing,
          fuelSoldLiters: Math.max(0, fuelSold),
          ratePerLiter: rate,
          expectedAmount,
        };
      })
      .filter((entry) => readingsByNozzle.has(entry.dispensingPointId));
  }, [nozzles, readingsByNozzle, fuelPriceMap]);

  const paymentSummary = useMemo(
    () => calculatePaymentSummary(nozzleBreakdown, cashAmount, upiAmount, cardAmount),
    [nozzleBreakdown, cashAmount, upiAmount, cardAmount]
  );

  const totalFuelSold = useMemo(
    () => nozzleBreakdown.reduce((sum, item) => sum + item.fuelSoldLiters, 0),
    [nozzleBreakdown]
  );

  const hasDiscrepancy = Math.abs(paymentSummary.paymentDifference) >= 0.01;
  const remarksMissingOnDiscrepancy = hasDiscrepancy && !remarks.trim();

  const handleFinalConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirmSubmit({
        cashAmount,
        upiAmount,
        cardAmount,
        totalCollected: paymentSummary.totalCollected,
        expectedSalesAmount: paymentSummary.expectedSalesAmount,
        paymentDifference: paymentSummary.paymentDifference,
        remarks: remarks.trim() || undefined,
        nozzleBreakdown,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Table
          size="small"
          rowKey="dispensingPointId"
          pagination={false}
          scroll={{ x: 560 }}
          dataSource={nozzleBreakdown}
          columns={[
            {
              title: 'Nozzle',
              key: 'nozzle',
              render: (_, r) => (
                <Space size={4}>
                  <Tag color="blue">{r.pointCode}</Tag>
                  <Text strong>{r.pointName}</Text>
                </Space>
              ),
            },
            { title: 'Fuel', dataIndex: 'fuelType', render: (f) => mapFuelTypeLabel(f) },
            { title: 'Opening (L)', dataIndex: 'openingLiters', render: (v: number) => v.toLocaleString() },
            { title: 'Closing (L)', dataIndex: 'closingLiters', render: (v: number) => v.toLocaleString() },
            {
              title: 'Fuel Sold',
              dataIndex: 'fuelSoldLiters',
              render: (v: number) => <Text strong>{v.toLocaleString()} L</Text>,
            },
            {
              title: 'Rate',
              dataIndex: 'ratePerLiter',
              render: (v: number) => `₹${v.toFixed(2)}`,
            },
            {
              title: 'Expected Sales',
              dataIndex: 'expectedAmount',
              render: (v: number) => <Text strong>{formatCurrencyInr(v)}</Text>,
            },
          ]}
          summary={() => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={4}>
                <Text strong>Total Across Assigned Nozzles</Text>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={4}>
                <Text strong>{totalFuelSold.toLocaleString()} L</Text>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={5} />
              <Table.Summary.Cell index={6}>
                <Text strong>{formatCurrencyInr(paymentSummary.expectedSalesAmount)}</Text>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />

        {!reviewStep ? (
          <>
            <Card size="small" title="Payment Collection Entry">
              <Row gutter={[12, 12]}>
                <Col xs={24} sm={8}>
                  <Text strong style={{ display: 'block', marginBottom: 4 }}>Cash Amount (₹)</Text>
                  <InputNumber
                    min={0}
                    precision={2}
                    style={{ width: '100%' }}
                    size="large"
                    prefix={<IndianRupee size={14} />}
                    value={cashAmount}
                    onChange={(v) => setCashAmount(Number(v || 0))}
                  />
                </Col>
                <Col xs={24} sm={8}>
                  <Text strong style={{ display: 'block', marginBottom: 4 }}>UPI Amount (₹)</Text>
                  <InputNumber
                    min={0}
                    precision={2}
                    style={{ width: '100%' }}
                    size="large"
                    prefix={<IndianRupee size={14} />}
                    value={upiAmount}
                    onChange={(v) => setUpiAmount(Number(v || 0))}
                  />
                </Col>
                <Col xs={24} sm={8}>
                  <Text strong style={{ display: 'block', marginBottom: 4 }}>Card Amount (₹)</Text>
                  <InputNumber
                    min={0}
                    precision={2}
                    style={{ width: '100%' }}
                    size="large"
                    prefix={<IndianRupee size={14} />}
                    value={cardAmount}
                    onChange={(v) => setCardAmount(Number(v || 0))}
                  />
                </Col>
              </Row>

              <Divider style={{ margin: '14px 0' }} />

              <Row gutter={[12, 12]}>
                <Col xs={24} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Expected Sales Amount</Text>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{formatCurrencyInr(paymentSummary.expectedSalesAmount)}</div>
                </Col>
                <Col xs={24} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Total Collected (Cash + UPI + Card)</Text>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary-color)' }}>
                    {formatCurrencyInr(paymentSummary.totalCollected)}
                  </div>
                </Col>
                <Col xs={24} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Shortage / Excess</Text>
                  <div>
                    <Tag
                      color={
                        paymentSummary.discrepancyStatus === 'Balanced'
                          ? 'success'
                          : paymentSummary.discrepancyStatus === 'Shortage'
                            ? 'error'
                            : 'warning'
                      }
                      style={{ fontSize: 14, fontWeight: 700, padding: '2px 8px' }}
                    >
                      {paymentSummary.paymentDifference > 0 ? '+' : ''}
                      {formatCurrencyInr(paymentSummary.paymentDifference)} ({paymentSummary.discrepancyStatus})
                    </Tag>
                  </div>
                </Col>
              </Row>

              <div style={{ marginTop: 14 }}>
                <Text strong style={{ display: 'block', marginBottom: 4 }}>
                  Remarks {hasDiscrepancy ? '(Required due to payment difference)' : '(Optional)'}
                </Text>
                <Input.TextArea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Add shift closing remarks, credit slips, or shortage/excess explanation..."
                />
              </div>
            </Card>

            {remarksMissingOnDiscrepancy && (
              <Alert
                type="warning"
                showIcon
                icon={<AlertTriangle size={16} />}
                message="Remarks required when Total Collection differs from Expected Sales."
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button onClick={onCancel}>Cancel</Button>
              <Button
                type="primary"
                disabled={remarksMissingOnDiscrepancy || nozzleBreakdown.length === 0}
                onClick={() => setReviewStep(true)}
              >
                Review Shift Closing Summary
              </Button>
            </div>
          </>
        ) : (
          <>
            <Alert
              type="info"
              showIcon
              icon={<CheckCircle2 size={16} />}
              message="Verify Shift Closing & Payment Details Before Submission"
              description="Review the totals below before completing your shift."
            />

            <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
              <Descriptions.Item label="Shift">{shift?.shiftName} ({shift?.shiftDate})</Descriptions.Item>
              <Descriptions.Item label="Total Fuel Sold">{totalFuelSold.toLocaleString()} L</Descriptions.Item>
              <Descriptions.Item label="Cash Collected">{formatCurrencyInr(cashAmount)}</Descriptions.Item>
              <Descriptions.Item label="UPI Collected">{formatCurrencyInr(upiAmount)}</Descriptions.Item>
              <Descriptions.Item label="Card Collected">{formatCurrencyInr(cardAmount)}</Descriptions.Item>
              <Descriptions.Item label="Total Collection">
                <Text strong>{formatCurrencyInr(paymentSummary.totalCollected)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Expected Sales">
                {formatCurrencyInr(paymentSummary.expectedSalesAmount)}
              </Descriptions.Item>
              <Descriptions.Item label="Payment Difference">
                <Tag color={paymentSummary.discrepancyStatus === 'Balanced' ? 'green' : 'red'}>
                  {paymentSummary.paymentDifference > 0 ? '+' : ''}
                  {formatCurrencyInr(paymentSummary.paymentDifference)} ({paymentSummary.discrepancyStatus})
                </Tag>
              </Descriptions.Item>
              {remarks.trim() && (
                <Descriptions.Item label="Remarks" span={2}>
                  {remarks}
                </Descriptions.Item>
              )}
            </Descriptions>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <Button onClick={() => setReviewStep(false)} disabled={submitting}>
                Back to Edit
              </Button>
              <Space>
                <Button onClick={onCancel} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="primary" loading={submitting} onClick={() => void handleFinalConfirm()}>
                  Confirm &amp; Submit Shift Closing
                </Button>
              </Space>
            </div>
          </>
        )}
      </div>
  );
};
