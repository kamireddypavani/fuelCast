import React, { useEffect, useState, useCallback } from 'react';
import { Table, Card, Typography, Input, Select, Tag, Button, Space, Badge, Modal, Form, message, Spin } from 'antd';
import { SearchOutlined, EyeOutlined, CloudSyncOutlined, FormOutlined, FileExcelOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapStationToPumpStation } from '../../services/mappers';
import type { DistributorResponse } from '../../types/api';
import type { PumpStation } from '../../types/fuelcast';

const { Title, Text } = Typography;
const { Option } = Select;

export const AllPumpsRegistryPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pumps, setPumps] = useState<PumpStation[]>([]);
  const [distributors, setDistributors] = useState<DistributorResponse[]>([]);
  const [searchText, setSearchText] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedSource, setSelectedSource] = useState<string>('All');
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [form] = Form.useForm();

  const loadPumps = useCallback(async () => {
    setLoading(true);
    try {
      const [stationList, distList] = await Promise.all([
        adminService.getAllPumps(),
        adminService.getDistributors(),
      ]);
      setPumps(stationList.map(mapStationToPumpStation));
      setDistributors(distList);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load pumps registry'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadPumps());
  }, [loadPumps]);

  const filteredPumps = pumps.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchText.toLowerCase()) ||
      p.code.toLowerCase().includes(searchText.toLowerCase()) ||
      p.city.toLowerCase().includes(searchText.toLowerCase());
    const matchesStatus = selectedStatus === 'All' || p.status === selectedStatus;
    const matchesSource = selectedSource === 'All' || p.dataSource === selectedSource;
    return matchesSearch && matchesStatus && matchesSource;
  });

  const handleOnboardPump = async (values: {
    distributorId: string;
    retailerId: string;
    name: string;
    stationCode: string;
    city: string;
    address: string;
    depotName: string;
  }) => {
    setSubmitting(true);
    try {
      await adminService.onboardPump(values.distributorId, {
        retailerId: values.retailerId,
        name: values.name,
        stationCode: values.stationCode,
        city: values.city,
        address: values.address,
        depotName: values.depotName,
      });
      message.success(`Station "${values.name}" onboarded!`);
      setOnboardOpen(false);
      form.resetFields();
      await loadPumps();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to onboard pump station'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Station & Code',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, r: PumpStation) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            Code: {r.code} • {r.area}
          </div>
        </div>
      ),
    },
    {
      title: 'City & State',
      key: 'location',
      render: (_: unknown, r: PumpStation) => (
        <div>
          <div style={{ color: 'var(--text-primary)', fontSize: 12 }}>{r.city}</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{r.state}</div>
        </div>
      ),
    },
    {
      title: 'Supply Depot',
      dataIndex: 'depot',
      key: 'depot',
      render: (depot: string, r: PumpStation) => (
        <div>
          <div style={{ color: 'var(--text-primary)', fontSize: 12 }}>{depot}</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>Lead time: {r.leadTimeDays}d</div>
        </div>
      ),
    },
    {
      title: 'Telemetry Source',
      dataIndex: 'dataSource',
      key: 'dataSource',
      render: (source: string) => {
        let color = 'blue';
        let icon = <CloudSyncOutlined />;
        if (source === 'Manual entry') {
          color = 'orange';
          icon = <FormOutlined />;
        } else if (source === 'CSV upload') {
          color = 'green';
          icon = <FileExcelOutlined />;
        }
        return <Tag color={color} icon={icon}>{source}</Tag>;
      },
    },
    {
      title: 'Last Reading Dip',
      dataIndex: 'lastReadingTime',
      key: 'lastReadingTime',
      render: (time: string) => <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{time}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const badgeStatus = status === 'Live' ? 'success' : status === 'Setting up' ? 'processing' : 'error';
        return <Badge status={badgeStatus} text={<span style={{ color: 'var(--text-primary)' }}>{status}</span>} />;
      },
    },
    {
      title: 'Stock Health',
      key: 'health',
      render: (_: unknown, r: PumpStation) => {
        const days = r.minDaysLeft || 0;
        const isCritical = days < 2.0;
        return <Tag color={isCritical ? 'red' : days < 4.0 ? 'orange' : 'green'}>{days.toFixed(1)}d left</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      render: () => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/admin/connections`)}>
            Telemetry
          </Button>
        </Space>
      ),
    },
  ];

  if (loading && pumps.length === 0) {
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
            System-Wide Pump Stations Registry
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            All {pumps.length} retail pumps across distributor networks.
          </Text>
        </div>
        <Space>
          <Button type="primary" onClick={() => setOnboardOpen(true)}>
            + Onboard Pump
          </Button>
          <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
            {pumps.length} Stations
          </Tag>
        </Space>
      </div>

      <Card style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16, alignItems: 'center' }}>
          <Input
            placeholder="Search by pump name, code or city..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 280 }}
            allowClear
          />
          <Select value={selectedStatus} onChange={setSelectedStatus} style={{ width: 140 }}>
            <Option value="All">All Statuses</Option>
            <Option value="Live">Live</Option>
            <Option value="Setting up">Setting up</Option>
            <Option value="Inactive">Inactive</Option>
          </Select>
          <Select value={selectedSource} onChange={setSelectedSource} style={{ width: 160 }}>
            <Option value="All">All Sources</Option>
            <Option value="Auto-sync">Auto-sync (IoT)</Option>
            <Option value="Manual entry">Manual Entry</Option>
            <Option value="CSV upload">CSV Batch</Option>
          </Select>
          <div style={{ marginLeft: 'auto' }}>
            <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
              Showing {filteredPumps.length} of {pumps.length} pumps
            </Text>
          </div>
        </div>

        <Table dataSource={filteredPumps} columns={columns} rowKey="id" pagination={{ pageSize: 10 }} />
      </Card>

      <Modal title="Onboard Pump Station" open={onboardOpen} onCancel={() => setOnboardOpen(false)} footer={null} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={handleOnboardPump}>
          <Form.Item name="distributorId" label="Distributor" initialValue={distributors[0]?.id} rules={[{ required: true }]}>
            <Select options={distributors.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))} />
          </Form.Item>
          <Form.Item name="retailerId" label="Retailer UUID" rules={[{ required: true, message: 'Enter retailer UUID' }]}>
            <Input placeholder="Retailer UUID" />
          </Form.Item>
          <Form.Item name="name" label="Station Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="stationCode" label="Station Code" rules={[{ required: true }]}>
            <Input placeholder="FC-VJA-09" />
          </Form.Item>
          <Form.Item name="city" label="City" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="address" label="Address">
            <Input />
          </Form.Item>
          <Form.Item name="depotName" label="Depot Name">
            <Input />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={() => setOnboardOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>Onboard Pump</Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default AllPumpsRegistryPage;
