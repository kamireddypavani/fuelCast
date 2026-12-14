// src/pages/dealer/DealerNozzleManagementPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  AddCircleIcon,
  CheckmarkCircle02Icon,
  Edit02Icon,
  Fuel01Icon,
  FuelStationIcon,
  RefreshIcon,
  Settings01Icon,
  ViewIcon,
} from '../../components/common/hugeIcons';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { HugeIcon } from '../../components/common/HugeIcon';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import type { DispensingPointResponse, FuelTankResponse, StationResponse } from '../../types/api';

const { Title, Text } = Typography;

export const DealerNozzleManagementPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canCreate = currentUser?.role === 'ADMIN' || currentUser?.role === 'DEALER' || hasPermission(currentUser, 'STATION_PROFILE:CREATE');
  const canUpdate = currentUser?.role === 'ADMIN' || currentUser?.role === 'DEALER' || hasPermission(currentUser, 'STATION_PROFILE:UPDATE');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);
  const [tankFilter, setTankFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingNozzle, setEditingNozzle] = useState<DispensingPointResponse | null>(null);
  const [viewingNozzle, setViewingNozzle] = useState<DispensingPointResponse | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const [form] = Form.useForm();
  const [bulkForm] = Form.useForm();

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const list = await retailerService.getStations();
      setStations(list);
      setSelectedStationId((prev) => prev || list[0]?.id);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load stations'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadNozzles = useCallback(async (stationId?: string) => {
    if (!stationId) {
      setNozzles([]);
      return;
    }
    try {
      const list = await retailerService.getDispensingPoints(stationId);
      setNozzles(list);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load registered nozzles'));
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadNozzles(selectedStationId));
    }
  }, [selectedStationId, loadNozzles]);

  const currentStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) || stations[0],
    [stations, selectedStationId]
  );

  const tanks: FuelTankResponse[] = useMemo(() => currentStation?.tanks || [], [currentStation]);

  const filteredNozzles = useMemo(() => {
    if (tankFilter === 'ALL') return nozzles;
    return nozzles.filter((n) => n.tankId === tankFilter);
  }, [nozzles, tankFilter]);

  const activeCount = useMemo(
    () => nozzles.filter((n) => n.isActive ?? n.active ?? true).length,
    [nozzles]
  );

  const openAddModal = () => {
    setEditingNozzle(null);
    form.resetFields();
    if (tanks[0]) {
      form.setFieldsValue({ tankId: tanks[0].id, initialTotalizerLiters: 0 });
    }
    setFormOpen(true);
  };

  const openEditModal = (record: DispensingPointResponse) => {
    setEditingNozzle(record);
    form.setFieldsValue({
      tankId: record.tankId,
      pointCode: record.pointCode,
      name: record.name,
      dispensingUnitName: record.dispensingUnitName,
      initialTotalizerLiters: record.currentTotalizerLiters,
    });
    setFormOpen(true);
  };

  const handleSaveNozzle = async (values: {
    tankId: string;
    pointCode: string;
    name: string;
    dispensingUnitName?: string;
    initialTotalizerLiters?: number;
  }) => {
    if (!selectedStationId) return;
    setSubmitting(true);
    try {
      if (editingNozzle) {
        await retailerService.updateDispensingPoint(selectedStationId, editingNozzle.id, values);
        showToast.success('Nozzle updated successfully');
      } else {
        await retailerService.createDispensingPoint(selectedStationId, values);
        showToast.success('Nozzle onboarded successfully');
      }
      setFormOpen(false);
      await loadNozzles(selectedStationId);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save nozzle'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (record: DispensingPointResponse) => {
    if (!selectedStationId) return;
    const currentlyActive = record.isActive ?? record.active ?? true;
    try {
      await retailerService.updateDispensingPointStatus(selectedStationId, record.id, !currentlyActive);
      showToast.success(`Nozzle ${record.pointCode} ${!currentlyActive ? 'activated' : 'deactivated'}`);
      await loadNozzles(selectedStationId);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update nozzle status'));
    }
  };

  const handleBulkConfigure = async (values: { tankId: string; nozzleCount: number; prefix?: string }) => {
    if (!selectedStationId) return;
    setSubmitting(true);
    try {
      await retailerService.configureTankNozzles(
        selectedStationId,
        values.tankId,
        values.nozzleCount,
        values.prefix
      );
      showToast.success('Tank nozzles configured successfully');
      setBulkOpen(false);
      await Promise.all([loadStations(), loadNozzles(selectedStationId)]);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to configure tank nozzles'));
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <HugeIcon icon={FuelStationIcon} size={24} color="var(--primary-color)" />
            Nozzle Management
          </Title>
          <Text type="secondary">
            Onboard dispensing points, associate multiple nozzles per underground tank, and control active pump status
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 230 }}
            value={selectedStationId}
            onChange={(val) => {
              setSelectedStationId(val);
              setTankFilter('ALL');
            }}
            placeholder="Select Station"
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={() => void loadNozzles(selectedStationId)}>
            Refresh
          </Button>
          {canUpdate && (
            <Button
              icon={<HugeIcon icon={Settings01Icon} size={16} />}
              onClick={() => {
                bulkForm.resetFields();
                if (tanks[0]) bulkForm.setFieldsValue({ tankId: tanks[0].id, nozzleCount: 2 });
                setBulkOpen(true);
              }}
              disabled={tanks.length === 0}
            >
              Configure Tank Nozzles
            </Button>
          )}
          {canCreate && (
            <Button
              type="primary"
              icon={<HugeIcon icon={AddCircleIcon} size={16} />}
              onClick={openAddModal}
              disabled={tanks.length === 0}
            >
              Add Nozzle
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Registered Nozzles" value={nozzles.length} prefix={<HugeIcon icon={FuelStationIcon} size={18} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Active Nozzles"
              value={activeCount}
              valueStyle={{ color: '#16a34a' }}
              prefix={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Station Tanks" value={tanks.length} prefix={<HugeIcon icon={Fuel01Icon} size={18} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Inactive Nozzles" value={nozzles.length - activeCount} valueStyle={{ color: '#dc2626' }} />
          </Card>
        </Col>
      </Row>

      <Card
        title="Registered Nozzles & Tank Mapping"
        extra={
          <Select
            style={{ minWidth: 200 }}
            value={tankFilter}
            onChange={setTankFilter}
            options={[
              { value: 'ALL', label: 'All Underground Tanks' },
              ...tanks.map((t) => ({
                value: t.id,
                label: `${t.tankName} (${mapFuelTypeLabel(t.fuelType)})`,
              })),
            ]}
          />
        }
      >
        {filteredNozzles.length === 0 ? (
          <Empty description="No nozzles found for this station/tank" />
        ) : (
          <Table
            rowKey="id"
            dataSource={filteredNozzles}
            scroll={{ x: 900 }}
            pagination={{ pageSize: 10 }}
            columns={[
              {
                title: 'Nozzle Code',
                dataIndex: 'pointCode',
                key: 'pointCode',
                render: (code: string) => <Tag color="blue" style={{ fontWeight: 600 }}>{code}</Tag>,
              },
              {
                title: 'Nozzle & Unit',
                key: 'name',
                render: (_, r) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {r.dispensingUnitName || 'Main Dispenser'}
                    </Text>
                  </div>
                ),
              },
              {
                title: 'Fuel Type',
                dataIndex: 'fuelType',
                key: 'fuelType',
                render: (ft) => <Tag color="geekblue">{mapFuelTypeLabel(ft)}</Tag>,
              },
              {
                title: 'Connected Tank',
                key: 'tankName',
                render: (_, r) => {
                  const tank = tanks.find((t) => t.id === r.tankId);
                  return (
                    <div>
                      <div>{r.tankName || tank?.tankName || 'Tank'}</div>
                      {tank && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          Stock: {tank.currentVolumeLiters?.toLocaleString()} / {tank.capacityLiters?.toLocaleString()} L
                        </Text>
                      )}
                    </div>
                  );
                },
              },
              {
                title: 'Current Totalizer (L)',
                dataIndex: 'currentTotalizerLiters',
                key: 'currentTotalizerLiters',
                render: (val: number) => <Text strong>{Number(val || 0).toLocaleString()} L</Text>,
              },
              {
                title: 'Status',
                key: 'status',
                render: (_, r) => {
                  const active = r.isActive ?? r.active ?? true;
                  return <Tag color={active ? 'green' : 'default'}>{active ? 'ACTIVE' : 'INACTIVE'}</Tag>;
                },
              },
              {
                title: 'Actions',
                key: 'actions',
                render: (_, r) => {
                  const active = r.isActive ?? r.active ?? true;
                  return (
                    <Space size="small">
                      <Button size="small" icon={<HugeIcon icon={ViewIcon} size={14} />} onClick={() => setViewingNozzle(r)}>
                        View
                      </Button>
                      {canUpdate && (
                        <Button size="small" icon={<HugeIcon icon={Edit02Icon} size={14} />} onClick={() => openEditModal(r)}>
                          Edit
                        </Button>
                      )}
                      {canUpdate && (
                        <Popconfirm
                          title={`${active ? 'Deactivate' : 'Activate'} nozzle ${r.pointCode}?`}
                          onConfirm={() => void handleToggleStatus(r)}
                        >
                          <Button size="small" danger={active}>
                            {active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </Popconfirm>
                      )}
                    </Space>
                  );
                },
              },
            ]}
          />
        )}
      </Card>

      {/* Add / Edit Nozzle Modal */}
      <Modal
        open={formOpen}
        title={editingNozzle ? `Edit Nozzle (${editingNozzle.pointCode})` : 'Onboard New Nozzle'}
        onCancel={() => setFormOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveNozzle}>
          <Form.Item label="Station">
            <Input value={currentStation ? `${currentStation.name} (${currentStation.stationCode})` : ''} disabled />
          </Form.Item>
          <Form.Item name="tankId" label="Fuel Tank" rules={[{ required: true, message: 'Select a fuel tank' }]}>
            <Select
              placeholder="Choose underground fuel tank"
              options={tanks.map((t) => ({
                value: t.id,
                label: `${t.tankName} — ${mapFuelTypeLabel(t.fuelType)} (${t.currentVolumeLiters.toLocaleString()} L)`,
              }))}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="pointCode" label="Nozzle Code" rules={[{ required: true, message: 'Required' }]}>
                <Input placeholder="e.g. DSL-N4" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="name" label="Nozzle Name" rules={[{ required: true, message: 'Required' }]}>
                <Input placeholder="e.g. Diesel Pump 4" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="dispensingUnitName" label="Dispensing Unit / Bay Name">
            <Input placeholder="e.g. Island A - DU 2" />
          </Form.Item>
          <Form.Item name="initialTotalizerLiters" label={editingNozzle ? 'Totalizer Reading (L)' : 'Initial Meter Reading (L)'}>
            <InputNumber min={0} style={{ width: '100%' }} precision={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingNozzle ? 'Update Nozzle' : 'Onboard Nozzle'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Bulk Configure Tank Nozzles */}
      <Modal
        open={bulkOpen}
        title="Configure Multiple Nozzles on Tank"
        onCancel={() => setBulkOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={bulkForm} layout="vertical" onFinish={handleBulkConfigure}>
          <Form.Item name="tankId" label="Target Fuel Tank" rules={[{ required: true }]}>
            <Select
              options={tanks.map((t) => ({
                value: t.id,
                label: `${t.tankName} (${mapFuelTypeLabel(t.fuelType)})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="nozzleCount" label="Total Nozzle Count for Tank" rules={[{ required: true }]}>
            <InputNumber min={1} max={16} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="prefix" label="Code Prefix (Optional)">
            <Input placeholder="e.g. DSL-N" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setBulkOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Apply Nozzle Configuration
            </Button>
          </div>
        </Form>
      </Modal>

      {/* View Details Modal */}
      <Modal
        open={Boolean(viewingNozzle)}
        title={`Nozzle Details — ${viewingNozzle?.pointCode || ''}`}
        onCancel={() => setViewingNozzle(null)}
        footer={<Button onClick={() => setViewingNozzle(null)}>Close</Button>}
      >
        {viewingNozzle && (
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Station">{viewingNozzle.stationName || currentStation?.name}</Descriptions.Item>
            <Descriptions.Item label="Nozzle Code">{viewingNozzle.pointCode}</Descriptions.Item>
            <Descriptions.Item label="Nozzle Name">{viewingNozzle.name}</Descriptions.Item>
            <Descriptions.Item label="Dispensing Unit">{viewingNozzle.dispensingUnitName || 'Main Dispenser'}</Descriptions.Item>
            <Descriptions.Item label="Connected Tank">{viewingNozzle.tankName}</Descriptions.Item>
            <Descriptions.Item label="Fuel Type">{mapFuelTypeLabel(viewingNozzle.fuelType)}</Descriptions.Item>
            <Descriptions.Item label="Current Totalizer">{Number(viewingNozzle.currentTotalizerLiters || 0).toLocaleString()} L</Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag color={(viewingNozzle.isActive ?? viewingNozzle.active ?? true) ? 'green' : 'default'}>
                {(viewingNozzle.isActive ?? viewingNozzle.active ?? true) ? 'ACTIVE' : 'INACTIVE'}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

