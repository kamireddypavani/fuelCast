// src/components/retailer/staff/ShiftOperationalRules.tsx
import React from 'react';
import { Card, Col, Flex, Row, Tag, Typography } from 'antd';
import {
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Gauge,
  Link2,
  ShieldCheck,
} from 'lucide-react';

const { Text } = Typography;

interface OperationalRuleItem {
  key: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  enforcedByBackend: boolean;
}

const RULES: OperationalRuleItem[] = [
  {
    key: 'opening-reading',
    title: 'Opening Meter Reading',
    description:
      'Staff must submit opening cumulative meter readings for all assigned nozzles before starting a new shift.',
    icon: <Gauge size={16} color="#16a34a" />,
    enforcedByBackend: true,
  },
  {
    key: 'closing-reading',
    title: 'Closing Meter Reading',
    description:
      'Staff must submit closing cumulative meter readings before completing their shift.',
    icon: <Gauge size={16} color="#2563eb" />,
    enforcedByBackend: true,
  },
  {
    key: 'reading-continuity',
    title: 'Reading Continuity',
    description:
      'The previous verified closing reading should match the current opening reading when no dispensing occurred between shifts.',
    icon: <Link2 size={16} color="#16a34a" />,
    enforcedByBackend: true,
  },
  {
    key: 'ocr-verification',
    title: 'OCR Reading Verification',
    description:
      'Meter images and OCR-extracted values are preserved for verification and audit accountability.',
    icon: <Camera size={16} color="#2563eb" />,
    enforcedByBackend: true,
  },
  {
    key: 'fuel-testing',
    title: 'Fuel Testing Verification',
    description:
      'Authorized testing quantities are compared against before-testing and after-testing meter readings.',
    icon: <FlaskConical size={16} color="#d97706" />,
    enforcedByBackend: false,
  },
  {
    key: 'payment-reconciliation',
    title: 'Payment Reconciliation',
    description:
      'Cash, UPI, and card collections are recorded during shift closing and compared against expected fuel sales.',
    icon: <CreditCard size={16} color="#d97706" />,
    enforcedByBackend: false,
  },
  {
    key: 'shift-handover',
    title: 'Shift Handover',
    description:
      'Outgoing and incoming staff responsibilities are recorded and dual-verified across shift transitions.',
    icon: <ArrowLeftRight size={16} color="#16a34a" />,
    enforcedByBackend: true,
  },
];

export const ShiftOperationalRules: React.FC = () => {
  return (
    <Card
      size="small"
      style={{ borderRadius: 10 }}
      title={
        <Flex align="center" gap={8}>
          <ShieldCheck size={16} color="var(--primary-color)" />
          <span>Operational Integrity Controls (Read-Only)</span>
        </Flex>
      }
      extra={
        <Text type="secondary" style={{ fontSize: 12 }}>
          Mandatory verification rules governing staff shift execution
        </Text>
      }
    >
      <Row gutter={[12, 12]}>
        {RULES.map((rule) => (
          <Col xs={24} md={12} key={rule.key}>
            <div
              style={{
                height: '100%',
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
              }}
            >
              <div style={{ marginTop: 2, flexShrink: 0 }}>{rule.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Flex justify="space-between" align="center" wrap="wrap" gap={6}>
                  <Text strong style={{ fontSize: 13 }}>
                    {rule.title}
                  </Text>
                  <Tag
                    color={rule.enforcedByBackend ? 'success' : 'warning'}
                    icon={
                      rule.enforcedByBackend ? (
                        <CheckCircle2 size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      ) : undefined
                    }
                    style={{ margin: 0, fontSize: 11 }}
                  >
                    {rule.enforcedByBackend ? 'Enforced' : 'Pending Integration'}
                  </Tag>
                </Flex>
                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 3 }}>
                  {rule.description}
                </Text>
              </div>
            </div>
          </Col>
        ))}
      </Row>
    </Card>
  );
};
