import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Typography, Form, Input, InputNumber, TimePicker, Select, Button, Table, Tag, Space, Modal, DatePicker, message, Spin } from 'antd';
import { SlidersOutlined, CalendarOutlined, SaveOutlined, SafetyCertificateOutlined, GlobalOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { HolidaySurgeRuleResponse } from '../../types/api';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

export const MasterSettingsPage: React.FC = () => {
  const [form] = Form.useForm();
  const [surgeForm] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [holidays, setHolidays] = useState<HolidaySurgeRuleResponse[]>([]);
  const [surgeModalOpen, setSurgeModalOpen] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, surgeList] = await Promise.all([
        adminService.getPlatformSettings(),
        adminService.getHolidaySurges(),
      ]);
      setHolidays(surgeList);
      form.setFieldsValue({
        morningRun: settings.morningOpeningTime ? dayjs(settings.morningOpeningTime, 'HH:mm:ss') : dayjs('06:00', 'HH:mm'),
        eveningRun: settings.eveningClosingTime ? dayjs(settings.eveningClosingTime, 'HH:mm:ss') : dayjs('22:00', 'HH:mm'),
        criticalDays: settings.criticalRedDays ?? 1.5,
        warningDays: settings.warningAmberDays ?? 3.0,
        compartmentSize: 4000,
        safetyBuffer: 2500,
        currency: 'INR',
        fuelUnit: 'Litres',
        timezone: 'Asia/Kolkata (IST)',
      });
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load platform settings'));
    } finally {
      setLoading(false);
    }
  }, [form]);

  useEffect(() => {
    void Promise.resolve().then(() => loadSettings());
  }, [loadSettings]);

  const handleSaveSettings = async (values: {
    morningRun?: Dayjs;
    eveningRun?: Dayjs;
    criticalDays?: number;
    warningDays?: number;
  }) => {
    setSaving(true);
    try {
      await adminService.updatePlatformSettings({
        morningOpeningTime: values.morningRun ? values.morningRun.format('HH:mm:ss') : undefined,
        eveningClosingTime: values.eveningRun ? values.eveningRun.format('HH:mm:ss') : undefined,
        criticalRedDays: values.criticalDays,
        warningAmberDays: values.warningDays,
      });
      message.success('Master settings saved!');
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to save platform settings'));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSurge = async (values: {
    eventName: string;
    dates: [Dayjs, Dayjs];
    demandMultiplier: number;
    scope: string;
    fuelTypes: string;
  }) => {
    try {
      await adminService.createHolidaySurge({
        eventName: values.eventName,
        startDate: values.dates[0].format('YYYY-MM-DD'),
        endDate: values.dates[1].format('YYYY-MM-DD'),
        demandMultiplier: values.demandMultiplier,
        scope: values.scope,
        fuelTypes: values.fuelTypes,
      });
      message.success('Holiday demand surge rule created!');
      setSurgeModalOpen(false);
      surgeForm.resetFields();
      await loadSettings();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to create holiday surge rule'));
    }
  };

  const handleDeleteSurge = async (id: string) => {
    try {
      await adminService.deleteHolidaySurge(id);
      message.success('Holiday surge rule deleted');
      await loadSettings();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to delete surge rule'));
    }
  };

  const holidayColumns = [
    {
      title: 'Festival / Event',
      dataIndex: 'eventName',
      key: 'eventName',
      render: (text: string) => <strong style={{ color: 'var(--text-primary)' }}>{text}</strong>,
    },
    {
      title: 'Dates Active',
      key: 'date',
      render: (_: unknown, r: HolidaySurgeRuleResponse) => (
        <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
          {r.startDate} → {r.endDate}
        </span>
      ),
    },
    {
      title: 'Demand Multiplier',
      dataIndex: 'demandMultiplier',
      key: 'demandMultiplier',
      render: (mult: number) => (
        <Tag color="orange" style={{ fontWeight: 600 }}>
          +{Math.round((mult - 1) * 100)}% Surge ({mult}x)
        </Tag>
      ),
    },
    {
      title: 'Scope & Fuel Types',
      key: 'scope',
      render: (_: unknown, r: HolidaySurgeRuleResponse) => (
        <Space size={4}>
          <Tag color="cyan">{r.scope}</Tag>
          <Tag color="blue">{r.fuelTypes}</Tag>
        </Space>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: unknown, r: HolidaySurgeRuleResponse) => (
        <Button size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteSurge(r.id)} />
      ),
    },
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: 40, maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            Master Platform Settings &amp; Demand Surges
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Global thresholds, 4,000 L tanker compartment rounding rules, and festival multipliers.
          </Text>
        </div>
        <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
          Configuration
        </Tag>
      </div>

      <Form form={form} layout="vertical" onFinish={handleSaveSettings}>
        <Row gutter={[20, 20]}>
          <Col xs={24} lg={12}>
            <Card
              title={<Space><SlidersOutlined style={{ color: '#2563EB' }} /><span style={{ fontWeight: 600 }}>1. Daily Reading Windows (IST)</span></Space>}
              style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12, marginBottom: 20 }}
            >
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item label="Morning Opening Run" name="morningRun">
                    <TimePicker format="HH:mm" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Evening Closing Run" name="eveningRun">
                    <TimePicker format="HH:mm" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            <Card
              title={<Space><SafetyCertificateOutlined style={{ color: '#EF4444' }} /><span style={{ fontWeight: 600 }}>2. AI Stock Risk Rules</span></Space>}
              style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12, marginBottom: 20 }}
            >
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item label="Critical Red Threshold" name="criticalDays">
                    <InputNumber min={0.5} max={5} step={0.1} addonAfter="days" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Warning Amber Threshold" name="warningDays">
                    <InputNumber min={1} max={10} step={0.5} addonAfter="days" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            <Card
              title={<Space><GlobalOutlined style={{ color: '#10B981' }} /><span style={{ fontWeight: 600 }}>3. Tanker Logistics &amp; Localization</span></Space>}
              style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
            >
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item label="Compartment Alignment" name="compartmentSize">
                    <Select>
                      <Option value={4000}>4,000 Litres (Standard)</Option>
                      <Option value={5000}>5,000 Litres</Option>
                      <Option value={6000}>6,000 Litres</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Timezone" name="timezone">
                    <Input disabled />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          </Col>

          <Col xs={24} lg={12}>
            <Card
              title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Space><CalendarOutlined style={{ color: '#F59E0B' }} /><span style={{ fontWeight: 600 }}>Holiday &amp; Festival Demand Surges</span></Space>
                  <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setSurgeModalOpen(true)}>
                    Add Festival
                  </Button>
                </div>
              }
              style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12, marginBottom: 20 }}
            >
              <Paragraph style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                FuelCast multiplies forecasted daily consumption during configured regional festival periods.
              </Paragraph>
              <Table dataSource={holidays} columns={holidayColumns} rowKey="id" pagination={false} size="small" />
            </Card>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button size="large" onClick={loadSettings}>Reset</Button>
              <Button type="primary" htmlType="submit" size="large" icon={<SaveOutlined />} loading={saving}>
                Save Master Settings
              </Button>
            </div>
          </Col>
        </Row>
      </Form>

      <Modal title="Add Holiday Demand Surge Rule" open={surgeModalOpen} onCancel={() => setSurgeModalOpen(false)} footer={null} destroyOnClose>
        <Form form={surgeForm} layout="vertical" onFinish={handleCreateSurge}>
          <Form.Item name="eventName" label="Festival / Event Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Diwali Highway Surge" />
          </Form.Item>
          <Form.Item name="dates" label="Start & End Date" rules={[{ required: true }]}>
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="demandMultiplier" label="Demand Multiplier" initialValue={1.25} rules={[{ required: true }]}>
            <InputNumber min={1.0} max={3.0} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="scope" label="Scope" initialValue="Highway Corridors">
            <Input />
          </Form.Item>
          <Form.Item name="fuelTypes" label="Fuel Types" initialValue="Petrol & Diesel">
            <Input />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={() => setSurgeModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit">Create Rule</Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default MasterSettingsPage;
