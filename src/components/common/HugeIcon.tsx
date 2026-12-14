// src/components/common/HugeIcon.tsx
import React from 'react';
import { HugeiconsIcon, type HugeiconsIconProps } from '@hugeicons/react';

export interface AppHugeIconProps {
  icon: HugeiconsIconProps['icon'];
  size?: number;
  strokeWidth?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const HugeIcon: React.FC<AppHugeIconProps> = ({
  icon,
  size = 18,
  strokeWidth = 1.8,
  color = 'currentColor',
  className,
  style,
}) => {
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 0,
        verticalAlign: 'middle',
        ...style,
      }}
    >
      <HugeiconsIcon icon={icon} size={size} strokeWidth={strokeWidth} color={color} />
    </span>
  );
};

