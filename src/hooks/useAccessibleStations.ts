// src/hooks/useAccessibleStations.ts
import { useCallback, useEffect, useState } from 'react';
import { useAppSelector } from '../redux/hooks';
import { retailerService } from '../services/retailerService';
import { staffService } from '../services/staffService';
import { getApiErrorMessage } from '../services/apiClient';
import { showToast } from '../utils/toast';
import type { StationResponse } from '../types/api';

export interface StationOption {
  id: string;
  name: string;
  stationCode?: string;
  fullStation?: StationResponse;
}

export function useAccessibleStations() {
  const userRole = useAppSelector((state) => state.auth.user?.role);
  const [loading, setLoading] = useState(true);
  const [stations, setStations] = useState<StationOption[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      if (userRole === 'STAFF') {
        const profile = await staffService.getMyProfile();
        const opts: StationOption[] = [{ id: profile.stationId, name: profile.stationName }];
        setStations(opts);
        setSelectedStationId((prev) => prev || profile.stationId);
      } else {
        const list = await retailerService.getStations();
        const opts: StationOption[] = list.map((s) => ({
          id: s.id,
          name: s.name,
          stationCode: s.stationCode,
          fullStation: s,
        }));
        setStations(opts);
        setSelectedStationId((prev) => prev || list[0]?.id);
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load accessible stations'));
    } finally {
      setLoading(false);
    }
  }, [userRole]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  return {
    loading,
    stations,
    selectedStationId,
    setSelectedStationId,
    reloadStations: loadStations,
  };
}

