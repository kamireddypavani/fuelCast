import React, { useEffect, useState, useCallback } from 'react';
import {
  Row,
  Col,
  Card,
  Typography,
  Table,
  Button,
  Tag,
  Progress,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Badge,
  Switch,
  message,
  Spin,
} from 'antd';
import { PlusCircle } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { DistributorResponse } from '../../types/api';

const { Title, Text } = Typography;
const { Option } = Select;

export const DistributorDirectoryPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [form] = Form.useForm();
  const [distributors, setDistributors] = useState<DistributorResponse[]>([]);

  const loadDistributors = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminService.getDistributors();
      setDistributors(list);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load distributors'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadDistributors());
  }, [loadDistributors]);

  const handleAddDistributor = async (values: {
    name: string;
    city: string;
    state: string;
    planTier: string;
    limit: string;
    contactPerson: string;
    phone: string;
    email: string;
    initialPassword?: string;
  }) => {
    setSubmitting(true);
    try {
      await adminService.onboardDistributor({
        name: values.name,
        region: `${values.city}, ${values.state}`,
        contactPerson: values.contactPerson,
        phoneNumber: values.phone,
        email: values.email,
        planTier: values.planTier.toUpperCase(),
        maxPumpsQuota: Number(values.limit) || 40,
        initialPassword: values.initialPassword || 'Distributor@2026',
      });
      message.success(`Distributor "${values.name}" onboarded successfully!`);
      setIsModalOpen(false);
      form.resetFields();
      await loadDistributors();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to onboard distributor'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (dist: DistributorResponse, nextActive: boolean) => {
    try {
      await adminService.updateDistributorStatus(dist.id, nextActive);
      message.success(`Distributor ${dist.name} ${nextActive ? 'activated' : 'suspended'}`);
      await loadDistributors();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to update distributor status'));
    }
  };

  const columns = [
    {
      title: 'Distributor Partner',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, r: DistributorResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {r.region} • Code: {r.code}
          </div>
        </div>
      ),
    },
    {
      title: 'Plan Tier',
      dataIndex: 'planTier',
      key: 'planTier',
      render: (tier: string) => (
        <Tag color={tier === 'ENTERPRISE' ? 'purple' : tier === 'GROWTH' ? 'cyan' : 'blue'}>
          {tier} Plan
        </Tag>
      ),
    },
    {
      title: 'Pumps Monitored',
      key: 'pumps',
      render: (_: unknown, r: DistributorResponse) => {
        const quota = Math.max(r.maxPumpsQuota || 40, 1);
        const percent = Math.round((r.stationCount / quota) * 100);
        return (
          <div style={{ width: 160 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 2 }}>
              <span style={{ color: 'var(--text-primary)' }}>{r.stationCount} of {r.maxPumpsQuota} pumps</span>
              <span style={{ color: 'var(--text-secondary)' }}>{percent}%</span>
            </div>
            <Progress percent={percent} size="small" strokeColor={percent >= 90 ? '#FAAD14' : '#2563EB'} showInfo={false} />
          </div>
        );
      },
    },
    {
      title: 'Primary Contact',
      key: 'contact',
      render: (_: unknown, r: DistributorResponse) => (
        <div>
          <div style={{ color: 'var(--text-primary)', fontSize: 12 }}>{r.contactPerson}</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{r.phoneNumber}</div>
        </div>
      ),
    },
    {
      title: 'Monthly Run Rate',
      dataIndex: 'monthlyRunRate',
      key: 'monthlyRunRate',
      render: (fee: number) => (
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          ₹{Number(fee || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      render: (_: unknown, r: DistributorResponse) => {
        const active = r.isActive ?? r.active ?? true;
        return <Badge status={active ? 'success' : 'warning'} text={<span style={{ color: 'var(--text-primary)' }}>{active ? 'Active' : 'Suspended'}</span>} />;
      },
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: unknown, r: DistributorResponse) => {
        const active = r.isActive ?? r.active ?? true;
        return (
          <Switch
            checked={active}
            checkedChildren="Active"
            unCheckedChildren="Suspended"
            onChange={(checked) => handleToggleStatus(r, checked)}
          />
        );
      },
    },
  ];

  if (loading && distributors.length === 0) {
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
            Distributor Partner Management
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Manage fuel distribution companies, monitored pump quotas, and tenant configurations.
          </Text>
        </div>
        <Space>
          <Button type="primary" icon={<PlusCircle size={16} />} onClick={() => setIsModalOpen(true)}>
            Add a Distributor
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            {distributors.length} Distributor Hubs
          </Tag>
        </Space>
      </div>

      <Card style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}>
        <Table dataSource={distributors} columns={columns} rowKey="id" pagination={{ pageSize: 10 }} />
      </Card>

      <Modal
        title={<span style={{ color: 'var(--text-primary)' }}>Onboard New Distributor Tenant</span>}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleAddDistributor} style={{ marginTop: 16 }}>
          <Form.Item label="Company / Network Name" name="name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Telangana Highway Distributors" />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Headquarters City" name="city" rules={[{ required: true }]}>
                <Input placeholder="e.g. Warangal" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="State" name="state" rules={[{ required: true }]} initialValue="Telangana">
                <Select>
                  <Option value="Andhra Pradesh">Andhra Pradesh</Option>
                  <Option value="Telangana">Telangana</Option>
                  <Option value="Karnataka">Karnataka</Option>
                  <Option value="Tamil Nadu">Tamil Nadu</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Plan Tier" name="planTier" initialValue="STANDARD">
                <Select>
                  <Option value="GROWTH">Growth (Up to 20 Pumps)</Option>
                  <Option value="STANDARD">Standard (Up to 40 Pumps)</Option>
                  <Option value="ENTERPRISE">Enterprise (50+ Pumps)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Pump Quota Limit" name="limit" initialValue="40">
                <Input type="number" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Contact Person" name="contactPerson" rules={[{ required: true }]}>
                <Input placeholder="e.g. Suresh Varma" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Phone Number" name="phone" rules={[{ required: true }]}>
                <Input placeholder="+91 94401 12345" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Admin Email Address" name="email" rules={[{ required: true, type: 'email' }]}>
            <Input placeholder="operations@network.com" />
          </Form.Item>
          <Form.Item label="Initial Password" name="initialPassword" initialValue="Distributor@2026">
            <Input.Password />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
            <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Onboard Distributor
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default DistributorDirectoryPage;
