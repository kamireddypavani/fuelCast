// src/components/common/OcrCameraCaptureModal.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Modal, Progress, Space, Tag, Typography, Upload } from 'antd';
import {
  Camera01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
  Upload01Icon,
  Alert02Icon,
  AiLockIcon,
} from './hugeIcons';
import { runMeterOcr } from '../../utils/ocr';
import { staffService } from '../../services/staffService';
import { getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { HugeIcon } from './HugeIcon';

const { Text } = Typography;

export interface OcrCaptureOutput {
  ocrDetectedValue: number;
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
  onCancel: () => void;
  onConfirm: (output: OcrCaptureOutput) => Promise<void> | void;
}

export const OcrCameraCaptureModal: React.FC<OcrCameraCaptureModalProps> = ({
  open,
  title,
  subtitle,
  category = 'meter-reading',
  submitLabel = 'Submit Verified OCR Reading',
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
  const [ocrValue, setOcrValue] = useState<number | null>(null);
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
      setCameraError('Live camera API is unavailable in this browser. Upload a captured photo instead.');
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
    setOcrValue(null);
    setOcrRawText('');
    setOcrConfidence(0);
    setOcrProgress(0);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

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
    setOcrValue(null);
    try {
      const result = await runMeterOcr(blob, setOcrProgress);
      setOcrRawText(result.rawText);
      setOcrConfidence(result.confidence);
      if (result.numericValue === null) {
        showToast.warning('OCR could not detect a clear meter number. Please recapture closer to the totalizer.');
      } else {
        setOcrValue(result.numericValue);
        showToast.success(`OCR extracted reading: ${result.numericValue.toLocaleString()} L`);
      }
    } catch {
      showToast.error('OCR processing failed. Please recapture the image.');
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

  const handleConfirmSubmit = async () => {
    if (!capturedBlob || ocrValue === null) return;
    setSubmitting(true);
    try {
      const uploaded = await staffService.uploadEvidenceFile(capturedBlob, `meter_${Date.now()}.jpg`, category);
      await onConfirm({
        ocrDetectedValue: ocrValue,
        imageUrl: uploaded.url,
        rawText: ocrRawText,
        confidence: ocrConfidence,
      });
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to upload meter evidence or save reading'));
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
          <HugeIcon icon={Camera01Icon} size={20} color="var(--primary-color)" />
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
                  minHeight: 280,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  style={{ width: '100%', maxHeight: 340, objectFit: 'cover', display: 'block' }}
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
                  icon={<HugeIcon icon={Camera01Icon} size={16} />}
                  disabled={!cameraReady}
                  onClick={handleCaptureFrame}
                >
                  Capture Totalizer Frame
                </Button>
                <Upload
                  accept="image/*"
                  showUploadList={false}
                  beforeUpload={(file) => {
                    void processImageBlob(file);
                    return false;
                  }}
                >
                  <Button icon={<HugeIcon icon={Upload01Icon} size={16} />}>Upload Meter Photo</Button>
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
                style={{ width: '100%', maxHeight: 300, objectFit: 'contain', borderRadius: 8, background: '#0f172a' }}
              />

              {ocrRunning && (
                <div>
                  <Text strong>Extracting totalizer digits via OCR...</Text>
                  <Progress percent={ocrProgress} status="active" />
                </div>
              )}

              {!ocrRunning && ocrValue !== null && (
                <Alert
                  type="success"
                  showIcon
                  icon={<HugeIcon icon={CheckmarkCircle02Icon} size={18} color="#16a34a" />}
                  message={
                    <Space>
                      <span>OCR Extracted Reading (Read-Only):</span>
                      <Tag color="green" style={{ fontSize: 15, fontWeight: 700, padding: '2px 10px' }}>
                        {ocrValue.toLocaleString()} L
                      </Tag>
                      <Tag icon={<HugeIcon icon={AiLockIcon} size={12} />} color="blue">
                        Manual Edit Locked ({ocrConfidence}% conf.)
                      </Tag>
                    </Space>
                  }
                  description={ocrRawText ? `OCR Raw Text: "${ocrRawText}"` : undefined}
                />
              )}

              {!ocrRunning && ocrValue === null && (
                <Alert
                  type="error"
                  showIcon
                  icon={<HugeIcon icon={Alert02Icon} size={18} color="#dc2626" />}
                  message="No valid numerical totalizer reading detected"
                  description="Ensure the digital or mechanical totalizer digits are crisp and centered, then recapture."
                />
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
                <Button icon={<HugeIcon icon={RefreshIcon} size={16} />} onClick={handleRecapture} disabled={ocrRunning || submitting}>
                  Recapture Image
                </Button>
                <Space>
                  <Button onClick={onCancel} disabled={submitting}>
                    Cancel
                  </Button>
                  <Button
                    type="primary"
                    loading={submitting}
                    disabled={ocrRunning || ocrValue === null}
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

