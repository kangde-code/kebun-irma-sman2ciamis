import React, {useState} from 'react';
import {Camera, ExternalLink, Trash2, Upload} from 'lucide-react';
import {compressImageFile} from '../lib/offlineDb';
import {getIrmaRosterGroups} from '../lib/roster';
import type {GardenState, GrowthStage, PhotoDocRecord} from '../types/garden';

interface GallerySectionProps {
  state: GardenState;
  onAddPhoto: (photo: PhotoDocRecord) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
}

const STAGES: GrowthStage[] = [
  'Persiapan',
  'Semai',
  'Pindah tanam',
  'Pemeliharaan',
  'Panen',
  'Pengolahan/Pemasaran',
];

export const GallerySection: React.FC<GallerySectionProps> = ({
  state,
  onAddPhoto,
  onDeletePhoto,
}) => {
  const rosterGroups = getIrmaRosterGroups(state);
  const [pWeek, setPWeek] = useState(5);
  const [pDate, setPDate] = useState(new Date().toISOString().slice(0, 10));
  const [pStage, setPStage] = useState<GrowthStage>('Pemeliharaan');
  const [pType, setPType] = useState<'Foto' | 'Video' | 'Reels'>('Foto');
  const [pOfficer, setPOfficer] = useState(
    rosterGroups[1]?.options[1] ?? 'Nabila Haura (XII F12)',
  );
  const [pCaption, setPCaption] = useState('');
  const [pIgUrl, setPIgUrl] = useState('https://instagram.com/irma.sman2ciamis');
  const [pImageData, setPImageData] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleConfirmDeletePhoto = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeletePhoto(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      setPImageData(compressed);
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackImg = '/src/assets/images/doc_panen_kebun_1796099023683.jpg';
    await onAddPhoto({
      id: `p-${Date.now()}`,
      weekNumber: Number(pWeek) || 1,
      date: pDate,
      stage: pStage,
      contentType: pType,
      officer: `IT IRMA - ${pOfficer}`,
      caption:
        pCaption ||
        `Dokumentasi Mingguan Kebun IRMA Nurul Ihsan (Minggu ke-${pWeek}) — Tahap ${pStage}.`,
      imageUrl: pImageData || fallbackImg,
      instagramUrl: pIgUrl,
      verifiedByAdvisor: false,
    });
    setPCaption('');
    setPImageData('');
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Camera className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Galeri Foto Perkembangan Kebun Mingguan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah minimal 1 kali per minggu ke Instagram IRMA dan dokumentasikan perkembangan setiap fase
            </p>
          </div>

          {state.photos.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <Camera className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                Belum ada foto dokumentasi di galeri
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Unggah foto dokumentasi baru menggunakan formulir di samping.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {state.photos.map((photo) => (
                <article
                  key={photo.id}
                  className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col"
                >
                  <div className="aspect-[4/3] bg-emerald-50 overflow-hidden">
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        Minggu ke-{photo.weekNumber} · {photo.date} · {photo.contentType} · {photo.stage}
                      </div>
                      <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">{photo.caption}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="min-w-0">
                        <span className="block truncate">{photo.officer}</span>
                        {photo.verifiedByAdvisor ? (
                          <span className="text-emerald-700 font-medium">Diperiksa Pembina</span>
                        ) : (
                          <span className="text-amber-700">Menunggu Paraf</span>
                        )}
                      </div>
                      {confirmDeleteId === photo.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={deletingId === photo.id}
                            onClick={() => void handleConfirmDeletePhoto(photo.id)}
                            className="rounded-md bg-red-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                          >
                            {deletingId === photo.id ? 'Menghapus...' : 'Yakin Hapus'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(photo.id)}
                          aria-label={`Hapus foto ${photo.caption}`}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handlePhotoSubmit}
          className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">Unggah Dokumentasi Baru</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Foto otomatis dikompresi agar dapat disimpan saat offline
            </p>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Pilih Foto / Ambil Kamera</span>
            <div className="mt-1.5 flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
              {pImageData ? (
                <img
                  src={pImageData}
                  alt="Pratinjau unggahan"
                  className="max-h-36 rounded-lg object-contain"
                />
              ) : (
                <div className="space-y-1 text-xs text-slate-600">
                  <Upload className="w-5 h-5 mx-auto text-emerald-700" aria-hidden="true" />
                  <div>{uploading ? 'Memproses foto...' : 'Ketuk untuk pilih / foto tanaman'}</div>
                </div>
              )}
            </div>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700">
              Minggu ke-
              <input
                type="number"
                min={1}
                required
                value={pWeek}
                onChange={(e) => setPWeek(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Tanggal
              <input
                type="date"
                required
                value={pDate}
                onChange={(e) => setPDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700">
              Tahap Kegiatan
              <select
                value={pStage}
                onChange={(e) => setPStage(e.target.value as GrowthStage)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-700">
              Jenis Konten
              <select
                value={pType}
                onChange={(e) => setPType(e.target.value as 'Foto' | 'Video' | 'Reels')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                <option value="Foto">Foto</option>
                <option value="Video">Video</option>
                <option value="Reels">Reels</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Petugas Konten (Anggota / Pembina IRMA)
            <select
              value={pOfficer}
              onChange={(e) => setPOfficer(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {rosterGroups.map((group) => (
                <optgroup key={group.groupLabel} label={group.groupLabel}>
                  {group.options.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Caption Dokumentasi
            <textarea
              rows={2}
              value={pCaption}
              onChange={(e) => setPCaption(e.target.value)}
              placeholder="Sertakan nama ekskul, tanaman, kegiatan, dan tanggal"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Tautan Unggahan Instagram
            <input
              type="url"
              value={pIgUrl}
              onChange={(e) => setPIgUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={uploading}
            className="w-full rounded-lg bg-emerald-800 py-2.5 text-sm font-medium text-white hover:bg-emerald-900"
          >
            Simpan Foto ke Galeri Mingguan
          </button>
        </form>
      </section>

      {/* Log Unggahan Instagram Mingguan Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Log Unggahan Instagram Mingguan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekap unggahan dokumentasi mingguan ke Instagram kelas/IRMA beserta verifikasi Pembina
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">Minggu</th>
                <th className="py-2.5 pr-3 font-semibold">Tanggal Unggah</th>
                <th className="py-2.5 pr-3 font-semibold">Tahap · Konten</th>
                <th className="py-2.5 pr-3 font-semibold">Petugas Konten</th>
                <th className="py-2.5 pr-3 font-semibold">Pemeriksaan</th>
                <th className="py-2.5 pr-3 font-semibold">Tautan</th>
                <th className="py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.photos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-slate-500">
                    Belum ada log unggahan dokumentasi.
                  </td>
                </tr>
              ) : (
                state.photos.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">
                      M-{p.weekNumber}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {p.date}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">
                      {p.stage} · {p.contentType}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{p.officer}</td>
                    <td className="py-2.5 pr-3 text-xs">
                      {p.verifiedByAdvisor ? (
                        <span className="text-emerald-700 font-medium">Diperiksa Pembina</span>
                      ) : (
                        <span className="text-amber-700">Belum Diperiksa</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {p.instagramUrl ? (
                        <a
                          href={p.instagramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                        >
                          Buka <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === p.id}
                            onClick={() => void handleConfirmDeletePhoto(p.id)}
                            className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                          >
                            {deletingId === p.id ? '...' : 'Yakin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
