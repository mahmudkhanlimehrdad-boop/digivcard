import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Trash2 } from 'lucide-react';
import type { CardLocation } from '../types';
import { toPersianDigits } from '../lib/slug';

interface LeafletMapProps {
  location?: CardLocation;
  editable?: boolean;
  floating?: boolean;
  onChange?: (loc: CardLocation | undefined) => void;
  title?: string;
  address?: string;
  heightClass?: string;
}

const CITY_PRESETS: { name: string; lat: number; lng: number }[] = [
  { name: 'تهران', lat: 35.6892, lng: 51.389 },
  { name: 'مشهد', lat: 36.2972, lng: 59.6067 },
  { name: 'اصفهان', lat: 32.6546, lng: 51.668 },
  { name: 'شیراز', lat: 29.5918, lng: 52.5837 },
  { name: 'تبریز', lat: 38.08, lng: 46.2919 },
  { name: 'کرج', lat: 35.8327, lng: 50.9915 },
];

const DEFAULT_CENTER: CardLocation = { lat: 35.6892, lng: 51.389 };

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createCustomPinIcon(floating = false): L.DivIcon {
  if (floating) {
    return L.divIcon({
      className: 'kartnegar-floating-pin',
      html: `<div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:2px;border-radius:9999px;background:rgba(6,182,212,0.28);border:2px solid #06b6d4;"></div>
        <div style="width:16px;height:16px;border-radius:9999px;background:#0891b2;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(8,145,178,0.55);"></div>
      </div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -18],
    });
  }

  return L.divIcon({
    className: 'kartnegar-map-pin',
    html: `<div style="width:34px;height:34px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.35));">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="#0f766e" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
        <circle cx="12" cy="10" r="3" fill="#ffffff"/>
      </svg>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 32],
    popupAnchor: [0, -30],
  });
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  location,
  editable = false,
  floating = false,
  onChange,
  title,
  address,
  heightClass = 'h-60',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const activeCenter = location ?? DEFAULT_CENTER;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [activeCenter.lat, activeCenter.lng],
      zoom: location ? 15 : 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const icon = createCustomPinIcon(floating);

    if (location || editable) {
      const marker = L.marker([activeCenter.lat, activeCenter.lng], {
        icon,
        draggable: editable,
      }).addTo(map);

      if (!editable && (title || address)) {
        const popupHtml = `<div style="font-family:Vazirmatn,sans-serif;direction:rtl;text-align:right;min-width:140px;">
          ${title ? `<div style="font-weight:700;font-size:13px;margin-bottom:2px;">${escapeHtml(title)}</div>` : ''}
          ${address ? `<div style="font-size:11px;color:#475569;line-height:1.5;">${escapeHtml(address)}</div>` : ''}
        </div>`;
        marker.bindPopup(popupHtml);
      }

      if (editable) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChange?.({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });
      }

      markerRef.current = marker;
    }

    if (editable) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const next: CardLocation = {
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        };
        if (markerRef.current) {
          markerRef.current.setLatLng([next.lat, next.lng]);
        } else {
          const newMarker = L.marker([next.lat, next.lng], {
            icon: createCustomPinIcon(floating),
            draggable: true,
          }).addTo(map);
          newMarker.on('dragend', () => {
            const pos = newMarker.getLatLng();
            onChange?.({
              lat: Number(pos.lat.toFixed(6)),
              lng: Number(pos.lng.toFixed(6)),
            });
          });
          markerRef.current = newMarker;
        }
        onChange?.(next);
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external location changes onto existing map & marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const target = location ?? DEFAULT_CENTER;
    if (markerRef.current) {
      markerRef.current.setLatLng([target.lat, target.lng]);
      markerRef.current.setIcon(createCustomPinIcon(floating));
    } else if (location) {
      const lazyMarker = L.marker([target.lat, target.lng], {
        icon: createCustomPinIcon(floating),
        draggable: editable,
      }).addTo(map);
      if (editable) {
        lazyMarker.on('dragend', () => {
          const pos = lazyMarker.getLatLng();
          onChange?.({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });
      }
      markerRef.current = lazyMarker;
    }

    map.setView([target.lat, target.lng], location ? Math.max(map.getZoom(), 14) : 11);
  }, [location, editable, floating]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('مرورگر شما از موقعیت‌یاب پشتیبانی نمی‌کند.');
      return;
    }
    setGeoStatus('در حال دریافت موقعیت...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        onChange?.(next);
        mapRef.current?.setView([next.lat, next.lng], 16);
        setGeoStatus(null);
      },
      () => {
        setGeoStatus('دسترسی به موقعیت مکانی داده نشد؛ روی نقشه کلیک کنید.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {CITY_PRESETS.map((city) => (
              <button
                key={city.name}
                type="button"
                onClick={() => {
                  const next = { lat: city.lat, lng: city.lng };
                  onChange?.(next);
                  mapRef.current?.setView([next.lat, next.lng], 13);
                }}
                className="px-3 py-1.5 rounded-xl glass-btn text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {city.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            className="px-3.5 py-1.5 rounded-xl glass-btn-primary text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5" />
            موقعیت فعلی من
          </button>
        </div>
      )}

      {geoStatus && (
        <p className="text-xs text-teal-700 dark:text-cyan-300">{geoStatus}</p>
      )}

      <div className="p-1.5 rounded-2xl glass-well">
        <div
          ref={containerRef}
          className={`w-full ${heightClass} rounded-xl overflow-hidden bg-stone-100 dark:bg-slate-900 z-0`}
        />
      </div>

      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-teal-700 dark:text-cyan-300" />
            {location ? (
              <span className="tabular-nums-fa">
                مختصات انتخاب‌شده:{' '}
                <span dir="ltr">
                  {toPersianDigits(location.lat.toFixed(5))},{' '}
                  {toPersianDigits(location.lng.toFixed(5))}
                </span>
              </span>
            ) : (
              <span>برای انتخاب موقعیت، روی نقشه ضربه بزنید یا پین را بکشید</span>
            )}
          </span>

          {location && (
            <button
              type="button"
              onClick={() => onChange?.(undefined)}
              className="text-rose-600 hover:underline inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              حذف پین نقشه
            </button>
          )}
        </div>
      )}
    </div>
  );
};
