// src/pages/distributor/OrderKanbanPage.tsx
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Button,
  Badge,
  Input,
  Select,
  Modal,
  Drawer,
  Steps,
  message,
  Tooltip,
  Spin,
  InputNumber,
} from 'antd';
import {
  Search,
  Plus,
  Clock,
  PackageCheck,
  Truck,
  CheckCheck,
  MapPin,
  Phone,
  MessageCircle,
  FileText,
  ChevronRight,
  Navigation,
  Sparkles,
  RefreshCw,
  Fuel,
  ArrowRight,
  AlertCircle,
  XCircle,
  Edit3,
  Check,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../redux/hooks';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import {
  mapFuelTypeToApi,
  mapRefillOrderToFrontend,
  mapStationToPumpStation,
  mapTankerToFrontend,
  mapUrgencyToApi,
} from '../../services/mappers';
import type { RefillOrder, OrderStage, FuelType, PumpStation, TankerTruck } from '../../types/fuelcast';

export const OrderKanbanPage: React.FC = () => {
  const navigate = useNavigate();
  const isDark = useAppSelector((state) => state.theme.mode === 'dark');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orders, setOrders] = useState<RefillOrder[]>([]);
  const [stations, setStations] = useState<PumpStation[]>([]);
  const [tankers, setTankers] = useState<TankerTruck[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [fuelFilter, setFuelFilter] = useState<string>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('all');

  const [selectedOrder, setSelectedOrder] = useState<RefillOrder | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);

  // Modify Order Modal
  const [isModifyModalOpen, setIsModifyModalOpen] = useState(false);
  const [orderToModify, setOrderToModify] = useState<RefillOrder | null>(null);
  const [modifiedVolume, setModifiedVolume] = useState<number>(6000);
  const [distributorComment, setDistributorComment] = useState<string>('');

  // Reject Order Modal
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [orderToReject, setOrderToReject] = useState<RefillOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('Credit limit exceeded');
  const [rejectionComment, setRejectionComment] = useState<string>('');

  // Allocate Tanker Modal
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [orderToAllocate, setOrderToAllocate] = useState<RefillOrder | null>(null);
  const [selectedTankerId, setSelectedTankerId] = useState<string>('');

  // Decant Modal
  const [isDecantModalOpen, setIsDecantModalOpen] = useState(false);
  const [orderToDecant, setOrderToDecant] = useState<RefillOrder | null>(null);
  const [decantVolume, setDecantVolume] = useState<number>(12000);
  const [decantChallan, setDecantChallan] = useState<string>('');

  // New Order Form state
  const [newPumpId, setNewPumpId] = useState('');
  const [newFuelType, setNewFuelType] = useState<FuelType>('Diesel');
  const [newQuantity, setNewQuantity] = useState<number>(12000);
  const [newUrgency, setNewUrgency] = useState<'Critical' | 'Warning' | 'Routine'>('Critical');

  const loadPipeline = useCallback(async () => {
    setLoading(true);
    try {
      const [pipeRes, stationList, fleetRes] = await Promise.all([
        distributorService.getPipeline(),
        distributorService.getStations(),
        distributorService.getFleet(),
      ]);

      const allOrders: RefillOrder[] = [];
      Object.values(pipeRes.ordersByStage || {}).forEach((arr) => {
        (arr || []).forEach((o) => allOrders.push(mapRefillOrderToFrontend(o)));
      });
      setOrders(allOrders);

      const mappedStations = stationList.map(mapStationToPumpStation);
      setStations(mappedStations);
      if (mappedStations.length > 0 && !newPumpId) {
        setNewPumpId(mappedStations[0].id);
      }

      const mappedTankers = (fleetRes.tankers || []).map(mapTankerToFrontend);
      setTankers(mappedTankers);
      if (mappedTankers.length > 0 && !selectedTankerId) {
        setSelectedTankerId(mappedTankers[0].id);
      }
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load refill pipeline'));
    } finally {
      setLoading(false);
    }
  }, [newPumpId, selectedTankerId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadPipeline());
  }, [loadPipeline]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesSearch =
        order.pumpName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.location.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFuel = fuelFilter === 'all' || order.fuelType === fuelFilter;
      const matchesUrgency = urgencyFilter === 'all' || order.urgency === urgencyFilter;
      return matchesSearch && matchesFuel && matchesUrgency;
    });
  }, [orders, searchQuery, fuelFilter, urgencyFilter]);

  const stages: {
    stage: OrderStage;
    title: string;
    icon: React.ReactNode;
    color: string;
    bgBadge: string;
  }[] = [
    { stage: 'waiting_for_dealer', title: 'Retailer Requests', icon: <Clock size={14} />, color: '#F59E0B', bgBadge: 'rgba(245, 158, 11, 0.12)' },
    { stage: 'to_accept', title: 'Depot Queued', icon: <PackageCheck size={14} />, color: '#3B82F6', bgBadge: 'rgba(59, 130, 246, 0.12)' },
    { stage: 'to_dispatch', title: 'Dispatched', icon: <Truck size={14} />, color: '#EAB308', bgBadge: 'rgba(234, 179, 8, 0.12)' },
    { stage: 'on_the_way', title: 'In Transit', icon: <Navigation size={14} />, color: '#38BDF8', bgBadge: 'rgba(56, 189, 248, 0.12)' },
    { stage: 'delivered', title: 'Delivered', icon: <CheckCheck size={14} />, color: '#10B981', bgBadge: 'rgba(16, 185, 129, 0.12)' },
  ];

  const handleDirectAccept = async (order: RefillOrder) => {
    try {
      await distributorService.acceptOrder(order.id, { approvedQuantityLiters: order.quantityLiters });
      message.success(`Order ${order.orderNumber} accepted & queued at depot`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to accept order'));
    }
  };

  const openModifyModal = (order: RefillOrder) => {
    setOrderToModify(order);
    setModifiedVolume(Math.round(order.quantityLiters / 2));
    setDistributorComment(`Allocating ${Math.round(order.quantityLiters / 2).toLocaleString()} L today due to depot compartment limits.`);
    setIsModifyModalOpen(true);
  };

  const submitModifiedAllocation = async () => {
    if (!orderToModify) return;
    setSubmitting(true);
    try {
      await distributorService.acceptOrder(orderToModify.id, {
        approvedQuantityLiters: modifiedVolume,
        notes: distributorComment,
      });
      setIsModifyModalOpen(false);
      message.success(`Order modified to ${modifiedVolume.toLocaleString('en-IN')} L.`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to modify allocation'));
    } finally {
      setSubmitting(false);
    }
  };

  const openRejectModal = (order: RefillOrder) => {
    setOrderToReject(order);
    setRejectionReason('Credit limit exceeded');
    setRejectionComment('Please clear outstanding invoice before new dispatch.');
    setIsRejectModalOpen(true);
  };

  const submitRejection = async () => {
    if (!orderToReject) return;
    setSubmitting(true);
    try {
      await distributorService.rejectOrder(orderToReject.id, `${rejectionReason}: ${rejectionComment}`);
      setIsRejectModalOpen(false);
      message.warning(`Refill order ${orderToReject.orderNumber} rejected.`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to reject order'));
    } finally {
      setSubmitting(false);
    }
  };

  const openAllocateModal = (order: RefillOrder) => {
    setOrderToAllocate(order);
    if (!selectedTankerId && tankers[0]) {
      setSelectedTankerId(tankers[0].id);
    }
    setIsAllocateModalOpen(true);
  };

  const submitAllocateTanker = async () => {
    if (!orderToAllocate || !selectedTankerId) {
      message.warning('Please select a tanker.');
      return;
    }
    setSubmitting(true);
    try {
      await distributorService.allocateTanker(orderToAllocate.id, selectedTankerId);
      setIsAllocateModalOpen(false);
      message.success(`Tanker allocated to ${orderToAllocate.orderNumber}`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to allocate tanker'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatchOrder = async (order: RefillOrder) => {
    try {
      await distributorService.dispatchOrder(order.id, {
        estimatedArrivalAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
      });
      message.success(`Tanker dispatched for ${order.orderNumber}`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to dispatch tanker'));
    }
  };

  const openDecantModal = (order: RefillOrder) => {
    setOrderToDecant(order);
    setDecantVolume(order.quantityLiters);
    setDecantChallan(`CHL-${order.orderNumber}`);
    setIsDecantModalOpen(true);
  };

  const submitDecant = async () => {
    if (!orderToDecant) return;
    setSubmitting(true);
    try {
      await distributorService.decantOrder(orderToDecant.id, {
        deliveredQuantityLiters: decantVolume,
        challanNumber: decantChallan,
      });
      setIsDecantModalOpen(false);
      message.success(`Order ${orderToDecant.orderNumber} decanted & reconciled!`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to confirm decanting'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateOrder = async () => {
    const targetPump = stations.find((p) => p.id === newPumpId) || stations[0];
    if (!targetPump) {
      message.error('No station selected');
      return;
    }
    setSubmitting(true);
    try {
      await distributorService.createOrder({
        stationId: targetPump.id,
        fuelType: mapFuelTypeToApi(newFuelType),
        requestedQuantityLiters: newQuantity,
        urgency: mapUrgencyToApi(newUrgency),
      });
      setIsNewOrderModalOpen(false);
      message.success(`Refill request placed for ${targetPump.name}`);
      await loadPipeline();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to create refill order'));
    } finally {
      setSubmitting(false);
    }
  };

  const totalVolume = orders.reduce((sum, o) => sum + o.quantityLiters, 0);

  if (loading && orders.length === 0) {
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
          Refill Logistics &amp; Dispatch Pipeline
        </h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ background: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(37, 99, 235, 0.06)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: 6, padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Fuel size={13} color={isDark ? '#38BDF8' : '#2563EB'} />
            <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Active Pipeline:</span>
            <strong style={{ fontSize: 12.5, color: isDark ? '#38BDF8' : '#2563EB' }}>
              {totalVolume.toLocaleString('en-IN')} L
            </strong>
          </div>

          <Button type="primary" size="small" icon={<Plus size={13} />} onClick={() => setIsNewOrderModalOpen(true)} style={{ borderRadius: 6, fontWeight: 600, height: 30, fontSize: 12 }}>
            New Order Request
          </Button>

          <Tooltip title="Refresh pipeline">
            <Button size="small" icon={<RefreshCw size={13} />} onClick={loadPipeline} style={{ borderRadius: 6, height: 30, width: 30, padding: 0 }} />
          </Tooltip>
        </div>
      </div>

      {/* Stage Stepper */}
      <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '8px 12px', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
        {stages.map((st, idx) => {
          const stageVolume = orders.filter((o) => o.stage === st.stage).reduce((sum, o) => sum + o.quantityLiters, 0);
          return (
            <div key={st.stage} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: st.bgBadge, border: `1px solid ${st.color}33`, position: 'relative' }}>
              <div style={{ width: 26, height: 26, borderRadius: '50%', background: st.color, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {st.icon}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{st.title}</div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                  {stageVolume > 0 ? `${(stageVolume / 1000).toFixed(0)}k Liters` : '0 Liters'}
                </div>
              </div>
              {idx < 4 && (
                <div style={{ position: 'absolute', right: -8, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}>
                  <ArrowRight size={10} opacity={0.4} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
          <Input placeholder="Search station, city, order ID..." prefix={<Search size={13} />} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} allowClear size="small" style={{ maxWidth: 280, borderRadius: 6, height: 30, fontSize: 12 }} />
          <Select value={fuelFilter} onChange={setFuelFilter} size="small" style={{ width: 125, height: 30 }} options={[
            { value: 'all', label: 'All Fuels' },
            { value: 'Diesel', label: 'Diesel' },
            { value: 'Petrol', label: 'Petrol' },
            { value: 'Speed Petrol', label: 'Speed Petrol' },
          ]} />
          <Select value={urgencyFilter} onChange={setUrgencyFilter} size="small" style={{ width: 125, height: 30 }} options={[
            { value: 'all', label: 'All Urgencies' },
            { value: 'Critical', label: 'Critical' },
            { value: 'Warning', label: 'Warning' },
            { value: 'Routine', label: 'Routine' },
          ]} />
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
          <strong>{filteredOrders.length}</strong> orders in pipeline
        </div>
      </div>

      {/* Kanban Columns */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, alignItems: 'start', width: '100%' }}>
        {stages.map((st) => {
          const colOrders = filteredOrders.filter((o) => o.stage === st.stage);
          return (
            <div key={st.stage} style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 2px', borderBottom: `2px solid ${st.color}` }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{st.title}</span>
                <Badge count={colOrders.length} size="small" style={{ backgroundColor: colOrders.length > 0 ? st.color : '#CBD5E1', boxShadow: 'none' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {colOrders.length === 0 ? (
                  <div style={{ border: '1px dashed var(--border-color)', borderRadius: 8, padding: '24px 8px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 11 }}>
                    No orders waiting
                  </div>
                ) : (
                  colOrders.map((order) => {
                    const isModified = order.originalRequestedLiters !== undefined;
                    const fuelColor = order.fuelType === 'Diesel' ? '#38BDF8' : order.fuelType === 'Petrol' ? '#10B981' : '#A855F7';
                    return (
                      <div
                        key={order.id}
                        style={{
                          background: isDark ? 'linear-gradient(145deg, rgba(17, 27, 49, 0.94) 0%, rgba(10, 16, 32, 0.98) 100%)' : '#FFFFFF',
                          border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
                          borderRadius: 8,
                          padding: '10px 11px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          cursor: 'pointer',
                        }}
                        onClick={() => {
                          setSelectedOrder(order);
                          setIsDetailDrawerOpen(true);
                        }}
                      >
                        <div style={{ fontSize: 10, fontWeight: 700, fontFamily: 'monospace', color: isDark ? '#94A3B8' : '#64748B' }}>
                          {order.orderNumber}
                        </div>
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: isDark ? '#FFFFFF' : '#0F172A' }}>{order.pumpName}</div>
                          <div style={{ fontSize: 10.5, color: isDark ? '#94A3B8' : '#64748B', display: 'flex', alignItems: 'center', gap: 3 }}>
                            <MapPin size={10} /> {order.location}
                          </div>
                        </div>

                        <div style={{ background: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F8FAFC', borderRadius: 6, padding: '5px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: fuelColor }}>{order.fuelType}</span>
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: isDark ? '#FFFFFF' : '#0F172A' }}>
                            {order.quantityLiters.toLocaleString('en-IN')} L
                          </span>
                        </div>

                        {isModified && (
                          <div style={{ background: 'rgba(245, 158, 11, 0.08)', borderRadius: 4, padding: '3px 6px', fontSize: 9.5, color: '#F59E0B' }}>
                            Requested: <strong>{order.originalRequestedLiters?.toLocaleString('en-IN')} L</strong>
                          </div>
                        )}

                        {order.truckNumber && (
                          <div style={{ fontSize: 10, color: '#38BDF8', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Truck size={11} /> <strong>{order.truckNumber}</strong>
                          </div>
                        )}

                        {order.deliveryVarianceLiters !== undefined && order.deliveryVarianceLiters !== 0 && (
                          <div style={{ color: '#EF4444', fontSize: 9.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}>
                            <AlertCircle size={10} /> Variance: {order.deliveryVarianceLiters} L
                          </div>
                        )}

                        <div style={{ marginTop: 2, paddingTop: 6, borderTop: '1px solid var(--border-color)', display: 'flex', gap: 5 }} onClick={(e) => e.stopPropagation()}>
                          {order.stage === 'waiting_for_dealer' && (
                            <>
                              <Button type="primary" size="small" style={{ flex: 1, fontWeight: 700, height: 25, fontSize: 10.5, background: '#10B981', borderColor: '#10B981' }} icon={<Check size={11} />} onClick={() => handleDirectAccept(order)}>
                                Accept
                              </Button>
                              <Button size="small" style={{ height: 25, fontSize: 10.5, padding: '0 6px' }} icon={<Edit3 size={11} />} onClick={() => openModifyModal(order)}>
                                Modify
                              </Button>
                              <Button size="small" danger style={{ height: 25, width: 25, padding: 0 }} icon={<XCircle size={12} />} onClick={() => openRejectModal(order)} />
                            </>
                          )}
                          {order.stage === 'to_accept' && (
                            <Button type="primary" size="small" block style={{ fontWeight: 700, height: 25, fontSize: 11 }} icon={<ChevronRight size={11} />} onClick={() => openAllocateModal(order)}>
                              Allocate Tanker
                            </Button>
                          )}
                          {order.stage === 'to_dispatch' && (
                            <Button type="primary" size="small" block icon={<Truck size={11} />} style={{ background: '#F59E0B', borderColor: '#F59E0B', fontWeight: 700, height: 25, fontSize: 11 }} onClick={() => handleDispatchOrder(order)}>
                              Dispatch Tanker
                            </Button>
                          )}
                          {order.stage === 'on_the_way' && (
                            <Button type="primary" size="small" block style={{ background: '#10B981', borderColor: '#10B981', fontWeight: 700, height: 25, fontSize: 11 }} icon={<CheckCheck size={11} />} onClick={() => openDecantModal(order)}>
                              Confirm Decanted
                            </Button>
                          )}
                          {order.stage === 'delivered' && (
                            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: 10.5, color: '#10B981', fontWeight: 700 }}>Decanted</span>
                              <Button type="link" size="small" style={{ fontSize: 10.5, padding: 0 }} icon={<FileText size={10} />} onClick={() => { setSelectedOrder(order); setIsDetailDrawerOpen(true); }}>
                                Challan
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modify Modal */}
      <Modal
        title={<span style={{ fontWeight: 800 }}>Modify Allocation &amp; Send Note</span>}
        open={isModifyModalOpen}
        onCancel={() => setIsModifyModalOpen(false)}
        onOk={submitModifiedAllocation}
        confirmLoading={submitting}
        okText="Approve with Note"
      >
        {orderToModify && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
            <div><strong>Station:</strong> {orderToModify.pumpName}</div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Approved Volume (Liters):</label>
              <InputNumber min={1000} max={50000} step={1000} value={modifiedVolume} onChange={(v) => setModifiedVolume(Number(v || 0))} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Comment for Retailer:</label>
              <Input.TextArea rows={3} value={distributorComment} onChange={(e) => setDistributorComment(e.target.value)} />
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        title={<span style={{ fontWeight: 800, color: '#EF4444' }}>Reject Refill Request</span>}
        open={isRejectModalOpen}
        onCancel={() => setIsRejectModalOpen(false)}
        onOk={submitRejection}
        confirmLoading={submitting}
        okText="Confirm Rejection"
        okButtonProps={{ danger: true }}
      >
        {orderToReject && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
            <div>Rejecting <strong>{orderToReject.orderNumber}</strong> ({orderToReject.pumpName})</div>
            <Select value={rejectionReason} onChange={setRejectionReason} options={[
              { value: 'Credit limit exceeded', label: 'Credit limit exceeded' },
              { value: 'Depot quota freeze', label: 'Depot quota allocation freeze' },
              { value: 'Insufficient tank ullage', label: 'Insufficient tank ullage' },
            ]} />
            <Input.TextArea rows={3} value={rejectionComment} onChange={(e) => setRejectionComment(e.target.value)} />
          </div>
        )}
      </Modal>

      {/* Allocate Tanker Modal */}
      <Modal
        title={<span style={{ fontWeight: 800 }}>Allocate Tanker to {orderToAllocate?.orderNumber}</span>}
        open={isAllocateModalOpen}
        onCancel={() => setIsAllocateModalOpen(false)}
        onOk={submitAllocateTanker}
        confirmLoading={submitting}
        okText="Allocate Tanker"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
          <div>Select tanker from fleet:</div>
          <Select
            style={{ width: '100%' }}
            value={selectedTankerId}
            onChange={setSelectedTankerId}
            options={tankers.map((t) => ({
              value: t.id,
              label: `${t.registration} (${t.capacityLiters.toLocaleString('en-IN')} L) • ${t.assignedDriver} [${t.status}]`,
            }))}
          />
        </div>
      </Modal>

      {/* Decant Modal */}
      <Modal
        title={<span style={{ fontWeight: 800 }}>Confirm Delivery Decant — {orderToDecant?.orderNumber}</span>}
        open={isDecantModalOpen}
        onCancel={() => setIsDecantModalOpen(false)}
        onOk={submitDecant}
        confirmLoading={submitting}
        okText="Confirm Decanted"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Delivered Volume (Liters):</label>
            <InputNumber min={1} max={50000} value={decantVolume} onChange={(v) => setDecantVolume(Number(v || 0))} style={{ width: '100%' }} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Challan Number:</label>
            <Input value={decantChallan} onChange={(e) => setDecantChallan(e.target.value)} />
          </div>
        </div>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        title={selectedOrder ? `${selectedOrder.orderNumber} • ${selectedOrder.pumpName}` : 'Order Details'}
        placement="right"
        width={440}
        onClose={() => setIsDetailDrawerOpen(false)}
        open={isDetailDrawerOpen}
      >
        {selectedOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Steps
              direction="vertical"
              size="small"
              current={
                selectedOrder.stage === 'waiting_for_dealer' ? 0
                  : selectedOrder.stage === 'to_accept' ? 1
                  : selectedOrder.stage === 'to_dispatch' ? 2
                  : selectedOrder.stage === 'on_the_way' ? 3 : 4
              }
              items={[
                { title: '1. Retailer Refill Request' },
                { title: '2. Depot Queued' },
                { title: '3. Tanker Allocated / Dispatched', description: selectedOrder.truckNumber },
                { title: '4. In Transit' },
                { title: '5. Delivered & Decanted' },
              ]}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <Button type="primary" block onClick={() => { navigate(`/distributor/pumps/${selectedOrder.pumpId}`); setIsDetailDrawerOpen(false); }}>
                View Station Telemetry
              </Button>
              <Button block icon={<Phone size={13} />} onClick={() => navigate('/distributor/dashboard/map')}>
                Locate on Map
              </Button>
            </div>
            <Button icon={<MessageCircle size={13} color="#25D366" />} onClick={() => message.info(`Order ${selectedOrder.orderNumber} status shared.`)}>
              Notify Retailer on WhatsApp
            </Button>
          </div>
        )}
      </Drawer>

      {/* Create Order Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color="var(--primary-color)" />
            <span style={{ fontWeight: 800 }}>Create New Refill Request</span>
          </div>
        }
        open={isNewOrderModalOpen}
        onCancel={() => setIsNewOrderModalOpen(false)}
        onOk={handleCreateOrder}
        confirmLoading={submitting}
        okText="Submit Order Request"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 10 }}>
          <Select
            style={{ width: '100%' }}
            value={newPumpId}
            onChange={setNewPumpId}
            options={stations.map((p) => ({
              value: p.id,
              label: `${p.name} (${p.city}) • Min ${p.minDaysLeft.toFixed(1)}d left`,
            }))}
          />
          <Select
            style={{ width: '100%' }}
            value={newFuelType}
            onChange={setNewFuelType}
            options={[
              { value: 'Diesel', label: 'Diesel (HSD)' },
              { value: 'Petrol', label: 'Petrol (MS)' },
              { value: 'Speed Petrol', label: 'Speed XP95' },
            ]}
          />
          <Select
            style={{ width: '100%' }}
            value={newQuantity}
            onChange={setNewQuantity}
            options={[
              { value: 4000, label: '4,000 L' },
              { value: 8000, label: '8,000 L' },
              { value: 12000, label: '12,000 L' },
              { value: 16000, label: '16,000 L' },
            ]}
          />
          <Select
            style={{ width: '100%' }}
            value={newUrgency}
            onChange={setNewUrgency}
            options={[
              { value: 'Critical', label: 'Critical' },
              { value: 'Warning', label: 'Warning' },
              { value: 'Routine', label: 'Routine' },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
};

export default OrderKanbanPage;
