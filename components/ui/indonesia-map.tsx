"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";
import { Card, CardContent, CardHeader, CardTitle } from "./card";
import { MapPin, Loader2, Users } from "lucide-react";

// Koordinat center Indonesia
const INDONESIA_CENTER = [-2.5489, 118.0149];
const INDONESIA_ZOOM = 5;

// Daftar 38 provinsi di Indonesia dengan koordinat center
const INDONESIAN_PROVINCES = [
  { name: "Aceh", coordinates: [4.6951, 96.7494], code: "ID-AC" },
  { name: "Sumatera Utara", coordinates: [2.1154, 99.5451], code: "ID-SU" },
  { name: "Sumatera Barat", coordinates: [-0.7393, 100.8008], code: "ID-SB" },
  { name: "Riau", coordinates: [0.2933, 101.7068], code: "ID-RI" },
  { name: "Kepulauan Riau", coordinates: [3.9456, 108.1428], code: "ID-KR" },
  { name: "Jambi", coordinates: [-1.6101, 103.6131], code: "ID-JA" },
  { name: "Sumatera Selatan", coordinates: [-3.3194, 104.9144], code: "ID-SS" },
  { name: "Bangka Belitung", coordinates: [-2.7411, 106.4406], code: "ID-BB" },
  { name: "Bengkulu", coordinates: [-3.5778, 102.3464], code: "ID-BE" },
  { name: "Lampung", coordinates: [-4.5586, 105.4068], code: "ID-LA" },
  { name: "DKI Jakarta", coordinates: [-6.2088, 106.8456], code: "ID-JK" },
  { name: "Jawa Barat", coordinates: [-7.0909, 107.6689], code: "ID-JB" },
  { name: "Banten", coordinates: [-6.4058, 106.0640], code: "ID-BT" },
  { name: "Jawa Tengah", coordinates: [-7.1510, 110.1403], code: "ID-JT" },
  { name: "DI Yogyakarta", coordinates: [-7.7956, 110.3695], code: "ID-YO" },
  { name: "Jawa Timur", coordinates: [-7.5360, 112.2384], code: "ID-JI" },
  { name: "Bali", coordinates: [-8.3405, 115.0920], code: "ID-BA" },
  { name: "Nusa Tenggara Barat", coordinates: [-8.6529, 117.3616], code: "ID-NB" },
  { name: "Nusa Tenggara Timur", coordinates: [-8.6574, 121.0794], code: "ID-NT" },
  { name: "Kalimantan Barat", coordinates: [0.2787, 111.4753], code: "ID-KB" },
  { name: "Kalimantan Tengah", coordinates: [-1.6813, 113.3823], code: "ID-KT" },
  { name: "Kalimantan Selatan", coordinates: [-3.0926, 115.2838], code: "ID-KS" },
  { name: "Kalimantan Timur", coordinates: [0.5387, 116.4193], code: "ID-KI" },
  { name: "Kalimantan Utara", coordinates: [3.0731, 116.0414], code: "ID-KU" },
  { name: "Sulawesi Utara", coordinates: [0.6246, 123.9750], code: "ID-SA" },
  { name: "Gorontalo", coordinates: [0.6999, 122.4467], code: "ID-GO" },
  { name: "Sulawesi Tengah", coordinates: [-1.4300, 121.4456], code: "ID-ST" },
  { name: "Sulawesi Barat", coordinates: [-2.8441, 119.2321], code: "ID-SR" },
  { name: "Sulawesi Selatan", coordinates: [-3.6687, 119.9740], code: "ID-SN" },
  { name: "Sulawesi Tenggara", coordinates: [-4.1449, 122.1746], code: "ID-SG" },
  { name: "Maluku", coordinates: [-3.2385, 130.1453], code: "ID-MA" },
  { name: "Maluku Utara", coordinates: [1.5709, 127.8087], code: "ID-MU" },
  { name: "Papua", coordinates: [-4.2699, 138.0804], code: "ID-PA" },
  { name: "Papua Barat", coordinates: [-1.3361, 133.1747], code: "ID-PB" },
  { name: "Papua Selatan", coordinates: [-5.6816, 140.0350], code: "ID-PS" },
  { name: "Papua Tengah", coordinates: [-3.3194, 138.6763], code: "ID-PT" },
  { name: "Papua Pegunungan", coordinates: [-4.2478, 138.8164], code: "ID-PP" },
  { name: "Papua Barat Daya", coordinates: [-1.8267, 132.2515], code: "ID-PD" }
];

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
const createUserMarker = (avatarUrl: string | null, username: string) => {
  const defaultAvatar = "https://robohash.org/user.png";
  
  return L.divIcon({
    className: 'custom-user-marker',
    html: `
      <div class="relative group">
        <div class="w-10 h-10 bg-white rounded-full border-2 border-blue-500 shadow-lg overflow-hidden">
          <img src="${avatarUrl || defaultAvatar}" alt="${username}" class="w-full h-full object-cover" />
        </div>
        <div class="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2">
          <div class="w-2 h-2 bg-blue-500 rounded-full"></div>
        </div>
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
  avatar_url: string | null;
  country: string | null;
  location?: string | null;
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

interface IndonesiaMapProps {
  title?: string;
  height?: string;
  maxUsers?: number;
}

export default function IndonesiaMap({ 
  title = "", 
  height = "320px",
  maxUsers = 50
}: IndonesiaMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerClusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [currentZoom, setCurrentZoom] = useState(INDONESIA_ZOOM);
  const [currentBounds, setCurrentBounds] = useState<L.LatLngBounds | null>(null);

  // Cache untuk menyimpan data yang sudah dimuat
  const [cache, setCache] = useState<Map<string, UsersResponse>>(new Map());

  // Fungsi untuk fetch data pengguna dengan lokasi yang dioptimasi
  const fetchUsers = useCallback(async (
    page: number = 1,
    limit: number = maxUsers,
    bounds?: L.LatLngBounds,
    zoom?: number
  ) => {
    try {
      setLoading(true);
      
      // Buat cache key berdasarkan parameter
      const boundsStr = bounds ? 
        `${bounds.getNorth()},${bounds.getSouth()},${bounds.getEast()},${bounds.getWest()}` : 
        '';
      const cacheKey = `page-${page}-limit-${limit}-bounds-${boundsStr}-zoom-${zoom || currentZoom}`;
      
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

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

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
          
          // Fetch data baru berdasarkan viewport saat ini (hanya jika zoom >= 8)
          if (zoom >= 8) {
            fetchUsers(1, maxUsers, bounds, zoom);
          }
        }
      }, 500); // Throttle selama 500ms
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
  }, [fetchUsers, maxUsers]);

  useEffect(() => {
    // Fix Leaflet icon issue
    fixLeafletIcon();
    
    if (!mapRef.current) return;
    
    // Hanya initialize map ketika belum ada instance
    if (!mapInstanceRef.current) {
      // Buat map baru
      const map = L.map(mapRef.current, {
        center: INDONESIA_CENTER,
        zoom: INDONESIA_ZOOM,
        minZoom: 5,
        maxBounds: [
          [-11, 95], // South-west corner
          [6, 141]   // North-east corner
        ],
        maxBoundsViscosity: 1.0
      });
      
      // Tambahkan OpenStreetMap tile layer
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      // Tampilkan garis batas provinsi Indonesia
      INDONESIAN_PROVINCES.forEach(province => {
        // Tambahkan marker untuk setiap provinsi
        L.marker(province.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            className: 'province-marker',
            html: `<div class="flex items-center justify-center w-6 h-6 bg-gray-100 bg-opacity-70 rounded-full text-xs font-medium">${province.name.substring(0, 2)}</div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          })
        })
        .bindPopup(`<b>${province.name}</b>`)
        .addTo(map);
      });

      // Inisialisasi marker cluster group
      const markerClusterGroup = (L as any).markerClusterGroup({
        iconCreateFunction: function(cluster: any) {
          const count = cluster.getChildCount();
          let className = 'marker-cluster-small';
          
          if (count < 10) {
            className = 'marker-cluster-small';
          } else if (count < 100) {
            className = 'marker-cluster-medium'; 
          } else {
            className = 'marker-cluster-large';
          }
          
          return L.divIcon({
            html: `<div><span>${count}</span></div>`,
            className: `marker-cluster ${className}`,
            iconSize: L.point(40, 40)
          });
        },
        spiderfyOnMaxZoom: false,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
        maxClusterRadius: 50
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
      
      // Tambahkan marker untuk setiap user ke cluster group
      users.forEach(user => {
        if (user.latitude && user.longitude) {
          const marker = L.marker([user.latitude, user.longitude], {
            icon: createUserMarker(user.avatar_url, user.username)
          });
          
          // Tambahkan popup dengan info user yang lebih kaya
          marker.bindPopup(`
            <div class="p-3 min-w-[200px]">
              <div class="flex items-center gap-2 mb-2">
                <img 
                  src="${user.avatar_url || `https://robohash.org/${encodeURIComponent(user.username)}.png`}" 
                  alt="${user.username}"
                  class="w-8 h-8 rounded-full object-cover border-2 border-blue-300"
                  onerror="this.src='https://robohash.org/${encodeURIComponent(user.username)}.png'"
                />
                <div class="font-bold text-sm text-gray-800">${user.username}</div>
              </div>
              ${user.location ? `<div class="text-xs text-gray-600 mb-1">📍 ${user.location}</div>` : ''}
              ${user.country ? `<div class="text-xs text-gray-500">🌍 ${user.country}</div>` : ''}
            </div>
          `);
          
          clusterGroup.addLayer(marker);
        }
      });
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
    <Card className="bg-white/90 border-none shadow-md h-full">
      <CardContent className="p-0">
        {/* Header dengan info */}
        {pagination && (
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 rounded-t-lg">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-500" />
                <span className="text-gray-600">
                  Menampilkan {users.length} dari {pagination.total.toLocaleString()} pengguna
                </span>
              </div>
              {currentZoom < 8 && (
                <div className="text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded">
                  Zoom in untuk melihat lebih banyak pengguna
                </div>
              )}
            </div>
          </div>
        )}
        
        {loading ? (
          <div className="flex flex-col items-center justify-center h-[250px]">
            <Loader2 className="h-8 w-8 text-blue-500 animate-spin mb-2" />
            <p className="text-sm text-gray-500">Memuat peta...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-[250px] text-red-500">
            <p>{error}</p>
          </div>
        ) : (
          <div 
            ref={mapRef} 
            style={{ 
              height: pagination ? `calc(${height} - 50px)` : height, 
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