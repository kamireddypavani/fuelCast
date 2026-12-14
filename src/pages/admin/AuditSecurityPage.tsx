import React, { useEffect, useState, useCallback } from 'react';
import { Card, Typography, Table, Button, Tag, Space, Select, Input, Alert, Modal, message, Spin } from 'antd';
import { SafetyCertificateOutlined, DownloadOutlined, SearchOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatRelativeTime } from '../../services/mappers';
import type { ApplicationLogResponse } from '../../types/api';

const { Title, Text } = Typography;
const { Option } = Select;

export const AuditSecurityPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ApplicationLogResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchText, setSearchText] = useState<string>('');
  const [dsarOpen, setDsarOpen] = useState(false);
  const [dsarUserId, setDsarUserId] = useState('');

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getAuditTrail({
        module: selectedCategory === 'All' ? undefined : selectedCategory,
        page,
        size: 25,
      });
      setLogs(res.content || []);
      setTotalElements(res.totalElements || 0);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load audit trail'));
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, page]);

  useEffect(() => {
    void Promise.resolve().then(() => loadAudit());
  }, [loadAudit]);

  const filteredEvents = logs.filter((ev) => {
    if (!searchText.trim()) return true;
    const q = searchText.toLowerCase();
    return (
      (ev.message || '').toLowerCase().includes(q) ||
      (ev.userName || '').toLowerCase().includes(q) ||
      (ev.ipAddress || '').toLowerCase().includes(q) ||
      (ev.module || '').toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const header = 'Timestamp,Module,Operation,User,Message,IP\n';
    const rows = filteredEvents
      .map((e) =>
        [e.timestamp, e.module, e.operation, e.userName || '', `"${(e.message || '').replace(/"/g, '""')}"`, e.ipAddress || ''].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelcast-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('Audit log exported to CSV!');
  };

  const handleDsarErasure = async () => {
    if (!dsarUserId.trim()) {
      message.warning('Enter a valid User UUID.');
      return;
    }
    try {
      await adminService.anonymizeUserForDsar(dsarUserId.trim());
      message.success('User anonymized for DPDPA Right to Erasure compliance.');
      setDsarOpen(false);
      setDsarUserId('');
      await loadAudit();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to execute DSAR erasure'));
    }
  };

  const columns = [
    {
      title: 'Timestamp (IST)',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (time: string) => (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatRelativeTime(time)}</span>
      ),
    },
    {
      title: 'Module',
      dataIndex: 'module',
      key: 'module',
      render: (mod: string) => <Tag color="blue">{mod}</Tag>,
    },
    {
      title: 'Operation',
      dataIndex: 'operation',
      key: 'operation',
      render: (op: string) => <Tag>{op}</Tag>,
    },
    {
      title: 'Actor / Identity',
      dataIndex: 'userName',
      key: 'userName',
      render: (actor: string) => <strong style={{ color: 'var(--text-primary)', fontSize: 12 }}>{actor || 'System'}</strong>,
    },
    {
      title: 'Action Performed',
      dataIndex: 'message',
      key: 'message',
      render: (act: string) => <span style={{ color: 'var(--text-primary)', fontSize: 12 }}>{act}</span>,
    },
    {
      title: 'IP Address / Node',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      render: (ip: string) => (
        <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{ip || '-'}</span>
      ),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            System Audit Log &amp; DPDPA Compliance
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Immutable administrative event trail and Indian Digital Personal Data Protection Act compliance tools.
          </Text>
        </div>
        <Space>
          <Button icon={<DownloadOutlined />} onClick={handleExportCsv}>
            Export Log
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            Compliance
          </Tag>
        </Space>
      </div>

      <Alert
        message={
          <Space>
            <SafetyCertificateOutlined style={{ color: '#10B981', fontSize: 16 }} />
            <strong style={{ color: 'var(--text-primary)' }}>India DPDPA (2023) Data Protection Status: Active</strong>
          </Space>
        }
        description={
          <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
            Execute DPDPA Right to Erasure / user anonymization requests directly from this compliance console.
          </div>
        }
        type="success"
        showIcon={false}
        style={{ marginBottom: 20, borderRadius: 10, border: '1px solid rgba(16,185,129,0.3)', background: 'rgba(16,185,129,0.08)' }}
        action={
          <Button size="small" danger onClick={() => setDsarOpen(true)}>
            Right to Erasure
          </Button>
        }
      />

      <Card style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <Input
            placeholder="Search audit actions, actors, or IP addresses..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 340 }}
            allowClear
          />
          <Select
            value={selectedCategory}
            onChange={(val) => {
              setSelectedCategory(val);
              setPage(0);
            }}
            style={{ width: 180 }}
          >
            <Option value="All">All Modules</Option>
            <Option value="AUTHENTICATION">Authentication</Option>
            <Option value="REFILL_ORDER">Refill Orders</Option>
            <Option value="STATION">Stations</Option>
            <Option value="ADMIN">Admin</Option>
          </Select>
          <div style={{ marginLeft: 'auto' }}>
            <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
              Showing {filteredEvents.length} of {totalElements} events
            </Text>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><Spin /></div>
        ) : (
          <Table
            dataSource={filteredEvents}
            columns={columns}
            rowKey="id"
            pagination={{
              current: page + 1,
              pageSize: 25,
              total: totalElements,
              onChange: (p) => setPage(p - 1),
            }}
          />
        )}
      </Card>

      <Modal
        title="DPDPA Right to Erasure (User Anonymization)"
        open={dsarOpen}
        onCancel={() => setDsarOpen(false)}
        onOk={handleDsarErasure}
        okText="Anonymize User"
        okButtonProps={{ danger: true }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Text type="secondary">Enter the User UUID to anonymize PII fields in compliance with DPDPA:</Text>
          <Input placeholder="User UUID" value={dsarUserId} onChange={(e) => setDsarUserId(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
};

export default AuditSecurityPage;
