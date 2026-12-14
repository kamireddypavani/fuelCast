import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Typography, Table, Button, Tag, Space, Badge, message, Spin } from 'antd';
import { CheckCircleOutlined, FilePdfOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { DistributorInvoiceResponse } from '../../types/api';

const { Title, Text } = Typography;

export const BillingLedgerPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [invoices, setInvoices] = useState<DistributorInvoiceResponse[]>([]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminService.getInvoices();
      setInvoices(list);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load invoices'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadInvoices());
  }, [loadInvoices]);

  const handleGenerateInvoices = async () => {
    setGenerating(true);
    try {
      const generated = await adminService.generateMonthlyInvoices();
      message.success(`Generated ${generated.length} monthly GST invoices!`);
      await loadInvoices();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to generate monthly invoices'));
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPaid = async (invoiceId: string) => {
    try {
      await adminService.markInvoicePaid(invoiceId);
      message.success('Invoice marked as PAID!');
      await loadInvoices();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to mark invoice as paid'));
    }
  };

  const columns = [
    {
      title: 'Invoice ID',
      dataIndex: 'invoiceCode',
      key: 'invoiceCode',
      render: (text: string) => <strong style={{ color: '#2563EB' }}>{text}</strong>,
    },
    {
      title: 'Distributor Partner',
      dataIndex: 'distributorName',
      key: 'distributorName',
      render: (text: string, r: DistributorInvoiceResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {r.planTier} (₹{Number(r.ratePerPump || 0).toLocaleString('en-IN')}/pump) • {r.billingMonth}
          </div>
        </div>
      ),
    },
    {
      title: 'Active Pumps',
      dataIndex: 'activePumps',
      key: 'activePumps',
      render: (pumps: number) => <span style={{ color: 'var(--text-primary)' }}>{pumps} Pumps</span>,
    },
    {
      title: 'Invoice Total (incl. 18% GST)',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (tot: number) => (
        <strong style={{ color: 'var(--text-primary)' }}>
          ₹{Number(tot || 0).toLocaleString('en-IN')}
        </strong>
      ),
    },
    {
      title: 'Due Date',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (date: string) => <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{date}</span>,
    },
    {
      title: 'Payment Status',
      dataIndex: 'paymentStatus',
      key: 'paymentStatus',
      render: (status: string) => {
        const upper = (status || '').toUpperCase();
        const color = upper === 'PAID' ? 'success' : upper === 'OVERDUE' ? 'error' : 'warning';
        return <Badge status={color} text={<span style={{ color: 'var(--text-primary)' }}>{status}</span>} />;
      },
    },
    {
      title: 'Invoice Action',
      key: 'action',
      render: (_: unknown, r: DistributorInvoiceResponse) => (
        <Space>
          {(r.paymentStatus || '').toUpperCase() !== 'PAID' && (
            <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleMarkPaid(r.id)}>
              Mark Paid
            </Button>
          )}
          <Button size="small" icon={<FilePdfOutlined />} onClick={() => message.info(`Invoice ${r.invoiceCode} ready.`)}>
            PDF
          </Button>
        </Space>
      ),
    },
  ];

  if (loading && invoices.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            Subscription Plans &amp; Billing Ledger
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            SaaS subscription tiers, monthly automated GST billing, and payment tracking.
          </Text>
        </div>
        <Space>
          <Button type="primary" loading={generating} onClick={handleGenerateInvoices}>
            Generate Invoices
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            {invoices.length} Invoices
          </Tag>
        </Space>
      </div>

      {/* Pricing Tier Reference */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#38BDF8' }}>SMALL NETWORK TIER</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
              ₹499 <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-secondary)' }}>/ pump / month</span>
            </div>
            <ul style={{ paddingLeft: 18, margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <li>Up to 20 retail pumps</li>
              <li>Twice-daily automated AI forecasting</li>
            </ul>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '2px solid #2563EB', borderRadius: 12, position: 'relative' }}>
            <Tag color="blue" style={{ position: 'absolute', top: 12, right: 12 }}>MOST POPULAR</Tag>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#2563EB' }}>STANDARD LOGISTICS TIER</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
              ₹449 <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-secondary)' }}>/ pump / month</span>
            </div>
            <ul style={{ paddingLeft: 18, margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <li>21 to 50 retail stations</li>
              <li>Full 5-stage Order Kanban &amp; Refill Calendar</li>
            </ul>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#A855F7' }}>ENTERPRISE DISTRIBUTOR TIER</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
              ₹399 <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-secondary)' }}>/ pump / month</span>
            </div>
            <ul style={{ paddingLeft: 18, margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <li>50+ retail pumps</li>
              <li>Custom ERP / SAP data integration</li>
            </ul>
          </Card>
        </Col>
      </Row>

      <Card title={<span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Monthly Invoice Ledger</span>} style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}>
        <Table dataSource={invoices} columns={columns} rowKey="id" pagination={{ pageSize: 8 }} />
      </Card>
    </div>
  );
};

export default BillingLedgerPage;
