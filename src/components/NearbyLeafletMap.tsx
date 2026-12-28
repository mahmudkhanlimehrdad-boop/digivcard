import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { CardLocation, GuildType, NearbyCardItem } from '../types';

interface NearbyLeafletMapProps {
  center: CardLocation;
  radiusKm: number;
  items: NearbyCardItem[];
  selectedId: string | null;
  onChangeCenter: (next: CardLocation) => void;
  onSelectCard: (cardId: string) => void;
}

const GUILD_COLORS: Record<GuildType, string> = {
  personal: '#06b6d4',
  restaurant: '#ea580c',
  clinic: '#0284c7',
  shop: '#0f766e',
  salon: '#db2777',
  lawyer: '#4f46e5',
  freelancer: '#7c3aed',
  realestate: '#b45309',
  auto: '#dc2626',
  bakery: '#d97706',
  pharmacy: '#059669',
  gold: '#ca8a04',
  construction: '#9a3412',
  academy: '#2563eb',
  fitness: '#16a34a',
  electronics: '#0891b2',
  photography: '#9333ea',
  travel: '#0d9488',
  other: '#475569',
};

function createCenterIcon(): L.DivIcon {
  return L.divIcon({
    className: 'kartnegar-search-center',
    html: `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(15,118,110,0.22);border:2px solid #0f766e;"></div>
      <div style="width:12px;height:12px;border-radius:9999px;background:#0f766e;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
    </div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createCardPinIcon(
  guild: GuildType,
  isSelected: boolean,
  label: string
): L.DivIcon {
  const bg = GUILD_COLORS[guild] || '#0f766e';
  const size = isSelected ? 40 : 32;
  const scaleRing = isSelected
    ? 'box-shadow:0 0 0 4px rgba(15,118,110,0.35),0 6px 14px rgba(0,0,0,0.35);transform:scale(1.08);'
    : 'box-shadow:0 4px 10px rgba(0,0,0,0.28);';
  const shortChar = escapeHtml((label || 'ک').trim().charAt(0));

  return L.divIcon({
    className: 'kartnegar-nearby-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#fff;border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;font-family:Vazirmatn,sans-serif;font-weight:800;font-size:${
      isSelected ? 14 : 12
    }px;${scaleRing}transition:transform 0.15s ease;">${shortChar}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
  });
}

function zoomForRadius(radiusKm: number): number {
  if (radiusKm <= 0.08) return 18;
  if (radiusKm <= 0.25) return 17;
  if (radiusKm <= 0.6) return 16;
  if (radiusKm <= 1.2) return 15;
  if (radiusKm <= 3) return 14;
  if (radiusKm <= 6) return 13;
  if (radiusKm <= 12) return 12;
  return 11;
}

export const NearbyLeafletMap: React.FC<NearbyLeafletMapProps> = ({
  center,
  radiusKm,
  items,
  selectedId,
  onChangeCenter,
  onSelectCard,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const onChangeCenterRef = useRef(onChangeCenter);
  onChangeCenterRef.current = onChangeCenter;

  const onSelectCardRef = useRef(onSelectCard);
  onSelectCardRef.current = onSelectCard;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: zoomForRadius(radiusKm),
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const circle = L.circle([center.lat, center.lng], {
      radius: radiusKm * 1000,
      color: '#0f766e',
      weight: 1.5,
      dashArray: '6 5',
      fillColor: '#0f766e',
      fillOpacity: 0.08,
    }).addTo(map);
    radiusCircleRef.current = circle;

    const centerMarker = L.marker([center.lat, center.lng], {
      icon: createCenterIcon(),
      draggable: true,
      zIndexOffset: 500,
    }).addTo(map);

    centerMarker.bindTooltip('مرکز جستجو (قابل جابجایی)', {
      direction: 'top',
      offset: [0, -14],
    });

    centerMarker.on('dragend', () => {
      const pos = centerMarker.getLatLng();
      onChangeCenterRef.current({
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      });
    });
    centerMarkerRef.current = centerMarker;

    const layer = L.layerGroup().addTo(map);
    markersLayerRef.current = layer;

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChangeCenterRef.current({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    });

    mapRef.current = map;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      centerMarkerRef.current = null;
      radiusCircleRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync search center & radius circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    centerMarkerRef.current?.setLatLng([center.lat, center.lng]);
    if (radiusCircleRef.current) {
      radiusCircleRef.current.setLatLng([center.lat, center.lng]);
      radiusCircleRef.current.setRadius(radiusKm * 1000);
    }
    map.setView([center.lat, center.lng], zoomForRadius(radiusKm), {
      animate: true,
    });
  }, [center.lat, center.lng, radiusKm]);

  // Sync card markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    items.forEach((item) => {
      const isSelected = item.id === selectedId;
      const marker = L.marker([item.location.lat, item.location.lng], {
        icon: createCardPinIcon(item.guild, isSelected, item.fullName),
        zIndexOffset: isSelected ? 400 : 100,
      });

      const popupHtml = `<div style="font-family:Vazirmatn,sans-serif;direction:rtl;text-align:right;min-width:160px;">
        <div style="font-weight:800;font-size:13px;color:#0f172a;">${escapeHtml(item.fullName)}</div>
        <div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(item.jobTitle)}</div>
        ${item.floatingLocation ? `<div style="font-size:10px;font-weight:700;color:#0891b2;margin-top:3px;">موقعیت مکانی شناور (لحظه‌ای)</div>` : ''}
        <div style="font-size:11px;font-weight:700;color:#0f766e;margin-top:4px;">فاصله: ${escapeHtml(item.distanceLabelFa)}</div>
      </div>`;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        onSelectCardRef.current(item.id);
      });
      marker.addTo(layer);

      if (isSelected) {
        marker.openPopup();
      }
    });
  }, [items, selectedId]);

  return (
    <div className="p-1.5 rounded-3xl glass-well">
      <div
        ref={containerRef}
        className="w-full h-[300px] sm:h-[400px] lg:h-[460px] rounded-2xl overflow-hidden bg-stone-100 dark:bg-slate-900 z-0"
      />
    </div>
  );
};
