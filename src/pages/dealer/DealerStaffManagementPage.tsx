// src/pages/dealer/DealerStaffManagementPage.tsx
import React, { useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Skeleton, Tabs } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../redux/hooks';
import { hasPermission } from '../../utils/permissions';
import { useStaffManagement } from '../../hooks/useStaffManagement';
import { staffManagementService } from '../../services/staffManagementService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { StaffManagementHeader } from '../../components/retailer/staff/StaffManagementHeader';
import { StaffDirectory } from '../../components/retailer/staff/StaffDirectory';
import { StaffFormDrawer } from '../../components/retailer/staff/StaffFormDrawer';
import { StaffProfileDrawer } from '../../components/retailer/staff/StaffProfileDrawer';
import { ShiftConfiguration } from '../../components/retailer/staff/ShiftConfiguration';
import { ShiftFormDrawer } from '../../components/retailer/staff/ShiftFormDrawer';
import { DutyRoster } from '../../components/retailer/staff/DutyRoster';
import { DutyAssignmentDrawer } from '../../components/retailer/staff/DutyAssignmentDrawer';
import type {
  DutyAssignmentFormPayload,
  DutyAssignmentItem,
  ShiftConfigFormPayload,
  ShiftConfigurationItem,
  StaffDirectoryItem,
  StaffFormPayload,
  StaffManagementTab,
} from '../../types/staffManagement';

function resolveTabParam(param: string | null): StaffManagementTab {
  if (param === 'shifts') return 'shifts';
  if (param === 'roster') return 'roster';
  return 'directory';
}

export const DealerStaffManagementPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useAppSelector((state) => state.auth.user);
  const canCreate =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'DEALER' ||
    hasPermission(currentUser, 'STAFF_MANAGEMENT:CREATE');
  const canUpdate =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'DEALER' ||
    hasPermission(currentUser, 'STAFF_MANAGEMENT:UPDATE');

  const {
    loading,
    error,
    stations,
    selectedStationId,
    setSelectedStationId,
    rosterDate,
    setRosterDate,
    workspace,
    reload,
  } = useStaffManagement();

  const activeTab = resolveTabParam(searchParams.get('tab'));

  const [staffDrawerOpen, setStaffDrawerOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffDirectoryItem | null>(null);
  const [profileStaffId, setProfileStaffId] = useState<string | null>(null);

  const [shiftDrawerOpen, setShiftDrawerOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftConfigurationItem | null>(null);

  const [dutyDrawerOpen, setDutyDrawerOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<DutyAssignmentItem | null>(null);
  const [prefillPumpId, setPrefillPumpId] = useState<string | undefined>();
  const [prefillShiftId, setPrefillShiftId] = useState<string | undefined>();

  const setActiveTab = (tab: StaffManagementTab) => {
    if (tab === 'directory') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
  };

  const profileStaff = useMemo(
    () => workspace?.staff.find((s) => s.id === profileStaffId) || null,
    [workspace, profileStaffId]
  );

  const handlePrimaryAction = () => {
    if (activeTab === 'directory') {
      setEditingStaff(null);
      setStaffDrawerOpen(true);
    } else if (activeTab === 'shifts') {
      setEditingShift(null);
      setShiftDrawerOpen(true);
    } else {
      setEditingAssignment(null);
      setPrefillPumpId(undefined);
      setPrefillShiftId(undefined);
      setDutyDrawerOpen(true);
    }
  };

  const handleSaveStaff = async (payload: StaffFormPayload, editing: StaffDirectoryItem | null) => {
    if (!workspace) return;
    if (editing) {
      await staffManagementService.updateStaff(editing, payload, workspace.staff);
      showToast.success('Staff member updated', `${payload.fullName}'s profile has been updated.`);
    } else {
      await staffManagementService.onboardStaff(payload, workspace.staff);
      showToast.success('Staff member onboarded', `${payload.fullName} added to the station directory.`);
    }
    await reload();
  };

  const handleToggleStaffStatus = async (staff: StaffDirectoryItem, nextActive: boolean) => {
    try {
      await staffManagementService.toggleStaffStatus(staff, nextActive);
      showToast.success(`${staff.fullName} ${nextActive ? 'activated' : 'deactivated'}`);
      await reload();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update staff status'));
    }
  };

  const handleSaveShift = async (
    payload: ShiftConfigFormPayload,
    editing: ShiftConfigurationItem | null
  ) => {
    if (!selectedStationId || !workspace) return;
    const res = await staffManagementService.saveShiftConfig(
      selectedStationId,
      payload,
      workspace.shifts,
      editing
    );
    if (res.persistedActive) {
      showToast.success(
        editing ? 'Shift configuration updated' : 'Shift configuration added',
        `${payload.name} is ready on the timeline and roster.`
      );
    } else {
      showToast.info(
        `Shift "${payload.name}" saved`,
        'Active/inactive state is stored for this browser session because the backend endpoint does not expose a separate active toggle.'
      );
    }
    await reload();
  };

  const handleToggleShiftActive = async (shift: ShiftConfigurationItem, nextActive: boolean) => {
    if (!selectedStationId) return;
    try {
      const res = await staffManagementService.toggleShiftActive(selectedStationId, shift, nextActive);
      if (res.persistedToBackend) {
        showToast.success(`Shift "${shift.name}" ${nextActive ? 'activated' : 'deactivated'}`);
      } else {
        showToast.info(`Shift "${shift.name}" ${nextActive ? 'activated' : 'deactivated'} (session state)`);
      }
      await reload();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to update shift status'));
    }
  };

  const handleSaveAssignment = async (
    payload: DutyAssignmentFormPayload,
    editing: DutyAssignmentItem | null
  ) => {
    if (!selectedStationId || !workspace) return;
    await staffManagementService.saveDutyAssignment(selectedStationId, payload, workspace, editing);
    showToast.success(
      editing ? 'Duty assignment updated' : 'Staff assigned to shift',
      `Scheduled for ${payload.shiftDate}.`
    );
    await reload();
  };

  const handleCancelAssignment = async (assignment: DutyAssignmentItem) => {
    try {
      await staffManagementService.cancelDutyAssignment(assignment);
      showToast.success('Duty assignment removed');
      await reload();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to remove duty assignment'));
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Card size="small"><Skeleton active paragraph={{ rows: 1 }} /></Card>
        <Card size="small"><Skeleton active paragraph={{ rows: 6 }} /></Card>
      </div>
    );
  }

  if (error && !workspace) {
    return (
      <Alert
        type="error"
        showIcon
        message="Unable to load Staff Management"
        description={error}
        action={<Button size="small" onClick={() => void reload()}>Retry</Button>}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <StaffManagementHeader
        activeTab={activeTab}
        stations={stations}
        selectedStationId={selectedStationId}
        canCreate={canCreate}
        onStationChange={(id) => {
          setProfileStaffId(null);
          void setSelectedStationId(id);
        }}
        onPrimaryAction={handlePrimaryAction}
      />

      {!workspace ? (
        <Card>
          <Empty description="No stations found for your retailer account." />
        </Card>
      ) : (
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as StaffManagementTab)}
          items={[
            {
              key: 'directory',
              label: `Staff Directory (${workspace.staff.length})`,
              children: (
                <StaffDirectory
                  staff={workspace.staff}
                  canUpdate={canUpdate}
                  onViewProfile={(st) => setProfileStaffId(st.id)}
                  onEditStaff={(st) => {
                    setEditingStaff(st);
                    setStaffDrawerOpen(true);
                  }}
                  onToggleStatus={handleToggleStaffStatus}
                />
              ),
            },
            {
              key: 'shifts',
              label: `Shift Configuration (${workspace.shifts.length})`,
              children: (
                <ShiftConfiguration
                  stationName={workspace.stationName}
                  shifts={workspace.shifts}
                  assignments={workspace.assignments}
                  canUpdate={canUpdate}
                  onEditShift={(sh) => {
                    setEditingShift(sh);
                    setShiftDrawerOpen(true);
                  }}
                  onToggleShiftActive={handleToggleShiftActive}
                />
              ),
            },
            {
              key: 'roster',
              label: `Duty Roster (${workspace.assignments.length})`,
              children: (
                <DutyRoster
                  rosterDate={rosterDate}
                  shifts={workspace.shifts}
                  pumps={workspace.pumps}
                  assignments={workspace.assignments}
                  canAssign={canCreate || canUpdate}
                  onDateChange={(d) => void setRosterDate(d)}
                  onSelectAssignment={(a) => {
                    setEditingAssignment(a);
                    setPrefillPumpId(a.pumpId);
                    setPrefillShiftId(a.shiftConfigId);
                    setDutyDrawerOpen(true);
                  }}
                  onAddSlot={(pumpId, shiftConfigId) => {
                    setEditingAssignment(null);
                    setPrefillPumpId(pumpId);
                    setPrefillShiftId(shiftConfigId);
                    setDutyDrawerOpen(true);
                  }}
                  onCancelAssignment={(a) => void handleCancelAssignment(a)}
                />
              ),
            },
          ]}
        />
      )}

      {/* Onboard / Edit Staff Drawer */}
      <StaffFormDrawer
        open={staffDrawerOpen}
        editingStaff={editingStaff}
        stations={stations}
        defaultStationId={selectedStationId}
        initialShifts={workspace?.shifts || []}
        onClose={() => setStaffDrawerOpen(false)}
        onGoToShifts={() => setActiveTab('shifts')}
        onSubmit={handleSaveStaff}
      />

      {/* Staff Profile Drawer */}
      <StaffProfileDrawer
        staff={profileStaff}
        canUpdate={canUpdate}
        onClose={() => setProfileStaffId(null)}
        onEdit={(st) => {
          setEditingStaff(st);
          setStaffDrawerOpen(true);
        }}
      />

      {/* Add / Edit Shift Drawer */}
      <ShiftFormDrawer
        open={shiftDrawerOpen}
        editingShift={editingShift}
        existingShifts={workspace?.shifts || []}
        onClose={() => setShiftDrawerOpen(false)}
        onSubmit={handleSaveShift}
      />

      {/* Assign Staff / Duty Assignment Drawer */}
      <DutyAssignmentDrawer
        open={dutyDrawerOpen}
        editingAssignment={editingAssignment}
        prefillDate={rosterDate}
        prefillPumpId={prefillPumpId}
        prefillShiftConfigId={prefillShiftId}
        shifts={workspace?.shifts || []}
        staffList={workspace?.staff || []}
        pumps={workspace?.pumps || []}
        existingAssignments={workspace?.assignments || []}
        onClose={() => setDutyDrawerOpen(false)}
        onSubmit={handleSaveAssignment}
      />
    </div>
  );
};
