// src/components/retailer/nozzles/PumpFormDrawer.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Switch,
  Typography,
  Upload,
} from 'antd';
import dayjs from 'dayjs';
import { Plus, Trash2, Upload as UploadIcon } from 'lucide-react';
import { mapFuelTypeLabel } from '../../../services/mappers';
import { staffService } from '../../../services/staffService';
import { getApiErrorMessage } from '../../../services/apiClient';
import { showToast } from '../../../utils/toast';
import type { BackendFuelType } from '../../../types/api';
import type { ManagedNozzle, ManagedPump, PumpFormPayload } from '../../../types/nozzleManagement';
import type { TankConfigExtension } from '../../../types/shift';

const { Text } = Typography;

interface PumpFormDrawerProps {
  open: boolean;
  editingPump: ManagedPump | null;
  tanks: TankConfigExtension[];
  existingPumps: ManagedPump[];
  existingNozzles: ManagedNozzle[];
  onClose: () => void;
  onSubmit: (payload: PumpFormPayload, editingPump: ManagedPump | null) => Promise<void>;
}

const FUEL_OPTIONS: { value: BackendFuelType; label: string }[] = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'POWER_PETROL', label: 'XP95 / Speed Petrol' },
  { value: 'DEF', label: 'DEF' },
];

export const PumpFormDrawer: React.FC<PumpFormDrawerProps> = (props) => {
  const { open, editingPump, onClose } = props;
  const [submitting, setSubmitting] = useState(false);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editingPump ? `Edit Pump — ${editingPump.pumpName}` : 'Add Fuel Dispensing Pump'}
      width={660}
      destroyOnClose
    >
      {open && (
        <PumpFormDrawerBody
          key={editingPump ? editingPump.id : 'new-pump'}
          {...props}
          submitting={submitting}
          setSubmitting={setSubmitting}
        />
      )}
    </Drawer>
  );
};

interface PumpFormDrawerBodyProps extends PumpFormDrawerProps {
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
}

const PumpFormDrawerBody: React.FC<PumpFormDrawerBodyProps> = ({
  editingPump,
  tanks,
  existingPumps,
  existingNozzles,
  onClose,
  onSubmit,
  submitting,
  setSubmitting,
}) => {
  const [form] = Form.useForm();
  const [uploadedImages, setUploadedImages] = useState<Record<number, string>>({});

  const handleUploadNozzleImage = async (index: number, file: Blob & { name?: string; uid?: string }) => {
    try {
      const fileName = file.name || `nozzle_init_${file.uid || index}.jpg`;
      const uploaded = await staffService.uploadEvidenceFile(file, fileName, 'nozzle-initial');
      setUploadedImages((prev) => ({ ...prev, [index]: uploaded.url }));
      showToast.success('Initial meter image uploaded');
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to upload meter image'));
    }
  };

  const handleFinish = async (values: {
    pumpName: string;
    pumpCode: string;
    manufacturer?: string;
    modelNumber?: string;
    serialNumber?: string;
    installationDate?: dayjs.Dayjs;
    isActive: boolean;
    nozzles?: Array<{
      name: string;
      pointCode: string;
      fuelType: BackendFuelType;
      tankId: string;
      initialTotalizerLiters: number;
      isActive?: boolean;
    }>;
  }) => {
    setSubmitting(true);
    try {
      const payload: PumpFormPayload = {
        pumpName: values.pumpName,
        pumpCode: values.pumpCode,
        manufacturer: values.manufacturer,
        modelNumber: values.modelNumber,
        serialNumber: values.serialNumber,
        installationDate: values.installationDate ? values.installationDate.format('YYYY-MM-DD') : undefined,
        isActive: Boolean(values.isActive),
        nozzles: editingPump
          ? undefined
          : (values.nozzles || []).map((n, idx) => ({
              name: n.name,
              pointCode: n.pointCode,
              fuelType: n.fuelType,
              tankId: n.tankId,
              initialTotalizerLiters: n.initialTotalizerLiters,
              initialImageUrl: uploadedImages[idx],
              isActive: n.isActive ?? true,
            })),
      };
      await onSubmit(payload, editingPump);
      onClose();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save pump configuration'));
    } finally {
      setSubmitting(false);
    }
  };

  const watchedNozzles = Form.useWatch('nozzles', form) as
    | Array<{ fuelType?: BackendFuelType; tankId?: string }>
    | undefined;

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleFinish}
      initialValues={
        editingPump
          ? {
              pumpName: editingPump.pumpName,
              pumpCode: editingPump.pumpCode,
              manufacturer: editingPump.manufacturer,
              modelNumber: editingPump.modelNumber,
              serialNumber: editingPump.serialNumber,
              installationDate: editingPump.installationDate ? dayjs(editingPump.installationDate) : undefined,
              isActive: editingPump.isActive,
            }
          : {
              isActive: true,
              nozzles: [],
            }
      }
    >
      {editingPump?.hasActiveShiftAssignment && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message="Pump Active in Current Shift"
          description="One or more nozzles on this pump are assigned to an active shift. Deactivation is restricted until the shift closes."
        />
      )}

      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="pumpName"
            label="Pump Name"
            rules={[{ required: true, message: 'Pump name is required' }]}
          >
            <Input placeholder="e.g. Pump 01" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="pumpCode"
            label="Pump Code"
            rules={[
              { required: true, message: 'Pump code is required' },
              {
                validator: async (_, val: string) => {
                  if (!val || editingPump) return;
                  const norm = val.trim().toLowerCase();
                  if (existingPumps.some((p) => p.pumpCode.trim().toLowerCase() === norm)) {
                    throw new Error('Pump code already exists');
                  }
                },
              },
            ]}
          >
            <Input placeholder="e.g. P001" disabled={Boolean(editingPump)} />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item name="manufacturer" label="Manufacturer">
            <Input placeholder="e.g. Gilbarco, Tokheim" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item name="modelNumber" label="Model Number">
            <Input placeholder="e.g. Encore 500S" />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={12}>
        <Col xs={24} sm={10}>
          <Form.Item name="serialNumber" label="Serial Number">
            <Input placeholder="e.g. GB-2024-8812" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={8}>
          <Form.Item name="installationDate" label="Installation Date">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={6}>
          <Form.Item name="isActive" label="Active Status" valuePropName="checked" rules={[{ required: true }]}>
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>
        </Col>
      </Row>

      {!editingPump && (
        <>
          <Divider style={{ margin: '12px 0' }} />
          <Flex justify="space-between" align="center" style={{ marginBottom: 12 }}>
            <div>
              <Text strong style={{ fontSize: 14 }}>Configure Nozzles (Optional)</Text>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Add nozzles on this pump dynamically and map each to a compatible storage tank.
              </div>
            </div>
          </Flex>

          <Form.List name="nozzles">
            {(fields, { add, remove }) => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {fields.map(({ key, name, ...restField }, idx) => {
                  const selectedFuel = watchedNozzles?.[idx]?.fuelType;
                  const compatibleTanks = tanks.filter(
                    (t) => t.isActive && (!selectedFuel || t.fuelType === selectedFuel)
                  );

                  return (
                    <Card
                      key={key}
                      size="small"
                      title={`Nozzle #${idx + 1}`}
                      extra={
                        <Button
                          size="small"
                          type="text"
                          danger
                          icon={<Trash2 size={13} />}
                          onClick={() => remove(name)}
                        >
                          Remove Nozzle
                        </Button>
                      }
                      style={{ background: 'var(--bg-primary)' }}
                    >
                      <Row gutter={10}>
                        <Col xs={24} sm={12}>
                          <Form.Item
                            {...restField}
                            name={[name, 'name']}
                            label="Nozzle Name"
                            rules={[{ required: true, message: 'Required' }]}
                          >
                            <Input placeholder="e.g. Nozzle 01" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                          <Form.Item
                            {...restField}
                            name={[name, 'pointCode']}
                            label="Nozzle Code"
                            rules={[
                              { required: true, message: 'Required' },
                              {
                                validator: async (_, val: string) => {
                                  if (!val) return;
                                  const norm = val.trim().toLowerCase();
                                  if (existingNozzles.some((n) => n.pointCode.trim().toLowerCase() === norm)) {
                                    throw new Error('Nozzle code already exists');
                                  }
                                  const allRows = (form.getFieldValue('nozzles') || []) as Array<{ pointCode?: string }>;
                                  const dupCount = allRows.filter(
                                    (r) => (r?.pointCode || '').trim().toLowerCase() === norm
                                  ).length;
                                  if (dupCount > 1) {
                                    throw new Error('Duplicate nozzle code in this form');
                                  }
                                },
                              },
                            ]}
                          >
                            <Input placeholder="e.g. P1-N01" />
                          </Form.Item>
                        </Col>
                      </Row>

                      <Row gutter={10}>
                        <Col xs={24} sm={12}>
                          <Form.Item
                            {...restField}
                            name={[name, 'fuelType']}
                            label="Fuel Type"
                            rules={[{ required: true, message: 'Select fuel type' }]}
                          >
                            <Select
                              placeholder="Select fuel type"
                              options={FUEL_OPTIONS}
                              onChange={() => {
                                const current = form.getFieldValue(['nozzles', name]) as Record<string, unknown>;
                                form.setFieldValue(['nozzles', name], { ...current, tankId: undefined });
                              }}
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} sm={12}>
                          <Form.Item
                            {...restField}
                            name={[name, 'tankId']}
                            label="Associated Storage Tank"
                            rules={[{ required: true, message: 'Select storage tank' }]}
                          >
                            <Select
                              placeholder={selectedFuel ? 'Select compatible tank' : 'Select fuel type first'}
                              disabled={!selectedFuel}
                              options={compatibleTanks.map((t) => ({
                                value: t.tankId,
                                label: `${t.tankName} (${mapFuelTypeLabel(t.fuelType)})`,
                              }))}
                            />
                          </Form.Item>
                        </Col>
                      </Row>

                      <Row gutter={10} align="middle">
                        <Col xs={24} sm={12}>
                          <Form.Item
                            {...restField}
                            name={[name, 'initialTotalizerLiters']}
                            label="Initial Cumulative Reading (L)"
                            rules={[{ required: true, message: 'Enter cumulative meter reading' }]}
                          >
                            <InputNumber min={0} precision={2} style={{ width: '100%' }} placeholder="e.g. 15500" />
                          </Form.Item>
                        </Col>
                        <Col xs={14} sm={7}>
                          <Form.Item label="Initial Meter Image">
                            <Upload
                              accept="image/*"
                              showUploadList={false}
                              beforeUpload={(file) => {
                                void handleUploadNozzleImage(idx, file);
                                return false;
                              }}
                            >
                              <Button size="small" icon={<UploadIcon size={13} />}>
                                {uploadedImages[idx] ? 'Uploaded' : 'Upload'}
                              </Button>
                            </Upload>
                          </Form.Item>
                        </Col>
                        <Col xs={10} sm={5}>
                          <Form.Item
                            {...restField}
                            name={[name, 'isActive']}
                            label="Status"
                            valuePropName="checked"
                            initialValue={true}
                          >
                            <Switch size="small" />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Card>
                  );
                })}

                <Button
                  type="dashed"
                  block
                  icon={<Plus size={14} />}
                  onClick={() => add({ isActive: true })}
                >
                  {fields.length === 0 ? 'Configure a Nozzle Now' : 'Add Another Nozzle'}
                </Button>
              </div>
            )}
          </Form.List>
        </>
      )}

      <Divider style={{ margin: '16px 0 12px' }} />
      <Flex justify="flex-end" gap={8}>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {editingPump ? 'Save Changes' : 'Save Pump'}
        </Button>
      </Flex>
    </Form>
  );
};
