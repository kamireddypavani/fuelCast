// src/pages/dealer/DealerDailySalesPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  InputNumber,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Fuel,
  IndianRupee,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { retailerService } from '../../services/retailerService';
import { shiftOperationsService } from '../../services/shiftOperationsService';
import { getApiErrorMessage } from '../../services/apiClient';
import { mapFuelTypeLabel } from '../../services/mappers';
import { showToast } from '../../utils/toast';
import { useAppSelector } from '../../redux/hooks';
import { canApproveCorrections } from '../../utils/permissions';
import {
  calculateFuelSold,
  formatCurrencyInr,
  getOperationalStatusTagColor,
  getTankStockStatus,
  mapShiftOperationalStatus,
} from '../../utils/shiftCalculations';
import type {
  BackendFuelType,
  DailySalesSummaryResponse,
  DispensingPointResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  ShiftHandoverResponse,
  StaffProfileResponse,
  StationResponse,
} from '../../types/api';
import type { FuelPriceConfig, ShiftPaymentCollection, TankConfigExtension } from '../../types/shift';

const { Title, Text } = Typography;

export const DealerDailySalesPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.auth.user);
  const canFinalize = canApproveCorrections(currentUser);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [stations, setStations] = useState<StationResponse[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string | undefined>();
  const [businessDate, setBusinessDate] = useState<dayjs.Dayjs>(dayjs());

  // Filters: date, shift, fuel type, nozzle, staff
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');
  const [fuelFilter, setFuelFilter] = useState<BackendFuelType | 'ALL'>('ALL');
  const [nozzleFilter, setNozzleFilter] = useState<string>('ALL');
  const [staffFilter, setStaffFilter] = useState<string>('ALL');

  const [dailySales, setDailySales] = useState<DailySalesSummaryResponse | null>(null);
  const [history, setHistory] = useState<DailySalesSummaryResponse[]>([]);
  const [readings, setReadings] = useState<MeterReadingResponse[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignmentResponse[]>([]);
  const [shiftConfigs, setShiftConfigs] = useState<ShiftConfigResponse[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandoverResponse[]>([]);
  const [nozzles, setNozzles] = useState<DispensingPointResponse[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileResponse[]>([]);
  const [payments, setPayments] = useState<ShiftPaymentCollection[]>([]);
  const [fuelPrices, setFuelPrices] = useState<FuelPriceConfig[]>([]);
  const [tankConfigs, setTankConfigs] = useState<TankConfigExtension[]>([]);

  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceForm] = Form.useForm();

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const list = await retailerService.getStations();
      setStations(list);
      setSelectedStationId((prev) => prev || list[0]?.id);
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to load stations'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDailyData = useCallback(async () => {
    if (!selectedStationId) return;
    setRefreshing(true);
    try {
      const dateStr = businessDate.format('YYYY-MM-DD');
      const [
        sales,
        hist,
        readList,
        assignList,
        cfgList,
        handoverList,
        nozzleList,
        stfList,
        updatedStations,
        apiPrices,
        apiPayments,
      ] = await Promise.all([
        retailerService.getDailySales(selectedStationId, dateStr),
        retailerService.getDailySalesHistory(selectedStationId),
        retailerService.getStationReadings(selectedStationId),
        retailerService.getShiftAssignments(selectedStationId, dateStr),
        retailerService.getShiftConfigs(selectedStationId),
        retailerService.getStationHandovers(selectedStationId, { date: dateStr }),
        retailerService.getDispensingPoints(selectedStationId),
        retailerService.getStaffList({ stationId: selectedStationId }),
        retailerService.getStations(),
        retailerService.getFuelPrices(selectedStationId).catch(() => null),
        retailerService.getShiftPayments(selectedStationId, dateStr).catch(() => null),
      ]);

      setDailySales(sales);
      setHistory(hist);
      setReadings(readList);
      setAssignments(assignList.filter((a) => a.status !== 'CANCELLED'));
      setShiftConfigs(shiftOperationsService.mergeShiftConfigs(cfgList));
      setHandovers(handoverList);
      setNozzles(nozzleList);
      setStaffList(stfList);
      setStations(updatedStations);
      const localPrices = shiftOperationsService.getFuelPrices(selectedStationId);
      const resolvedPrices =
        apiPrices && apiPrices.length > 0
          ? apiPrices.map((p) => ({
              fuelType: p.fuelType,
              label: p.label || mapFuelTypeLabel(p.fuelType),
              pricePerLiter: p.pricePerLiter,
              updatedAt: p.updatedAt,
            }))
          : localPrices;
      setFuelPrices(resolvedPrices);

      const localPayments = shiftOperationsService.getPaymentCollections(selectedStationId, dateStr);
      if (apiPayments && apiPayments.length > 0) {
        const assignMap = new Map(assignList.map((a) => [a.id, a]));
        const nozzleMap = new Map(nozzleList.map((n) => [n.id, n]));
        const priceLookup = new Map(resolvedPrices.map((pr) => [pr.fuelType, pr.pricePerLiter]));
        setPayments(
          apiPayments.map((p) => {
            const assign = assignMap.get(p.shiftAssignmentId);
            const shiftReadings = readList.filter(
              (r): r is MeterReadingResponse & { dispensingPointId: string } =>
                r.shiftAssignmentId === p.shiftAssignmentId && Boolean(r.dispensingPointId)
            );
            return {
              id: p.id,
              shiftAssignmentId: p.shiftAssignmentId,
              stationId: p.stationId,
              businessDate: p.businessDate,
              shiftName: assign?.shiftName || 'Shift',
              staffProfileId: p.staffProfileId,
              staffName: p.staffName || assign?.staffName || 'Staff',
              cashAmount: p.cashAmount,
              upiAmount: p.upiAmount,
              cardAmount: p.cardAmount,
              totalCollected: p.totalCollected,
              expectedSalesAmount: p.expectedSalesAmount,
              paymentDifference: p.paymentDifference,
              remarks: p.remarks,
              nozzleBreakdown: shiftReadings.map((r) => {
                const nz = nozzleMap.get(r.dispensingPointId);
                const open = Number(r.openingTotalizerLiters || 0);
                const close = Number(r.closingTotalizerLiters ?? open);
                const sold = Number(r.consumedLiters ?? Math.max(0, close - open));
                const rate = priceLookup.get(r.fuelType) ?? 0;
                return {
                  dispensingPointId: r.dispensingPointId,
                  pointCode: nz?.pointCode || 'NZ',
                  pointName: nz?.name || r.dispensingPointName || 'Nozzle',
                  fuelType: r.fuelType,
                  openingLiters: open,
                  closingLiters: close,
                  fuelSoldLiters: sold,
                  ratePerLiter: rate,
                  expectedAmount: Math.round(sold * rate * 100) / 100,
                };
              }),
              submittedAt: p.submittedAt,
              persistedToBackend: true,
            };
          })
        );
      } else {
        setPayments(localPayments);
      }
      const st = updatedStations.find((s) => s.id === selectedStationId) || updatedStations[0];
      setTankConfigs(shiftOperationsService.getStationTankConfigs(selectedStationId, st?.tanks || []));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to fetch daily sales summary'));
    } finally {
      setRefreshing(false);
    }
  }, [selectedStationId, businessDate]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStations());
  }, [loadStations]);

  useEffect(() => {
    if (selectedStationId) {
      void Promise.resolve().then(() => loadDailyData());
    }
  }, [selectedStationId, loadDailyData]);

  const fuelPriceMap = useMemo(() => {
    const map: Record<BackendFuelType, number> = {
      PETROL: 104.2,
      POWER_PETROL: 111.5,
      DIESEL: 92.4,
      DEF: 58.0,
    };
    fuelPrices.forEach((p) => {
      map[p.fuelType] = p.pricePerLiter;
    });
    return map;
  }, [fuelPrices]);

  const assignmentById = useMemo(() => {
    const map = new Map<string, ShiftAssignmentResponse>();
    assignments.forEach((a) => map.set(a.id, a));
    return map;
  }, [assignments]);

  const dateReadings = useMemo(() => {
    const dateStr = businessDate.format('YYYY-MM-DD');
    const assignmentIds = new Set(assignments.map((a) => a.id));
    return readings.filter((r) => {
      if (r.shiftAssignmentId && assignmentIds.has(r.shiftAssignmentId)) return true;
      const capDate = r.openingCapturedAt ? dayjs(r.openingCapturedAt).format('YYYY-MM-DD') : '';
      return capDate === dateStr;
    });
  }, [readings, assignments, businessDate]);

  const filteredReadings = useMemo(() => {
    return dateReadings.filter((r) => {
      const assign = r.shiftAssignmentId ? assignmentById.get(r.shiftAssignmentId) : undefined;
      if (shiftFilter !== 'ALL' && assign?.shiftConfigId !== shiftFilter) return false;
      if (fuelFilter !== 'ALL' && r.fuelType !== fuelFilter) return false;
      if (nozzleFilter !== 'ALL' && r.dispensingPointId !== nozzleFilter) return false;
      if (staffFilter !== 'ALL' && assign?.staffProfileId !== staffFilter) return false;
      return true;
    });
  }, [dateReadings, assignmentById, shiftFilter, fuelFilter, nozzleFilter, staffFilter]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const assign = assignmentById.get(p.shiftAssignmentId);
      if (shiftFilter !== 'ALL' && assign?.shiftConfigId !== shiftFilter) return false;
      if (staffFilter !== 'ALL' && p.staffProfileId !== staffFilter && assign?.staffProfileId !== staffFilter) {
        return false;
      }
      if (fuelFilter !== 'ALL') {
        const hasFuel = p.nozzleBreakdown.some((n) => n.fuelType === fuelFilter);
        if (!hasFuel) return false;
      }
      if (nozzleFilter !== 'ALL') {
        const hasNozzle = p.nozzleBreakdown.some((n) => n.dispensingPointId === nozzleFilter);
        if (!hasNozzle) return false;
      }
      return true;
    });
  }, [payments, assignmentById, shiftFilter, staffFilter, fuelFilter, nozzleFilter]);

  const hasFiltersActive =
    shiftFilter !== 'ALL' || fuelFilter !== 'ALL' || nozzleFilter !== 'ALL' || staffFilter !== 'ALL';

  // Consolidated sales metrics (filtered)
  const salesTotals = useMemo(() => {
    let petrolLiters = 0;
    let petrolAmount = 0;
    let dieselLiters = 0;
    let dieselAmount = 0;
    let otherLiters = 0;
    let otherAmount = 0;

    filteredReadings.forEach((r) => {
      const sold =
        r.consumedLiters != null
          ? Number(r.consumedLiters)
          : r.openingTotalizerLiters != null && r.closingTotalizerLiters != null
            ? Math.max(0, calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters))
            : 0;
      const amt = Math.round(sold * (fuelPriceMap[r.fuelType] ?? 0) * 100) / 100;

      if (r.fuelType === 'PETROL') {
        petrolLiters += sold;
        petrolAmount += amt;
      } else if (r.fuelType === 'DIESEL') {
        dieselLiters += sold;
        dieselAmount += amt;
      } else {
        otherLiters += sold;
        otherAmount += amt;
      }
    });

    const computedLiters = Math.round((petrolLiters + dieselLiters + otherLiters) * 100) / 100;
    const totalLiters =
      !hasFiltersActive && computedLiters === 0 && dailySales?.totalSalesLiters
        ? Number(dailySales.totalSalesLiters)
        : computedLiters;
    const totalAmount = Math.round((petrolAmount + dieselAmount + otherAmount) * 100) / 100;

    const cashTotal = filteredPayments.reduce((s, p) => s + p.cashAmount, 0);
    const upiTotal = filteredPayments.reduce((s, p) => s + p.upiAmount, 0);
    const cardTotal = filteredPayments.reduce((s, p) => s + p.cardAmount, 0);
    const totalCollected = cashTotal + upiTotal + cardTotal;
    const totalPaymentDiscrepancy = filteredPayments.reduce((s, p) => s + p.paymentDifference, 0);

    return {
      totalLiters,
      totalAmount,
      petrolLiters,
      petrolAmount,
      dieselLiters,
      dieselAmount,
      otherLiters,
      otherAmount,
      cashTotal,
      upiTotal,
      cardTotal,
      totalCollected,
      totalPaymentDiscrepancy,
    };
  }, [filteredReadings, filteredPayments, fuelPriceMap, hasFiltersActive, dailySales]);

  // Ongoing vs Completed shifts
  const ongoingShiftsCount = useMemo(
    () => assignments.filter((a) => a.status === 'SCHEDULED' || a.status === 'ACTIVE').length,
    [assignments]
  );

  const shiftWiseRows = useMemo(() => {
    return shiftConfigs
      .filter((c) => shiftFilter === 'ALL' || c.id === shiftFilter)
      .map((cfg) => {
        const cfgAssignments = assignments.filter((a) => a.shiftConfigId === cfg.id);
        const cfgAssignmentIds = new Set(cfgAssignments.map((a) => a.id));
        const cfgReadings = filteredReadings.filter((r) => r.shiftAssignmentId && cfgAssignmentIds.has(r.shiftAssignmentId));
        const litersSold = cfgReadings.reduce((sum, r) => {
          const sold =
            r.consumedLiters != null
              ? Number(r.consumedLiters)
              : r.openingTotalizerLiters != null && r.closingTotalizerLiters != null
                ? Math.max(0, calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters))
                : 0;
          return sum + sold;
        }, 0);
        const salesAmount = cfgReadings.reduce((sum, r) => {
          const sold =
            r.consumedLiters != null
              ? Number(r.consumedLiters)
              : r.openingTotalizerLiters != null && r.closingTotalizerLiters != null
                ? Math.max(0, calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters))
                : 0;
          return sum + sold * (fuelPriceMap[r.fuelType] ?? 0);
        }, 0);

        const anyInProgress = cfgAssignments.some((a) => a.status === 'ACTIVE' || a.status === 'SCHEDULED');
        const allCompleted = cfgAssignments.length > 0 && cfgAssignments.every((a) => a.status === 'COMPLETED');
        const statusLabel =
          cfgAssignments.length === 0 ? 'Unassigned' : anyInProgress ? 'Ongoing / Incomplete' : allCompleted ? 'Completed' : 'In Progress';

        return {
          shiftConfigId: cfg.id,
          shiftName: cfg.name,
          litersSold: Math.round(litersSold * 100) / 100,
          salesAmount: Math.round(salesAmount * 100) / 100,
          isOngoing: anyInProgress || cfgAssignments.length === 0,
          statusLabel,
        };
      });
  }, [shiftConfigs, shiftFilter, assignments, filteredReadings, fuelPriceMap]);

  const nozzleWiseRows = useMemo(() => {
    return nozzles
      .filter((n) => (nozzleFilter === 'ALL' || n.id === nozzleFilter) && (fuelFilter === 'ALL' || n.fuelType === fuelFilter))
      .map((n) => {
        const nReadings = filteredReadings.filter((r) => r.dispensingPointId === n.id);
        const litersSold = nReadings.reduce((sum, r) => {
          const sold =
            r.consumedLiters != null
              ? Number(r.consumedLiters)
              : r.openingTotalizerLiters != null && r.closingTotalizerLiters != null
                ? Math.max(0, calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters))
                : 0;
          return sum + sold;
        }, 0);
        const salesAmount = Math.round(litersSold * (fuelPriceMap[n.fuelType] ?? 0) * 100) / 100;
        return {
          dispensingPointId: n.id,
          pointCode: n.pointCode,
          pointName: n.name,
          fuelType: n.fuelType,
          litersSold: Math.round(litersSold * 100) / 100,
          salesAmount,
        };
      })
      .filter((row) => row.litersSold > 0 || nozzleFilter !== 'ALL');
  }, [nozzles, nozzleFilter, fuelFilter, filteredReadings, fuelPriceMap]);

  const staffWiseRows = useMemo(() => {
    return staffList
      .filter((s) => staffFilter === 'ALL' || s.id === staffFilter)
      .map((s) => {
        const staffAssignments = assignments.filter((a) => a.staffProfileId === s.id);
        const ids = new Set(staffAssignments.map((a) => a.id));
        const stReadings = filteredReadings.filter((r) => r.shiftAssignmentId && ids.has(r.shiftAssignmentId));
        const litersSold = stReadings.reduce((sum, r) => {
          const sold =
            r.consumedLiters != null
              ? Number(r.consumedLiters)
              : r.openingTotalizerLiters != null && r.closingTotalizerLiters != null
                ? Math.max(0, calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters))
                : 0;
          return sum + sold;
        }, 0);
        const expectedAmount = stReadings.reduce((sum, r) => {
          const sold =
            r.consumedLiters != null
              ? Number(r.consumedLiters)
              : r.openingTotalizerLiters != null && r.closingTotalizerLiters != null
                ? Math.max(0, calculateFuelSold(r.openingTotalizerLiters, r.closingTotalizerLiters))
                : 0;
          return sum + sold * (fuelPriceMap[r.fuelType] ?? 0);
        }, 0);
        const stPayments = filteredPayments.filter((p) => ids.has(p.shiftAssignmentId));
        const collectedAmount = stPayments.reduce((sum, p) => sum + p.totalCollected, 0);

        return {
          staffId: s.id,
          staffName: s.fullName,
          employeeCode: s.employeeCode,
          shiftsCount: staffAssignments.length,
          litersSold: Math.round(litersSold * 100) / 100,
          expectedAmount: Math.round(expectedAmount * 100) / 100,
          collectedAmount: Math.round(collectedAmount * 100) / 100,
        };
      })
      .filter((row) => row.shiftsCount > 0 || row.litersSold > 0 || staffFilter !== 'ALL');
  }, [staffList, staffFilter, assignments, filteredReadings, filteredPayments, fuelPriceMap]);

  const handleRecalculate = async () => {
    if (!selectedStationId) return;
    setActionLoading(true);
    try {
      const updated = await retailerService.recalculateDailySales(selectedStationId, businessDate.format('YYYY-MM-DD'));
      setDailySales(updated);
      showToast.success('Daily sales recalculated from meter readings');
      await loadDailyData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to recalculate daily sales'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleFinalize = async () => {
    if (!selectedStationId) return;
    setActionLoading(true);
    try {
      const updated = await retailerService.finalizeDailySales(selectedStationId, businessDate.format('YYYY-MM-DD'));
      setDailySales(updated);
      showToast.success('Daily sales finalized!');
      await loadDailyData();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Cannot finalize daily sales'));
    } finally {
      setActionLoading(false);
    }
  };

  const openPriceModal = () => {
    const init: Record<string, number> = {};
    fuelPrices.forEach((p) => {
      init[p.fuelType] = p.pricePerLiter;
    });
    priceForm.setFieldsValue(init);
    setPriceModalOpen(true);
  };

  const handleSavePrices = async (values: Record<BackendFuelType, number>) => {
    if (!selectedStationId) return;
    const updated = fuelPrices.map((p) => ({
      ...p,
      pricePerLiter: Number(values[p.fuelType] ?? p.pricePerLiter),
    }));
    try {
      await retailerService.updateFuelPrices(
        selectedStationId,
        updated.map((p) => ({
          fuelType: p.fuelType,
          label: p.label,
          pricePerLiter: p.pricePerLiter,
        }))
      );
    } catch {
      // Fall back to local persistence when /fuel-prices endpoint is not yet deployed
    }
    const saved = shiftOperationsService.saveFuelPrices(selectedStationId, updated);
    setFuelPrices(saved);
    setPriceModalOpen(false);
    showToast.success('Applicable fuel prices updated');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const isFinalized = dailySales?.status === 'FINALIZED' && ongoingShiftsCount === 0;
  const incompleteDay = ongoingShiftsCount > 0 || handovers.some((h) => h.status === 'PENDING' || h.status === 'DISCREPANCY');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <BarChart3 size={22} color="var(--primary-color)" />
            Daily Sales Summary
          </Title>
          <Text type="secondary">
            Consolidated fuel sales, shift/nozzle/staff breakdowns, payment collections, and live provisional vs finalized status.
          </Text>
        </div>

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            value={selectedStationId}
            onChange={setSelectedStationId}
            options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
          />
          <DatePicker value={businessDate} onChange={(d) => d && setBusinessDate(d)} allowClear={false} />
          <Button icon={<IndianRupee size={15} />} onClick={openPriceModal}>
            Fuel Prices
          </Button>
          <Button icon={<RefreshCw size={15} />} onClick={() => void loadDailyData()} loading={refreshing}>
            Refresh
          </Button>
          <Button onClick={() => void handleRecalculate()} loading={actionLoading}>
            Recalculate
          </Button>
          {canFinalize && (
            <Button
              type="primary"
              disabled={Boolean(dailySales?.finalizationBlocked) || isFinalized || ongoingShiftsCount > 0}
              loading={actionLoading}
              onClick={() => void handleFinalize()}
            >
              {isFinalized ? 'Finalized' : 'Finalize Day'}
            </Button>
          )}
        </Space>
      </div>

      {/* Ongoing vs Finalized Status Alerts */}
      {incompleteDay && !isFinalized && (
        <Alert
          type="warning"
          showIcon
          icon={<Clock size={18} color="#d97706" />}
          message="Provisional Summary — Ongoing Shifts In Progress"
          description={`${ongoingShiftsCount} shift assignment(s) are still Scheduled or In Progress. Incomplete daily sales are shown as provisional and cannot be marked finalized until all shifts and handovers complete.`}
        />
      )}

      {dailySales?.finalizationBlocked && (
        <Alert
          type="error"
          showIcon
          icon={<AlertTriangle size={18} color="#dc2626" />}
          message="Daily Sales Finalization Blocked"
          description={dailySales.finalizationBlockReason || `${dailySales.unresolvedDiscrepancyCount} unresolved handover discrepancies exist.`}
        />
      )}

      {/* Filters: Date, Shift, Fuel Type, Nozzle, Staff */}
      <Card size="small">
        <Space wrap size="middle">
          <Select
            style={{ width: 170 }}
            value={shiftFilter}
            onChange={setShiftFilter}
            options={[
              { value: 'ALL', label: 'All Shifts' },
              ...shiftConfigs.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            style={{ width: 170 }}
            value={fuelFilter}
            onChange={setFuelFilter}
            options={[
              { value: 'ALL', label: 'All Fuel Types' },
              { value: 'PETROL', label: 'Petrol (MS)' },
              { value: 'DIESEL', label: 'Diesel (HSD)' },
              { value: 'POWER_PETROL', label: 'XP95 / Speed Petrol' },
              { value: 'DEF', label: 'DEF' },
            ]}
          />
          <Select
            style={{ width: 190 }}
            value={nozzleFilter}
            onChange={setNozzleFilter}
            options={[
              { value: 'ALL', label: 'All Nozzles' },
              ...nozzles.map((n) => ({ value: n.id, label: `${n.pointCode} — ${n.name}` })),
            ]}
          />
          <Select
            style={{ width: 190 }}
            value={staffFilter}
            onChange={setStaffFilter}
            options={[
              { value: 'ALL', label: 'All Staff' },
              ...staffList.map((s) => ({ value: s.id, label: `${s.fullName} (${s.employeeCode})` })),
            ]}
          />
          {hasFiltersActive && (
            <Button
              size="small"
              onClick={() => {
                setShiftFilter('ALL');
                setFuelFilter('ALL');
                setNozzleFilter('ALL');
                setStaffFilter('ALL');
              }}
            >
              Clear Filters
            </Button>
          )}
        </Space>
      </Card>

      {/* Top Fuel & Revenue KPIs */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic
              title="Total Fuel Sold"
              value={salesTotals.totalLiters}
              suffix="L"
              precision={2}
              prefix={<Fuel size={17} color="var(--primary-color)" />}
            />
            <Tag color={isFinalized ? 'green' : 'gold'} style={{ marginTop: 6 }}>
              {isFinalized ? 'FINALIZED' : 'PROVISIONAL (ONGOING)'}
            </Tag>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic
              title="Total Sales Amount"
              value={salesTotals.totalAmount}
              precision={2}
              prefix={<IndianRupee size={17} color="#16a34a" />}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Based on station fuel prices
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={4}>
          <Card size="small">
            <Statistic title="Petrol Sales" value={salesTotals.petrolLiters} suffix="L" precision={2} />
            <Text type="secondary" style={{ fontSize: 12 }}>{formatCurrencyInr(salesTotals.petrolAmount)}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={4}>
          <Card size="small">
            <Statistic title="Diesel Sales" value={salesTotals.dieselLiters} suffix="L" precision={2} />
            <Text type="secondary" style={{ fontSize: 12 }}>{formatCurrencyInr(salesTotals.dieselAmount)}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={4}>
          <Card size="small">
            <Statistic title="Other Fuels (XP95/DEF)" value={salesTotals.otherLiters} suffix="L" precision={2} />
            <Text type="secondary" style={{ fontSize: 12 }}>{formatCurrencyInr(salesTotals.otherAmount)}</Text>
          </Card>
        </Col>
      </Row>

      {/* Payment Collections Summary */}
      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Cash Collections"
              value={salesTotals.cashTotal}
              precision={2}
              prefix={<IndianRupee size={16} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="UPI Collections"
              value={salesTotals.upiTotal}
              precision={2}
              prefix={<CreditCard size={16} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Card Collections"
              value={salesTotals.cardTotal}
              precision={2}
              prefix={<CreditCard size={16} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Total Payment Discrepancy"
              value={salesTotals.totalPaymentDiscrepancy}
              precision={2}
              prefix={<IndianRupee size={16} />}
              valueStyle={{
                color: Math.abs(salesTotals.totalPaymentDiscrepancy) < 0.01 ? '#16a34a' : '#dc2626',
              }}
            />
          </Card>
        </Col>
      </Row>

      {/* Shift-wise, Nozzle-wise, Staff-wise Sales */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Shift-Wise Sales (Ongoing vs Completed)" size="small">
            {shiftWiseRows.length === 0 ? (
              <Empty description="No shift data" />
            ) : (
              <Table
                rowKey="shiftConfigId"
                size="small"
                pagination={false}
                dataSource={shiftWiseRows}
                columns={[
                  {
                    title: 'Shift',
                    key: 'shift',
                    render: (_, r) => (
                      <div>
                        <Text strong>{r.shiftName}</Text>
                        <div>
                          <Tag color={r.isOngoing ? 'processing' : 'success'} style={{ fontSize: 11 }}>
                            {r.statusLabel}
                          </Tag>
                        </div>
                      </div>
                    ),
                  },
                  { title: 'Sold (L)', dataIndex: 'litersSold', render: (v: number) => `${v.toLocaleString()} L` },
                  { title: 'Amount', dataIndex: 'salesAmount', render: (v: number) => <Text strong>{formatCurrencyInr(v)}</Text> },
                ]}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Nozzle-Wise Sales" size="small">
            {nozzleWiseRows.length === 0 ? (
              <Empty description="No nozzle sales for filter" />
            ) : (
              <Table
                rowKey="dispensingPointId"
                size="small"
                pagination={false}
                dataSource={nozzleWiseRows}
                columns={[
                  {
                    title: 'Nozzle',
                    key: 'nozzle',
                    render: (_, r) => (
                      <Space size={4}>
                        <Tag color="blue">{r.pointCode}</Tag>
                        <span>{mapFuelTypeLabel(r.fuelType)}</span>
                      </Space>
                    ),
                  },
                  { title: 'Sold (L)', dataIndex: 'litersSold', render: (v: number) => `${v.toLocaleString()} L` },
                  { title: 'Amount', dataIndex: 'salesAmount', render: (v: number) => <Text strong>{formatCurrencyInr(v)}</Text> },
                ]}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Staff-Wise Sales & Collection" size="small">
            {staffWiseRows.length === 0 ? (
              <Empty description="No staff sales for filter" />
            ) : (
              <Table
                rowKey="staffId"
                size="small"
                pagination={false}
                dataSource={staffWiseRows}
                columns={[
                  {
                    title: 'Staff',
                    key: 'staff',
                    render: (_, r) => (
                      <div>
                        <Text strong>{r.staffName}</Text>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.shiftsCount} shift(s)</div>
                      </div>
                    ),
                  },
                  { title: 'Sold (L)', dataIndex: 'litersSold', render: (v: number) => `${v.toLocaleString()} L` },
                  {
                    title: 'Expected / Coll.',
                    key: 'amt',
                    render: (_, r) => (
                      <div style={{ fontSize: 12 }}>
                        <div>Exp: {formatCurrencyInr(r.expectedAmount)}</div>
                        <Text strong>Coll: {formatCurrencyInr(r.collectedAmount)}</Text>
                      </div>
                    ),
                  },
                ]}
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* Active Shift Progress & Tank Stock Snapshot */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title={`Shift Status Overview (${businessDate.format('DD MMM YYYY')})`}>
            {assignments.length === 0 ? (
              <Empty description="No shift assignments for this date" />
            ) : (
              <Table
                rowKey="id"
                size="small"
                pagination={{ pageSize: 6 }}
                dataSource={assignments}
                columns={[
                  { title: 'Shift', dataIndex: 'shiftName' },
                  { title: 'Staff', dataIndex: 'staffName' },
                  { title: 'Nozzle', render: (_, r) => r.dispensingPointName || 'Station-wide' },
                  {
                    title: 'Status',
                    key: 'status',
                    render: (_, r) => {
                      const st = mapShiftOperationalStatus(r.status);
                      return <Tag color={getOperationalStatusTagColor(st)}>{st}</Tag>;
                    },
                  },
                ]}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="Storage Tank Stock Status"
            extra={
              <Button size="small" icon={<Database size={13} />} onClick={() => navigate('/dealer/inventory')}>
                Inventory &amp; Reorder
              </Button>
            }
          >
            <Row gutter={[12, 12]}>
              {tankConfigs.map((t) => {
                const pct = t.capacityLiters > 0 ? Math.round((t.currentVolumeLiters / t.capacityLiters) * 100) : 0;
                const stockStatus = getTankStockStatus(
                  t.currentVolumeLiters,
                  t.minOperationalLiters,
                  t.reorderThresholdLiters
                );
                return (
                  <Col span={24} key={t.tankId}>
                    <Card size="small">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text strong>
                          {t.tankName} ({mapFuelTypeLabel(t.fuelType)})
                        </Text>
                        <Tag color={stockStatus === 'Critical Stock' ? 'error' : stockStatus === 'Low Stock' ? 'warning' : 'success'}>
                          {stockStatus}
                        </Tag>
                      </div>
                      <Progress percent={Math.min(100, Math.max(0, pct))} size="small" />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {t.currentVolumeLiters.toLocaleString()} L / {t.capacityLiters.toLocaleString()} L (Reorder at {t.reorderThresholdLiters.toLocaleString()} L)
                      </Text>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          </Card>
        </Col>
      </Row>

      {history.length > 0 && (
        <Card title="Recent Daily Sales History">
          <Table
            rowKey={(r) => `${r.stationId}-${r.businessDate}`}
            size="small"
            dataSource={history}
            pagination={{ pageSize: 7 }}
            columns={[
              { title: 'Date', dataIndex: 'businessDate' },
              { title: 'Total Sales (L)', dataIndex: 'totalSalesLiters', render: (v: number) => `${Number(v).toLocaleString()} L` },
              { title: 'Shifts', render: (_, r) => `${r.completedShiftsCount} / ${r.totalShiftsConfigured}` },
              {
                title: 'Status',
                dataIndex: 'status',
                render: (s) => (
                  <Tag color={s === 'FINALIZED' ? 'green' : 'gold'} icon={s === 'FINALIZED' ? <CheckCircle2 size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} /> : undefined}>
                    {s}
                  </Tag>
                ),
              },
            ]}
          />
        </Card>
      )}

      {/* Configure Fuel Prices Modal */}
      <Modal
        open={priceModalOpen}
        title="Configure Applicable Fuel Prices (₹ / Litre)"
        onCancel={() => setPriceModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={priceForm} layout="vertical" onFinish={handleSavePrices}>
          {fuelPrices.map((p) => (
            <Form.Item key={p.fuelType} name={p.fuelType} label={p.label} rules={[{ required: true }]}>
              <InputNumber min={1} precision={2} prefix="₹" style={{ width: '100%' }} />
            </Form.Item>
          ))}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setPriceModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit">
              Save Fuel Prices
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
};
