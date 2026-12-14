// src/pages/distributor/NetworkMapDashboard.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Card, Tag, Button, Switch, message, Radio, Spin } from 'antd';
import {
  Navigation,
  Fuel,
  Truck,
  CheckCircle2,
  Sparkles,
  Zap,
  Split,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Building2,
  Check,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../redux/hooks';
import { distributorService } from '../../services/distributorService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapStationToPumpStation, mapTankerToFrontend } from '../../services/mappers';
import type { RefillScheduleResponse } from '../../types/api';
import type { PumpStation, TankerTruck } from '../../types/fuelcast';

export const NetworkMapDashboard: React.FC = () => {
  const navigate = useNavigate();
  const isDark = useAppSelector((state) => state.theme.mode === 'dark');

  const [loading, setLoading] = useState(true);
  const [pumps, setPumps] = useState<PumpStation[]>([]);
  const [selectedPump, setSelectedPump] = useState<PumpStation | null>(null);
  const [tankers, setTankers] = useState<TankerTruck[]>([]);
  const [schedule, setSchedule] = useState<RefillScheduleResponse | null>(null);
  const [routeMode, setRouteMode] = useState<'consolidated' | 'separate'>('consolidated');
  const [showTraffic, setShowTraffic] = useState(true);
  const [mapTheme, setMapTheme] = useState<'street' | 'satellite'>('street');
  const [isDispatched, setIsDispatched] = useState(false);

  const loadMapData = useCallback(async () => {
    setLoading(true);
    try {
      const [stationList, fleetRes, schedRes] = await Promise.all([
        distributorService.getStations(),
        distributorService.getFleet(),
        distributorService.getSchedule(),
      ]);
      const mappedPumps = stationList.map(mapStationToPumpStation);
      setPumps(mappedPumps);
      setSelectedPump(mappedPumps[0] || null);
      setTankers((fleetRes.tankers || []).map(mapTankerToFrontend));
      setSchedule(schedRes);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load network map telemetry'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadMapData());
  }, [loadMapData]);

  const primaryTanker = tankers[0];
  const opp = schedule?.optimizationOpportunities?.[0];

  const handleDispatchTanker = async () => {
    if (opp && opp.orderIds?.length && opp.suggestedTankerId) {
      try {
        await distributorService.combineSchedule({
          orderIds: opp.orderIds,
          tankerId: opp.suggestedTankerId,
          scheduledDate: new Date().toISOString().slice(0, 10),
        });
        setIsDispatched(true);
        message.success(`Tanker ${opp.suggestedTankerRegistration} scheduled on Multi-Drop Route!`);
        return;
      } catch (err) {
        message.error(getApiErrorMessage(err, 'Failed to apply multi-drop dispatch'));
        return;
      }
    }
    setIsDispatched(true);
    message.success(`Tanker ${primaryTanker?.registration || 'Fleet'} dispatched on Multi-Drop Route.`);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const point1Pump = pumps[0];
  const otherPumps = pumps.slice(2);
  const pinPositions = [
    { x: 480, y: 240 },
    { x: 430, y: 330 },
    { x: 610, y: 170 },
    { x: 490, y: 440 },
    { x: 140, y: 410 },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 18, fontWeight: 700 }}>
            Geospatial Dispatch &amp; Route Optimization Map
          </h2>
          <Tag color="processing" style={{ borderRadius: 100, fontWeight: 700, padding: '1px 8px' }}>
            {pumps.length} Live Stations
          </Tag>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '3px 8px', fontSize: 11.5, color: 'var(--text-secondary)' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: showTraffic ? '#10B981' : '#94A3B8' }} />
            <span>Live Traffic:</span>
            <Switch size="small" checked={showTraffic} onChange={setShowTraffic} />
          </div>

          <Radio.Group value={mapTheme} onChange={(e) => setMapTheme(e.target.value)} size="small" buttonStyle="solid">
            <Radio.Button value="street">Street Map</Radio.Button>
            <Radio.Button value="satellite">Satellite</Radio.Button>
          </Radio.Group>

          <Button size="small" icon={<Navigation size={13} />} onClick={() => navigate('/distributor/orders')} style={{ borderRadius: 6, height: 28, fontSize: 12 }}>
            Refill Pipeline
          </Button>
        </div>
      </div>

      {/* Multi-Drop Route Switcher */}
      <div
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: 10,
          padding: '10px 14px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(37, 99, 235, 0.12)', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={18} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              {routeMode === 'consolidated'
                ? opp?.title || 'Smart Consolidated Multi-Drop Route (Recommended)'
                : 'Separate Dedicated Dispatches Comparison'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {opp?.description || 'Consolidates nearby critical stations onto one multi-compartment tanker run.'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Button type={routeMode === 'consolidated' ? 'primary' : 'default'} size="small" icon={<Zap size={12} />} onClick={() => setRouteMode('consolidated')}>
            Smart 1-Tanker Multi-Drop
          </Button>
          <Button type={routeMode === 'separate' ? 'primary' : 'default'} size="small" icon={<Split size={12} />} onClick={() => setRouteMode('separate')}>
            Separate Tankers
          </Button>
        </div>
      </div>

      {/* Main Map & Inspector Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(360px, 1.2fr)', gap: 14, alignItems: 'start' }}>
        <Card bordered={false} style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10, overflow: 'hidden' }} styles={{ body: { padding: 0 } }}>
          <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--hover-bg)', fontSize: 11.5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--text-primary)' }}>
              <Navigation size={13} color="var(--primary-color)" />
              <span>{point1Pump?.depot || 'Regional Depot'} Corridor</span>
            </div>
            <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text-secondary)' }}>
              <span>Depot Hub</span>
              <span>Critical (&lt;2.5d)</span>
              <span>Safe (&gt;4d)</span>
            </div>
          </div>

          <div
            style={{
              position: 'relative',
              height: 540,
              background: mapTheme === 'satellite' ? 'linear-gradient(145deg, #0f1f1d 0%, #081112 100%)' : isDark ? '#0b1329' : '#e8edf3',
              overflow: 'hidden',
              userSelect: 'none',
            }}
          >
            <svg width="100%" height="100%" viewBox="0 0 740 540" style={{ position: 'absolute', top: 0, left: 0 }}>
              <path d="M 50 260 Q 220 220, 360 270 T 520 370 T 700 480" fill="none" stroke={isDark ? '#1e3a5f' : '#bfdbfe'} strokeWidth="28" strokeLinecap="round" opacity={isDark ? 0.6 : 0.8} />
              <path d="M 160 110 Q 320 180, 480 240 T 490 440 T 520 540" fill="none" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="10" strokeLinecap="round" />
              <path d="M 160 110 Q 320 180, 480 240 T 490 440 T 520 540" fill="none" stroke={showTraffic ? '#10b981' : '#94a3b8'} strokeWidth="4" strokeDasharray="8 6" />
              {routeMode === 'consolidated' ? (
                <path d="M 160 110 Q 320 180, 480 240 L 430 330 Q 280 240, 160 110" fill="none" stroke="#2563EB" strokeWidth="4" strokeLinecap="round" />
              ) : (
                <g>
                  <path d="M 160 110 Q 320 180, 480 240 Q 320 190, 160 110" fill="none" stroke="#EF4444" strokeWidth="3" strokeDasharray="6 4" />
                  <path d="M 160 110 Q 240 220, 430 330 Q 260 210, 160 110" fill="none" stroke="#F59E0B" strokeWidth="3" strokeDasharray="6 4" />
                </g>
              )}
              <g transform={`translate(${isDispatched ? 450 : 320}, ${isDispatched ? 270 : 180})`} style={{ transition: 'transform 0.8s ease' }}>
                <circle r="14" fill="#2563EB" />
              </g>
            </svg>

            {/* Depot Pin */}
            <div style={{ position: 'absolute', top: 110, left: 160, transform: 'translate(-50%, -100%)', zIndex: 30 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#1D4ED8', color: '#FFFFFF', padding: '5px 10px', borderRadius: 20, border: '2px solid #FFFFFF' }}>
                <Building2 size={13} />
                <span style={{ fontSize: 11, fontWeight: 800 }}>Supply Depot Hub</span>
              </div>
            </div>

            {/* Station Pins */}
            {pumps.map((p, idx) => {
              const pos = pinPositions[idx % pinPositions.length];
              const isSelected = selectedPump?.id === p.id;
              const isCritical = p.minDaysLeft <= 2.5;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedPump(p)}
                  style={{
                    position: 'absolute',
                    top: pos.y,
                    left: pos.x,
                    transform: 'translate(-50%, -100%)',
                    zIndex: isSelected ? 35 : 25,
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: isSelected ? '#DC2626' : isDark ? '#1E293B' : '#FFFFFF',
                      color: isSelected ? '#FFFFFF' : 'var(--text-primary)',
                      padding: '4px 10px',
                      borderRadius: 20,
                      border: `2px solid ${isCritical ? '#EF4444' : '#10B981'}`,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700 }}>{p.name}</span>
                    <Tag color={isCritical ? 'error' : 'success'} style={{ margin: 0, padding: '0 4px', fontSize: 9.5, fontWeight: 700 }}>
                      {p.minDaysLeft.toFixed(1)}d
                    </Tag>
                  </div>
                </div>
              );
            })}

            {/* Tanker HUD */}
            {primaryTanker && (
              <div
                style={{
                  position: 'absolute',
                  top: 14,
                  left: 14,
                  background: isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: 11,
                  zIndex: 40,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div style={{ width: 30, height: 30, borderRadius: 6, background: '#2563EB', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Truck size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    Tanker {primaryTanker.registration} ({primaryTanker.capacityLiters.toLocaleString('en-IN')} L)
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 10 }}>
                    Driver: <strong>{primaryTanker.assignedDriver}</strong> • {primaryTanker.status}
                  </div>
                </div>
              </div>
            )}

            <div style={{ position: 'absolute', bottom: 16, right: 16, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 40 }}>
              <Button size="small" icon={<ZoomIn size={13} />} onClick={() => message.info('Map Zoomed In')} style={{ width: 30, height: 30, padding: 0 }} />
              <Button size="small" icon={<ZoomOut size={13} />} onClick={() => message.info('Map Zoomed Out')} style={{ width: 30, height: 30, padding: 0 }} />
              <Button size="small" icon={<Crosshair size={13} />} onClick={() => message.success('Re-centered on Active Route')} style={{ width: 30, height: 30, padding: 0 }} />
            </div>
          </div>
        </Card>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Zap size={16} color="#F59E0B" />
                <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>
                  Route Cost &amp; Fleet Efficiency Analysis
                </span>
              </div>
            }
            bordered={false}
            style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10 }}
          >
            {routeMode === 'consolidated' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 8, padding: '10px 12px', fontSize: 11.5 }}>
                  <div style={{ color: '#10B981', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={14} /> Smart Multi-Drop Optimization Active
                  </div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                    {opp ? `${opp.combinedVolumeLiters.toLocaleString('en-IN')} L consolidated on ${opp.suggestedTankerRegistration}` : 'Consolidate multi-station loads to eliminate deadhead mileage.'}
                  </div>
                </div>
                <Button
                  type="primary"
                  block
                  icon={isDispatched ? <Check size={16} /> : <Truck size={16} />}
                  disabled={isDispatched}
                  onClick={handleDispatchTanker}
                  style={{ fontWeight: 700 }}
                >
                  {isDispatched ? 'Multi-Drop Route Scheduled' : 'Apply Multi-Drop Route Dispatch'}
                </Button>
              </div>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Dispatching separate tankers increases round-trip highway mileage. Switch to Smart 1-Tanker Multi-Drop to consolidate.
              </div>
            )}
          </Card>

          {selectedPump && (
            <Card
              title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Fuel size={15} color="var(--primary-color)" />
                    <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
                      Station Inspector: {selectedPump.name}
                    </span>
                  </div>
                  <Tag color={selectedPump.minDaysLeft <= 2.5 ? 'error' : 'success'} style={{ margin: 0, fontWeight: 700 }}>
                    {selectedPump.minDaysLeft.toFixed(1)}d Stock Left
                  </Tag>
                </div>
              }
              bordered={false}
              style={{ background: 'var(--panel-bg)', border: '1px solid var(--border-color)', borderRadius: 10 }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Location:</span>
                  <strong>{selectedPump.area}, {selectedPump.city}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Retailer Contact:</span>
                  <span style={{ color: '#2563EB', fontWeight: 600 }}>{selectedPump.dealerPhone}</span>
                </div>
                {selectedPump.tanks[0] && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{selectedPump.tanks[0].name}:</span>
                    <strong>
                      {selectedPump.tanks[0].currentLiters.toLocaleString('en-IN')} L / {selectedPump.tanks[0].capacityLiters.toLocaleString('en-IN')} L
                    </strong>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <Button size="small" block onClick={() => navigate(`/distributor/orders?pump=${selectedPump.id}`)}>
                    Create Refill Order
                  </Button>
                  <Button size="small" block onClick={() => navigate(`/distributor/pumps/${selectedPump.id}`)}>
                    Full Telemetry
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {otherPumps.length > 0 && (
            <Card title={<span style={{ fontSize: 13, fontWeight: 700 }}>All Network Stations ({pumps.length})</span>} size="small" style={{ background: 'var(--panel-bg)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {pumps.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPump(p)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 8px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      background: selectedPump?.id === p.id ? 'rgba(37,99,235,0.1)' : 'var(--hover-bg)',
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 12 }}>{p.name}</span>
                    <Tag color={p.minDaysLeft <= 2.5 ? 'error' : 'success'} style={{ margin: 0 }}>{p.minDaysLeft.toFixed(1)}d</Tag>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default NetworkMapDashboard;
