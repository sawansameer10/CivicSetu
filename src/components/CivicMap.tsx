import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getMarkerColor } from '../utils/civicLogic';
import type { ComplaintPriority, ComplaintStatus } from '../types/civic';

export interface MapComplaintPoint {
  id: string;
  complaintId: string;
  title: string;
  category: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  location: string;
  area?: string;
  latitude: number;
  longitude: number;
  departmentName?: string | null;
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(color: string, size = 30): L.DivIcon {
  return L.divIcon({
    className: 'civicsetu-marker',
    html: `<svg width="${size}" height="${size + 8}" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 6px rgba(18,59,50,0.32));">
      <path d="M16 1C7.716 1 1 7.716 1 16C1 27 16 39 16 39C16 39 31 27 31 16C31 7.716 24.284 1 16 1Z" fill="${color}" stroke="#FFFFFF" stroke-width="2.2"/>
      <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF"/>
    </svg>`,
    iconSize: [size, size + 8],
    iconAnchor: [size / 2, size + 6],
    popupAnchor: [0, -(size + 2)],
  });
}

interface CivicMapProps {
  points?: MapComplaintPoint[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  onSelectComplaint?: (id: string) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  className?: string;
}

export function CivicMap({
  points = [],
  center = [23.2313, 77.4126],
  zoom = 12,
  heightClass = 'h-[480px]',
  onSelectComplaint,
  pickerMode = false,
  pickedCoords = null,
  onPickLocation,
  className = '',
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectComplaint);
  const onPickRef = useRef(onPickLocation);

  onSelectRef.current = onSelectComplaint;
  onPickRef.current = onPickLocation;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (pickerMode) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickRef.current?.({
          lat: Math.round(e.latlng.lat * 100000) / 100000,
          lng: Math.round(e.latlng.lng * 100000) / 100000,
        });
      });
    }

    // Ensure tiles size correctly after CSS layout settles
    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      pickMarkerRef.current = null;
    };
  }, [pickerMode]);

  // Update markers for view mode
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || pickerMode) return;

    layer.clearLayers();
    const bounds: Array<[number, number]> = [];

    for (const point of points) {
      if (
        typeof point.latitude !== 'number' ||
        typeof point.longitude !== 'number' ||
        Number.isNaN(point.latitude) ||
        Number.isNaN(point.longitude)
      ) {
        continue;
      }

      const color = getMarkerColor(point);
      const marker = L.marker([point.latitude, point.longitude], {
        icon: createPinIcon(color),
      });

      const safeCode = escapeHtml(point.complaintId);
      const safeTitle = escapeHtml(point.title);
      const safeCategory = escapeHtml(point.category);
      const safeStatus = escapeHtml(point.status);
      const safePriority = escapeHtml(point.priority);
      const safeLoc = escapeHtml(point.location);
      const safeId = escapeHtml(point.id);

      const popupHtml = `
        <div class="civicsetu-popup" style="min-width:210px;max-width:260px;font-family:'Inter',system-ui,sans-serif;">
          <div class="civicsetu-popup-meta" style="font-size:11px;font-family:'JetBrains Mono',monospace;margin-bottom:4px;">
            ${safeCode} · ${safePriority}
          </div>
          <div class="civicsetu-popup-title" style="font-size:13.5px;font-weight:700;line-height:1.3;margin-bottom:6px;">
            ${safeTitle}
          </div>
          <div class="civicsetu-popup-cat" style="font-size:12px;margin-bottom:4px;">
            ${safeCategory}
          </div>
          <div class="civicsetu-popup-loc" style="font-size:11.5px;margin-bottom:8px;">
            ${safeLoc}
          </div>
          <div class="civicsetu-popup-foot" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;">
            <span style="font-size:11.5px;font-weight:600;color:${color};">${safeStatus}</span>
            ${
              onSelectRef.current
                ? `<button type="button" data-civic-view="${safeId}" class="civicsetu-popup-btn" style="border:none;border-radius:6px;padding:4px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">View Details</button>`
                : ''
            }
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('popupopen', (evt) => {
        const el = evt.popup.getElement();
        const btn = el?.querySelector<HTMLButtonElement>(`[data-civic-view="${safeId}"]`);
        if (btn) {
          btn.onclick = () => onSelectRef.current?.(point.id);
        }
      });

      marker.addTo(layer);
      bounds.push([point.latitude, point.longitude]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], Math.max(zoom, 14));
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [points, pickerMode, zoom]);

  // Update pin for picker mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode) return;

    if (pickedCoords) {
      if (pickMarkerRef.current) {
        pickMarkerRef.current.setLatLng([pickedCoords.lat, pickedCoords.lng]);
      } else {
        pickMarkerRef.current = L.marker([pickedCoords.lat, pickedCoords.lng], {
          icon: createPinIcon('#4f46e5', 32),
          draggable: true,
        }).addTo(map);
        pickMarkerRef.current.on('dragend', () => {
          const pos = pickMarkerRef.current?.getLatLng();
          if (pos) {
            onPickRef.current?.({
              lat: Math.round(pos.lat * 100000) / 100000,
              lng: Math.round(pos.lng * 100000) / 100000,
            });
          }
        });
      }
      map.panTo([pickedCoords.lat, pickedCoords.lng]);
    }
  }, [pickedCoords, pickerMode]);

  return (
    <div
      ref={containerRef}
      data-testid="civic-map"
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#e5e9f2] dark:border-[#23293a] bg-[#e2e8f0] dark:bg-[#0f131d] ${className}`}
    />
  );
}
