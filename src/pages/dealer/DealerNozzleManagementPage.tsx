// src/pages/dealer/DealerNozzleManagementPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Tabs,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  Fuel,
  Plus,
  Power,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import { getTankStockStatus } from '../../utils/shiftCalculations';
import type { BackendFuelType, DispensingPointResponse, StationResponse } from '../../types/api';
import type { TankConfigExtension } from '../../types/shift';

const { Title, Text } = Typography;

const FUEL_TYPE_OPTIONS: { value: BackendFuelType; label: string }[] = [
  { value: 'PETROL', label: 'Petrol (MS)' },
  { value: 'POWER_PETROL', label: 'XP95 / Speed Petrol' },
  { value: 'DIESEL', label: 'Diesel (HSD)' },
  { value: 'DEF', label: 'DEF (AdBlue)' },
];

export const DealerNozzleManagementPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canCreate =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'DEALER' || hasPermission(currentUser, 'STATION_PROFILE:CREATE');
  const canUpdate =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'DEALER' || hasPermission(currentUser, 'STATION_PROFILE:UPDATE');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);
  const [tankConfigs, setTankConfigs] = useState<TankConfigExtension[]>([]);
  const [tankFilter, setTankFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingNozzle, setEditingNozzle] = useState<DispensingPointResponse | null>(null);
  const [viewingNozzle, setViewingNozzle] = useState<DispensingPointResponse | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const [tankModalOpen, setTankModalOpen] = useState(false);
  const [editingTank, setEditingTank] = useState<TankConfigExtension | null>(null);

  const [form] = Form.useForm();
  const [bulkForm] = Form.useForm();
  const [tankForm] = Form.useForm();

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

  const currentStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) || stations[0],
    [stations, selectedStationId]
  );

  const loadNozzlesAndTanks = useCallback(async (stationId?: string, stationObj?: StationResponse) => {
    if (!stationId) {
      setNozzles([]);
      setTankConfigs([]);
      return;
    }
    try {
      const list = await retailerService.getDispensingPoints(stationId);
      setNozzles(list);
      setTankConfigs(shiftOperationsService.getStationTankConfigs(stationId, stationObj?.tanks || []));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load storage tanks and nozzles'));
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadNozzlesAndTanks(selectedStationId, currentStation));
    }
  }, [selectedStationId, currentStation, loadNozzlesAndTanks]);

  const filteredNozzles = useMemo(() => {
    if (tankFilter === 'ALL') return nozzles;
    return nozzles.filter((n) => n.tankId === tankFilter);
  }, [nozzles, tankFilter]);

  const activeNozzleCount = useMemo(
    () => nozzles.filter((n) => n.isActive ?? n.active ?? true).length,
    [nozzles]
  );

  const activeTankCount = useMemo(
    () => tankConfigs.filter((t) => t.isActive).length,
    [tankConfigs]
  );

  const openAddNozzleModal = (preselectTankId?: string) => {
    setEditingNozzle(null);
    form.resetFields();
    const defaultTank = preselectTankId || tankConfigs.find((t) => !t.isLocalOnly)?.tankId || tankConfigs[0]?.tankId;
    if (defaultTank) {
      form.setFieldsValue({ tankId: defaultTank, initialTotalizerLiters: 0 });
    }
    setFormOpen(true);
  };

  const openEditNozzleModal = (record: DispensingPointResponse) => {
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
        showToast.success('Nozzle configured and mapped to tank');
      }
      setFormOpen(false);
      await loadNozzlesAndTanks(selectedStationId, currentStation);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save nozzle'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleNozzleStatus = async (record: DispensingPointResponse) => {
    if (!selectedStationId) return;
    const currentlyActive = record.isActive ?? record.active ?? true;
    try {
      await retailerService.updateDispensingPointStatus(selectedStationId, record.id, !currentlyActive);
      showToast.success(`Nozzle ${record.pointCode} ${!currentlyActive ? 'activated' : 'deactivated'}`);
      await loadNozzlesAndTanks(selectedStationId, currentStation);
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
      await loadStations();
      await loadNozzlesAndTanks(selectedStationId, currentStation);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to configure tank nozzles'));
    } finally {
      setSubmitting(false);
    }
  };

  const openAddTankModal = () => {
    setEditingTank(null);
    tankForm.resetFields();
    tankForm.setFieldsValue({
      fuelType: 'PETROL',
      capacityLiters: 20000,
      currentVolumeLiters: 10000,
      minOperationalLiters: 2000,
      reorderThresholdLiters: 5000,
      isActive: true,
    });
    setTankModalOpen(true);
  };

  const openEditTankModal = (tank: TankConfigExtension) => {
    setEditingTank(tank);
    tankForm.setFieldsValue({
      tankName: tank.tankName,
      fuelType: tank.fuelType,
      capacityLiters: tank.capacityLiters,
      currentVolumeLiters: tank.currentVolumeLiters,
      minOperationalLiters: tank.minOperationalLiters,
      reorderThresholdLiters: tank.reorderThresholdLiters,
      isActive: tank.isActive,
    });
    setTankModalOpen(true);
  };

  const handleSaveTank = async (values: {
    tankName: string;
    fuelType: BackendFuelType;
    capacityLiters: number;
    currentVolumeLiters: number;
    minOperationalLiters: number;
    reorderThresholdLiters: number;
    isActive: boolean;
  }) => {
    if (!selectedStationId) return;
    if (values.reorderThresholdLiters < values.minOperationalLiters) {
      showToast.error('Reorder threshold should be greater than or equal to minimum operational fuel level.');
      return;
    }

    setSubmitting(true);
    try {
      const tankId = editingTank?.tankId || `local-tank-${Date.now()}`;
      const isExistingBackendTank = Boolean(editingTank && !editingTank.isLocalOnly);

      if (isExistingBackendTank && values.currentVolumeLiters !== editingTank?.currentVolumeLiters) {
        await retailerService.recordDipReading(tankId, values.currentVolumeLiters);
      }

      shiftOperationsService.saveTankExtension(selectedStationId, {
        tankId,
        stationId: selectedStationId,
        tankName: values.tankName.trim(),
        fuelType: values.fuelType,
        capacityLiters: values.capacityLiters,
        currentVolumeLiters: values.currentVolumeLiters,
        minOperationalLiters: values.minOperationalLiters,
        reorderThresholdLiters: values.reorderThresholdLiters,
        isActive: values.isActive,
        isLocalOnly: editingTank ? editingTank.isLocalOnly : true,
      });

      showToast.success(
        isExistingBackendTank
          ? 'Storage tank thresholds and settings updated'
          : 'Storage tank configuration saved locally (add new backend tanks via Station Setup if needed)'
      );
      setTankModalOpen(false);
      await loadStations();
      setTankConfigs(shiftOperationsService.getStationTankConfigs(selectedStationId, currentStation?.tanks || []));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save storage tank configuration'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleTankActive = (tank: TankConfigExtension) => {
    if (!selectedStationId) return;
    shiftOperationsService.saveTankExtension(selectedStationId, {
      ...tank,
      isActive: !tank.isActive,
    });
    showToast.success(`Tank "${tank.tankName}" ${!tank.isActive ? 'activated' : 'deactivated'}`);
    setTankConfigs(shiftOperationsService.getStationTankConfigs(selectedStationId, currentStation?.tanks || []));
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
            <Database size={22} color="var(--primary-color)" />
            Storage Tanks &amp; Nozzle Configuration
          </Title>
          <Text type="secondary">
            Configure underground storage tanks, reorder thresholds, and map multiple nozzles per tank dynamically.
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={(val) => {
              setSelectedStationId(val);
              setTankFilter('ALL');
            }}
            placeholder="Select Station"
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadNozzlesAndTanks(selectedStationId, currentStation)}>
            Refresh
          </Button>
          {canCreate && (
            <Button icon={<Database size={15} />} onClick={openAddTankModal}>
              Add Storage Tank
            </Button>
          )}
          {canUpdate && (
            <Button
              icon={<Settings size={15} />}
              onClick={() => {
                bulkForm.resetFields();
                const backendTank = tankConfigs.find((t) => !t.isLocalOnly);
                if (backendTank) bulkForm.setFieldsValue({ tankId: backendTank.tankId, nozzleCount: 2 });
                setBulkOpen(true);
              }}
              disabled={tankConfigs.filter((t) => !t.isLocalOnly).length === 0}
            >
              Bulk Configure Nozzles
            </Button>
          )}
          {canCreate && (
            <Button
              type="primary"
              icon={<Plus size={15} />}
              onClick={() => openAddNozzleModal()}
              disabled={tankConfigs.length === 0}
            >
              Add Nozzle
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Storage Tanks" value={activeTankCount} suffix={`/ ${tankConfigs.length}`} prefix={<Database size={17} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Registered Nozzles" value={nozzles.length} prefix={<Fuel size={17} />} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Active Nozzles"
              value={activeNozzleCount}
              valueStyle={{ color: '#16a34a' }}
              prefix={<CheckCircle2 size={17} color="#16a34a" />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Inactive Nozzles" value={nozzles.length - activeNozzleCount} valueStyle={{ color: '#dc2626' }} />
          </Card>
        </Col>
      </Row>

      <Tabs
        defaultActiveKey="tank-mapping"
        items={[
          {
            key: 'tank-mapping',
            label: `Storage Tanks & Mapped Nozzles (${tankConfigs.length})`,
            children:
              tankConfigs.length === 0 ? (
                <Card>
                  <Empty description="No storage tanks configured for this station" />
                </Card>
              ) : (
                <Row gutter={[16, 16]}>
                  {tankConfigs.map((tank) => {
                    const mappedNozzles = nozzles.filter((n) => n.tankId === tank.tankId);
                    const pct = tank.capacityLiters > 0 ? Math.round((tank.currentVolumeLiters / tank.capacityLiters) * 100) : 0;
                    const stockStatus = getTankStockStatus(
                      tank.currentVolumeLiters,
                      tank.minOperationalLiters,
                      tank.reorderThresholdLiters
                    );
                    const statusColor =
                      stockStatus === 'Critical Stock' ? 'error' : stockStatus === 'Low Stock' ? 'warning' : 'success';

                    return (
                      <Col xs={24} lg={12} key={tank.tankId}>
                        <Card
                          size="small"
                          style={{
                            opacity: tank.isActive ? 1 : 0.72,
                            borderLeft: `4px solid ${
                              !tank.isActive
                                ? '#94a3b8'
                                : stockStatus === 'Critical Stock'
                                  ? '#dc2626'
                                  : stockStatus === 'Low Stock'
                                    ? '#d97706'
                                    : '#16a34a'
                            }`,
                          }}
                          title={
                            <Space wrap>
                              <Text strong>{tank.tankName}</Text>
                              <Tag color="geekblue">{mapFuelTypeLabel(tank.fuelType)}</Tag>
                              <Tag color={tank.isActive ? 'green' : 'default'}>{tank.isActive ? 'ACTIVE' : 'INACTIVE'}</Tag>
                              {tank.isLocalOnly && <Tag color="orange">Local Config</Tag>}
                            </Space>
                          }
                          extra={
                            canUpdate && (
                              <Space size={4}>
                                <Button size="small" icon={<Edit3 size={13} />} onClick={() => openEditTankModal(tank)}>
                                  Edit Tank
                                </Button>
                                <Popconfirm
                                  title={`${tank.isActive ? 'Deactivate' : 'Activate'} ${tank.tankName}?`}
                                  onConfirm={() => handleToggleTankActive(tank)}
                                >
                                  <Button size="small" danger={tank.isActive} icon={<Power size={13} />} />
                                </Popconfirm>
                              </Space>
                            )
                          }
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                <Text style={{ fontSize: 13 }}>
                                  Stock: <Text strong>{tank.currentVolumeLiters.toLocaleString()} L</Text> / {tank.capacityLiters.toLocaleString()} L
                                </Text>
                                <Tag color={statusColor}>{stockStatus}</Tag>
                              </div>
                              <Progress
                                percent={Math.min(100, Math.max(0, pct))}
                                size="small"
                                status={stockStatus === 'Critical Stock' ? 'exception' : 'normal'}
                              />
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                                <span>Min Operational: <strong style={{ color: 'var(--text-primary)' }}>{tank.minOperationalLiters.toLocaleString()} L</strong></span>
                                <span>Reorder Threshold: <strong style={{ color: 'var(--text-primary)' }}>{tank.reorderThresholdLiters.toLocaleString()} L</strong></span>
                              </div>
                            </div>

                            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 10 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <Text strong style={{ fontSize: 13 }}>
                                  Connected Nozzles ({mappedNozzles.length})
                                </Text>
                                {canCreate && !tank.isLocalOnly && (
                                  <Button size="small" type="dashed" icon={<Plus size={12} />} onClick={() => openAddNozzleModal(tank.tankId)}>
                                    Add Nozzle
                                  </Button>
                                )}
                              </div>

                              {mappedNozzles.length === 0 ? (
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  No nozzles mapped to this tank yet.
                                </Text>
                              ) : (
                                <Space wrap size={[8, 8]}>
                                  {mappedNozzles.map((n) => {
                                    const nActive = n.isActive ?? n.active ?? true;
                                    return (
                                      <Tag
                                        key={n.id}
                                        color={nActive ? 'blue' : 'default'}
                                        style={{ padding: '4px 8px', cursor: 'pointer' }}
                                        onClick={() => setViewingNozzle(n)}
                                      >
                                        <span style={{ fontWeight: 600 }}>{n.pointCode}</span> • {n.name} ({Number(n.currentTotalizerLiters || 0).toLocaleString()} L)
                                        {!nActive ? ' [Inactive]' : ''}
                                      </Tag>
                                    );
                                  })}
                                </Space>
                              )}
                            </div>
                          </div>
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
              ),
          },
          {
            key: 'all-nozzles',
            label: `All Nozzles (${nozzles.length})`,
            children: (
              <Card
                title="Registered Nozzles & Tank Mapping"
                extra={
                  <Select
                    style={{ minWidth: 200 }}
                    value={tankFilter}
                    onChange={setTankFilter}
                    options={[
                      { value: 'ALL', label: 'All Storage Tanks' },
                      ...tankConfigs.map((t) => ({
                        value: t.tankId,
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
                          const tank = tankConfigs.find((t) => t.tankId === r.tankId);
                          return (
                            <div>
                              <div>{r.tankName || tank?.tankName || 'Tank'}</div>
                              {tank && (
                                <Text type="secondary" style={{ fontSize: 11 }}>
                                  Stock: {tank.currentVolumeLiters.toLocaleString()} / {tank.capacityLiters.toLocaleString()} L
                                </Text>
                              )}
                            </div>
                          );
                        },
                      },
                      {
                        title: 'Last Totalizer (L)',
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
                              <Button size="small" icon={<Eye size={13} />} onClick={() => setViewingNozzle(r)}>
                                View
                              </Button>
                              {canUpdate && (
                                <Button size="small" icon={<Edit3 size={13} />} onClick={() => openEditNozzleModal(r)}>
                                  Edit
                                </Button>
                              )}
                              {canUpdate && (
                                <Popconfirm
                                  title={`${active ? 'Deactivate' : 'Activate'} nozzle ${r.pointCode}?`}
                                  onConfirm={() => void handleToggleNozzleStatus(r)}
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
            ),
          },
        ]}
      />

      {/* Add / Edit Storage Tank Modal */}
      <Modal
        open={tankModalOpen}
        title={editingTank ? `Configure Tank: ${editingTank.tankName}` : 'Add Storage Tank'}
        onCancel={() => setTankModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={tankForm} layout="vertical" onFinish={handleSaveTank}>
          {!editingTank && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="Tank Configuration"
              description="Configure storage capacity, minimum operational level, and reorder threshold. Note: backend station tanks are persisted via Station Setup; additional tanks added here are saved in local configuration."
            />
          )}
          <Form.Item name="tankName" label="Storage Tank Name" rules={[{ required: true, message: 'Required' }]}>
            <Input placeholder="e.g. Tank 1 - Main Petrol" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="fuelType" label="Fuel Type" rules={[{ required: true }]}>
                <Select options={FUEL_TYPE_OPTIONS} disabled={Boolean(editingTank && !editingTank.isLocalOnly)} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="capacityLiters" label="Capacity (Litres)" rules={[{ required: true }]}>
                <InputNumber min={100} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="currentVolumeLiters" label="Current Stock (Litres)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="minOperationalLiters" label="Min Operational Level (L)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="reorderThresholdLiters" label="Reorder Threshold (L)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isActive" label="Tank Active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setTankModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Save Tank Configuration
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Add / Edit Nozzle Modal */}
      <Modal
        open={formOpen}
        title={editingNozzle ? `Edit Nozzle (${editingNozzle.pointCode})` : 'Add Nozzle'}
        onCancel={() => setFormOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveNozzle}>
          <Form.Item label="Station">
            <Input value={currentStation ? `${currentStation.name} (${currentStation.stationCode})` : ''} disabled />
          </Form.Item>
          <Form.Item name="tankId" label="Supplying Storage Tank" rules={[{ required: true, message: 'Select a storage tank' }]}>
            <Select
              placeholder="Choose storage tank"
              options={tankConfigs
                .filter((t) => !t.isLocalOnly)
                .map((t) => ({
                  value: t.tankId,
                  label: `${t.tankName} — ${mapFuelTypeLabel(t.fuelType)} (${t.currentVolumeLiters.toLocaleString()} L)`,
                }))}
            />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="pointCode" label="Nozzle ID / Code" rules={[{ required: true, message: 'Required' }]}>
                <Input placeholder="e.g. MS-N1" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="name" label="Nozzle Name" rules={[{ required: true, message: 'Required' }]}>
                <Input placeholder="e.g. Petrol Pump 1" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="dispensingUnitName" label="Dispenser / Island Name">
            <Input placeholder="e.g. Island A - DU 1" />
          </Form.Item>
          <Form.Item name="initialTotalizerLiters" label={editingNozzle ? 'Totalizer Reading (L)' : 'Initial Meter Reading (L)'}>
            <InputNumber min={0} style={{ width: '100%' }} precision={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {editingNozzle ? 'Update Nozzle' : 'Add Nozzle'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Bulk Configure Tank Nozzles */}
      <Modal
        open={bulkOpen}
        title="Dynamically Configure Nozzles on Tank"
        onCancel={() => setBulkOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={bulkForm} layout="vertical" onFinish={handleBulkConfigure}>
          <Form.Item name="tankId" label="Target Storage Tank" rules={[{ required: true }]}>
            <Select
              options={tankConfigs
                .filter((t) => !t.isLocalOnly)
                .map((t) => ({
                  value: t.tankId,
                  label: `${t.tankName} (${mapFuelTypeLabel(t.fuelType)})`,
                }))}
            />
          </Form.Item>
          <Form.Item name="nozzleCount" label="Number of Nozzles" rules={[{ required: true }]}>
            <InputNumber min={1} max={16} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="prefix" label="Nozzle Code Prefix (Optional)">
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

      {/* View Nozzle Details Modal */}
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
            <Descriptions.Item label="Last Recorded Totalizer">
              {Number(viewingNozzle.currentTotalizerLiters || 0).toLocaleString()} L
            </Descriptions.Item>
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
