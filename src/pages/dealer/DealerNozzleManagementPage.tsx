// src/pages/dealer/DealerNozzleManagementPage.tsx
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  Flex,
  Select,
  Skeleton,
  Space,
  Typography,
} from 'antd';
import { Plus } from 'lucide-react';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import { useNozzleManagement } from '../../hooks/useNozzleManagement';
import { nozzleManagementService } from '../../services/nozzleManagementService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { NozzleManagementToolbar } from '../../components/retailer/nozzles/NozzleManagementToolbar';
import { PumpCard } from '../../components/retailer/nozzles/PumpCard';
import { PumpFormDrawer } from '../../components/retailer/nozzles/PumpFormDrawer';
import { NozzleFormDrawer } from '../../components/retailer/nozzles/NozzleFormDrawer';
import { NozzleDetailsDrawer } from '../../components/retailer/nozzles/NozzleDetailsDrawer';
import type { BackendFuelType } from '../../types/api';
import type {
  ManagedNozzle,
  ManagedPump,
  NozzleFilterState,
  NozzleFormPayload,
  PumpFormPayload,
} from '../../types/nozzleManagement';

const { Title, Text } = Typography;

const INITIAL_FILTERS: NozzleFilterState = {
  search: '',
  fuelType: 'ALL',
  tankId: 'ALL',
  status: 'ALL',
};

export const DealerNozzleManagementPage: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const canCreate =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'DEALER' ||
    hasPermission(currentUser, 'STATION_PROFILE:CREATE');
  const canUpdate =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'DEALER' ||
    hasPermission(currentUser, 'STATION_PROFILE:UPDATE');

  const {
    loading,
    error,
    stations,
    selectedStationId,
    setSelectedStationId,
    workspace,
    reload,
  } = useNozzleManagement();

  const [filters, setFilters] = useState<NozzleFilterState>(INITIAL_FILTERS);

  const [pumpDrawerOpen, setPumpDrawerOpen] = useState(false);
  const [editingPump, setEditingPump] = useState<ManagedPump | null>(null);

  const [nozzleDrawerOpen, setNozzleDrawerOpen] = useState(false);
  const [editingNozzle, setEditingNozzle] = useState<ManagedNozzle | null>(null);
  const [preselectedPumpId, setPreselectedPumpId] = useState<string | undefined>();

  const [inspectingNozzleId, setInspectingNozzleId] = useState<string | null>(null);

  const availableFuelTypes = useMemo(() => {
    if (!workspace) return [] as BackendFuelType[];
    const set = new Set<BackendFuelType>();
    workspace.tanks.forEach((t) => set.add(t.fuelType));
    workspace.nozzles.forEach((n) => set.add(n.fuelType));
    return Array.from(set);
  }, [workspace]);

  const filteredPumps = useMemo(() => {
    if (!workspace) return [];
    return nozzleManagementService.filterPumps(workspace.pumps, filters);
  }, [workspace, filters]);

  const inspectingNozzle = useMemo(
    () => workspace?.nozzles.find((n) => n.id === inspectingNozzleId) || null,
    [workspace, inspectingNozzleId]
  );

  const handleSavePump = async (payload: PumpFormPayload, editing: ManagedPump | null) => {
    if (!workspace || !selectedStationId) return;
    if (editing) {
      await nozzleManagementService.updatePump(selectedStationId, editing, payload);
      showToast.success(`Pump "${payload.pumpName}" updated`);
    } else {
      await nozzleManagementService.createPump(
        selectedStationId,
        payload,
        workspace.pumps,
        workspace.nozzles
      );
      showToast.success(`Pump "${payload.pumpName}" saved`);
    }
    await reload();
  };

  const handleTogglePumpStatus = async (pump: ManagedPump) => {
    if (!selectedStationId) return;
    try {
      await nozzleManagementService.updatePump(selectedStationId, pump, {
        pumpName: pump.pumpName,
        pumpCode: pump.pumpCode,
        manufacturer: pump.manufacturer,
        modelNumber: pump.modelNumber,
        serialNumber: pump.serialNumber,
        installationDate: pump.installationDate,
        isActive: !pump.isActive,
      });
      showToast.success(`Pump ${pump.pumpName} ${!pump.isActive ? 'activated' : 'deactivated'}`);
      await reload();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update pump status'));
    }
  };

  const handleCreateNozzle = async (payload: NozzleFormPayload) => {
    if (!workspace || !selectedStationId) return;
    const pump = workspace.pumps.find((p) => p.id === payload.pumpId);
    if (!pump) {
      throw new Error('Selected pump not found');
    }
    await nozzleManagementService.createNozzle(
      selectedStationId,
      payload,
      pump,
      workspace.tanks,
      workspace.nozzles
    );
    showToast.success(`Nozzle ${payload.pointCode} added to ${pump.pumpName}`);
    await reload();
  };

  const handleUpdateNozzle = async (
    nozzle: ManagedNozzle,
    payload: Omit<NozzleFormPayload, 'initialTotalizerLiters' | 'initialImageUrl'>
  ) => {
    if (!workspace || !selectedStationId) return;
    const pump = workspace.pumps.find((p) => p.id === payload.pumpId);
    if (!pump) {
      throw new Error('Selected pump not found');
    }
    await nozzleManagementService.updateNozzle(
      selectedStationId,
      nozzle,
      payload,
      pump,
      workspace.tanks,
      workspace.nozzles
    );
    showToast.success(`Nozzle ${payload.pointCode} updated`);
    await reload();
  };

  const handleToggleNozzleStatus = async (nozzle: ManagedNozzle) => {
    if (!selectedStationId) return;
    try {
      await nozzleManagementService.toggleNozzleStatus(selectedStationId, nozzle, !nozzle.isActive);
      showToast.success(`Nozzle ${nozzle.pointCode} ${!nozzle.isActive ? 'activated' : 'deactivated'}`);
      await reload();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update nozzle status'));
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Card size="small"><Skeleton active paragraph={{ rows: 1 }} /></Card>
        <Card size="small"><Skeleton active paragraph={{ rows: 4 }} /></Card>
        <Card size="small"><Skeleton active paragraph={{ rows: 4 }} /></Card>
      </div>
    );
  }

  if (error && !workspace) {
    return (
      <Alert
        type="error"
        showIcon
        message="Failed to load Nozzle Management"
        description={error}
        action={<Button size="small" onClick={() => void reload()}>Retry</Button>}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Clean Page Header (No dashboard summary cards) */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={12}>
        <div>
          <Title level={4} style={{ margin: 0 }}>
            Nozzle Management
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Configure and manage fuel dispensing pumps and nozzles.
          </Text>
        </div>

        <Space wrap size={8}>
          {stations.length > 1 && (
            <Select
              style={{ minWidth: 220 }}
              value={selectedStationId}
              onChange={(val) => {
                setFilters(INITIAL_FILTERS);
                setInspectingNozzleId(null);
                void setSelectedStationId(val);
              }}
              options={stations.map((s) => ({
                value: s.id,
                label: `${s.name} (${s.stationCode})`,
              }))}
            />
          )}
          {canCreate && (
            <Button
              type="primary"
              icon={<Plus size={14} />}
              disabled={!workspace}
              onClick={() => {
                setEditingPump(null);
                setPumpDrawerOpen(true);
              }}
            >
              Add Pump
            </Button>
          )}
        </Space>
      </Flex>

      {/* Compact Filter Toolbar */}
      <NozzleManagementToolbar
        filters={filters}
        tanks={workspace?.tanks || []}
        availableFuelTypes={availableFuelTypes}
        onChange={setFilters}
        onReset={() => setFilters(INITIAL_FILTERS)}
      />

      {/* Pump-wise Grouped Nozzle Information */}
      {!workspace || filteredPumps.length === 0 ? (
        <Card>
          <Empty
            description={
              workspace && workspace.pumps.length > 0
                ? 'No pumps or nozzles match the selected filters'
                : 'No fuel dispensing pumps configured for this station yet'
            }
          >
            {canCreate && (!workspace || workspace.pumps.length === 0) && (
              <Button
                type="primary"
                icon={<Plus size={14} />}
                onClick={() => {
                  setEditingPump(null);
                  setPumpDrawerOpen(true);
                }}
              >
                Add Pump
              </Button>
            )}
          </Empty>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filteredPumps.map((pump, idx) => (
            <PumpCard
              key={pump.id}
              pump={pump}
              defaultCollapsed={filteredPumps.length > 6 && idx >= 6}
              canCreate={canCreate}
              canUpdate={canUpdate}
              onEditPump={(p) => {
                setEditingPump(p);
                setPumpDrawerOpen(true);
              }}
              onTogglePumpStatus={(p) => void handleTogglePumpStatus(p)}
              onAddNozzle={(p) => {
                setEditingNozzle(null);
                setPreselectedPumpId(p.id);
                setNozzleDrawerOpen(true);
              }}
              onViewNozzle={(n) => setInspectingNozzleId(n.id)}
              onEditNozzle={(n) => {
                setEditingNozzle(n);
                setPreselectedPumpId(n.pumpId);
                setNozzleDrawerOpen(true);
              }}
              onToggleNozzleStatus={(n) => void handleToggleNozzleStatus(n)}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Pump Drawer */}
      <PumpFormDrawer
        open={pumpDrawerOpen}
        editingPump={editingPump}
        tanks={workspace?.tanks || []}
        existingPumps={workspace?.pumps || []}
        existingNozzles={workspace?.nozzles || []}
        onClose={() => setPumpDrawerOpen(false)}
        onSubmit={handleSavePump}
      />

      {/* Add / Edit Nozzle Drawer */}
      <NozzleFormDrawer
        open={nozzleDrawerOpen}
        editingNozzle={editingNozzle}
        preselectedPumpId={preselectedPumpId}
        pumps={workspace?.pumps || []}
        tanks={workspace?.tanks || []}
        existingNozzles={workspace?.nozzles || []}
        onClose={() => setNozzleDrawerOpen(false)}
        onCreate={handleCreateNozzle}
        onUpdate={handleUpdateNozzle}
      />

      {/* 4-Tab Nozzle Details Drawer */}
      <NozzleDetailsDrawer
        nozzle={inspectingNozzle}
        readingRecords={
          inspectingNozzle && workspace
            ? workspace.readingsByNozzle[inspectingNozzle.id] || []
            : []
        }
        testingRecords={
          inspectingNozzle && workspace
            ? workspace.testingByNozzle[inspectingNozzle.id] || []
            : []
        }
        onClose={() => setInspectingNozzleId(null)}
      />
    </div>
  );
};
