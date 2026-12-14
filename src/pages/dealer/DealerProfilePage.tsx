// src/pages/dealer/DealerProfilePage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Card, Descriptions, Tag, Row, Col, Select, Button, Modal, Form, Input, InputNumber, message, Spin } from 'antd';
import { Building2, Fuel, Edit3 } from 'lucide-react';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import type { StationResponse } from '../../types/api';

export const DealerProfilePage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);
  const [form] = Form.useForm();

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const list = await retailerService.getStations();
      setStations(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load station profile'));
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  const station = stations.find((s) => s.id === selectedId) || stations[0];

  const handleOpenEdit = () => {
    if (!station) return;
    form.setFieldsValue({
      name: station.name,
      officialEmail: station.officialEmail,
      address: station.address,
      city: station.city,
      state: station.state,
      depotName: station.depotName,
      deliveryLeadDays: station.deliveryLeadDays,
      pesoLicenseNumber: station.pesoLicenseNumber,
    });
    setEditOpen(true);
  };

  const handleSaveProfile = async (values: Partial<StationResponse>) => {
    if (!station) return;
    setSaving(true);
    try {
      await retailerService.updateStationProfile(station.id, values);
      message.success('Station profile updated successfully!');
      setEditOpen(false);
      await loadStations();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to update station profile'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          padding: '18px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: 'var(--shadow-sm)',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 22, fontWeight: 800 }}>
              {station?.name || 'Station Profile'}
            </h2>
            <Tag color="success">{station?.connectionStatus || 'Operating & Connected'}</Tag>
            {station?.stationCode && <Tag color="blue">{station.stationCode}</Tag>}
          </div>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>
            Retail outlet configuration, supplying depot agreement, and telemetry integration settings.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {stations.length > 1 && (
            <Select
              value={station?.id}
              onChange={(val) => setSelectedId(val)}
              style={{ minWidth: 200 }}
              options={stations.map((s) => ({ value: s.id, label: s.name }))}
            />
          )}
          <Button type="primary" icon={<Edit3 size={14} />} onClick={handleOpenEdit} disabled={!station}>
            Edit Profile
          </Button>
        </div>
      </div>

      {station && (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <Card
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Building2 size={17} color="#38bdf8" />
                  <span style={{ fontWeight: 700 }}>Station &amp; Ownership Information</span>
                </div>
              }
              bordered={false}
              style={{ background: 'var(--panel-bg)', borderRadius: 12 }}
            >
              <Descriptions column={1} bordered size="small">
                <Descriptions.Item label="Retail Outlet Name">
                  <span style={{ fontWeight: 600 }}>{station.name}</span>
                </Descriptions.Item>
                <Descriptions.Item label="Station Identifier">{station.stationCode}</Descriptions.Item>
                <Descriptions.Item label="Station Retailer">{station.retailerName}</Descriptions.Item>
                <Descriptions.Item label="Contact Phone">{station.retailerPhone || 'N/A'}</Descriptions.Item>
                <Descriptions.Item label="Official Email">{station.officialEmail || 'N/A'}</Descriptions.Item>
                <Descriptions.Item label="Station Address">
                  {station.address}, {station.city}, {station.state}
                </Descriptions.Item>
                <Descriptions.Item label="Supply Depot">
                  {station.depotName} (Lead Time: {station.deliveryLeadDays} Days)
                </Descriptions.Item>
                <Descriptions.Item label="Geo Coordinates">
                  {station.latitude ?? 16.5062}° N, {station.longitude ?? 80.648}° E
                </Descriptions.Item>
                <Descriptions.Item label="PESO License Number">
                  {station.pesoLicenseNumber || 'N/A'}
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </Col>

          <Col xs={24} lg={10}>
            <Card
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Fuel size={17} color="#f59e0b" />
                  <span style={{ fontWeight: 700 }}>Underground Tanks Calibration</span>
                </div>
              }
              bordered={false}
              style={{ background: 'var(--panel-bg)', borderRadius: 12 }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(station.tanks || []).map((t) => (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid var(--border-color)',
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 600 }}>{t.tankName}</span>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        Capacity: {Number(t.capacityLiters).toLocaleString('en-IN')} L • Safe Min:{' '}
                        {Number(t.minSafeBufferLiters).toLocaleString('en-IN')} L
                      </div>
                    </div>
                    <Tag color={t.fuelType === 'DIESEL' ? 'blue' : t.fuelType === 'PETROL' ? 'green' : 'purple'}>
                      {mapFuelTypeLabel(t.fuelType)}
                    </Tag>
                  </div>
                ))}
              </div>
            </Card>
          </Col>
        </Row>
      )}

      <Modal
        title="Edit Station Profile"
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveProfile}>
          <Form.Item name="name" label="Station Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="officialEmail" label="Official Email">
            <Input />
          </Form.Item>
          <Form.Item name="address" label="Address">
            <Input />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="city" label="City">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="state" label="State">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={14}>
              <Form.Item name="depotName" label="Supply Depot">
                <Input />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item name="deliveryLeadDays" label="Lead Time (Days)">
                <InputNumber min={1} max={14} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="pesoLicenseNumber" label="PESO License Number">
            <Input />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              Save Changes
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default DealerProfilePage;
