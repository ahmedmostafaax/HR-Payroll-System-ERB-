"use client";

import React, { useEffect, useRef } from "react";
import { X, MapPin, ExternalLink, Globe, Phone, Mail, Building2 } from "lucide-react";
import type { Company } from "@/lib/services/entities";

interface CompanyMapModalProps {
  company: Company | null;
  isOpen: boolean;
  onClose: () => void;
}

declare global {
  interface Window {
    L: any;
  }
}

export default function CompanyMapModal({ company, isOpen, onClose }: CompanyMapModalProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!isOpen || !company || !company.latitude || !company.longitude) return;

    // Load Leaflet dynamically if not loaded
    const initMap = () => {
      if (!window.L || !mapRef.current) return;
      const L = window.L;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const lat = Number(company.latitude);
      const lng = Number(company.longitude);

      const map = L.map(mapRef.current).setView([lat, lng], 15);
      mapInstanceRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const customIcon = L.divIcon({
        className: "custom-map-marker",
        html: `
          <div style="
            background-color: #2563eb;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 14px rgba(37, 99, 235, 0.6);
            border: 3px solid #ffffff;
          ">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
      });

      const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);
      const rad = company.geofence_radius_meters && company.geofence_radius_meters > 0 ? company.geofence_radius_meters : 500;
      L.circle([lat, lng], {
        radius: rad,
        color: "#2563eb",
        fillColor: "#3b82f6",
        fillOpacity: 0.18,
        weight: 2,
        dashArray: "6, 6",
      }).addTo(map);

      marker.bindPopup(`
        <div style="text-align: right; direction: rtl; font-family: system-ui;">
          <h4 style="margin: 0 0 4px; font-weight: bold; color: #1e293b;">${company.name}</h4>
          <p style="margin: 0 0 4px; font-size: 12px; color: #64748b;">${company.address || "موقع الشركة"}</p>
          <span style="font-size: 11px; color: #2563eb; font-weight: 600;">نطاق التسجيل المسموح: ${rad} متر</span>
        </div>
      `).openPopup();
    };

    if (window.L) {
      setTimeout(initMap, 100);
    } else {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = () => setTimeout(initMap, 100);
      document.body.appendChild(script);

      const cssLink = document.createElement("link");
      cssLink.rel = "stylesheet";
      cssLink.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(cssLink);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isOpen, company]);

  if (!isOpen || !company) return null;

  const lat = company.latitude ? Number(company.latitude) : null;
  const lng = company.longitude ? Number(company.longitude) : null;

  const googleMapsUrl = lat && lng ? `https://www.google.com/maps?q=${lat},${lng}` : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">{company.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-blue-500" />
                <span>{company.address || "غير محدد"}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Map Container */}
        <div className="relative w-full h-[340px] bg-slate-100 dark:bg-slate-950">
          {lat && lng ? (
            <div ref={mapRef} className="w-full h-full" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center gap-2">
              <MapPin className="w-10 h-10 stroke-[1.5]" />
              <p className="text-sm font-medium">لم يتم تحديد إحداثيات الجي بي إس (GPS) لهذه الشركة بعد.</p>
            </div>
          )}
        </div>

        {/* Footer Info & Actions */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            {company.phone && (
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {company.phone}
              </span>
            )}
            {company.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {company.email}
              </span>
            )}
            {lat && lng && (
              <span className="font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                GPS: {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح في Google Maps</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl transition-colors"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
