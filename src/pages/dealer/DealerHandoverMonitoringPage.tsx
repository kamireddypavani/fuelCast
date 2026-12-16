// src/pages/dealer/DealerHandoverMonitoringPage.tsx
import React, { useMemo, useState } from 'react';
import { Alert, Button, Flex, Select, Skeleton, Space, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Shield } from 'lucide-react';
import { useAppSelector } from '../../redux/hooks';
import { canApproveCorrections } from '../../utils/permissions';
import { useHandoverMonitoring } from '../../hooks/useHandoverMonitoring';
import { handoverMonitoringService } from '../../services/handoverMonitoringService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { HandoverToolbar } from '../../components/retailer/handovers/HandoverToolbar';
import { HandoverTable } from '../../components/retailer/handovers/HandoverTable';
import { HandoverDetailsDrawer } from '../../components/retailer/handovers/HandoverDetailsDrawer';
import type { GroupedShiftHandover, HandoverFilterState } from '../../types/handoverMonitoring';

const { Title, Text } = Typography;

const INITIAL_FILTERS: HandoverFilterState = {
  date: null,
  shiftName: 'ALL',
  staffQuery: '',
  nozzleId: 'ALL',
  status: 'ALL',
  overnightOnly: false,
};

export const DealerHandoverMonitoringPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.auth.user);
  const canReview = canApproveCorrections(currentUser);

  const {
    loading,
    error,
    stations,
    selectedStationId,
    setSelectedStationId,
    handovers,
    nozzles,
    reload,
  } = useHandoverMonitoring();

  const [filters, setFilters] = useState<HandoverFilterState>(INITIAL_FILTERS);
  const [selectedHandoverId, setSelectedHandoverId] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  const shiftNames = useMemo(() => {
    const names = new Set<string>();
    handovers.forEach((h) => {
      if (h.outgoingShiftName) names.add(h.outgoingShiftName);
      if (h.incomingShiftName) names.add(h.incomingShiftName);
    });
    return Array.from(names);
  }, [handovers]);

  // Base-filtered records (excluding status pill so counts stay informative across tabs)
  const baseFiltered = useMemo(() => {
    return handovers.filter((h) => {
      if (filters.date && h.businessDate !== filters.date) {
        return false;
      }
      if (
        filters.shiftName !== 'ALL' &&
        h.outgoingShiftName !== filters.shiftName &&
        h.incomingShiftName !== filters.shiftName
      ) {
        return false;
      }
      if (filters.nozzleId !== 'ALL' && !h.nozzles.some((n) => n.dispensingPointId === filters.nozzleId)) {
        return false;
      }
      if (filters.overnightOnly && !h.overnightHandover) {
        return false;
      }
      if (filters.staffQuery.trim()) {
        const q = filters.staffQuery.trim().toLowerCase();
        const matchesStaff =
          h.outgoingStaffName.toLowerCase().includes(q) ||
          h.outgoingEmployeeCode.toLowerCase().includes(q) ||
          h.incomingStaffName.toLowerCase().includes(q) ||
          h.incomingEmployeeCode.toLowerCase().includes(q);
        if (!matchesStaff) return false;
      }
      return true;
    });
  }, [handovers, filters.date, filters.shiftName, filters.nozzleId, filters.overnightOnly, filters.staffQuery]);

  const counts = useMemo(
    () => ({
      all: baseFiltered.length,
      pending: baseFiltered.filter((h) => h.operationalStatus === 'Handover Pending').length,
      discrepancy: baseFiltered.filter((h) => h.operationalStatus === 'Discrepancy Reported').length,
      completed: baseFiltered.filter((h) => h.operationalStatus === 'Completed').length,
    }),
    [baseFiltered]
  );

  const visibleHandovers = useMemo(() => {
    if (filters.status === 'ALL') return baseFiltered;
    return baseFiltered.filter((h) => h.operationalStatus === filters.status);
  }, [baseFiltered, filters.status]);

  const inspectedHandover = useMemo(
    () => handovers.find((h) => h.id === selectedHandoverId) || null,
    [handovers, selectedHandoverId]
  );

  const handleResolve = async (handover: GroupedShiftHandover, notes: string) => {
    setResolving(true);
    try {
      await handoverMonitoringService.resolveDiscrepancy({
        handover,
        resolutionNotes: notes,
        resolvedByName: currentUser?.name || 'Station Retailer',
      });
      showToast.success('Shift handover discrepancy marked as resolved');
      setSelectedHandoverId(null);
      await reload();
    } catch (err) {
      showToast.error(
        getApiErrorMessage(
          err,
          'Could not resolve discrepancy. Ensure reading corrections are approved first.'
        )
      );
    } finally {
      setResolving(false);
    }
  };

  return (
    <Flex vertical gap={16}>
      {/* Compact Enterprise Header */}
      <Flex wrap justify="space-between" align="center" gap={12}>
        <div>
          <Title
            level={3}
            style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 20 }}
          >
            <ArrowLeftRight size={20} color="var(--primary-color)" />
            Shift Handovers
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Monitor shift transitions, verify nozzle meter continuity, and reconcile payment collections.
          </Text>
        </div>

        <Space wrap size={10}>
          <Select
            style={{ minWidth: 230 }}
            value={selectedStationId}
            onChange={(id) => {
              setSelectedStationId(id);
              setSelectedHandoverId(null);
            }}
            options={stations.map((s) => ({
              value: s.id,
              label: s.stationCode ? `${s.name} (${s.stationCode})` : s.name,
            }))}
            placeholder="Select station"
          />
          {canReview && (
            <Button
              type="primary"
              icon={<Shield size={15} />}
              onClick={() => navigate(currentUser?.role === 'STAFF' ? '/staff/approvals' : '/dealer/approvals')}
            >
              Reading Approvals
            </Button>
          )}
        </Space>
      </Flex>

      {error && <Alert type="error" showIcon message={error} />}

      {loading && handovers.length === 0 ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <>
          <HandoverToolbar
            filters={filters}
            shiftNames={shiftNames}
            nozzles={nozzles}
            counts={counts}
            onChange={setFilters}
            onReset={() => setFilters(INITIAL_FILTERS)}
          />

          <HandoverTable
            handovers={visibleHandovers}
            loading={loading}
            onInspect={(item) => setSelectedHandoverId(item.id)}
          />
        </>
      )}

      <HandoverDetailsDrawer
        handover={inspectedHandover}
        canReview={canReview}
        resolving={resolving}
        onClose={() => setSelectedHandoverId(null)}
        onResolve={handleResolve}
        onOpenApprovals={() =>
          navigate(currentUser?.role === 'STAFF' ? '/staff/approvals' : '/dealer/approvals')
        }
      />
    </Flex>
  );
};

export default DealerHandoverMonitoringPage;
