// src/pages/dealer/DealerOrdersPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Card, Table, Tag, Button, Modal, Form, Select, Input, InputNumber, message, Badge, Space, Row, Col, Spin } from 'antd';
import {
  Truck,
  PlusCircle,
  Clock,
  MapPin,
  MessageSquare,
  Pencil,
} from 'lucide-react';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import {
  mapFuelTypeToApi,
  mapRefillOrderToFrontend,
  mapUrgencyToApi,
} from '../../services/mappers';
import type { StationResponse } from '../../types/api';
import type { RefillOrder, FuelType } from '../../types/fuelcast';

export const DealerOrdersPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [orders, setOrders] = useState<RefillOrder[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDecantModalOpen, setIsDecantModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<RefillOrder | null>(null);
  const [decantingOrder, setDecantingOrder] = useState<RefillOrder | null>(null);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [decantForm] = Form.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stationList, orderList] = await Promise.all([
        retailerService.getStations(),
        retailerService.getMyRefillOrders(),
      ]);
      setStations(stationList);
      setOrders(orderList.map(mapRefillOrderToFrontend));
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load refill orders'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const primaryStation = stations[0];

  const handleCreateOrder = async (values: {
    stationId?: string;
    fuelType: FuelType;
    quantityLiters: number;
    urgency?: 'Critical' | 'Warning' | 'Routine';
    notes?: string;
  }) => {
    const station = stations.find((s) => s.id === values.stationId) || primaryStation;
    if (!station) {
      message.error('No station available to create order.');
      return;
    }
    setSubmitting(true);
    try {
      const apiFuel = mapFuelTypeToApi(values.fuelType);
      const matchingTank = station.tanks?.find((t) => t.fuelType === apiFuel);
      await retailerService.requestRefill({
        stationId: station.id,
        tankId: matchingTank?.id,
        fuelType: apiFuel,
        requestedQuantityLiters: values.quantityLiters,
        urgency: mapUrgencyToApi(values.urgency || 'Critical'),
        notes: values.notes,
      });
      setIsModalOpen(false);
      form.resetFields();
      message.success(`Refill request submitted for ${station.name}!`);
      await loadData();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to submit refill request'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditModal = (order: RefillOrder) => {
    setEditingOrder(order);
    editForm.setFieldsValue({
      fuelType: order.fuelType,
      quantityLiters: order.quantityLiters,
      urgency: order.urgency || 'Routine',
      notes: order.distributorNote || '',
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateOrder = async (values: {
    fuelType: FuelType;
    quantityLiters: number;
    urgency: 'Critical' | 'Warning' | 'Routine';
    notes?: string;
  }) => {
    if (!editingOrder) return;
    setSubmitting(true);
    try {
      const station = stations.find((s) => s.id === editingOrder.pumpId) || primaryStation;
      const apiFuel = mapFuelTypeToApi(values.fuelType);
      const matchingTank = station?.tanks?.find((t) => t.fuelType === apiFuel);
      await retailerService.updateRefillRequest(editingOrder.id, {
        stationId: editingOrder.pumpId,
        tankId: matchingTank?.id,
        fuelType: apiFuel,
        requestedQuantityLiters: values.quantityLiters,
        urgency: mapUrgencyToApi(values.urgency),
        notes: values.notes,
      });
      setIsEditModalOpen(false);
      setEditingOrder(null);
      message.success(`Refill order ${editingOrder.orderNumber} successfully updated!`);
      await loadData();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to update refill order'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDecantModal = (order: RefillOrder) => {
    setDecantingOrder(order);
    decantForm.setFieldsValue({
      deliveredQuantityLiters: order.quantityLiters,
      challanNumber: `CHL-${order.orderNumber}`,
      notes: 'Decanted & verified at station',
    });
    setIsDecantModalOpen(true);
  };

  const handleConfirmDelivery = async (values: {
    deliveredQuantityLiters: number;
    challanNumber?: string;
    notes?: string;
  }) => {
    if (!decantingOrder) return;
    setSubmitting(true);
    try {
      await retailerService.confirmDelivery(decantingOrder.id, values);
      message.success('Delivery confirmed & tank inventory ledger updated!');
      setIsDecantModalOpen(false);
      setDecantingOrder(null);
      await loadData();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to confirm delivery'));
    } finally {
      setSubmitting(false);
    }
  };

  const getStageTag = (stage: RefillOrder['stage']) => {
    switch (stage) {
      case 'waiting_for_dealer':
        return <Tag color="default">1. Waiting for Acceptance</Tag>;
      case 'to_accept':
        return <Tag color="error">2. Queued at Depot</Tag>;
      case 'to_dispatch':
        return <Tag color="warning">3. Tanker Allocated</Tag>;
      case 'on_the_way':
        return <Tag color="processing">4. Tanker En Route</Tag>;
      case 'delivered':
        return <Tag color="success">5. Decanted &amp; Verified</Tag>;
      default:
        return <Tag>{stage}</Tag>;
    }
  };

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      render: (text: string, r: RefillOrder) => (
        <div>
          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{text}</span>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {r.pumpName} • {r.location}
          </div>
        </div>
      ),
    },
    {
      title: 'Fuel & Volume',
      key: 'fuel',
      render: (_: unknown, r: RefillOrder) => (
        <div>
          <Badge
            color={r.fuelType === 'Diesel' ? '#38bdf8' : '#f59e0b'}
            text={<span style={{ fontWeight: 600 }}>{r.fuelType}</span>}
          />
          <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
            {r.quantityLiters.toLocaleString('en-IN')} L
          </div>
        </div>
      ),
    },
    {
      title: 'Status & Timeline',
      key: 'stage',
      render: (_: unknown, r: RefillOrder) => (
        <div>
          {getStageTag(r.stage)}
          {r.estimatedDelivery && (
            <div style={{ fontSize: 11, color: '#38bdf8', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
              <Clock size={12} /> {r.estimatedDelivery}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Assigned Tanker',
      key: 'tanker',
      render: (_: unknown, r: RefillOrder) =>
        r.truckNumber ? (
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Truck size={14} color="#38bdf8" /> {r.truckNumber}
            </div>
          </div>
        ) : (
          <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Awaiting Tanker Assignment</span>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: unknown, r: RefillOrder) => (
        <Space size="small">
          {r.stage === 'waiting_for_dealer' && (
            <Button
              size="small"
              icon={<Pencil size={13} color="#38bdf8" />}
              onClick={() => handleOpenEditModal(r)}
              style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}
            >
              Edit
            </Button>
          )}
          <Button
            size="small"
            icon={<MessageSquare size={13} color="#25D366" />}
            onClick={() => message.info(`Opening WhatsApp updates for ${r.orderNumber}`)}
          >
            WhatsApp
          </Button>
          {r.stage === 'on_the_way' && (
            <Button
              size="small"
              type="primary"
              onClick={() => handleOpenDecantModal(r)}
            >
              Confirm Decanted
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Top Banner */}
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
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 22, fontWeight: 800 }}>
              {primaryStation?.name || 'Retail Station'} Refill Deliveries
            </h2>
            <Tag color="cyan">Retail Station Orders</Tag>
          </div>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>
            Track depot tanker dispatches, driver ETA, and decanted replenishment volumes.
          </p>
        </div>

        <Button
          type="primary"
          icon={<PlusCircle size={16} />}
          onClick={() => setIsModalOpen(true)}
          disabled={!primaryStation}
          style={{
            height: 40,
            borderRadius: 8,
            fontWeight: 700,
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
          }}
        >
          Request Tanker Refill
        </Button>
      </div>

      {/* Orders Table */}
      <Card
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Truck size={17} color="#38bdf8" />
            <span style={{ fontWeight: 700 }}>Active &amp; Past Refill Consignments</span>
          </div>
        }
        bordered={false}
        style={{ background: 'var(--panel-bg)', borderRadius: 12 }}
      >
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><Spin /></div>
        ) : (
          <Table
            dataSource={orders}
            columns={columns}
            rowKey="id"
            pagination={{ pageSize: 8 }}
          />
        )}
      </Card>

      {/* Refill Request Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlusCircle size={18} color="#2563eb" />
            <span>Order Tanker Refill</span>
          </div>
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={560}
      >
        {primaryStation && (
          <div style={{ background: 'rgba(37, 99, 235, 0.08)', padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#38bdf8', fontWeight: 600, fontSize: 12 }}>
              <MapPin size={13} />
              <span>Delivery Destination: {primaryStation.address}, {primaryStation.city}</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
              Supplying Depot: {primaryStation.depotName} • Lead time: {primaryStation.deliveryLeadDays} days
            </div>
          </div>
        )}

        <Form form={form} layout="vertical" onFinish={handleCreateOrder}>
          {stations.length > 1 && (
            <Form.Item name="stationId" label="Target Station" initialValue={primaryStation?.id}>
              <Select options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.city})` }))} />
            </Form.Item>
          )}

          <Form.Item
            name="fuelType"
            label="Fuel Product"
            initialValue="Diesel"
            rules={[{ required: true }]}
            style={{ marginBottom: 12 }}
          >
            <Select
              options={[
                { value: 'Diesel', label: 'High Speed Diesel (HSD)' },
                { value: 'Petrol', label: 'Motor Spirit Petrol (MS)' },
                { value: 'Speed Petrol', label: 'Speed Premium Petrol' },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="quantityLiters"
            label="Refill Volume (Litres)"
            initialValue={12000}
            rules={[{ required: true }]}
            extra="Depot compartments: 4,000 L multiples."
            style={{ marginBottom: 12 }}
          >
            <Select
              options={[
                { value: 4000, label: '4,000 Litres (1 Compartment)' },
                { value: 8000, label: '8,000 Litres (2 Compartments)' },
                { value: 12000, label: '12,000 Litres (3 Compartments - Full Tanker)' },
                { value: 16000, label: '16,000 Litres (4 Compartments - Heavy Truck)' },
              ]}
            />
          </Form.Item>

          <Form.Item name="urgency" label="Urgency" initialValue="Critical" style={{ marginBottom: 12 }}>
            <Select
              options={[
                { value: 'Critical', label: 'Critical (< 2 Days)' },
                { value: 'Warning', label: 'Warning (Low Buffer)' },
                { value: 'Routine', label: 'Routine (Standard)' },
              ]}
            />
          </Form.Item>

          <Form.Item name="notes" label="Notes" style={{ marginBottom: 16 }}>
            <Input placeholder="Optional delivery instructions" />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Confirm &amp; Transmit to Depot
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Edit Order Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pencil size={18} color="#2563eb" />
            <span>Edit Refill Order — {editingOrder?.orderNumber}</span>
          </div>
        }
        open={isEditModalOpen}
        onCancel={() => {
          setIsEditModalOpen(false);
          setEditingOrder(null);
        }}
        footer={null}
        destroyOnClose
        centered
        width={560}
      >
        {editingOrder && (
          <Form form={editForm} layout="vertical" onFinish={handleUpdateOrder}>
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item name="fuelType" label="Fuel Product" rules={[{ required: true }]} style={{ marginBottom: 12 }}>
                  <Select
                    options={[
                      { value: 'Diesel', label: 'Diesel (HSD)' },
                      { value: 'Petrol', label: 'Petrol (MS)' },
                      { value: 'Speed Petrol', label: 'Speed Petrol' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="quantityLiters" label="Refill Volume (Litres)" rules={[{ required: true }]} style={{ marginBottom: 12 }}>
                  <Select
                    options={[
                      { value: 4000, label: '4,000 L (1 Bay)' },
                      { value: 8000, label: '8,000 L (2 Bays)' },
                      { value: 12000, label: '12,000 L (3 Bays - Full)' },
                      { value: 16000, label: '16,000 L (4 Bays - Heavy)' },
                      { value: 20000, label: '20,000 L (5 Bays - Super)' },
                    ]}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={12}>
              <Col span={12}>
                <Form.Item name="urgency" label="Order Priority" rules={[{ required: true }]} style={{ marginBottom: 12 }}>
                  <Select
                    options={[
                      { value: 'Critical', label: 'Critical (< 2 Days)' },
                      { value: 'Warning', label: 'Warning (Buffer Low)' },
                      { value: 'Routine', label: 'Routine (Standard)' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="notes" label="Special Instructions" style={{ marginBottom: 12 }}>
                  <Input placeholder="e.g. Expedite delivery" />
                </Form.Item>
              </Col>
            </Row>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <Button onClick={() => { setIsEditModalOpen(false); setEditingOrder(null); }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting} style={{ fontWeight: 600 }}>
                Save Order Updates
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      {/* Confirm Decant Modal */}
      <Modal
        title={`Confirm Delivery Decant — ${decantingOrder?.orderNumber}`}
        open={isDecantModalOpen}
        onCancel={() => {
          setIsDecantModalOpen(false);
          setDecantingOrder(null);
        }}
        footer={null}
        destroyOnClose
        centered
      >
        <Form form={decantForm} layout="vertical" onFinish={handleConfirmDelivery}>
          <Form.Item
            name="deliveredQuantityLiters"
            label="Actual Received Quantity (Litres)"
            rules={[{ required: true }]}
          >
            <InputNumber min={1} max={50000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="challanNumber" label="Challan Number">
            <Input />
          </Form.Item>
          <Form.Item name="notes" label="Decanting Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={() => setIsDecantModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Confirm Decanted
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default DealerOrdersPage;
