// src/pages/distributor/DistributorComplaintsPage.tsx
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
  InputNumber,
  Badge,
  Spin,
} from 'antd';
import {
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  FileProtectOutlined,
  CarOutlined,
  UserOutlined,
  DollarCircleOutlined,
  PhoneOutlined,
  SendOutlined,
  EditOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useAppSelector } from '../../redux/hooks';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapDisputeToComplaint } from '../../services/mappers';
import type { DealerComplaint, ComplaintCategory } from '../../types/fuelcast';

const { Title, Text } = Typography;

export const DistributorComplaintsPage: React.FC = () => {
  const isDark = useAppSelector((state) => state.theme.mode === 'dark');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [complaints, setComplaints] = useState<DealerComplaint[]>([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [statusTab, setStatusTab] = useState<'all' | 'pending' | 'resolved'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [justifyingTicket, setJustifyingTicket] = useState<DealerComplaint | null>(null);
  const [form] = Form.useForm();

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const dash = await distributorService.getDisputes();
      setComplaints((dash.tickets || []).map(mapDisputeToComplaint));
      setTotalCredits(Number(dash.creditsCompensatedTotal || 0));
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load dispute tickets'));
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

  const filteredTickets = useMemo(() => {
    return complaints.filter((ticket) => {
      if (statusTab === 'pending' && ticket.status === 'resolved') return false;
      if (statusTab === 'resolved' && ticket.status !== 'resolved') return false;
      if (categoryFilter !== 'all' && ticket.category !== categoryFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          ticket.ticketNumber.toLowerCase().includes(q) ||
          ticket.pumpName.toLowerCase().includes(q) ||
          ticket.dealerName.toLowerCase().includes(q) ||
          ticket.orderNumber.toLowerCase().includes(q) ||
          ticket.truckNumber.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [complaints, statusTab, categoryFilter, searchQuery]);

  const getCategoryInfo = (cat: ComplaintCategory) => {
    switch (cat) {
      case 'tanker_delay':
        return { label: 'Tanker Delay', color: isDark ? '#FBBF24' : '#D97706', bg: isDark ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7', icon: <ClockCircleOutlined /> };
      case 'dip_shortage':
        return { label: 'Dip Shortage / Variance', color: isDark ? '#F87171' : '#DC2626', bg: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2', icon: <ExclamationCircleOutlined /> };
      case 'driver_conduct':
        return { label: 'Driver Conduct', color: isDark ? '#C084FC' : '#7C3AED', bg: isDark ? 'rgba(124, 58, 237, 0.2)' : '#EDE9FE', icon: <UserOutlined /> };
      case 'seal_quality':
        return { label: 'Quality / Broken Seal', color: isDark ? '#FB923C' : '#EA580C', bg: isDark ? 'rgba(234, 88, 12, 0.2)' : '#FFEDD5', icon: <FileProtectOutlined /> };
      default:
        return { label: 'General Concern', color: isDark ? '#60A5FA' : '#2563EB', bg: isDark ? 'rgba(37, 99, 235, 0.2)' : '#DBEAFE', icon: <InfoCircleOutlined /> };
    }
  };

  const applyQuickTemplate = (templateType: string) => {
    if (!justifyingTicket) return;
    if (templateType === 'gantry_delay') {
      form.setFieldsValue({
        distributorJustification: `Depot loading gantry experienced a breaker delay. Tanker ${justifyingTicket.truckNumber} has departed and priority offloading is arranged.`,
        creditNoteAmount: 0,
      });
    } else if (templateType === 'traffic_jam') {
      form.setFieldsValue({
        distributorJustification: `Highway toll congestion cleared. Driver ${justifyingTicket.driverName} is en route with live ETA updates shared.`,
        creditNoteAmount: 0,
      });
    } else if (templateType === 'temp_dip') {
      form.setFieldsValue({
        distributorJustification: `Variance verified under OISD thermal expansion standards. Credit note approved for fuel shortage.`,
        creditNoteAmount: 10800,
      });
    } else if (templateType === 'driver_safety') {
      form.setFieldsValue({
        distributorJustification: `Safety protocol violation investigated. Driver ${justifyingTicket.driverName} counseled with formal reprimand.`,
        creditNoteAmount: 0,
      });
    }
  };

  const handleOpenJustifyModal = (ticket: DealerComplaint) => {
    setJustifyingTicket(ticket);
    form.setFieldsValue({
      distributorJustification: ticket.distributorJustification || '',
      creditNoteAmount: ticket.creditNoteAmount || 0,
    });
  };

  const handleSubmitJustification = async (values: {
    distributorJustification: string;
    creditNoteAmount?: number;
  }) => {
    if (!justifyingTicket) return;
    setSubmitting(true);
    try {
      await distributorService.resolveDispute(
        justifyingTicket.id,
        values.distributorJustification,
        values.creditNoteAmount || 0
      );
      message.success(`Ticket ${justifyingTicket.ticketNumber} resolved & justification published!`);
      setJustifyingTicket(null);
      await loadDisputes();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to resolve dispute'));
    } finally {
      setSubmitting(false);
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, fontWeight: 700, fontSize: 22, color: isDark ? '#F8FAFC' : '#0F172A' }}>
            Retailer Disputes &amp; Justifications
          </Title>
          <Text style={{ fontSize: 13, color: isDark ? '#94A3B8' : '#64748B' }}>
            Review, investigate, and provide official justifications for delivery delays, shortages, or driver conduct.
          </Text>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Input
            prefix={<SearchOutlined />}
            placeholder="Search station, dealer, ticket..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: 240, borderRadius: 8 }}
            allowClear
          />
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
      </div>

      {/* KPI Metrics Strip */}
      <Row gutter={[12, 12]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} md={6}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Total Complaints</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>{totalCount}</div>
            </div>
            <FileProtectOutlined style={{ fontSize: 20 }} />
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderLeft: '3.5px solid #E11D48', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Action Required</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#E11D48' }}>{pendingCount}</div>
            </div>
            <Tag color="error" style={{ borderRadius: 100, fontWeight: 600, margin: 0 }}>Pending</Tag>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderLeft: '3.5px solid #10B981', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Justified &amp; Settled</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#10B981' }}>{resolvedCount}</div>
            </div>
            <Tag color="success" style={{ borderRadius: 100, fontWeight: 600, margin: 0 }}>Resolved</Tag>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderLeft: '3.5px solid #2563EB', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Credits Compensated</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#2563EB' }}>₹{totalCredits.toLocaleString('en-IN')}</div>
            </div>
            <DollarCircleOutlined style={{ fontSize: 20, color: '#2563EB' }} />
          </div>
        </Col>
      </Row>

      {/* Filter Pills */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button type={statusTab === 'all' ? 'primary' : 'default'} onClick={() => setStatusTab('all')}>All Disputes ({totalCount})</Button>
          <Button type={statusTab === 'pending' ? 'primary' : 'default'} danger={statusTab === 'pending'} onClick={() => setStatusTab('pending')}>Needs Justification ({pendingCount})</Button>
          <Button
            type={statusTab === 'resolved' ? 'primary' : 'default'}
            style={{ backgroundColor: statusTab === 'resolved' ? '#10B981' : undefined, borderColor: statusTab === 'resolved' ? '#10B981' : undefined }}
            onClick={() => setStatusTab('resolved')}
          >
            Resolved ({resolvedCount})
          </Button>
        </div>
        <Text style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Showing <strong>{filteredTickets.length}</strong> of {totalCount} dispute tickets
        </Text>
      </div>

      {/* Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {filteredTickets.length === 0 ? (
          <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12, textAlign: 'center', padding: '48px 20px' }}>
            <CheckCircleOutlined style={{ fontSize: 40, color: '#10B981', marginBottom: 12 }} />
            <div style={{ fontSize: 16, fontWeight: 700 }}>No Disputes Matching Filter</div>
          </div>
        ) : (
          filteredTickets.map((ticket) => {
            const cat = getCategoryInfo(ticket.category);
            const isActionNeeded = ticket.status === 'open' || ticket.status === 'investigating';
            return (
              <div key={ticket.id} style={{ background: 'var(--panel-bg)', borderRadius: 12, border: isActionNeeded ? '1px solid rgba(244, 63, 94, 0.4)' : '1px solid var(--border-color)', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingBottom: 10, borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{ticket.pumpName}</span>
                    <span>•</span>
                    <span style={{ fontSize: 13 }}>Retailer: {ticket.dealerName}</span>
                    {ticket.dealerPhone && (
                      <a href={`tel:${ticket.dealerPhone}`} style={{ fontSize: 12, color: '#2563EB' }}>
                        <PhoneOutlined /> {ticket.dealerPhone}
                      </a>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Tag style={{ fontWeight: 600, margin: 0 }}>{ticket.ticketNumber}</Tag>
                    <Tag color="blue" style={{ fontWeight: 600, margin: 0 }}>Order #{ticket.orderNumber}</Tag>
                    <Tag color={ticket.severity === 'Critical' ? 'error' : 'warning'} style={{ fontWeight: 600, margin: 0 }}>{ticket.severity}</Tag>
                    <Text style={{ fontSize: 12 }}>{ticket.createdAt}</Text>
                  </div>
                </div>

                <Row gutter={[16, 16]}>
                  <Col xs={24} md={14}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 6, background: cat.bg, color: cat.color, fontWeight: 700, fontSize: 12, marginBottom: 6 }}>
                      {cat.icon} {cat.label}
                    </span>
                    <div style={{ background: 'var(--hover-bg)', borderLeft: `3.5px solid ${isActionNeeded ? '#EF4444' : '#10B981'}`, borderRadius: 6, padding: '10px 14px', fontSize: 13.5 }}>
                      &ldquo;{ticket.dealerMessage}&rdquo;
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span><CarOutlined /> <strong>Tanker:</strong> {ticket.truckNumber}</span>
                      <span><UserOutlined /> <strong>Driver:</strong> {ticket.driverName}</span>
                    </div>
                  </Col>

                  <Col xs={24} md={10}>
                    <div style={{ height: '100%', background: isActionNeeded ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)', borderRadius: 8, padding: '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      {isActionNeeded ? (
                        <>
                          <div>
                            <Badge status="error" text={<strong>Action Required</strong>} />
                            {ticket.expectedResolution && (
                              <div style={{ fontSize: 12.5, marginTop: 6 }}>
                                <strong>Retailer Requested:</strong> {ticket.expectedResolution}
                              </div>
                            )}
                          </div>
                          <div style={{ marginTop: 12, textAlign: 'right' }}>
                            <Button type="primary" icon={<SendOutlined />} onClick={() => handleOpenJustifyModal(ticket)}>
                              Write Justification / Resolve
                            </Button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <Badge status="success" text={<strong style={{ color: '#10B981' }}>Justified &amp; Settled</strong>} />
                            <div style={{ fontSize: 12.5, marginTop: 6 }}>{ticket.distributorJustification}</div>
                            {ticket.creditNoteAmount ? (
                              <div style={{ marginTop: 6, fontWeight: 700, color: '#10B981' }}>
                                Credit Compensated: ₹{ticket.creditNoteAmount.toLocaleString('en-IN')}
                              </div>
                            ) : null}
                          </div>
                          <div style={{ marginTop: 10, textAlign: 'right' }}>
                            <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenJustifyModal(ticket)}>
                              Edit Justification
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  </Col>
                </Row>
              </div>
            );
          })
        )}
      </div>

      {/* Justification Modal */}
      <Modal
        title={<span style={{ fontWeight: 700 }}>Submit Justification &amp; Resolve Dispute: {justifyingTicket?.ticketNumber}</span>}
        open={Boolean(justifyingTicket)}
        onCancel={() => setJustifyingTicket(null)}
        footer={null}
        width={680}
        destroyOnClose
      >
        {justifyingTicket && (
          <div>
            <div style={{ background: 'var(--hover-bg)', borderRadius: 8, padding: '10px 14px', margin: '10px 0 14px 0' }}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>Retailer Grievance ({justifyingTicket.pumpName}):</div>
              <div style={{ fontSize: 13, marginTop: 3 }}>&ldquo;{justifyingTicket.dealerMessage}&rdquo;</div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                <ThunderboltOutlined style={{ color: '#F59E0B' }} /> Quick Justification Templates:
              </div>
              <Space wrap size={8}>
                <Button size="small" onClick={() => applyQuickTemplate('gantry_delay')}>Gantry Delay</Button>
                <Button size="small" onClick={() => applyQuickTemplate('traffic_jam')}>Highway Traffic</Button>
                <Button size="small" onClick={() => applyQuickTemplate('temp_dip')}>Thermal Dip Credit</Button>
                <Button size="small" onClick={() => applyQuickTemplate('driver_safety')}>Driver Safety Drill</Button>
              </Space>
            </div>

            <Form form={form} layout="vertical" onFinish={handleSubmitJustification}>
              <Form.Item label="Official Explanation & Findings" name="distributorJustification" rules={[{ required: true }]}>
                <Input.TextArea rows={4} placeholder="Explain findings and resolution..." />
              </Form.Item>
              <Form.Item label="Compensation Credit (₹)" name="creditNoteAmount">
                <InputNumber style={{ width: '100%' }} prefix="₹" min={0} />
              </Form.Item>
              <div style={{ textAlign: 'right' }}>
                <Space>
                  <Button onClick={() => setJustifyingTicket(null)}>Cancel</Button>
                  <Button type="primary" htmlType="submit" loading={submitting}>
                    Publish Justification &amp; Resolve
                  </Button>
                </Space>
              </div>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DistributorComplaintsPage;
