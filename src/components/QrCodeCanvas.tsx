import React, { useEffect, useRef } from 'react';
import QRCodeStyling from 'qr-code-styling';
import type { QrConfig } from '../types';
import { buildQrStylingOptions } from '../lib/qr';

interface QrCodeCanvasProps {
  url: string;
  config: QrConfig;
  logoDataUrl?: string;
  size?: number;
  className?: string;
}

export const QrCodeCanvas: React.FC<QrCodeCanvasProps> = ({
  url,
  config,
  logoDataUrl,
  size = 240,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.innerHTML = '';
    try {
      const options = buildQrStylingOptions(url, config, logoDataUrl, size);
      const qr = new QRCodeStyling(options);
      qr.append(el);
    } catch (err) {
      console.warn('QR preview render failed:', err);
    }

    return () => {
      el.innerHTML = '';
    };
  }, [
    url,
    size,
    logoDataUrl,
    config.includeLogo,
    config.logoSize,
    config.logoMargin,
    config.dotType,
    config.cornerSquareType,
    config.cornerDotType,
    config.colorMode,
    config.fgColor,
    config.fgGradientEnd,
    config.bgColor,
    config.gradientRotation,
  ]);

  return (
    <div
      ref={containerRef}
      className={`inline-flex items-center justify-center [&>svg]:max-w-full [&>svg]:h-auto ${className}`}
      style={{ width: size, maxWidth: '100%' }}
      aria-label="پیش‌نمایش کد QR"
    />
  );
};
