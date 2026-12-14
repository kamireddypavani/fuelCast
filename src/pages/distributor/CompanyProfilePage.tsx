// src/pages/distributor/CompanyProfilePage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Card, Tag, Table, Button, Modal, Input, Select, message, Spin } from 'antd';
import {
  Truck,
  Users,
  Fuel,
  CheckCheck,
  Navigation,
  PackageCheck,
  Plus,
} from 'lucide-react';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapTankerToFrontend } from '../../services/mappers';
import type { BackendTankerStatus, TankerFleetResponse } from '../../types/api';
import type { TankerTruck } from '../../types/fuelcast';

export const CompanyProfilePage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fleet, setFleet] = useState<TankerFleetResponse | null>(null);
  const [tankers, setTankers] = useState<TankerTruck[]>([]);
  const [isAddTankerOpen, setIsAddTankerOpen] = useState(false);

  // New Tanker Form state
  const [newReg, setNewReg] = useState('');
  const [newCapacity, setNewCapacity] = useState<number>(16000);
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [newMission, setNewMission] = useState('Free at depot standby');

  const loadFleet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await distributorService.getFleet();
      setFleet(res);
      setTankers((res.tankers || []).map(mapTankerToFrontend));
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load tanker fleet'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadFleet());
  }, [loadFleet]);

  const getCompartmentsForCapacity = (cap: number): number[] => {
    if (cap === 12000) return [4000, 4000, 4000];
    if (cap === 16000) return [4000, 4000, 4000, 4000];
    if (cap === 20000) return [5000, 5000, 5000, 5000];
    if (cap === 24000) return [6000, 6000, 6000, 6000];
    return [cap / 2, cap / 2];
  };

  const handleAddTanker = async () => {
    if (!newReg.trim()) {
      message.error('Please enter the tanker vehicle registration number');
      return;
    }
    setSubmitting(true);
    try {
      await distributorService.addTanker({
        registrationNumber: newReg.trim().toUpperCase(),
        totalCapacityLiters: newCapacity,
        compartmentsLiters: getCompartmentsForCapacity(newCapacity),
        assignedDriverName: newDriverName.trim() || undefined,
        assignedDriverPhone: newDriverPhone.trim() || undefined,
        status: 'AVAILABLE',
        currentMission: newMission.trim() || 'Free at depot standby',
      });
      setIsAddTankerOpen(false);
      setNewReg('');
      setNewDriverName('');
      setNewDriverPhone('');
      message.success(`Tanker ${newReg.trim().toUpperCase()} onboarded to fleet`);
      await loadFleet();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to add tanker'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (tankerId: string, status: BackendTankerStatus) => {
    try {
      await distributorService.updateTankerStatus(tankerId, status);
      message.success('Tanker status updated');
      await loadFleet();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to update tanker status'));
    }
  };

  const fleetMetrics = [
    { label: 'Total Fleet', value: `${fleet?.totalFleet ?? tankers.length} Tankers`, icon: <Truck size={14} />, color: '#2563EB', bgBadge: 'rgba(37, 99, 235, 0.1)' },
    { label: 'Available Standby', value: `${fleet?.availableStandby ?? 0} Tankers`, icon: <CheckCheck size={14} />, color: '#10B981', bgBadge: 'rgba(16, 185, 129, 0.1)' },
    { label: 'In Transit', value: `${fleet?.inTransit ?? 0} Tankers`, icon: <Navigation size={14} />, color: '#38BDF8', bgBadge: 'rgba(56, 189, 248, 0.1)' },
    { label: 'Depot Loading', value: `${fleet?.depotLoading ?? 0} Tankers`, icon: <PackageCheck size={14} />, color: '#F59E0B', bgBadge: 'rgba(245, 158, 11, 0.1)' },
    { label: 'Drivers on Duty', value: `${fleet?.driversOnDuty ?? 0} Drivers`, icon: <Users size={14} />, color: '#8B5CF6', bgBadge: 'rgba(139, 92, 246, 0.1)' },
  ];

  const tankerColumns = [
    {
      title: 'Registration',
      dataIndex: 'registration',
      key: 'registration',
      render: (reg: string) => <strong style={{ color: 'var(--primary-color)' }}>{reg}</strong>,
    },
    {
      title: 'Capacity & Compartments',
      key: 'compartments',
      render: (_: unknown, record: TankerTruck) => (
        <div>
          <div><strong>{record.capacityLiters.toLocaleString('en-IN')} L</strong></div>
          <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
            {record.compartments.map((comp, idx) => (
              <span key={idx} style={{ fontSize: 10, background: 'var(--hover-bg)', border: '1px solid var(--border-color)', padding: '1px 5px', borderRadius: 4, fontWeight: 600 }}>
                {comp / 1000}k
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: 'Assigned Driver',
      dataIndex: 'assignedDriver',
      key: 'assignedDriver',
      render: (d: string, record: TankerTruck) => (
        <div>
          <div style={{ fontWeight: 600 }}>{d}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{record.driverPhone}</div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (st: string) => {
        const color = st === 'On the way' ? 'processing' : st === 'Available' ? 'success' : st === 'Loading in depot' ? 'warning' : 'cyan';
        return <Tag color={color} style={{ borderRadius: 4, fontWeight: 700 }}>{st}</Tag>;
      },
    },
    {
      title: 'Current Mission',
      key: 'dest',
      render: (_: unknown, r: TankerTruck) => <span style={{ fontSize: 12 }}>{r.currentDestination || 'Free at depot standby'}</span>,
    },
    {
      title: 'Update Status',
      key: 'actions',
      render: (_: unknown, r: TankerTruck) => (
        <Select
          size="small"
          style={{ width: 145 }}
          placeholder="Change status"
          onChange={(val) => handleStatusChange(r.id, val as BackendTankerStatus)}
          options={[
            { value: 'AVAILABLE', label: 'Available' },
            { value: 'LOADING_IN_DEPOT', label: 'Loading in Depot' },
            { value: 'ON_THE_WAY', label: 'On the Way' },
            { value: 'RETURNING', label: 'Returning' },
            { value: 'MAINTENANCE', label: 'Maintenance' },
          ]}
        />
      ),
    },
  ];

  if (loading && !fleet) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 18, fontWeight: 700 }}>
          Tanker Fleet &amp; Driver Logistics
        </h2>
        <div style={{ background: 'rgba(37, 99, 235, 0.08)', border: '1px solid rgba(37, 99, 235, 0.2)', borderRadius: 6, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Fuel size={13} color="var(--primary-color)" />
          <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Active Fleet Payload:</span>
          <strong style={{ fontSize: 12.5, color: 'var(--primary-color)' }}>
            {Number(fleet?.activeFleetPayloadLiters || 0).toLocaleString('en-IN')} L
          </strong>
        </div>
      </div>

      {/* Quick Stats */}
      <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '8px 12px', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
        {fleetMetrics.map((m) => (
          <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: m.bgBadge, border: `1px solid ${m.color}25` }}>
            <div style={{ width: 26, height: 26, borderRadius: '50%', background: m.color, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {m.icon}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>{m.label}</div>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text-primary)' }}>{m.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Fleet Tankers Table */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Truck size={16} color="var(--primary-color)" />
              <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>
                Active Tanker Fleet &amp; Compartment Configurations
              </span>
            </div>
            <Button type="primary" size="small" icon={<Plus size={13} />} onClick={() => setIsAddTankerOpen(true)}>
              Add Tanker
            </Button>
          </div>
        }
        bordered={false}
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10 }}
      >
        <Table columns={tankerColumns} dataSource={tankers} rowKey="id" pagination={false} size="middle" />
      </Card>

      {/* Add Tanker Modal */}
      <Modal
        title={<span style={{ fontWeight: 800 }}>Onboard New Tanker Truck</span>}
        open={isAddTankerOpen}
        onCancel={() => setIsAddTankerOpen(false)}
        onOk={handleAddTanker}
        confirmLoading={submitting}
        okText="Register Tanker"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Vehicle Registration Number:</label>
            <Input placeholder="e.g. AP16 TZ 8840" value={newReg} onChange={(e) => setNewReg(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Tank Gross Capacity:</label>
            <Select style={{ width: '100%' }} value={newCapacity} onChange={setNewCapacity} options={[
              { value: 12000, label: '12,000 L (3 x 4k Compartments)' },
              { value: 16000, label: '16,000 L (4 x 4k Compartments)' },
              { value: 20000, label: '20,000 L (4 x 5k Compartments)' },
              { value: 24000, label: '24,000 L (4 x 6k Compartments)' },
            ]} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Assigned Driver Name:</label>
            <Input placeholder="e.g. K. Subba Rao" value={newDriverName} onChange={(e) => setNewDriverName(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Assigned Driver Phone:</label>
            <Input placeholder="e.g. +91 98481 11223" value={newDriverPhone} onChange={(e) => setNewDriverPhone(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Initial Mission / Base:</label>
            <Input value={newMission} onChange={(e) => setNewMission(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default CompanyProfilePage;
