// src/hooks/useNozzleManagement.ts
import { useCallback, useEffect, useState } from 'react';
import { retailerService } from '../services/retailerService';
import { nozzleManagementService, type StationNozzleWorkspace } from '../services/nozzleManagementService';
import { getApiErrorMessage } from '../services/apiClient';
import { showToast } from '../utils/toast';
import type { StationResponse } from '../types/api';

export function useNozzleManagement() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [workspace, setWorkspace] = useState<StationNozzleWorkspace | null>(null);

  const loadStationsAndWorkspace = useCallback(async (stationOverride?: string, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const stationList = await retailerService.getStations();
      setStations(stationList);
      const targetId = stationOverride || selectedStationId || stationList[0]?.id;
      if (!targetId) {
        setWorkspace(null);
        return;
      }
      if (targetId !== selectedStationId) {
        setSelectedStationId(targetId);
      }
      const ws = await nozzleManagementService.loadStationWorkspace(targetId);
      setWorkspace(ws);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load pump and nozzle configuration');
      setError(msg);
      showToast.error(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedStationId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStationsAndWorkspace(undefined, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectStation = useCallback(
    async (stationId: string) => {
      setSelectedStationId(stationId);
      await loadStationsAndWorkspace(stationId, false);
    },
    [loadStationsAndWorkspace]
  );

  return {
    loading,
    refreshing,
    error,
    stations,
    selectedStationId,
    setSelectedStationId: handleSelectStation,
    workspace,
    reload: () => loadStationsAndWorkspace(selectedStationId, false),
  };
}
