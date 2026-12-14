// src/components/common/OcrCameraCaptureModal.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, InputNumber, Modal, Progress, Space, Tag, Typography, Upload } from 'antd';
import { AlertTriangle, Camera, CheckCircle2, RefreshCw, Upload as UploadIcon } from 'lucide-react';
import { runMeterOcr } from '../../utils/ocr';
import { staffService } from '../../services/staffService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';

const { Text } = Typography;

export interface OcrCaptureOutput {
  ocrDetectedValue: number;
  verifiedValue: number;
  imageUrl: string;
  rawText: string;
  confidence: number;
}

interface OcrCameraCaptureModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  category?: string;
  submitLabel?: string;
  prefillValue?: number;
  minimumAllowedValue?: number;
  onCancel: () => void;
  onConfirm: (output: OcrCaptureOutput) => Promise<void> | void;
}

export const OcrCameraCaptureModal: React.FC<OcrCameraCaptureModalProps> = ({
  open,
  title,
  subtitle,
  category = 'meter-reading',
  submitLabel = 'Submit Verified Reading',
  prefillValue,
  minimumAllowedValue,
  onCancel,
  onConfirm,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrRunning, setOcrRunning] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrDetectedValue, setOcrDetectedValue] = useState<number | null>(null);
  const [editedValue, setEditedValue] = useState<number | null>(null);
  const [ocrRawText, setOcrRawText] = useState<string>('');
  const [ocrConfidence, setOcrConfidence] = useState<number>(0);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera API is unavailable in this browser. Upload a meter photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Camera permission denied or no camera device detected. Please allow camera access or upload a meter photo.'
      );
    }
  }, [stopCamera]);

  const resetCaptureState = useCallback(() => {
    setCapturedBlob(null);
    setOcrDetectedValue(null);
    setEditedValue(prefillValue ?? null);
    setOcrRawText('');
    setOcrConfidence(0);
    setOcrProgress(0);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [prefillValue]);

  useEffect(() => {
    if (open) {
      void Promise.resolve().then(async () => {
        resetCaptureState();
        await startCamera();
      });
    } else {
      void Promise.resolve().then(() => {
        stopCamera();
        resetCaptureState();
      });
    }
    return () => {
      stopCamera();
    };
  }, [open, resetCaptureState, startCamera, stopCamera]);

  const processImageBlob = async (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setCapturedBlob(blob);
    stopCamera();

    setOcrRunning(true);
    setOcrProgress(0);
    setOcrDetectedValue(null);
    try {
      const result = await runMeterOcr(blob, setOcrProgress);
      setOcrRawText(result.rawText);
      setOcrConfidence(result.confidence);
      if (result.numericValue === null) {
        showToast.warning('OCR could not auto-detect a clear meter number. Review and enter the reading manually below.');
        if (prefillValue !== undefined) {
          setEditedValue(prefillValue);
        }
      } else {
        setOcrDetectedValue(result.numericValue);
        setEditedValue(result.numericValue);
        showToast.success(`OCR extracted reading: ${result.numericValue.toLocaleString()} L`);
      }
    } catch {
      showToast.error('OCR processing failed. You can still enter the verified meter reading manually.');
    } finally {
      setOcrRunning(false);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          void processImageBlob(blob);
        }
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRecapture = async () => {
    resetCaptureState();
    await startCamera();
  };

  const isBelowMinimum =
    minimumAllowedValue !== undefined &&
    editedValue !== null &&
    editedValue < minimumAllowedValue;

  const handleConfirmSubmit = async () => {
    if (!capturedBlob || editedValue === null || isBelowMinimum) return;
    setSubmitting(true);
    try {
      const uploaded = await staffService.uploadEvidenceFile(capturedBlob, `meter_${Date.now()}.jpg`, category);
      await onConfirm({
        ocrDetectedValue: ocrDetectedValue ?? editedValue,
        verifiedValue: editedValue,
        imageUrl: uploaded.url,
        rawText: ocrRawText,
        confidence: ocrConfidence,
      });
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to upload meter photo or save reading'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title={
        <Space>
          <Camera size={19} color="var(--primary-color)" />
          <span>{title}</span>
        </Space>
      }
      width={680}
      footer={null}
      destroyOnClose
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {subtitle && <Text type="secondary">{subtitle}</Text>}

        {!previewUrl ? (
          <Card size="small" style={{ background: 'var(--bg-primary)' }}>
            {cameraError ? (
              <Alert
                type="warning"
                showIcon
                message="Camera Unavailable"
                description={cameraError}
                style={{ marginBottom: 12 }}
              />
            ) : (
              <div
                style={{
                  position: 'relative',
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: '#0f172a',
                  minHeight: 260,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  style={{ width: '100%', maxHeight: 320, objectFit: 'cover', display: 'block' }}
                />
                {!cameraReady && (
                  <Text style={{ position: 'absolute', color: '#cbd5e1' }}>Initializing live camera...</Text>
                )}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, justifyContent: 'space-between' }}>
              <Space wrap>
                <Button
                  type="primary"
                  icon={<Camera size={15} />}
                  disabled={!cameraReady}
                  onClick={handleCaptureFrame}
                >
                  Capture Photo
                </Button>
                <Upload
                  accept="image/*"
                  showUploadList={false}
                  beforeUpload={(file) => {
                    void processImageBlob(file);
                    return false;
                  }}
                >
                  <Button icon={<UploadIcon size={15} />}>Upload Meter Image</Button>
                </Upload>
              </Space>
              <Button onClick={onCancel}>Cancel</Button>
            </div>
          </Card>
        ) : (
          <Card size="small" style={{ background: 'var(--bg-primary)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <img
                src={previewUrl}
                alt="Captured meter totalizer"
                style={{ width: '100%', maxHeight: 280, objectFit: 'contain', borderRadius: 8, background: '#0f172a' }}
              />

              {ocrRunning && (
                <div>
                  <Text strong>Extracting meter digits via OCR...</Text>
                  <Progress percent={ocrProgress} status="active" />
                </div>
              )}

              {!ocrRunning && ocrDetectedValue !== null && (
                <Alert
                  type="success"
                  showIcon
                  icon={<CheckCircle2 size={17} color="#16a34a" />}
                  message={
                    <Space wrap>
                      <span>OCR Detected:</span>
                      <Tag color="green" style={{ fontSize: 14, fontWeight: 700 }}>
                        {ocrDetectedValue.toLocaleString()} L
                      </Tag>
                      <Tag color="blue">{ocrConfidence}% confidence</Tag>
                    </Space>
                  }
                  description={ocrRawText ? `Raw OCR text: "${ocrRawText}". Please review and correct below if needed.` : undefined}
                />
              )}

              {!ocrRunning && ocrDetectedValue === null && (
                <Alert
                  type="warning"
                  showIcon
                  icon={<AlertTriangle size={17} color="#d97706" />}
                  message="OCR could not read digits automatically"
                  description="Enter or verify the meter reading manually below, or recapture a clearer image."
                />
              )}

              {!ocrRunning && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <Text strong style={{ display: 'block', marginBottom: 6 }}>
                    Review &amp; Confirm Meter Reading (Litres)
                  </Text>
                  <InputNumber
                    min={0}
                    precision={2}
                    style={{ width: '100%' }}
                    size="large"
                    value={editedValue}
                    onChange={(val) => setEditedValue(val)}
                    placeholder="Enter verified meter reading in litres"
                  />
                  {ocrDetectedValue !== null && editedValue !== null && editedValue !== ocrDetectedValue && (
                    <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
                      Adjusted from OCR value {ocrDetectedValue.toLocaleString()} L to {editedValue.toLocaleString()} L.
                    </Text>
                  )}
                  {isBelowMinimum && (
                    <Alert
                      type="error"
                      showIcon
                      style={{ marginTop: 8 }}
                      message={`Closing reading cannot be less than opening reading (${minimumAllowedValue?.toLocaleString()} L).`}
                    />
                  )}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
                <Button icon={<RefreshCw size={15} />} onClick={handleRecapture} disabled={ocrRunning || submitting}>
                  Retake / Upload Another
                </Button>
                <Space>
                  <Button onClick={onCancel} disabled={submitting}>
                    Cancel
                  </Button>
                  <Button
                    type="primary"
                    loading={submitting}
                    disabled={ocrRunning || editedValue === null || isBelowMinimum}
                    onClick={handleConfirmSubmit}
                  >
                    {submitLabel}
                  </Button>
                </Space>
              </div>
            </div>
          </Card>
        )}

        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>
    </Modal>
  );
};
