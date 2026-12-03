import React, {useMemo, useState} from 'react';
import {CheckCircle2, ClipboardCheck, MessageSquarePlus, ShieldAlert} from 'lucide-react';
import type {RolePermissions} from '../lib/rbac';
import type {SupervisorNote, SupervisorNoteType, UserRole} from '../types/garden';
import {StyledSelect} from './ui/StyledSelect';

interface SupervisorNotesPanelProps {
  notes: SupervisorNote[];
  permissions: RolePermissions;
  userRole: UserRole | null;
  onAddNote: (input: {
    targetArea: string;
    content: string;
    noteType?: SupervisorNoteType;
  }) => Promise<void>;
}

const TARGET_AREAS = [
  'Umum Program Kebun',
  'Jurnal Harian & Kepatuhan Piket',
  'Perkembangan Tahap Budidaya',
  'Hasil Panen & Kas IRMA',
  'Dokumentasi & Laporan Mingguan',
];

export const SupervisorNotesPanel: React.FC<SupervisorNotesPanelProps> = ({
  notes,
  permissions,
  userRole,
  onAddNote,
}) => {
  const canWriteNote =
    permissions.canAddMonitoringNote || permissions.canAddEvaluationDirection;
  const noteTypeForUser: SupervisorNoteType =
    userRole === 'kepsek' ? 'evaluasi' : 'monitoring';

  const [targetArea, setTargetArea] = useState<string>(TARGET_AREAS[0]);
  const [content, setContent] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | SupervisorNoteType>('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const visibleNotes = useMemo(() => {
    return notes.filter((n) => filterType === 'ALL' || n.noteType === filterType);
  }, [notes, filterType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (trimmed.length < 5) {
      setFeedback({
        type: 'err',
        text: 'Catatan minimal 5 karakter agar jelas untuk Pembina dan pelaksana.',
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await onAddNote({
        targetArea,
        content: trimmed,
        noteType: noteTypeForUser,
      });
      setContent('');
      setFeedback({
        type: 'ok',
        text:
          noteTypeForUser === 'evaluasi'
            ? 'Arahan evaluasi Kepala Sekolah berhasil disimpan & dicatat di Audit Log.'
            : 'Catatan monitoring Wakasek berhasil disimpan & dicatat di Audit Log.',
      });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan catatan pengawasan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-indigo-700" aria-hidden="true" />
            Catatan Monitoring Wakasek &amp; Arahan Evaluasi Kepala Sekolah
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kanal resmi pengawasan program (Wakasek) dan arahan evaluasi kebijakan (Kepala Sekolah) tanpa mengubah data operasional kebun
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
          {(
            [
              {id: 'ALL', label: `Semua (${notes.length})`},
              {
                id: 'monitoring',
                label: `Monitoring (${notes.filter((n) => n.noteType === 'monitoring').length})`,
              },
              {
                id: 'evaluasi',
                label: `Evaluasi (${notes.filter((n) => n.noteType === 'evaluasi').length})`,
              },
            ] as {id: 'ALL' | SupervisorNoteType; label: string}[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filterType === tab.id
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {canWriteNote && (
        <form
          onSubmit={handleSubmit}
          className={`rounded-xl border p-4 space-y-3 ${
            noteTypeForUser === 'evaluasi'
              ? 'border-amber-200 bg-amber-50/40'
              : 'border-indigo-200 bg-indigo-50/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
              <MessageSquarePlus className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              {noteTypeForUser === 'evaluasi'
                ? 'Tulis Arahan Evaluasi Kebijakan (Kepala Sekolah)'
                : 'Tulis Catatan Monitoring Program (Wakasek)'}
            </span>
            <span className="text-[11px] text-slate-500">Tercatat otomatis di Audit Log</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <label className="sm:col-span-4 text-xs font-medium text-slate-700">
              Fokus Area
              <StyledSelect
                compact
                wrapperClassName="mt-1"
                value={targetArea}
                onChange={(e) => setTargetArea(e.target.value)}
              >
                {TARGET_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </StyledSelect>
            </label>
            <label className="sm:col-span-8 text-xs font-medium text-slate-700">
              {noteTypeForUser === 'evaluasi'
                ? 'Isi Arahan Evaluasi & Rekomendasi Kebijakan'
                : 'Isi Catatan Monitoring Pelaksanaan Program'}
              <textarea
                rows={2}
                required
                minLength={5}
                maxLength={1000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  noteTypeForUser === 'evaluasi'
                    ? 'Contoh: Pertahankan konsistensi penyiraman kelompok dan siapkan rencana pemasaran panen siklus berikutnya.'
                    : 'Contoh: Kepatuhan piket kelompok Senin–Rabu sudah baik; mohon Pembina cek kelengkapan foto minggu ini.'
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </label>
          </div>

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs flex items-center gap-1.5 ${
                feedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50 min-h-[38px]"
            >
              {submitting
                ? 'Menyimpan...'
                : noteTypeForUser === 'evaluasi'
                  ? 'Kirim Arahan Evaluasi'
                  : 'Kirim Catatan Monitoring'}
            </button>
          </div>
        </form>
      )}

      {visibleNotes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
          Belum ada catatan monitoring atau arahan evaluasi yang tercatat.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleNotes.map((note) => {
            const isEvaluasi = note.noteType === 'evaluasi';
            return (
              <article
                key={note.id}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        isEvaluasi
                          ? 'border-amber-300 bg-amber-50 text-amber-900'
                          : 'border-indigo-300 bg-indigo-50 text-indigo-900'
                      }`}
                    >
                      {isEvaluasi ? 'Arahan Evaluasi Kepsek' : 'Catatan Monitoring Wakasek'}
                    </span>
                    <span className="text-xs font-medium text-slate-700">{note.targetArea}</span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {note.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">{note.content}</p>
                <div className="text-[11px] text-slate-500">Oleh: {note.authorName}</div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
