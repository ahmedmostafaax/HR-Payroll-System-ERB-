"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Search, Navigation, Loader2 } from "lucide-react";

interface MapPickerProps {
  latitude: number | null;
  longitude: number | null;
  address?: string;
  radiusMeters?: number | null;
  onLocationSelect: (lat: number, lng: number, address?: string) => void;
  height?: string;
}

declare global {
  interface Window {
    L: any;
  }
}

export default function MapPicker({
  latitude,
  longitude,
  address = "",
  radiusMeters = 500,
  onLocationSelect,
  height = "320px",
}: MapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerInstanceRef = useRef<any>(null);
  const circleInstanceRef = useRef<any>(null);

  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState(address);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  // Default center: Cairo, Egypt if no coordinates provided
  const defaultLat = latitude && !isNaN(latitude) ? latitude : 30.0444;
  const defaultLng = longitude && !isNaN(longitude) ? longitude : 31.2357;

  // Load Leaflet JS & CSS dynamically
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (window.L) {
      setIsMapLoaded(true);
      return;
    }

    const cssLink = document.createElement("link");
    cssLink.rel = "stylesheet";
    cssLink.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(cssLink);

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => {
      setIsMapLoaded(true);
    };
    document.body.appendChild(script);

    return () => {
      // Clean up script/css if needed
    };
  }, []);

  // Reverse geocode to get address string from lat/lng
  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=ar,en`
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          setSearchQuery(data.display_name);
          return data.display_name;
        }
      }
    } catch (err) {
      console.warn("Reverse geocoding error:", err);
    }
    return undefined;
  };

  // Initialize Map once Leaflet is loaded
  useEffect(() => {
    if (!isMapLoaded || !mapContainerRef.current || mapInstanceRef.current) return;

    const L = window.L;

    // Create custom pin icon
    const customIcon = L.divIcon({
      className: "custom-map-marker",
      html: `
        <div style="
          background-color: #3b82f6;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.5);
          border: 2px solid #ffffff;
          cursor: pointer;
        ">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
    });

    const map = L.map(mapContainerRef.current).setView([defaultLat, defaultLng], 13);
    mapInstanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([defaultLat, defaultLng], {
      draggable: true,
      icon: customIcon,
    }).addTo(map);
    markerInstanceRef.current = marker;

    // Create geofence radius circle overlay
    const rad = radiusMeters && radiusMeters > 0 ? radiusMeters : 500;
    const circle = L.circle([defaultLat, defaultLng], {
      radius: rad,
      color: "#2563eb",
      fillColor: "#3b82f6",
      fillOpacity: 0.18,
      weight: 2,
      dashArray: "6, 6",
    }).addTo(map);
    circleInstanceRef.current = circle;

    // Handle map click
    map.on("click", async (e: any) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      circle.setLatLng([lat, lng]);
      const addr = await reverseGeocode(lat, lng);
      onLocationSelect(lat, lng, addr);
    });

    // Handle marker drag end
    marker.on("dragend", async () => {
      const position = marker.getLatLng();
      circle.setLatLng(position);
      const addr = await reverseGeocode(position.lat, position.lng);
      onLocationSelect(position.lat, position.lng, addr);
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isMapLoaded]);

  // Update map view and circle when coordinates or radius change
  useEffect(() => {
    if (!mapInstanceRef.current || !markerInstanceRef.current) return;
    const L = window.L;

    if (latitude !== null && longitude !== null && !isNaN(latitude) && !isNaN(longitude)) {
      const currentMarkerPos = markerInstanceRef.current.getLatLng();
      if (
        Math.abs(currentMarkerPos.lat - latitude) > 0.00001 ||
        Math.abs(currentMarkerPos.lng - longitude) > 0.00001
      ) {
        markerInstanceRef.current.setLatLng([latitude, longitude]);
        if (circleInstanceRef.current) {
          circleInstanceRef.current.setLatLng([latitude, longitude]);
        }
        mapInstanceRef.current.setView([latitude, longitude], 14);
      }
    }

    if (circleInstanceRef.current) {
      const rad = radiusMeters && radiusMeters > 0 ? radiusMeters : 500;
      circleInstanceRef.current.setRadius(rad);
    }
  }, [latitude, longitude, radiusMeters]);

  // Search location using Nominatim API
  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}&accept-language=ar,en&limit=1`
      );
      if (res.ok) {
        const results = await res.json();
        if (results && results.length > 0) {
          const first = results[0];
          const lat = parseFloat(first.lat);
          const lng = parseFloat(first.lon);

          if (mapInstanceRef.current && markerInstanceRef.current) {
            markerInstanceRef.current.setLatLng([lat, lng]);
            mapInstanceRef.current.setView([lat, lng], 15);
          }

          onLocationSelect(lat, lng, first.display_name);
        }
      }
    } catch (err) {
      console.warn("Location search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  // Get current device GPS location
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("الجي بي إس غير مدعوم في متصفحك");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        if (mapInstanceRef.current && markerInstanceRef.current) {
          markerInstanceRef.current.setLatLng([lat, lng]);
          mapInstanceRef.current.setView([lat, lng], 16);
        }

        const addr = await reverseGeocode(lat, lng);
        onLocationSelect(lat, lng, addr);
        setIsLocating(false);
      },
      (err) => {
        console.warn("Geolocation error:", err);
        alert("تعذر تحديد موقعك الحالي. تيقن من تفعيل صلاحيات الجي بي إس.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2">
      {/* Top Map Controls: Search & Geolocation */}
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2 min-w-[200px]">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن مكان/عنوان في الخريطة..."
              className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg pr-8 pl-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5" />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1 shrink-0"
          >
            {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "بحث"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleGetCurrentLocation}
          disabled={isLocating}
          className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 shrink-0 shadow-sm"
          title="تحديد موقعي الحالي بالجي بي إس"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Navigation className="w-3.5 h-3.5" />
          )}
          <span>موقعي الحالي</span>
        </button>
      </div>

      {/* Map Display Container */}
      <div
        className="relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner bg-slate-100 dark:bg-slate-950"
        style={{ height }}
      >
        {!isMapLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 dark:bg-slate-900/80 z-10">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>جاري تحميل الخريطة التفاعلية...</span>
            </div>
          </div>
        )}
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Bottom info helper */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
        <span className="flex items-center gap-1">
          <MapPin className="w-3 h-3 text-blue-500" />
          انقر في أي مكان في الخريطة أو اسحب المؤشر لتحديد موقع الشركة بالضبط.
        </span>
        {latitude !== null && longitude !== null && (
          <span className="font-mono text-blue-600 dark:text-blue-400">
            [{Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}]
          </span>
        )}
      </div>
    </div>
  );
}
