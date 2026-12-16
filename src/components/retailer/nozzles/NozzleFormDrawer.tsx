// src/components/retailer/nozzles/NozzleFormDrawer.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Col,
  Divider,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
  Upload,
} from 'antd';
import { Camera, Upload as UploadIcon } from 'lucide-react';
import { mapFuelTypeLabel } from '../../../services/mappers';
import { staffService } from '../../../services/staffService';
import { runMeterOcr } from '../../../utils/ocr';
import { getApiErrorMessage } from '../../../services/apiClient';
import { showToast } from '../../../utils/toast';
import type { BackendFuelType } from '../../../types/api';
import type { ManagedNozzle, ManagedPump, NozzleFormPayload } from '../../../types/nozzleManagement';
import type { TankConfigExtension } from '../../../types/shift';

const { Text } = Typography;

interface NozzleFormDrawerProps {
  open: boolean;
  editingNozzle: ManagedNozzle | null;
  preselectedPumpId?: string;
  pumps: ManagedPump[];
  tanks: TankConfigExtension[];
  existingNozzles: ManagedNozzle[];
  onClose: () => void;
  onCreate: (payload: NozzleFormPayload) => Promise<void>;
  onUpdate: (
    nozzle: ManagedNozzle,
    payload: Omit<NozzleFormPayload, 'initialTotalizerLiters' | 'initialImageUrl'>
  ) => Promise<void>;
}

const FUEL_OPTIONS: { value: BackendFuelType; label: string }[] = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'POWER_PETROL', label: 'XP95 / Speed Petrol' },
  { value: 'DEF', label: 'DEF' },
];

export const NozzleFormDrawer: React.FC<NozzleFormDrawerProps> = (props) => {
  const { open, editingNozzle, preselectedPumpId, onClose } = props;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editingNozzle ? `Edit Nozzle — ${editingNozzle.pointCode}` : 'Add Dispensing Nozzle'}
      width={540}
      destroyOnClose
    >
      {open && (
        <NozzleFormDrawerBody
          key={editingNozzle ? editingNozzle.id : `new-nozzle-${preselectedPumpId || 'any'}`}
          {...props}
        />
      )}
    </Drawer>
  );
};

const NozzleFormDrawerBody: React.FC<NozzleFormDrawerProps> = ({
  editingNozzle,
  preselectedPumpId,
  pumps,
  tanks,
  existingNozzles,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [initialImageUrl, setInitialImageUrl] = useState<string | undefined>();
  const [ocrReading, setOcrReading] = useState<number | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);

  const selectedFuel = Form.useWatch('fuelType', form) as BackendFuelType | undefined;

  const compatibleTanks = tanks.filter(
    (t) => t.isActive && (!selectedFuel || t.fuelType === selectedFuel)
  );

  const handleUploadEvidence = async (file: Blob & { name?: string; uid?: string }) => {
    setOcrLoading(true);
    try {
      const fileName = file.name || `nozzle_init_${file.uid || 'evidence'}.jpg`;
      const uploaded = await staffService.uploadEvidenceFile(file, fileName, 'nozzle-initial');
      setInitialImageUrl(uploaded.url);

      try {
        const result = await runMeterOcr(file);
        if (result.numericValue !== null) {
          setOcrReading(result.numericValue);
          if (form.getFieldValue('initialTotalizerLiters') == null) {
            form.setFieldValue('initialTotalizerLiters', result.numericValue);
          }
          showToast.success(`Image uploaded. OCR detected ${result.numericValue.toLocaleString('en-IN')} L — please verify.`);
        } else {
          showToast.success('Initial meter image uploaded');
        }
      } catch {
        showToast.success('Initial meter image uploaded');
      }
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to upload meter image'));
    } finally {
      setOcrLoading(false);
    }
  };

  const executeSubmit = async (values: {
    pumpId: string;
    name: string;
    pointCode: string;
    fuelType: BackendFuelType;
    tankId: string;
    initialTotalizerLiters?: number;
    isActive: boolean;
  }) => {
    setSubmitting(true);
    try {
      if (editingNozzle) {
        await onUpdate(editingNozzle, {
          pumpId: values.pumpId,
          name: values.name,
          pointCode: values.pointCode,
          fuelType: values.fuelType,
          tankId: values.tankId,
          isActive: Boolean(values.isActive),
        });
      } else {
        await onCreate({
          pumpId: values.pumpId,
          name: values.name,
          pointCode: values.pointCode,
          fuelType: values.fuelType,
          tankId: values.tankId,
          initialTotalizerLiters: values.initialTotalizerLiters,
          initialImageUrl,
          isActive: Boolean(values.isActive),
        });
      }
      onClose();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to save nozzle'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = async (values: {
    pumpId: string;
    name: string;
    pointCode: string;
    fuelType: BackendFuelType;
    tankId: string;
    initialTotalizerLiters?: number;
    isActive: boolean;
  }) => {
    if (editingNozzle) {
      const mappingChanged =
        editingNozzle.fuelType !== values.fuelType || editingNozzle.tankId !== values.tankId;

      if (mappingChanged && (editingNozzle.hasHistoricalReadings || editingNozzle.hasActiveShiftAssignment)) {
        Modal.confirm({
          title: 'Confirm Fuel Type / Tank Mapping Change',
          content:
            'This nozzle has historical meter readings or an active shift assignment. Existing reading history will remain preserved, and future shifts will map to the newly selected tank. Continue?',
          okText: 'Confirm Mapping Change',
          onOk: () => executeSubmit(values),
        });
        return;
      }
    }
    await executeSubmit(values);
  };

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleFinish}
      initialValues={
        editingNozzle
          ? {
              pumpId: editingNozzle.pumpId,
              name: editingNozzle.name,
              pointCode: editingNozzle.pointCode,
              fuelType: editingNozzle.fuelType,
              tankId: editingNozzle.tankId,
              isActive: editingNozzle.isActive,
            }
          : {
              pumpId: preselectedPumpId || pumps.find((p) => p.isActive)?.id || pumps[0]?.id,
              isActive: true,
            }
      }
    >
      {editingNozzle?.hasHistoricalReadings && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message="Historical Meter Readings Protected"
          description={`Latest cumulative reading (${editingNozzle.latestMeterReadingLiters.toLocaleString('en-IN')} L) is locked and cannot be overwritten through nozzle editing.`}
        />
      )}

      <Form.Item
        name="pumpId"
        label="Associated Pump"
        rules={[{ required: true, message: 'Select associated pump' }]}
      >
        <Select
          placeholder="Select pump"
          disabled={Boolean(preselectedPumpId && !editingNozzle)}
          options={pumps.map((p) => ({
            value: p.id,
            label: `${p.pumpName} (${p.pumpCode})${!p.isActive ? ' [Inactive]' : ''}`,
            disabled: !p.isActive && p.id !== editingNozzle?.pumpId,
          }))}
        />
      </Form.Item>

      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="name"
            label="Nozzle Name"
            rules={[{ required: true, message: 'Nozzle name is required' }]}
          >
            <Input placeholder="e.g. Nozzle 01" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="pointCode"
            label="Nozzle Code"
            rules={[
              { required: true, message: 'Nozzle code is required' },
              {
                validator: async (_, val: string) => {
                  if (!val) return;
                  const norm = val.trim().toLowerCase();
                  const duplicate = existingNozzles.some(
                    (n) => n.id !== editingNozzle?.id && n.pointCode.trim().toLowerCase() === norm
                  );
                  if (duplicate) {
                    throw new Error('Nozzle code already exists');
                  }
                },
              },
            ]}
          >
            <Input
              placeholder="e.g. P1-N01"
              disabled={Boolean(editingNozzle?.hasHistoricalReadings)}
            />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="fuelType"
            label="Fuel Type"
            rules={[{ required: true, message: 'Fuel type is required' }]}
          >
            <Select
              placeholder="Select fuel type"
              options={FUEL_OPTIONS}
              onChange={() => form.setFieldValue('tankId', undefined)}
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="tankId"
            label="Associated Storage Tank"
            rules={[{ required: true, message: 'Storage tank mapping is required' }]}
          >
            <Select
              placeholder={selectedFuel ? 'Select compatible active tank' : 'Select fuel type first'}
              disabled={!selectedFuel}
              options={compatibleTanks.map((t) => ({
                value: t.tankId,
                label: `${t.tankName} (${mapFuelTypeLabel(t.fuelType)})`,
              }))}
            />
          </Form.Item>
        </Col>
      </Row>

      {selectedFuel && compatibleTanks.length === 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message={`No active ${mapFuelTypeLabel(selectedFuel)} storage tank available`}
          description="Only active storage tanks matching the selected fuel type can be linked to this nozzle."
        />
      )}

      {!editingNozzle ? (
        <>
          <Form.Item
            name="initialTotalizerLiters"
            label="Initial Cumulative Meter Reading (Litres)"
            extra="Enter the actual cumulative totalizer reading currently shown on this nozzle."
            rules={[
              { required: true, message: 'Initial meter reading is required' },
              { type: 'number', min: 0, message: 'Reading cannot be negative' },
            ]}
          >
            <InputNumber min={0} precision={2} style={{ width: '100%' }} placeholder="e.g. 15500" />
          </Form.Item>

          <Form.Item label="Initial Meter Image (Optional)">
            <Space wrap>
              <Upload
                accept="image/*"
                showUploadList={false}
                beforeUpload={(file) => {
                  void handleUploadEvidence(file);
                  return false;
                }}
              >
                <Button icon={ocrLoading ? <Camera size={14} /> : <UploadIcon size={14} />} loading={ocrLoading}>
                  {initialImageUrl ? 'Replace Meter Image' : 'Upload Meter Image'}
                </Button>
              </Upload>
              {initialImageUrl && <Tag color="success">Evidence Uploaded</Tag>}
              {ocrReading !== null && (
                <Tag color="blue">OCR Detected: {ocrReading.toLocaleString('en-IN')} L (Review above)</Tag>
              )}
            </Space>
          </Form.Item>
        </>
      ) : (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            marginBottom: 16,
          }}
        >
          <Text type="secondary" style={{ fontSize: 12 }}>Latest Cumulative Meter Reading (Read-Only)</Text>
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            {editingNozzle.latestMeterReadingLiters.toLocaleString('en-IN')} L
          </div>
        </div>
      )}

      <Form.Item
        name="isActive"
        label="Active Status"
        valuePropName="checked"
        rules={[{ required: true }]}
      >
        <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
      </Form.Item>

      <Divider style={{ margin: '16px 0 12px' }} />
      <Flex justify="flex-end" gap={8}>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {editingNozzle ? 'Save Changes' : 'Save Nozzle'}
        </Button>
      </Flex>
    </Form>
  );
};
