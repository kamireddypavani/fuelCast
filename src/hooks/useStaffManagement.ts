// src/hooks/useStaffManagement.ts
import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { retailerService } from '../services/retailerService';
import { staffManagementService } from '../services/staffManagementService';
import { getApiErrorMessage } from '../services/apiClient';
import { showToast } from '../utils/toast';
import type { StationResponse } from '../types/api';
import type { StaffWorkspaceSnapshot } from '../types/staffManagement';

export function useStaffManagement() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [rosterDate, setRosterDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [workspace, setWorkspace] = useState<StaffWorkspaceSnapshot | null>(null);

  const loadAll = useCallback(
    async (stationOverride?: string, dateOverride?: string, showInitialSkeleton = false) => {
      if (showInitialSkeleton) setLoading(true);
      setError(null);
      try {
        const stationList = await retailerService.getStations();
        setStations(stationList);
        const targetStationId = stationOverride || selectedStationId || stationList[0]?.id;
        if (!targetStationId) {
          setWorkspace(null);
          return;
        }
        if (targetStationId !== selectedStationId) {
          setSelectedStationId(targetStationId);
        }
        const targetDate = dateOverride || rosterDate;
        const snapshot = await staffManagementService.loadWorkspace(targetStationId, targetDate);
        setWorkspace(snapshot);
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to load staff management workspace');
        setError(msg);
        showToast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [selectedStationId, rosterDate]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadAll(undefined, undefined, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeStation = useCallback(
    async (stationId: string) => {
      setSelectedStationId(stationId);
      await loadAll(stationId, rosterDate, false);
    },
    [loadAll, rosterDate]
  );

  const changeRosterDate = useCallback(
    async (nextDate: string) => {
      setRosterDate(nextDate);
      await loadAll(selectedStationId, nextDate, false);
    },
    [loadAll, selectedStationId]
  );

  return {
    loading,
    error,
    stations,
    selectedStationId,
    setSelectedStationId: changeStation,
    rosterDate,
    setRosterDate: changeRosterDate,
    workspace,
    reload: () => loadAll(selectedStationId, rosterDate, false),
  };
}
