"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";
import { Card, CardContent } from "./card";
import { MapPin, Loader2, Users, Globe } from "lucide-react";

// World map center and default zoom
const WORLD_CENTER: [number, number] = [20, 0];
const WORLD_ZOOM = 2;
const MIN_ZOOM = 2;
const MAX_ZOOM = 18;

// Fix untuk Leaflet marker icon di Next.js
const fixLeafletIcon = () => {
  if (typeof window !== "undefined") {
    // @ts-ignore
    delete L.Icon.Default.prototype._getIconUrl;
    
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png"
    });
  }
};

// Custom marker untuk menampilkan avatar pengguna
const createUserMarker = (avatarUrl: string | null, username: string, country: string | null) => {
  const defaultAvatar = "https://robohash.org/user.png";
  
  return L.divIcon({
    className: 'custom-user-marker',
    html: `
      <div class="relative group">
        <div class="w-10 h-10 bg-white rounded-full border-2 border-blue-500 shadow-lg overflow-hidden hover:border-green-500 transition-colors">
          <img src="${avatarUrl || defaultAvatar}" alt="${username}" class="w-full h-full object-cover" />
        </div>
        <div class="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2">
          <div class="w-2 h-2 bg-blue-500 rounded-full group-hover:bg-green-500 transition-colors"></div>
        </div>
        ${country && country !== "none" ? `
          <div class="absolute -bottom-1 -right-1 w-5 h-3 overflow-hidden rounded-sm border border-white shadow-sm">
            <span class="fi fi-${country.toLowerCase()} block w-full h-full"></span>
          </div>
        ` : ''}
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 40]
  });
};

// Tipe untuk pengguna
interface User {
  id: string;
  username: string;
  fullname?: string | null;
  avatar_url: string | null;
  country: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

// Tipe untuk pagination
interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// Tipe untuk response API
interface UsersResponse {
  users: User[];
  pagination: PaginationInfo;
}

interface WorldMapProps {
  title?: string;
  height?: string;
  maxUsers?: number;
  countryFilter?: string;
  searchTerm?: string;
}

export default function WorldMap({ 
  title = "", 
  height = "500px",
  maxUsers = 100,
  countryFilter = "all",
  searchTerm = ""
}: WorldMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerClusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [currentZoom, setCurrentZoom] = useState(WORLD_ZOOM);
  const [currentBounds, setCurrentBounds] = useState<L.LatLngBounds | null>(null);

  // Cache untuk menyimpan data yang sudah dimuat
  const [cache, setCache] = useState<Map<string, UsersResponse>>(new Map());

  // Fungsi untuk fetch data pengguna dengan lokasi yang dioptimasi
  const fetchUsers = useCallback(async (
    page: number = 1,
    limit: number = maxUsers,
    bounds?: L.LatLngBounds,
    zoom?: number,
    country?: string,
    search?: string
  ) => {
    try {
      setLoading(true);
      
      // Buat cache key berdasarkan parameter
      const boundsStr = bounds ? 
        `${bounds.getNorth()},${bounds.getSouth()},${bounds.getEast()},${bounds.getWest()}` : 
        '';
      const cacheKey = `page-${page}-limit-${limit}-bounds-${boundsStr}-zoom-${zoom || currentZoom}-country-${country || 'all'}-search-${search || ''}`;
      
      // Cek cache terlebih dahulu
      if (cache.has(cacheKey)) {
        const cachedData = cache.get(cacheKey)!;
        setUsers(cachedData.users);
        setPagination(cachedData.pagination);
        setLoading(false);
        return;
      }
      
      // Buat URL dengan parameter
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        zoom: (zoom || currentZoom).toString()
      });
      
      if (bounds) {
        params.set('bounds', boundsStr);
      }
      
      if (country && country !== 'all') {
        params.set('country', country);
      }
      
      if (search && search.trim()) {
        params.set('search', search.trim());
      }
      
      const res = await fetch(`/api/users/locations?${params}`);
      
      if (!res.ok) {
        throw new Error('Gagal mengambil data pengguna');
      }
      
      const data: UsersResponse = await res.json();
      
      // Simpan ke cache
      setCache(prev => new Map(prev.set(cacheKey, data)));
      
      setUsers(data.users || []);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError('Gagal memuat data pengguna');
    } finally {
      setLoading(false);
    }
  }, [maxUsers, currentZoom, cache]);

  // Effect untuk fetch data awal dan ketika filter berubah
  useEffect(() => {
    fetchUsers(1, maxUsers, undefined, currentZoom, countryFilter, searchTerm);
  }, [fetchUsers, countryFilter, searchTerm]);

  // Effect untuk throttled update ketika map berubah
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    
    const handleMapUpdate = () => {
      timeoutId = setTimeout(() => {
        if (mapInstanceRef.current) {
          const bounds = mapInstanceRef.current.getBounds();
          const zoom = mapInstanceRef.current.getZoom();
          setCurrentBounds(bounds);
          setCurrentZoom(zoom);
          
          // Fetch data baru berdasarkan viewport saat ini (hanya jika zoom >= 5)
          if (zoom >= 5) {
            fetchUsers(1, maxUsers, bounds, zoom, countryFilter, searchTerm);
          }
        }
      }, 1000); // Throttle selama 1 detik untuk performa optimal
    };

    if (mapInstanceRef.current) {
      mapInstanceRef.current.on('moveend', handleMapUpdate);
      mapInstanceRef.current.on('zoomend', handleMapUpdate);
    }

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.off('moveend', handleMapUpdate);
        mapInstanceRef.current.off('zoomend', handleMapUpdate);
      }
    };
  }, [fetchUsers, maxUsers, countryFilter, searchTerm]);

  useEffect(() => {
    // Fix Leaflet icon issue
    fixLeafletIcon();
    
    if (!mapRef.current) return;
    
    // Hanya initialize map ketika belum ada instance
    if (!mapInstanceRef.current) {
      // Buat map baru
      const map = L.map(mapRef.current, {
        center: WORLD_CENTER,
        zoom: WORLD_ZOOM,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        worldCopyJump: true,
        maxBounds: [
          [-90, -180], // South-west corner
          [90, 180]    // North-east corner
        ],
        maxBoundsViscosity: 1.0
      });
      
      // Tambahkan OpenStreetMap tile layer dengan style yang lebih baik
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: MAX_ZOOM,
        tileSize: 256,
        zoomOffset: 0
      }).addTo(map);

      // Inisialisasi marker cluster group dengan konfigurasi optimal
      const markerClusterGroup = (L as any).markerClusterGroup({
        iconCreateFunction: function(cluster: any) {
          const count = cluster.getChildCount();
          let className = 'marker-cluster-small';
          let size = 30;
          
          if (count < 10) {
            className = 'marker-cluster-small';
            size = 30;
          } else if (count < 50) {
            className = 'marker-cluster-medium'; 
            size = 35;
          } else if (count < 100) {
            className = 'marker-cluster-large';
            size = 40;
          } else {
            className = 'marker-cluster-extra-large';
            size = 45;
          }
          
          return L.divIcon({
            html: `<div><span>${count}</span></div>`,
            className: `marker-cluster ${className}`,
            iconSize: L.point(size, size)
          });
        },
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
        maxClusterRadius: 80,
        disableClusteringAtZoom: 15,
        animateAddingMarkers: false // Improve performance
      });
      
      map.addLayer(markerClusterGroup);
      markerClusterGroupRef.current = markerClusterGroup;
      
      // Simpan instance map untuk cleanup
      mapInstanceRef.current = map;
    }
    
    // Update markers ketika data user berubah
    if (mapInstanceRef.current && markerClusterGroupRef.current && users.length > 0) {
      const clusterGroup = markerClusterGroupRef.current;
      
      // Hapus semua marker dari cluster group
      clusterGroup.clearLayers();
      
      // Batch process markers untuk performa
      const markers: L.Marker[] = [];
      
      users.forEach(user => {
        if (user.latitude && user.longitude) {
          const marker = L.marker([user.latitude, user.longitude], {
            icon: createUserMarker(user.avatar_url, user.username, user.country)
          });
          
          // Tambahkan popup dengan info user yang lebih kaya
          marker.bindPopup(`
            <div class="p-3 min-w-[220px]">
              <div class="flex items-center gap-3 mb-3">
                <img 
                  src="${user.avatar_url || `https://robohash.org/${encodeURIComponent(user.username)}.png`}" 
                  alt="${user.username}"
                  class="w-10 h-10 rounded-full object-cover border-2 border-blue-300 shadow-sm"
                  onerror="this.src='https://robohash.org/${encodeURIComponent(user.username)}.png'"
                />
                <div>
                  <div class="font-bold text-sm text-gray-800">${user.username}</div>
                  ${user.fullname ? `<div class="text-xs text-gray-600">${user.fullname}</div>` : ''}
                </div>
                ${user.country && user.country !== "none" ? `
                  <span class="fi fi-${user.country.toLowerCase()} ml-auto" style="font-size: 1.2em; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.2);"></span>
                ` : ''}
              </div>
              ${user.address ? `
                <div class="text-xs text-gray-600 mb-1 flex items-center">
                  <svg class="w-3 h-3 mr-1 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd"></path>
                  </svg>
                  ${user.address}
                </div>
              ` : ''}
              <div class="text-xs text-gray-500 flex items-center">
                <svg class="w-3 h-3 mr-1 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" clip-rule="evenodd"></path>
                </svg>
                Lat: ${user.latitude.toFixed(4)}, Lng: ${user.longitude.toFixed(4)}
              </div>
            </div>
          `);
          
          markers.push(marker);
        }
      });
      
      // Add all markers at once for better performance
      clusterGroup.addLayers(markers);
    }

    // Cleanup function
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (markerClusterGroupRef.current) {
        markerClusterGroupRef.current = null;
      }
    };
  }, [users]);

  return (
    <Card className="bg-white border-gray-200 shadow-lg h-full">
      <CardContent className="p-0">
        
        {loading ? (
          <div className="flex flex-col items-center justify-center h-[400px]">
            <Loader2 className="h-8 w-8 text-blue-500 animate-spin mb-3" />
            <p className="text-sm text-gray-500">Memuat peta dunia...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-[400px] text-red-500">
            <MapPin className="h-8 w-8 mb-2" />
            <p className="text-sm">{error}</p>
          </div>
        ) : (
          <div 
            ref={mapRef} 
            style={{ 
              height: pagination ? `calc(${height} - 56px)` : height, 
              width: "100%", 
              borderRadius: pagination ? "0 0 0.5rem 0.5rem" : "0.5rem",
              overflow: "hidden"
            }}
            className="border-gray-200 shadow-inner"
          />
        )}
      </CardContent>
    </Card>
  );
}
