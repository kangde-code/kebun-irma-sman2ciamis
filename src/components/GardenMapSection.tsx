import React, {useEffect, useRef, useState} from 'react';
import L from 'leaflet';
import {Compass, Copy, ExternalLink, MapPin, Navigation} from 'lucide-react';
import type {GardenPlotPin, GardenState} from '../types/garden';

interface GardenMapSectionProps {
  state: GardenState;
  isOnline: boolean;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDirection(lat1: number, lon1: number, lat2: number, lon2: number): string {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  const deg = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
  return `${Math.round(deg)}° (${dirs[Math.round(deg / 45) % 8]})`;
}

export const GardenMapSection: React.FC<GardenMapSectionProps> = ({state, isOnline}) => {
  const [mapMode, setMapMode] = useState<'offline' | 'online'>(isOnline ? 'online' : 'offline');
  const [selectedPin, setSelectedPin] = useState<GardenPlotPin>(state.plotPins[0]);
  const [userGps, setUserGps] = useState<{lat: number; lng: number; accuracy: number} | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [copiedCoord, setCopiedCoord] = useState(false);
  const leafletContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (mapMode !== 'online' || !leafletContainerRef.current) {
      return;
    }

    if (leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
    }

    const map = L.map(leafletContainerRef.current, {
      center: [selectedPin.lat, selectedPin.lng],
      zoom: 19,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 20,
    }).addTo(map);

    state.plotPins.forEach((pin) => {
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius: 9,
        color: '#14532D',
        weight: 2,
        fillColor: pin.category === 'bedengan' ? '#16A34A' : '#D97706',
        fillOpacity: 0.9,
      }).addTo(map);

      marker.bindTooltip(`${pin.label} · ${pin.name}`, {direction: 'top'});
      marker.on('click', () => setSelectedPin(pin));
    });

    if (userGps) {
      L.circleMarker([userGps.lat, userGps.lng], {
        radius: 8,
        color: '#1D4ED8',
        weight: 2,
        fillColor: '#3B82F6',
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindTooltip('Lokasi Anda Saat Ini');
    }

    leafletMapRef.current = map;

    return () => {
      map.remove();
      leafletMapRef.current = null;
    };
  }, [mapMode, state.plotPins, selectedPin.lat, selectedPin.lng, userGps]);

  const handleGetGps = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Perangkat ini tidak mendukung sensor GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
      },
      () => {
        setGpsError('Izin lokasi belum diberikan atau sinyal GPS lemah.');
      },
      {enableHighAccuracy: true, timeout: 10000},
    );
  };

  const distanceToPin = userGps
    ? Math.round(haversineMeters(userGps.lat, userGps.lng, selectedPin.lat, selectedPin.lng))
    : null;
  const bearingToPin = userGps
    ? bearingDirection(userGps.lat, userGps.lng, selectedPin.lat, selectedPin.lng)
    : null;

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            Peta Lokasi Lahan Kebun (Online & Mode Terpencil Offline)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {state.metadata.locationName} · Koordinat{' '}
            <span className="font-mono">
              {state.metadata.coordinates.lat}, {state.metadata.coordinates.lng}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMapMode('offline')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mapMode === 'offline'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Denah Lahan Offline
            </button>
            <button
              type="button"
              onClick={() => setMapMode('online')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mapMode === 'online'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Peta OpenStreetMap
            </button>
          </div>
          <button
            type="button"
            onClick={handleGetGps}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Cek Posisi GPS Saya
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {mapMode === 'online' ? (
            <div className="rounded-xl overflow-hidden border border-slate-200">
              {!isOnline && (
                <div className="bg-amber-50 border-b border-amber-200 px-3 py-2 text-xs text-amber-900">
                  Koneksi offline terdeteksi — jika peta jalan belum tercache, beralih ke Denah Lahan Offline untuk navigasi penuh tanpa sinyal.
                </div>
              )}
              <div ref={leafletContainerRef} className="w-full h-[280px] sm:h-[360px] lg:h-[420px] bg-slate-100" />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-[#F4F8F4] p-4">
              <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                <span className="font-semibold text-emerald-900">
                  Denah Topografi Kebun IRMA (Tersimpan Offline)
                </span>
                <span className="font-mono">Skala Area ± 25m × 18m</span>
              </div>
              <svg
                viewBox="0 0 600 340"
                className="w-full h-auto rounded-lg border border-emerald-200/80 bg-[#EDF4ED]"
                role="img"
                aria-label="Denah lokasi bedengan kebun IRMA SMAN 2 Ciamis"
              >
                {[60, 120, 180, 240, 300, 360, 420, 480, 540].map((x) => (
                  <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={340} stroke="#D1E2D3" strokeWidth="1" />
                ))}
                {[60, 120, 180, 240, 300].map((y) => (
                  <line key={`hy-${y}`} x1={0} y1={y} x2={600} y2={y} stroke="#D1E2D3" strokeWidth="1" />
                ))}

                <g transform="translate(545, 45)">
                  <circle r="22" fill="#FFFFFF" stroke="#166534" strokeWidth="1.5" />
                  <path d="M0 -15 L5 0 L0 -4 L-5 0 Z" fill="#166534" />
                  <text y="-25" textAnchor="middle" className="fill-emerald-900 text-[10px] font-bold">
                    U
                  </text>
                </g>

                <rect x="40" y="55" width="120" height="72" rx="8" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
                <text x="100" y="95" textAnchor="middle" className="fill-slate-700 text-[11px] font-semibold">
                  Masjid Nurul Ihsan
                </text>
                <path d="M160 95 H 490 V 145" fill="none" stroke="#CBD5E1" strokeWidth="14" strokeLinecap="round" />
                <path d="M160 95 H 490 V 145" fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="6 4" />
                <text x="315" y="84" textAnchor="middle" className="fill-slate-600 text-[10px]">
                  Jalur Akses ± 35 meter
                </text>

                <rect x="195" y="135" width="90" height="58" rx="6" fill="#DCFCE7" stroke="#15803D" strokeWidth="2" />
                <rect x="305" y="135" width="90" height="58" rx="6" fill="#DCFCE7" stroke="#15803D" strokeWidth="2" />
                <rect x="415" y="135" width="90" height="58" rx="6" fill="#DCFCE7" stroke="#15803D" strokeWidth="2" />

                <rect x="95" y="210" width="115" height="65" rx="6" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
                <text x="152" y="264" textAnchor="middle" className="fill-amber-900 text-[10px] font-medium">
                  Rumah Semai & Kompos
                </text>

                {state.plotPins.map((pin) => {
                  const cx = (pin.xPct / 100) * 600;
                  const cy = (pin.yPct / 100) * 340;
                  const active = selectedPin.id === pin.id;
                  return (
                    <g
                      key={pin.id}
                      transform={`translate(${cx}, ${cy})`}
                      onClick={() => setSelectedPin(pin)}
                      className="cursor-pointer"
                    >
                      <circle
                        r={active ? 18 : 14}
                        fill={pin.category === 'bedengan' ? '#166534' : '#B45309'}
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                      />
                      <text
                        y="4"
                        textAnchor="middle"
                        className="fill-white text-[11px] font-mono font-bold"
                      >
                        {pin.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <div className="text-xs text-slate-500">Titik Terpilih</div>
            <div className="text-base font-semibold text-slate-900">{selectedPin.name}</div>
            <p className="text-xs text-slate-600 leading-relaxed">{selectedPin.description}</p>
            <div className="pt-2 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-700 space-y-1">
              <div>Lat: {selectedPin.lat}</div>
              <div>Lng: {selectedPin.lng}</div>
              <div className="text-emerald-800 font-medium">{selectedPin.status}</div>
            </div>

            {userGps && (
              <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-950 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Arah Kompas dari Posisi Anda
                </div>
                <div className="font-mono tabular-nums">
                  Jarak: {distanceToPin} meter · Arah: {bearingToPin}
                </div>
                <div className="text-[11px] text-emerald-800">
                  Akurasi GPS: ±{userGps.accuracy} m
                </div>
              </div>
            )}
            {gpsError && <div className="text-xs text-amber-700 mt-1">{gpsError}</div>}

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${selectedPin.lat}, ${selectedPin.lng}`);
                  setCopiedCoord(true);
                  setTimeout(() => setCopiedCoord(false), 2500);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                {copiedCoord ? 'Koordinat Tersalin' : 'Salin Koordinat'}
              </button>
              <a
                href={`https://www.openstreetmap.org/?mlat=${selectedPin.lat}&mlon=${selectedPin.lng}#map=19/${selectedPin.lat}/${selectedPin.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Buka Peta Luar
              </a>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {state.plotPins.map((pin) => (
              <button
                key={pin.id}
                type="button"
                onClick={() => setSelectedPin(pin)}
                className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-xs transition-colors min-h-[44px] ${
                  selectedPin.id === pin.id ? 'bg-emerald-50 text-emerald-950 font-semibold' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>
                  <span className="font-mono font-bold mr-2">{pin.label}</span>
                  {pin.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
