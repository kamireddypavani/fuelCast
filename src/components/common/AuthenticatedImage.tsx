// src/components/common/AuthenticatedImage.tsx
import React, { useEffect, useState } from 'react';
import { Image, Spin } from 'antd';
import { Camera01Icon } from './hugeIcons';
import { apiClient, API_BASE_URL } from '../../services/apiClient';
import { HugeIcon } from './HugeIcon';

interface AuthenticatedImageProps {
  src?: string | null;
  alt?: string;
  width?: number | string;
  height?: number | string;
  style?: React.CSSProperties;
}

function normalizeRelativeApiPath(src: string): string | null {
  if (/^(https?:|data:|blob:)/i.test(src)) {
    return null;
  }
  try {
    const basePath = new URL(API_BASE_URL).pathname.replace(/\/+$/, '');
    if (basePath && src.startsWith(basePath)) {
      return src.slice(basePath.length) || '/';
    }
  } catch {
    // ignore URL parse error
  }
  return src;
}

export const AuthenticatedImage: React.FC<AuthenticatedImageProps> = ({
  src,
  alt = 'Meter Evidence',
  width = 72,
  height = 54,
  style,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    if (!src) {
      void Promise.resolve().then(() => {
        setObjectUrl(null);
        setFailed(false);
      });
      return;
    }

    const relativePath = normalizeRelativeApiPath(src);
    if (!relativePath) {
      void Promise.resolve().then(() => {
        setObjectUrl(src);
        setFailed(false);
      });
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    void Promise.resolve().then(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await apiClient.get<Blob>(relativePath, { responseType: 'blob' });
        if (!cancelled) {
          createdUrl = URL.createObjectURL(res.data);
          setObjectUrl(createdUrl);
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src]);

  if (!src || failed) {
    return (
      <div
        style={{
          width,
          height,
          borderRadius: 6,
          border: '1px dashed var(--border-color)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          fontSize: 11,
          ...style,
        }}
        title={src || 'No image'}
      >
        <HugeIcon icon={Camera01Icon} size={16} />
      </div>
    );
  }

  if (loading || !objectUrl) {
    return (
      <div
        style={{
          width,
          height,
          borderRadius: 6,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--hover-bg)',
          ...style,
        }}
      >
        <Spin size="small" />
      </div>
    );
  }

  return (
    <Image
      src={objectUrl}
      alt={alt}
      width={width}
      height={height}
      style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-color)', ...style }}
    />
  );
};

