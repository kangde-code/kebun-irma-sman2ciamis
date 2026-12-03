import React, {useState} from 'react';
import {Camera, CheckCircle2, Clock, ExternalLink, Trash2} from 'lucide-react';
import type {RolePermissions} from '../lib/rbac';
import type {GardenState} from '../types/garden';

interface GallerySectionProps {
  state: GardenState;
  permissions: RolePermissions;
  onDeletePhoto: (id: string) => Promise<void>;
  onTogglePhotoVerified: (id: string) => Promise<void>;
}

export const GallerySection: React.FC<GallerySectionProps> = ({
  state,
  permissions,
  onDeletePhoto,
  onTogglePhotoVerified,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const handleConfirmDeletePhoto = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeletePhoto(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleVerify = async (id: string) => {
    setVerifyingId(id);
    try {
      await onTogglePhotoVerified(id);
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Camera className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Galeri Foto Perkembangan Kebun Mingguan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan seluruh dokumentasi yang terisi otomatis saat petugas mencatat melalui fitur Catat Jurnal terpadu
            </p>
          </div>
        </div>

        {state.photos.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
            <Camera className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Belum ada foto dokumentasi di galeri
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dokumentasi akan otomatis tampil di galeri ini setiap kali petugas piket menambahkan foto melalui fitur Catat Jurnal.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                    <div className="min-w-0 space-y-1">
                      <span className="block truncate">{photo.officer}</span>
                      {permissions.canVerifyPhoto ? (
                        <button
                          type="button"
                          disabled={verifyingId === photo.id}
                          onClick={() => void handleToggleVerify(photo.id)}
                          aria-label={
                            photo.verifiedByAdvisor
                              ? `Batalkan tanda diperiksa Pembina untuk foto ${photo.caption}`
                              : `Tandai sudah diperiksa Pembina untuk foto ${photo.caption}`
                          }
                          title={
                            photo.verifiedByAdvisor
                              ? 'Klik untuk ubah menjadi belum diperiksa'
                              : 'Klik untuk menandai sudah diperiksa Pembina'
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors min-h-[30px] disabled:opacity-50 ${
                            photo.verifiedByAdvisor
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          }`}
                        >
                          {photo.verifiedByAdvisor ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{verifyingId === photo.id ? 'Menyimpan...' : 'Diperiksa Pembina'}</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {verifyingId === photo.id ? 'Menyimpan...' : 'Belum Diperiksa · Paraf'}
                              </span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                            photo.verifiedByAdvisor
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {photo.verifiedByAdvisor ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Diperiksa Pembina</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Menunggu Pemeriksaan</span>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    {permissions.canDeleteJournalOrPhoto &&
                      (confirmDeleteId === photo.id ? (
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
                      ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Log Unggahan Instagram Mingguan Table */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Log Unggahan Instagram Mingguan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekap unggahan dokumentasi mingguan ke Instagram kelas/IRMA beserta verifikasi Pembina
          </p>
        </div>

        {/* Mobile Card View */}
        <div className="mt-4 md:hidden divide-y divide-slate-100">
          {state.photos.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Belum ada log unggahan dokumentasi.
            </div>
          ) : (
            state.photos.map((p) => (
              <div key={p.id} className="py-3.5 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      M-{p.weekNumber} · {p.stage} ({p.contentType})
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      {p.date} · {p.officer}
                    </div>
                  </div>
                  {permissions.canDeleteJournalOrPhoto &&
                    (confirmDeleteId === p.id ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => void handleConfirmDeletePhoto(p.id)}
                          className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          {deletingId === p.id ? '...' : 'Yakin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0 min-h-[36px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    ))}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs pt-1">
                  {permissions.canVerifyPhoto ? (
                    <button
                      type="button"
                      disabled={verifyingId === p.id}
                      onClick={() => void handleToggleVerify(p.id)}
                      aria-label={
                        p.verifiedByAdvisor
                          ? `Batalkan pemeriksaan Pembina minggu ke-${p.weekNumber}`
                          : `Tandai diperiksa Pembina minggu ke-${p.weekNumber}`
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[34px] disabled:opacity-50 ${
                        p.verifiedByAdvisor
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      {p.verifiedByAdvisor ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{verifyingId === p.id ? '...' : 'Diperiksa Pembina'}</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{verifyingId === p.id ? '...' : 'Tandai Diperiksa'}</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        p.verifiedByAdvisor
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {p.verifiedByAdvisor ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Diperiksa Pembina</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Menunggu Pemeriksaan</span>
                        </>
                      )}
                    </span>
                  )}
                  {p.instagramUrl && (
                    <a
                      href={p.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline"
                    >
                      Buka Instagram <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="mt-4 hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">Minggu</th>
                <th className="py-2.5 pr-3 font-semibold">Tanggal Unggah</th>
                <th className="py-2.5 pr-3 font-semibold">Tahap · Konten</th>
                <th className="py-2.5 pr-3 font-semibold">Petugas Konten</th>
                <th className="py-2.5 pr-3 font-semibold">Pemeriksaan</th>
                <th className="py-2.5 pr-3 font-semibold">Tautan</th>
                {permissions.canDeleteJournalOrPhoto && (
                  <th className="py-2.5 font-semibold text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.photos.length === 0 ? (
                <tr>
                  <td
                    colSpan={permissions.canDeleteJournalOrPhoto ? 7 : 6}
                    className="py-6 text-center text-xs text-slate-500"
                  >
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
                      {permissions.canVerifyPhoto ? (
                        <button
                          type="button"
                          disabled={verifyingId === p.id}
                          onClick={() => void handleToggleVerify(p.id)}
                          aria-label={
                            p.verifiedByAdvisor
                              ? `Batalkan pemeriksaan Pembina minggu ke-${p.weekNumber}`
                              : `Tandai diperiksa Pembina minggu ke-${p.weekNumber}`
                          }
                          title={
                            p.verifiedByAdvisor
                              ? 'Klik untuk membatalkan status pemeriksaan'
                              : 'Klik untuk memberi tanda diperiksa Pembina'
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                            p.verifiedByAdvisor
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          }`}
                        >
                          {p.verifiedByAdvisor ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{verifyingId === p.id ? '...' : 'Diperiksa Pembina'}</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{verifyingId === p.id ? '...' : 'Tandai Diperiksa'}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                            p.verifiedByAdvisor
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {p.verifiedByAdvisor ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Diperiksa Pembina</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Menunggu</span>
                            </>
                          )}
                        </span>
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
                    {permissions.canDeleteJournalOrPhoto && (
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
                    )}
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
