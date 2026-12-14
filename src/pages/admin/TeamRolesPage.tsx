import React, { useEffect, useState, useCallback } from 'react';
import {
  Row,
  Col,
  Card,
  Typography,
  Table,
  Button,
  Tag,
  Space,
  Badge,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  message,
  Spin,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { PlatformSettingsResponse, UserResponse } from '../../types/api';

const { Title, Text } = Typography;
const { Option } = Select;

export const TeamRolesPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [teamMembers, setTeamMembers] = useState<UserResponse[]>([]);
  const [settings, setSettings] = useState<PlatformSettingsResponse | null>(null);
  const [form] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [team, s] = await Promise.all([
        adminService.getAdminTeam(),
        adminService.getPlatformSettings(),
      ]);
      setTeamMembers(team);
      setSettings(s);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load admin team'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const handleTogglePolicy = async (field: 'mandatory2fa' | 'newDeviceAlerts' | 'autoSessionTimeoutMinutes', value: boolean | number) => {
    try {
      const updated = await adminService.updatePlatformSettings({ [field]: value });
      setSettings(updated);
      message.success('Security policy updated');
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to update security policy'));
    }
  };

  const handleInvite = async (values: {
    firstName: string;
    lastName?: string;
    email: string;
    phoneNumber?: string;
    roleName: string;
    initialPassword?: string;
  }) => {
    setSubmitting(true);
    try {
      await adminService.inviteAdmin({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phoneNumber: values.phoneNumber,
        roleName: values.roleName || 'ADMIN',
        initialPassword: values.initialPassword || 'Admin@2026',
      });
      message.success(`Admin account provisioned for ${values.email}!`);
      setIsModalOpen(false);
      form.resetFields();
      await loadData();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to invite administrator'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeSessions = async (user: UserResponse) => {
    try {
      await adminService.revokeUserSessions(user.id);
      message.success(`All active sessions revoked for ${user.firstName} ${user.lastName}.`);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to revoke sessions'));
    }
  };

  const columns = [
    {
      title: 'Administrator',
      key: 'name',
      render: (_: unknown, r: UserResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {r.firstName} {r.lastName}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.email}</div>
        </div>
      ),
    },
    {
      title: 'Assigned Role',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => <Tag color="purple">{role}</Tag>,
    },
    {
      title: 'Phone',
      dataIndex: 'phoneNumber',
      key: 'phoneNumber',
      render: (p: string) => <span style={{ fontSize: 12 }}>{p || 'N/A'}</span>,
    },
    {
      title: 'Status',
      key: 'status',
      render: (_: unknown, r: UserResponse) => {
        const active = r.isActive ?? r.active ?? true;
        return <Badge status={active ? 'success' : 'default'} text={active ? 'Active' : 'Inactive'} />;
      },
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: unknown, r: UserResponse) => (
        <Button size="small" onClick={() => handleRevokeSessions(r)}>
          Revoke Session
        </Button>
      ),
    },
  ];

  if (loading && teamMembers.length === 0) {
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
            Platform Team &amp; Security Roles
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Admin access permissions, mandatory two-step verification, and active security sessions.
          </Text>
        </div>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsModalOpen(true)}>
            Invite Admin
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            RBAC Policies
          </Tag>
        </Space>
      </div>

      {/* Security Policies Row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ display: 'block' }}>Mandatory 2FA</strong>
                <Text style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Enforced for all admin roles</Text>
              </div>
              <Switch
                checked={settings?.mandatory2fa ?? false}
                onChange={(checked) => handleTogglePolicy('mandatory2fa', checked)}
              />
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ display: 'block' }}>New Device Alerts</strong>
                <Text style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Email notification on unknown IP</Text>
              </div>
              <Switch
                checked={settings?.newDeviceAlerts ?? false}
                onChange={(checked) => handleTogglePolicy('newDeviceAlerts', checked)}
              />
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ display: 'block' }}>Auto Session Timeout</strong>
                <Text style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  {settings?.autoSessionTimeoutMinutes ?? 30}m idle timeout
                </Text>
              </div>
              <Switch
                checked={(settings?.autoSessionTimeoutMinutes ?? 30) > 0}
                onChange={(checked) => handleTogglePolicy('autoSessionTimeoutMinutes', checked ? 30 : 0)}
              />
            </div>
          </Card>
        </Col>
      </Row>

      <Card title={<span style={{ fontWeight: 600 }}>Active Platform Administrators ({teamMembers.length})</span>} style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}>
        <Table dataSource={teamMembers} columns={columns} rowKey="id" pagination={false} />
      </Card>

      <Modal title="Invite Administrator" open={isModalOpen} onCancel={() => setIsModalOpen(false)} footer={null} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={handleInvite} style={{ marginTop: 16 }}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="First Name" name="firstName" rules={[{ required: true }]}>
                <Input placeholder="e.g. Rohith" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Last Name" name="lastName">
                <Input placeholder="e.g. Kumar" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Official Email" name="email" rules={[{ required: true, type: 'email' }]}>
            <Input placeholder="rohith@fuelcast.in" />
          </Form.Item>
          <Form.Item label="Phone Number" name="phoneNumber">
            <Input placeholder="+91 98480 00000" />
          </Form.Item>
          <Form.Item label="Role" name="roleName" initialValue="ADMIN">
            <Select>
              <Option value="ADMIN">ADMIN (Platform Super Admin)</Option>
            </Select>
          </Form.Item>
          <Form.Item label="Initial Password" name="initialPassword" initialValue="Admin@2026">
            <Input.Password />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
            <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Create Admin Account
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default TeamRolesPage;
