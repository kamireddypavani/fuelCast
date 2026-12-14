// src/pages/dealer/DealerAlertsPage.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { Card, Tag, Button, message, Spin } from 'antd';
import { AlertTriangle, CheckCircle2, MessageCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { retailerService } from '../../services/retailerService';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatRelativeTime } from '../../services/mappers';
import type { OperationalAlertResponse } from '../../types/api';

export const DealerAlertsPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<OperationalAlertResponse[]>([]);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await retailerService.getStationAlerts(false);
      setAlerts(list);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load station alerts'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadAlerts());
  }, [loadAlerts]);

  const handleResolve = async (alert: OperationalAlertResponse) => {
    try {
      await retailerService.resolveStationAlert(alert.id);
      setAlerts((prev) => prev.filter((a) => a.id !== alert.id));
      message.success('Alert acknowledged and marked resolved.');
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to resolve alert'));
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
      {/* Banner */}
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
              Station Alerts
            </h2>
            <Tag color="red">{alerts.length} Active</Tag>
          </div>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>
            Telemetry warnings, low-stock thresholds, and operational reminders.
          </p>
        </div>

        <Button
          icon={<MessageCircle size={15} color="#25D366" />}
          onClick={() => navigate('/dealer/orders')}
        >
          Go to Refill Deliveries
        </Button>
      </div>

      {/* Alert Cards List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {alerts.length === 0 ? (
          <Card style={{ background: 'var(--panel-bg)', textAlign: 'center', padding: 40, borderRadius: 12 }}>
            <CheckCircle2 size={40} color="#10B981" style={{ marginBottom: 10 }} />
            <h3>No Active Station Alerts</h3>
            <p style={{ color: 'var(--text-secondary)' }}>All tanks and telemetry channels are healthy.</p>
          </Card>
        ) : (
          alerts.map((item) => {
            const isCritical = item.severity === 'CRITICAL';
            const isWarning = item.severity === 'WARNING';
            const borderColor = isCritical ? 'rgba(239, 68, 68, 0.4)' : isWarning ? 'rgba(245, 158, 11, 0.4)' : 'var(--border-color)';
            const bgColor = isCritical ? 'rgba(239, 68, 68, 0.05)' : isWarning ? 'rgba(245, 158, 11, 0.05)' : 'var(--panel-bg)';

            return (
              <Card
                key={item.id}
                bordered={false}
                style={{
                  background: bgColor,
                  border: `1px solid ${borderColor}`,
                  borderRadius: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1 }}>
                    {isCritical ? (
                      <AlertTriangle size={24} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : isWarning ? (
                      <AlertTriangle size={24} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : (
                      <CheckCircle2 size={24} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                    )}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 15, fontWeight: 700 }}>
                          {item.title}
                        </h4>
                        <Tag color={isCritical ? 'error' : isWarning ? 'warning' : 'default'}>
                          {item.severity}
                        </Tag>
                      </div>
                      <p style={{ margin: '6px 0 8px 0', color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.5 }}>
                        {item.message}
                      </p>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {item.stationName ? `${item.stationName} • ` : ''}Logged at {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {isCritical && (
                      <Button
                        type="primary"
                        danger
                        onClick={() => navigate('/dealer/orders')}
                        icon={<ArrowRight size={14} />}
                      >
                        Order Refill
                      </Button>
                    )}
                    <Button onClick={() => handleResolve(item)}>
                      Acknowledge &amp; Resolve
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};

export default DealerAlertsPage;
