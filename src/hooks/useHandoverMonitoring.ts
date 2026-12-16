// src/hooks/useHandoverMonitoring.ts
import { useCallback, useEffect, useState } from 'react';
import { useAccessibleStations } from './useAccessibleStations';
import { handoverMonitoringService } from '../services/handoverMonitoringService';
import { getApiErrorMessage } from '../services/apiClient';
import type { ShiftConfigResponse } from '../types/api';
import type { ManagedNozzle, ManagedPump } from '../types/nozzleManagement';
import type { GroupedShiftHandover } from '../types/handoverMonitoring';

export function useHandoverMonitoring() {
  const {
    loading: stationsLoading,
    stations,
    selectedStationId,
    setSelectedStationId,
  } = useAccessibleStations();

  const selectedStation = stations.find((s) => s.id === selectedStationId);
  const selectedStationName = selectedStation?.name || 'Station';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handovers, setHandovers] = useState<GroupedShiftHandover[]>([]);
  const [pumps, setPumps] = useState<ManagedPump[]>([]);
  const [nozzles, setNozzles] = useState<ManagedNozzle[]>([]);
  const [shifts, setShifts] = useState<ShiftConfigResponse[]>([]);

  const reload = useCallback(async () => {
    if (!selectedStationId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await handoverMonitoringService.loadStationHandovers(
        selectedStationId,
        selectedStationName
      );
      setHandovers(result.handovers);
      setPumps(result.pumps);
      setNozzles(result.nozzles);
      setShifts(result.shifts);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load shift handovers'));
    } finally {
      setLoading(false);
    }
  }, [selectedStationId, selectedStationName]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => reload());
    }
  }, [selectedStationId, reload]);

  return {
    loading: stationsLoading || loading,
    error,
    stations,
    selectedStationId,
    setSelectedStationId,
    selectedStation,
    handovers,
    pumps,
    nozzles,
    shifts,
    reload,
  };
}
