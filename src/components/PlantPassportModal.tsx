import React, {useEffect, useState} from 'react';
import {ArrowLeft, Droplets, Sun, Sprout, Clock, FlaskConical, QrCode} from 'lucide-react';
import QRCode from 'qrcode';
import {buildPlantQrUrl} from '../lib/qrUrl';
import type {DailyJournalEntry, PlantProfile} from '../types/garden';

interface PlantPassportModalProps {
  plant: PlantProfile | null;
  journals: DailyJournalEntry[];
  onClose: () => void;
}

export const PlantPassportModal: React.FC<PlantPassportModalProps> = ({
  plant,
  journals,
  onClose,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!plant) return;
    const scanUrl = buildPlantQrUrl(plant.slug);
    QRCode.toDataURL(scanUrl, {
      width: 240,
      margin: 2,
      color: {dark: '#14532D', light: '#FFFFFF'},
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [plant]);

  if (!plant) return null;

  const plantLogs = journals.filter((j) => j.plantId === plant.id);
  const latestLog = plantLogs[plantLogs.length - 1];
  const avgHeight = latestLog
    ? ((latestLog.sample1Cm + latestLog.sample2Cm + latestLog.sample3Cm) / 3).toFixed(1)
    : null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-[2px] p-4 sm:p-6 flex items-start justify-center">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white overflow-hidden my-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-emerald-900 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0"
              aria-label="Kembali ke aplikasi"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1 shrink-0">
              <img
                src="/assets/aistudio/images__1__848b234c.jpg"
                alt="Logo SMA Negeri 2 Ciamis"
                className="h-7 w-auto object-contain"
              />
              <span className="h-5 w-px bg-slate-200" aria-hidden="true" />
              <img
                src="/assets/aistudio/logo_irma_nurul_ihsan_72c5b009.png"
                alt="Logo IRMA Nurul Ihsan"
                className="h-7 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-emerald-200">
                Paspor Tanaman QR · Kebun Ekskul IRMA Nurul Ihsan SMAN 2 Ciamis
              </div>
              <h2 className="text-lg font-semibold truncate">
                {plant.name} <span className="italic font-normal">({plant.latinName})</span>
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25 whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            <div className="sm:col-span-7 rounded-xl overflow-hidden border border-slate-200 bg-emerald-50 aspect-[4/3]">
              <img
                src={plant.imageUrl}
                alt={`${plant.name} (${plant.latinName})`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="sm:col-span-5 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="text-xs text-slate-500">
                  {plant.plotName} · Siklus ke-{plant.cycleNumber} · Tahap {plant.stage}
                </div>
                <div className="text-base font-semibold text-slate-900 mt-1">{plant.variety}</div>
                <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                  Tanam: {plant.plantedDate} · Siklus Panen: {plant.harvestCycleDays} hari
                </div>
                {avgHeight && (
                  <div className="mt-2 text-xs font-medium text-emerald-800 font-mono tabular-nums">
                    Pantauan Terakhir: Tinggi {avgHeight} cm · {latestLog.leafCount} daun
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-3">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${plant.name}`}
                    className="w-20 h-20 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0">
                    <QrCode className="w-8 h-8 text-emerald-800" />
                  </div>
                )}
                <div className="text-xs text-slate-600 leading-relaxed">
                  <div className="font-semibold text-slate-900">Papan Nama QR Bedengan</div>
                  Pindai kode ini di lahan kebun untuk membaca asal-usul, nutrisi, dan siklus panen secara langsung.
                </div>
              </div>
            </div>
          </div>

          <section className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Asal Usul & Sejarah Botani</h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{plant.origin}</p>
          </section>

          <section className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Kebutuhan Nutrisi Khusus & Lingkungan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <FlaskConical className="w-3.5 h-3.5 text-emerald-700" /> pH Media & Pupuk
                </div>
                <p className="mt-1 text-slate-600">
                  pH {plant.nutritionNeeds.phRange}. {plant.nutritionNeeds.fertilizer}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Droplets className="w-3.5 h-3.5 text-emerald-700" /> Kebutuhan Air
                </div>
                <p className="mt-1 text-slate-600">{plant.nutritionNeeds.wateringFrequency}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Sun className="w-3.5 h-3.5 text-amber-600" /> Cahaya & Jarak Tanam
                </div>
                <p className="mt-1 text-slate-600">
                  {plant.nutritionNeeds.sunlight} · Jarak {plant.nutritionNeeds.spacing}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Clock className="w-3.5 h-3.5 text-emerald-700" /> Siklus Semai & Panen
                </div>
                <p className="mt-1 text-slate-600">
                  Kecambah {plant.germinationDays} · Pindah {plant.transplantDays} · Panen {plant.harvestCycleDays} HSS
                </p>
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              <strong>Catatan Khusus:</strong> {plant.nutritionNeeds.specialNotes}
            </p>
          </section>

          <section className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Proses Budidaya (Dari Persiapan Hingga Panen)
            </h3>
            <div className="space-y-2.5">
              {plant.cultivationProcess.map((step, idx) => (
                <div key={idx} className="flex gap-3 text-sm">
                  <span className="font-mono text-xs font-semibold text-emerald-800 w-24 shrink-0 pt-0.5">
                    {step.hariKe}
                  </span>
                  <div>
                    <div className="font-medium text-slate-900">{step.tahap}</div>
                    <div className="text-xs text-slate-600 leading-relaxed">{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
              <Sprout className="w-4 h-4 text-emerald-700" /> Pemanfaatan & Nilai Gizi
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600">
              {plant.utilization.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
