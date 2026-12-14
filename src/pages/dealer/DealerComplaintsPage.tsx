// src/pages/dealer/DealerComplaintsPage.tsx
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Typography,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Row,
  Col,
  Space,
  message,
  Badge,
  Spin,
} from 'antd';
import {
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  PlusOutlined,
  FileProtectOutlined,
  CarOutlined,
  UserOutlined,
  DollarCircleOutlined,
  PhoneOutlined,
  SearchOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useAppSelector } from '../../redux/hooks';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import {
  mapDisputeCategoryToApi,
  mapDisputeToComplaint,
  mapUrgencyToApi,
} from '../../services/mappers';
import type { RefillOrderResponse, StationResponse } from '../../types/api';
import type { DealerComplaint, ComplaintCategory } from '../../types/fuelcast';

const { Title, Text } = Typography;

export const DealerComplaintsPage: React.FC = () => {
  const isDark = useAppSelector((state) => state.theme.mode === 'dark');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [complaints, setComplaints] = useState<DealerComplaint[]>([]);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [orders, setOrders] = useState<RefillOrderResponse[]>([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusTab, setStatusTab] = useState<'all' | 'pending' | 'resolved'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [form] = Form.useForm();

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const [disputeDash, stationList, orderList] = await Promise.all([
        retailerService.getMyDisputes(),
        retailerService.getStations(),
        retailerService.getMyRefillOrders(),
      ]);
      setComplaints((disputeDash.tickets || []).map(mapDisputeToComplaint));
      setTotalCredits(Number(disputeDash.creditsCompensatedTotal || 0));
      setStations(stationList);
      setOrders(orderList);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load disputes'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadDisputes());
  }, [loadDisputes]);

  const totalCount = complaints.length;
  const pendingCount = complaints.filter((c) => c.status === 'open' || c.status === 'investigating').length;
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;

  const filteredComplaints = useMemo(() => {
    return complaints.filter((ticket) => {
      if (statusTab === 'pending' && ticket.status === 'resolved') return false;
      if (statusTab === 'resolved' && ticket.status !== 'resolved') return false;
      if (categoryFilter !== 'all' && ticket.category !== categoryFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          ticket.ticketNumber.toLowerCase().includes(q) ||
          ticket.orderNumber.toLowerCase().includes(q) ||
          ticket.truckNumber.toLowerCase().includes(q) ||
          ticket.driverName.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [complaints, statusTab, categoryFilter, searchQuery]);

  const handleCreateComplaint = async (values: {
    refillOrderId?: string;
    category: ComplaintCategory;
    severity: 'Critical' | 'High' | 'Medium';
    dealerMessage: string;
    expectedResolution: string;
  }) => {
    const matchedOrder = orders.find((o) => o.id === values.refillOrderId);
    const stationId = matchedOrder?.stationId || stations[0]?.id;
    if (!stationId) {
      message.error('No station found for your account.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await retailerService.raiseDispute({
        stationId,
        refillOrderId: matchedOrder?.id,
        category: mapDisputeCategoryToApi(values.category),
        severity: mapUrgencyToApi(values.severity === 'Medium' ? 'Routine' : values.severity),
        description: values.dealerMessage,
        retailerRequestedAction: values.expectedResolution,
      });
      message.success(`Dispute ${created.ticketCode} submitted to distributor!`);
      setIsModalOpen(false);
      form.resetFields();
      await loadDisputes();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to raise dispute'));
    } finally {
      setSubmitting(false);
    }
  };

  const getCategoryInfo = (cat: ComplaintCategory) => {
    switch (cat) {
      case 'tanker_delay':
        return {
          label: 'Tanker Delay',
          color: isDark ? '#FBBF24' : '#D97706',
          bg: isDark ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7',
          icon: <ClockCircleOutlined />,
        };
      case 'dip_shortage':
        return {
          label: 'Dip Shortage',
          color: isDark ? '#F87171' : '#DC2626',
          bg: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
          icon: <ExclamationCircleOutlined />,
        };
      case 'driver_conduct':
        return {
          label: 'Driver Conduct',
          color: isDark ? '#C084FC' : '#7C3AED',
          bg: isDark ? 'rgba(124, 58, 237, 0.2)' : '#EDE9FE',
          icon: <UserOutlined />,
        };
      case 'seal_quality':
        return {
          label: 'Quality / Broken Seal',
          color: isDark ? '#FB923C' : '#EA580C',
          bg: isDark ? 'rgba(234, 88, 12, 0.2)' : '#FFEDD5',
          icon: <FileProtectOutlined />,
        };
      default:
        return {
          label: 'General Concern',
          color: isDark ? '#60A5FA' : '#2563EB',
          bg: isDark ? 'rgba(37, 99, 235, 0.2)' : '#DBEAFE',
          icon: <InfoCircleOutlined />,
        };
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ padding: '20px 24px', maxWidth: 1280, margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div>
          <Title
            level={3}
            style={{
              margin: 0,
              fontWeight: 700,
              fontSize: 22,
              color: isDark ? '#F8FAFC' : '#0F172A',
            }}
          >
            Delivery Disputes &amp; Concerns
          </Title>
          <Text style={{ fontSize: 13, color: isDark ? '#94A3B8' : '#64748B' }}>
            Report delays, driver conduct, dip measurement shortages, or broken seals to your regional distributor.
          </Text>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Input
            prefix={<SearchOutlined style={{ color: isDark ? '#64748B' : '#94A3B8' }} />}
            placeholder="Search ticket, order, driver..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: 220,
              borderRadius: 8,
              background: isDark ? 'rgba(15, 23, 42, 0.7)' : '#FFFFFF',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#D9D9D9',
              color: isDark ? '#F8FAFC' : undefined,
            }}
            allowClear
          />

          <Button
            type="primary"
            icon={<PlusOutlined />}
            style={{ background: '#2563EB', borderColor: '#2563EB', borderRadius: 8, fontWeight: 600 }}
            onClick={() => setIsModalOpen(true)}
          >
            Raise Dispute / Complaint
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <Row gutter={[12, 12]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} md={6}>
          <div
            style={{
              background: isDark
                ? 'linear-gradient(145deg, rgba(17, 27, 49, 0.94) 0%, rgba(10, 16, 32, 0.98) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                Total Disputes Raised
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: isDark ? '#F8FAFC' : '#0F172A', marginTop: 2 }}>
                {totalCount}
              </div>
            </div>
            <FileProtectOutlined style={{ fontSize: 22, color: isDark ? '#CBD5E1' : '#475569' }} />
          </div>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <div
            style={{
              background: isDark
                ? 'linear-gradient(145deg, rgba(17, 27, 49, 0.94) 0%, rgba(10, 16, 32, 0.98) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderLeft: '3.5px solid #E11D48',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                Under Review
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#E11D48', marginTop: 2 }}>
                {pendingCount}
              </div>
            </div>
            <Tag color="error" style={{ borderRadius: 100, fontWeight: 600, margin: 0, padding: '2px 10px' }}>
              Pending
            </Tag>
          </div>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <div
            style={{
              background: isDark
                ? 'linear-gradient(145deg, rgba(17, 27, 49, 0.94) 0%, rgba(10, 16, 32, 0.98) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderLeft: '3.5px solid #10B981',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                Resolved &amp; Justified
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#10B981', marginTop: 2 }}>
                {resolvedCount}
              </div>
            </div>
            <Tag color="success" style={{ borderRadius: 100, fontWeight: 600, margin: 0, padding: '2px 10px' }}>
              Resolved
            </Tag>
          </div>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <div
            style={{
              background: isDark
                ? 'linear-gradient(145deg, rgba(17, 27, 49, 0.94) 0%, rgba(10, 16, 32, 0.98) 100%)'
                : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderLeft: '3.5px solid #2563EB',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                Reimbursed Credits
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: isDark ? '#60A5FA' : '#2563EB', marginTop: 2 }}>
                ₹{totalCredits.toLocaleString('en-IN')}
              </div>
            </div>
            <DollarCircleOutlined style={{ fontSize: 22, color: isDark ? '#60A5FA' : '#2563EB' }} />
          </div>
        </Col>
      </Row>

      {/* Filter Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button type={statusTab === 'all' ? 'primary' : 'default'} onClick={() => setStatusTab('all')}>
            All Disputes ({totalCount})
          </Button>
          <Button type={statusTab === 'pending' ? 'primary' : 'default'} danger={statusTab === 'pending'} onClick={() => setStatusTab('pending')}>
            Under Review ({pendingCount})
          </Button>
          <Button
            type={statusTab === 'resolved' ? 'primary' : 'default'}
            style={{
              backgroundColor: statusTab === 'resolved' ? '#10B981' : undefined,
              borderColor: statusTab === 'resolved' ? '#10B981' : undefined,
            }}
            onClick={() => setStatusTab('resolved')}
          >
            Resolved &amp; Justified ({resolvedCount})
          </Button>
        </div>

        <Select
          value={categoryFilter}
          onChange={(val) => setCategoryFilter(val)}
          style={{ width: 190 }}
          options={[
            { value: 'all', label: 'All Categories' },
            { value: 'tanker_delay', label: 'Tanker Delays' },
            { value: 'dip_shortage', label: 'Dip Shortages' },
            { value: 'driver_conduct', label: 'Driver Conduct' },
            { value: 'seal_quality', label: 'Quality / Broken Seals' },
          ]}
        />
      </div>

      {/* Dispute Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {filteredComplaints.length === 0 ? (
          <div
            style={{
              background: isDark ? 'rgba(15, 23, 42, 0.6)' : '#FFFFFF',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
              borderRadius: 12,
              textAlign: 'center',
              padding: '48px 20px',
            }}
          >
            <CheckCircleOutlined style={{ fontSize: 40, color: '#10B981', marginBottom: 12 }} />
            <div style={{ fontSize: 16, fontWeight: 700, color: isDark ? '#F8FAFC' : '#0F172A' }}>
              No Disputes in this View
            </div>
            <Text style={{ color: isDark ? '#94A3B8' : '#64748B' }}>
              All fuel deliveries to your station are operating normally.
            </Text>
          </div>
        ) : (
          filteredComplaints.map((ticket) => {
            const cat = getCategoryInfo(ticket.category);
            const isResolved = ticket.status === 'resolved';

            return (
              <div
                key={ticket.id}
                style={{
                  background: isDark
                    ? 'linear-gradient(145deg, rgba(15, 23, 42, 0.92) 0%, rgba(10, 16, 32, 0.96) 100%)'
                    : '#FFFFFF',
                  borderRadius: 12,
                  border: isResolved
                    ? isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0'
                    : isDark ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid #FED7AA',
                  padding: '16px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingBottom: 10, borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Tag style={{ fontWeight: 700, fontSize: 13, margin: 0 }}>{ticket.ticketNumber}</Tag>
                    <Tag color="blue" style={{ fontWeight: 600, margin: 0 }}>Order #{ticket.orderNumber}</Tag>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 8px', borderRadius: 6, background: cat.bg, color: cat.color, fontWeight: 600, fontSize: 12 }}>
                      {cat.icon} {cat.label}
                    </span>
                    <Tag color={ticket.severity === 'Critical' ? 'error' : ticket.severity === 'High' ? 'warning' : 'default'} style={{ fontWeight: 600, margin: 0 }}>
                      {ticket.severity} Priority
                    </Tag>
                  </div>

                  <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B' }}>
                    Reported: {ticket.createdAt}
                  </Text>
                </div>

                <Row gutter={[16, 16]} align="stretch">
                  <Col xs={24} md={14}>
                    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: isDark ? '#94A3B8' : '#64748B', textTransform: 'uppercase', marginBottom: 4 }}>
                          Your Observation:
                        </div>
                        <div
                          style={{
                            background: isDark ? 'rgba(15, 23, 42, 0.75)' : '#FFFBEB',
                            borderLeft: '3.5px solid #F59E0B',
                            borderRadius: 6,
                            padding: '10px 14px',
                            fontSize: 13.5,
                            color: isDark ? '#F1F5F9' : '#1E293B',
                          }}
                        >
                          &ldquo;{ticket.dealerMessage}&rdquo;
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 10, fontSize: 12, color: isDark ? '#94A3B8' : '#475569' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <CarOutlined style={{ color: '#60A5FA' }} />
                          <strong>Tanker:</strong> {ticket.truckNumber}
                        </span>
                        <span>•</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <UserOutlined style={{ color: '#34D399' }} />
                          <strong>Driver:</strong> {ticket.driverName}
                        </span>
                        {ticket.driverPhone && (
                          <a href={`tel:${ticket.driverPhone}`} style={{ color: isDark ? '#93C5FD' : '#2563EB', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <PhoneOutlined /> {ticket.driverPhone}
                          </a>
                        )}
                      </div>
                    </div>
                  </Col>

                  <Col xs={24} md={10}>
                    <div
                      style={{
                        height: '100%',
                        background: isResolved
                          ? isDark ? 'rgba(16, 185, 129, 0.12)' : '#F0FDF4'
                          : isDark ? 'rgba(245, 158, 11, 0.12)' : '#FFFBEB',
                        borderRadius: 8,
                        padding: '12px 16px',
                      }}
                    >
                      {isResolved ? (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <Badge status="success" text={<strong style={{ color: isDark ? '#86EFAC' : '#166534', fontSize: 13 }}>Distributor Justification</strong>} />
                            <span style={{ fontSize: 11, color: isDark ? '#86EFAC' : '#15803D' }}>{ticket.justifiedAt}</span>
                          </div>
                          <div style={{ fontSize: 12.5, color: isDark ? '#D1FAE5' : '#14532D', lineHeight: 1.5 }}>
                            {ticket.distributorJustification}
                          </div>
                          {ticket.creditNoteAmount ? (
                            <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#10B981' }}>
                              Credit Compensated: ₹{ticket.creditNoteAmount.toLocaleString('en-IN')}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <Badge status="processing" text={<strong style={{ color: isDark ? '#FCD34D' : '#B45309', fontSize: 13 }}>Awaiting Ops Review</strong>} />
                          </div>
                          <div style={{ fontSize: 12.5, color: isDark ? '#FEF3C7' : '#92400E', lineHeight: 1.45 }}>
                            Transmitted to your Regional Distributor for review.
                          </div>
                          {ticket.expectedResolution && (
                            <div style={{ marginTop: 8, fontSize: 11.5, color: isDark ? '#FDE68A' : '#78350F' }}>
                              <strong>Requested:</strong> {ticket.expectedResolution}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </Col>
                </Row>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Raise Dispute */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ExclamationCircleOutlined style={{ color: '#E11D48', fontSize: 18 }} />
            <span style={{ fontWeight: 700 }}>Raise Delivery Dispute / Grievance</span>
          </div>
        }
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          form.resetFields();
        }}
        footer={null}
        width={620}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateComplaint}
          initialValues={{
            refillOrderId: orders[0]?.id,
            category: 'tanker_delay',
            severity: 'High',
            expectedResolution: 'Demurrage waiver & immediate ETA update',
          }}
          style={{ marginTop: 12 }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Related Delivery Order" name="refillOrderId">
                <Select
                  allowClear
                  placeholder="Select order (optional)"
                  options={orders.map((o) => ({
                    value: o.id,
                    label: `${o.orderCode} (${o.requestedQuantityLiters.toLocaleString('en-IN')} L ${o.fuelType})`,
                  }))}
                />
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item label="Dispute Category" name="category" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'tanker_delay', label: 'Tanker Delay' },
                    { value: 'dip_shortage', label: 'Dip Shortage / Variance' },
                    { value: 'driver_conduct', label: 'Driver Conduct' },
                    { value: 'seal_quality', label: 'Broken Seal / Quality Issue' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Urgency" name="severity" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'Critical', label: 'Critical' },
                    { value: 'High', label: 'High' },
                    { value: 'Medium', label: 'Medium' },
                  ]}
                />
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item label="Desired Resolution" name="expectedResolution" rules={[{ required: true }]}>
                <Input placeholder="e.g. Credit note for shortage" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Observation / Issue Description" name="dealerMessage" rules={[{ required: true }]}>
            <Input.TextArea rows={4} placeholder="Describe the issue in detail..." />
          </Form.Item>

          <div style={{ textAlign: 'right', marginTop: 12 }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                Submit Dispute to Distributor
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default DealerComplaintsPage;
