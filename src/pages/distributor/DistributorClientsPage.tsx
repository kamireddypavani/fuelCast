// src/pages/distributor/DistributorClientsPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Card, Table, Tag, Button, Modal, Input, Select, message, Spin } from 'antd';
import {
  Users,
  UserPlus,
  Building2,
  Phone,
  Mail,
  CreditCard,
  Crown,
  CheckCircle2,
  Fuel,
  ArrowRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { RetailerManagementResponse, RetailerResponse } from '../../types/api';

export const DistributorClientsPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<RetailerManagementResponse | null>(null);
  const [isOnboardModalOpen, setIsOnboardModalOpen] = useState(false);

  // New Client Form state
  const [newName, setNewName] = useState('');
  const [newTradeName, setNewTradeName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCity, setNewCity] = useState('Vijayawada');
  const [newDepot, setNewDepot] = useState('BPCL Kondapalli Depot');
  const [newCreditLimit, setNewCreditLimit] = useState<number>(1500000);
  const [newPassword, setNewPassword] = useState('Retailer@2026');

  const loadRetailers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await distributorService.getRetailers();
      setData(res);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load retailers'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadRetailers());
  }, [loadRetailers]);

  const handleOnboardClient = async () => {
    if (!newName.trim() || !newTradeName.trim() || !newEmail.trim()) {
      message.error('Please enter owner name, business name, and email');
      return;
    }

    setSubmitting(true);
    try {
      await distributorService.onboardRetailer({
        ownerName: newName.trim(),
        businessName: newTradeName.trim(),
        phoneNumber: newPhone.trim(),
        email: newEmail.trim(),
        region: newCity.trim(),
        depotName: newDepot,
        subscriptionPlan: 'FREE',
        creditLimit: newCreditLimit,
        initialPassword: newPassword || 'Retailer@2026',
      });
      setIsOnboardModalOpen(false);
      setNewName('');
      setNewTradeName('');
      setNewPhone('');
      setNewEmail('');
      message.success(`Station Retailer "${newTradeName}" onboarded with login account!`);
      await loadRetailers();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to onboard retailer'));
    } finally {
      setSubmitting(false);
    }
  };

  const clients = data?.retailers || [];

  const columns = [
    {
      title: 'Station Retailer',
      key: 'name',
      render: (_: unknown, record: RetailerResponse) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{record.ownerName}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{record.businessName}</div>
        </div>
      ),
    },
    {
      title: 'Contact Details',
      key: 'contact',
      render: (_: unknown, record: RetailerResponse) => (
        <div style={{ fontSize: 11.5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Phone size={11} color="var(--primary-color)" />
            <span>{record.phoneNumber || 'N/A'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-secondary)', marginTop: 2 }}>
            <Mail size={11} />
            <span>{record.email}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Region & Depot',
      key: 'region',
      render: (_: unknown, record: RetailerResponse) => (
        <div style={{ fontSize: 11.5 }}>
          <div><strong>{record.region || 'AP/TS'}</strong></div>
          <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>{record.depotName}</div>
        </div>
      ),
    },
    {
      title: 'Stations & Subscription Plan',
      key: 'plan',
      render: (_: unknown, record: RetailerResponse) => {
        const plan = record.subscriptionPlan || 'FREE';
        const tagColor = plan === 'PLATINUM' ? 'purple' : plan === 'GOLD' ? 'gold' : 'blue';
        return (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
              <Tag color={tagColor} style={{ margin: 0, fontWeight: 700, borderRadius: 4 }}>
                {plan} Plan
              </Tag>
              <strong style={{ fontSize: 11.5 }}>
                {record.activeStationsCount} / {record.maxStationsAllowed} Pumps
              </strong>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Credit Limit',
      dataIndex: 'creditLimit',
      key: 'creditLimit',
      render: (amt: number, r: RetailerResponse) => (
        <div>
          <strong>₹{(Number(amt || 0) / 100000).toFixed(1)} Lakhs</strong>
          <div style={{ fontSize: 10.5, color: '#10B981', fontWeight: 600 }}>{r.creditStatus || 'ACTIVE_CREDIT'}</div>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: () => (
        <Button size="small" icon={<ArrowRight size={12} />} onClick={() => navigate('/distributor/orders')}>
          View Refills
        </Button>
      ),
    },
  ];

  if (loading && !data) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 18, fontWeight: 700 }}>
              Retail Clients &amp; Station Retailers
            </h2>
            <Tag color="blue" style={{ borderRadius: 100, fontWeight: 700 }}>
              {data?.totalClients ?? clients.length} Active Retailers
            </Tag>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Onboard station retailers, monitor station holdings, and supply bulk fuel.
          </span>
        </div>

        <Button
          type="primary"
          icon={<UserPlus size={14} />}
          onClick={() => setIsOnboardModalOpen(true)}
          style={{ borderRadius: 6, fontWeight: 700, height: 32, fontSize: 12 }}
        >
          Onboard Station Retailer
        </Button>
      </div>

      {/* Summary Strip */}
      <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '8px 12px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: 'rgba(37,99,235,0.08)' }}>
          <Users size={16} color="#2563EB" />
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 600 }}>TOTAL CLIENTS</div>
            <strong style={{ fontSize: 13 }}>{data?.totalClients ?? 0} Retailers</strong>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: 'rgba(16,185,129,0.08)' }}>
          <Fuel size={16} color="#10B981" />
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 600 }}>RETAIL PUMPS</div>
            <strong style={{ fontSize: 13 }}>{data?.retailPumpsConnected ?? 0} Stations</strong>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: 'rgba(245,158,11,0.08)' }}>
          <Crown size={16} color="#F59E0B" />
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 600 }}>PLAN TIERS</div>
            <strong style={{ fontSize: 13 }}>{data?.freePlanCount ?? 0} Free • {data?.goldPlanCount ?? 0} Gold • {data?.platinumPlanCount ?? 0} Plat</strong>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: 'rgba(139,92,246,0.08)' }}>
          <CreditCard size={16} color="#8B5CF6" />
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 600 }}>TOTAL CREDIT LIMIT</div>
            <strong style={{ fontSize: 13 }}>₹{Number(data?.totalCreditLimit || 0).toLocaleString('en-IN')}</strong>
          </div>
        </div>
      </div>

      {/* Table */}
      <Card
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building2 size={16} color="var(--primary-color)" />
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>
              Active Station Retailers &amp; Station Allowances
            </span>
          </div>
        }
        bordered={false}
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10 }}
      >
        <Table columns={columns} dataSource={clients} rowKey="id" pagination={false} size="middle" />
      </Card>

      {/* Modal */}
      <Modal
        title={<span style={{ fontWeight: 800 }}>Onboard New Station Retailer</span>}
        open={isOnboardModalOpen}
        onCancel={() => setIsOnboardModalOpen(false)}
        onOk={handleOnboardClient}
        confirmLoading={submitting}
        okText="Onboard Retailer"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
          <Input placeholder="Owner Name (e.g. Ramesh Sharma)" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Input placeholder="Business Name (e.g. Sharma Fuels Enterprise)" value={newTradeName} onChange={(e) => setNewTradeName(e.target.value)} />
          <Input placeholder="Email (used for login)" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          <Input placeholder="Phone Number" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
          <Input placeholder="Region / City" value={newCity} onChange={(e) => setNewCity(e.target.value)} />
          <Select value={newDepot} onChange={setNewDepot} options={[
            { value: 'BPCL Kondapalli Depot', label: 'BPCL Kondapalli Depot' },
            { value: 'IOCL Tadepalli Depot', label: 'IOCL Tadepalli Depot' },
            { value: 'HPCL Cherlapally Terminal', label: 'HPCL Cherlapally Terminal' },
          ]} />
          <Select value={newCreditLimit} onChange={setNewCreditLimit} options={[
            { value: 1000000, label: '₹10 Lakhs' },
            { value: 1500000, label: '₹15 Lakhs (Standard)' },
            { value: 2500000, label: '₹25 Lakhs' },
            { value: 5000000, label: '₹50 Lakhs' },
          ]} />
          <Input.Password placeholder="Initial Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <div style={{ background: 'rgba(37, 99, 235, 0.08)', borderRadius: 6, padding: '8px 10px', fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={14} color="#2563EB" />
            <span>New retailer automatically receives 3 Free Stations quota.</span>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default DistributorClientsPage;
