import React, { useEffect, useState, useCallback } from 'react';
import { Card, Typography, Table, Button, Tag, Space, Input, Select, Badge, message, Spin } from 'antd';
import { SearchOutlined, KeyOutlined, WhatsAppOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { UserResponse } from '../../types/api';

const { Title, Text } = Typography;
const { Option } = Select;

export const UserDirectoryPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [searchText, setSearchText] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('All');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminService.getUserDirectory({
        search: searchText.trim() || undefined,
        roleName: selectedRole === 'All' ? undefined : selectedRole,
      });
      setUsers(list);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load user directory'));
    } finally {
      setLoading(false);
    }
  }, [searchText, selectedRole]);

  useEffect(() => {
    void Promise.resolve().then(() => loadUsers());
  }, [loadUsers]);

  const handleResetPassword = async (user: UserResponse) => {
    try {
      await adminService.triggerUserPasswordReset(user.id);
      message.success(`Password reset OTP triggered for ${user.email}!`);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to trigger password reset'));
    }
  };

  const columns = [
    {
      title: 'User & Tenant',
      key: 'name',
      render: (_: unknown, r: UserResponse) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {r.firstName} {r.lastName}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.tenantId}</div>
        </div>
      ),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => {
        let color = 'blue';
        if (role === 'RETAILER') color = 'orange';
        if (role === 'STAFF') color = 'green';
        if (role === 'ADMIN') color = 'purple';
        return <Tag color={color}>{role}</Tag>;
      },
    },
    {
      title: 'Contact Details',
      key: 'contact',
      render: (_: unknown, r: UserResponse) => (
        <div>
          <div style={{ color: 'var(--text-primary)', fontSize: 12 }}>{r.phoneNumber || 'N/A'}</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{r.email}</div>
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      render: (_: unknown, r: UserResponse) => {
        const active = r.isActive ?? r.active ?? true;
        return <Badge status={active ? 'success' : 'default'} text={<span style={{ color: 'var(--text-primary)' }}>{active ? 'Active' : 'Inactive'}</span>} />;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: unknown, r: UserResponse) => (
        <Space size="small">
          <Button size="small" icon={<KeyOutlined />} onClick={() => handleResetPassword(r)}>
            Reset
          </Button>
          {r.phoneNumber && (
            <Button
              size="small"
              icon={<WhatsAppOutlined style={{ color: '#25D366' }} />}
              onClick={() => window.open(`https://wa.me/${r.phoneNumber.replace(/[^0-9]/g, '')}`, '_blank')}
            />
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            Multi-Tenant User Management
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Unified directory across retailers, staff, distributor operations, and system administrators.
          </Text>
        </div>
        <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
          User Directory
        </Tag>
      </div>

      <Card style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <Input
            placeholder="Search by name, phone, or email..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 320 }}
            allowClear
          />
          <Select value={selectedRole} onChange={setSelectedRole} style={{ width: 180 }}>
            <Option value="All">All User Roles</Option>
            <Option value="RETAILER">Station Retailers</Option>
            <Option value="STAFF">Station Staff</Option>
            <Option value="DISTRIBUTOR">Distributors</Option>
            <Option value="ADMIN">Platform Admins</Option>
          </Select>
          <div style={{ marginLeft: 'auto' }}>
            <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
              Showing {users.length} users
            </Text>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><Spin /></div>
        ) : (
          <Table dataSource={users} columns={columns} rowKey="id" pagination={{ pageSize: 10 }} />
        )}
      </Card>
    </div>
  );
};

export default UserDirectoryPage;
