"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Create beautiful custom marker icon
const createCustomMarkerIcon = () => {
  return L.divIcon({
    className: 'custom-marker-icon',
    html: `
      <div style="
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <svg 
          width="80" 
          height="80" 
          viewBox="0 0 48 48" 
          fill="none" 
          xmlns="http://www.w3.org/2000/svg"
          style="filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.25));"
        >
          <!-- Main pin shape -->
          <path 
            d="M24 2C16.268 2 10 8.268 10 16C10 25.5 24 46 24 46C24 46 38 25.5 38 16C38 8.268 31.732 2 24 2Z" 
            fill="#EF4444"
          />
          <!-- Inner circle -->
          <circle 
            cx="24" 
            cy="16" 
            r="6" 
            fill="white"
          />
          <!-- Dot in center -->
          <circle 
            cx="24" 
            cy="16" 
            r="3" 
            fill="#DC2626"
          />
        </svg>
      </div>
    `,
    iconSize: [80, 80],
    iconAnchor: [40, 80],
    popupAnchor: [0, -80]
  });
};

export interface LocationMapProps {
  latitude: number;
  longitude: number;
  address?: string;
  height?: string;
  zoom?: number;
  disableZoomControl?: boolean;
}

export function LocationMap({
  latitude,
  longitude,
  address,
  height = "300px",
  zoom = 15,
  disableZoomControl = false
}: LocationMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // Initialize map only if it doesn't exist
    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        zoomControl: !disableZoomControl
      }).setView([latitude, longitude], zoom);
      
      // Add OpenStreetMap tile layer
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);

      // Create custom icon
      const customIcon = createCustomMarkerIcon();

      // Add marker for the location with custom icon
      const marker = L.marker([latitude, longitude], { icon: customIcon }).addTo(map);
      
      // Add popup with address if provided
      if (address) {
        marker.bindPopup(`
          <div class="location-popup-content">
            ${address}
          </div>
        `).openPopup();
      }
      
      // Store map instance for cleanup
      mapInstanceRef.current = map;
    } else {
      // If map already exists, just update the view and marker
      const map = mapInstanceRef.current;
      map.setView([latitude, longitude], zoom);
      
      // Clear existing markers
      map.eachLayer((layer) => {
        if (layer instanceof L.Marker) {
          map.removeLayer(layer);
        }
      });
      
      // Create custom icon
      const customIcon = createCustomMarkerIcon();
      
      // Add new marker with custom icon
      const marker = L.marker([latitude, longitude], { icon: customIcon }).addTo(map);
      
      // Add popup with address if provided
      if (address) {
        marker.bindPopup(`
          <div class="location-popup-content">
            ${address}
          </div>
        `).openPopup();
      }
    }

    // Cleanup function
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [latitude, longitude, address, zoom]);

  return (
    <>
      <style dangerouslySetInnerHTML={{
        __html: `
          .custom-marker-icon {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
          }
          .custom-marker-icon svg {
            display: block;
          }
          .leaflet-div-icon {
            background: transparent !important;
            border: none !important;
          }
          .location-popup-content {
            padding: 6px 12px;
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 14px;
            color: #1f2937;
            font-weight: 500;
            min-width: 180px;
            max-width: 220px;
          }
          @media (min-width: 768px) {
            .location-popup-content {
              min-width: 250px;
              max-width: 350px;
            }
          }
        `
      }} />
      <div 
        ref={mapRef} 
        style={{ 
          height, 
          width: "100%", 
          borderRadius: "0.75rem",
          overflow: "hidden"
        }}
        className="border-2 border-gray-200"
      />
    </>
  );
} 