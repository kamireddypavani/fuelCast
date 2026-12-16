// src/hooks/useRetailerDashboard.ts
import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { retailerDashboardService, saveTankCutoffOverride } from '../services/retailerDashboardService';
import { getApiErrorMessage } from '../services/apiClient';
import type { StationResponse } from '../types/api';
import type { RetailerDashboardData } from '../types/retailerDashboard';

export function useRetailerDashboard() {
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());
  const [dashboardData, setDashboardData] = useState<RetailerDashboardData | null>(null);

  const loadDashboard = useCallback(
    async (showInitialSpinner = false) => {
      if (showInitialSpinner) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);

      try {
        const stationList = await retailerDashboardService.loadStationsList();
        setStations(stationList);

        const activeStation =
          stationList.find((s) => s.id === selectedStationId) || stationList[0];

        if (!activeStation) {
          setDashboardData(null);
          return;
        }

        if (!selectedStationId) {
          setSelectedStationId(activeStation.id);
        }

        const data = await retailerDashboardService.loadDashboardData(
          activeStation,
          selectedDate.format('YYYY-MM-DD')
        );
        setDashboardData(data);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load station operations dashboard'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedStationId, selectedDate]
  );

  useEffect(() => {
    const isInitial = dashboardData === null;
    void Promise.resolve().then(() => loadDashboard(isInitial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStationId, selectedDate]);

  const updateTankCutoff = useCallback(
    async (tankId: string, cutoffLiters: number) => {
      if (!selectedStationId) return;
      saveTankCutoffOverride(selectedStationId, tankId, cutoffLiters);
      await loadDashboard(false);
    },
    [selectedStationId, loadDashboard]
  );

  return {
    loading,
    refreshing,
    error,
    stations,
    selectedStationId,
    setSelectedStationId,
    selectedDate,
    setSelectedDate,
    dashboardData,
    reload: () => loadDashboard(false),
    updateTankCutoff,
  };
}
