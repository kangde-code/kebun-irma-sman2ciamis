import React, {useMemo, useState} from 'react';
import {FileDown, FileSpreadsheet, Trash2, Wallet} from 'lucide-react';
import {exportFinancesExcel, exportMonthlyProgressPdf} from '../lib/exports';
import type {RolePermissions} from '../lib/rbac';
import type {FinanceRecord, GardenState} from '../types/garden';
import {StyledSelect} from './ui/StyledSelect';

interface FinanceSectionProps {
  state: GardenState;
  permissions: RolePermissions;
  onAddFinance: (fin: FinanceRecord) => Promise<void>;
  onDeleteFinance: (id: string) => Promise<void>;
}

export const FinanceSection: React.FC<FinanceSectionProps> = ({
  state,
  permissions,
  onAddFinance,
  onDeleteFinance,
}) => {
  const [fDate, setFDate] = useState(new Date().toISOString().slice(0, 10));
  const [fDesc, setFDesc] = useState('');
  const [fQty, setFQty] = useState('1');
  const [fUnitPrice, setFUnitPrice] = useState('25000');
  const [fType, setFType] = useState<'income' | 'expense'>('expense');
  const [fInitials, setFInitials] = useState('BD');

  const [confirmDeleteFinanceId, setConfirmDeleteFinanceId] = useState<string | null>(null);
  const [deletingFinanceId, setDeletingFinanceId] = useState<string | null>(null);

  const handleConfirmDeleteFinance = async (id: string) => {
    setDeletingFinanceId(id);
    try {
      await onDeleteFinance(id);
      setConfirmDeleteFinanceId(null);
    } finally {
      setDeletingFinanceId(null);
    }
  };

  const ledgerWithBalance = useMemo(() => {
    let running = 0;
    return state.finances.map((f) => {
      running += f.income - f.expense;
      return {...f, balance: running};
    });
  }, [state.finances]);

  const totalIncome = state.finances.reduce((a, f) => a + f.income, 0);
  const totalExpense = state.finances.reduce((a, f) => a + f.expense, 0);
  const currentBalance = totalIncome - totalExpense;

  const handleFinanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(fQty, 10) || 1;
    const price = parseInt(fUnitPrice, 10) || 0;
    const total = qty * price;
    await onAddFinance({
      id: `f-${Date.now()}`,
      date: fDate,
      description: fDesc,
      quantity: qty,
      unitPrice: price,
      income: fType === 'income' ? total : 0,
      expense: fType === 'expense' ? total : 0,
      treasurerInitials: fInitials.trim() || 'BD',
    });
    setFDesc('');
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            Buku Kas Bendahara Kebun IRMA
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemasukan hasil penjualan panen, pengeluaran pembelian benih/pupuk, serta saldo kas aktif
          </p>
        </div>
        {permissions.canExportReports && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportFinancesExcel(state)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[40px]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Unduh Excel Kas
            </button>
            <button
              type="button"
              onClick={() => exportMonthlyProgressPdf(state, 'ALL')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap min-h-[40px]"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              Unduh PDF Rekap
            </button>
          </div>
        )}
      </div>

      {/* 3-Card Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Pemasukan Kas</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-800">
            +Rp {totalIncome.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Penjualan panen & donasi kebun
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="text-xs text-slate-500">Total Pengeluaran Kas</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-700">
            -Rp {totalExpense.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Benih, pupuk, media tanam & alat
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5">
          <div className="text-xs text-slate-500">Saldo Kas Kebun Saat Ini</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
            Rp {currentBalance.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.finances.length} transaksi tercatat
          </div>
        </div>
      </section>

      {/* Finance Ledger */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            Catatan Produk, Penjualan & Transaksi Kas
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Hasil penjualan dipakai untuk membeli benih dan keperluan siklus tanam berikutnya
          </p>
        </div>

        {permissions.canCreateFinance && (
          <form onSubmit={handleFinanceSubmit} className="mt-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
            <label className="col-span-2 sm:col-span-2 text-xs text-slate-600">
              Tanggal
              <input
                type="date"
                required
                value={fDate}
                onChange={(e) => setFDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs min-h-[38px]"
              />
            </label>
            <label className="col-span-2 sm:col-span-3 text-xs text-slate-600">
              Uraian Produk / Pembelian
              <input
                type="text"
                required
                placeholder="Contoh: Pembelian benih selada"
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs min-h-[38px]"
              />
            </label>
            <label className="col-span-1 sm:col-span-1 text-xs text-slate-600">
              Jml
              <input
                type="number"
                min={1}
                required
                value={fQty}
                onChange={(e) => setFQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs font-mono min-h-[38px]"
              />
            </label>
            <label className="col-span-1 sm:col-span-2 text-xs text-slate-600">
              Harga Satuan (Rp)
              <input
                type="number"
                min={0}
                required
                value={fUnitPrice}
                onChange={(e) => setFUnitPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono min-h-[38px]"
              />
            </label>
            <label className="col-span-1 sm:col-span-2 text-xs text-slate-600">
              Jenis Kas
              <StyledSelect
                compact
                wrapperClassName="mt-1"
                value={fType}
                onChange={(e) => setFType(e.target.value as 'income' | 'expense')}
              >
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
              </StyledSelect>
            </label>
            <label className="col-span-1 sm:col-span-1 text-xs text-slate-600">
              Paraf
              <input
                type="text"
                maxLength={6}
                value={fInitials}
                onChange={(e) => setFInitials(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs font-mono min-h-[38px]"
              />
            </label>
            <button
              type="submit"
              className="col-span-2 sm:col-span-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 min-h-[38px]"
            >
              Catat
            </button>
          </form>
        )}

        {/* Mobile Card View */}
        <div className="mt-5 md:hidden divide-y divide-slate-100">
          {ledgerWithBalance.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Belum ada transaksi kas tercatat. Gunakan formulir di atas untuk mencatat pemasukan atau pengeluaran kas.
            </div>
          ) : (
            ledgerWithBalance.map((f) => (
              <div key={f.id} className="py-3.5 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{f.description}</div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                      {f.date} · {f.quantity} unit · Paraf {f.treasurerInitials}
                    </div>
                  </div>
                  {permissions.canDeleteHarvestOrFinance &&
                    (confirmDeleteFinanceId === f.id ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={deletingFinanceId === f.id}
                          onClick={() => void handleConfirmDeleteFinance(f.id)}
                          className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          {deletingFinanceId === f.id ? '...' : 'Yakin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFinanceId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteFinanceId(f.id)}
                        aria-label={`Hapus transaksi kas ${f.description}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0 min-h-[36px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    ))}
                </div>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-1">
                  <span>
                    {f.income > 0 ? (
                      <span className="text-emerald-800 font-semibold">
                        +Rp {f.income.toLocaleString('id-ID')}
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold">
                        -Rp {f.expense.toLocaleString('id-ID')}
                      </span>
                    )}
                  </span>
                  <span className="text-slate-700">
                    Saldo: <strong className="text-slate-900">Rp {f.balance.toLocaleString('id-ID')}</strong>
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="mt-5 hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">Tanggal</th>
                <th className="py-2.5 pr-3 font-semibold">Uraian</th>
                <th className="py-2.5 pr-3 font-semibold text-right">Jml</th>
                <th className="py-2.5 pr-3 font-semibold text-right">Pemasukan</th>
                <th className="py-2.5 pr-3 font-semibold text-right">Pengeluaran</th>
                <th className="py-2.5 pr-3 font-semibold text-right">Saldo (Rp)</th>
                <th className="py-2.5 pr-3 font-semibold text-right">Paraf</th>
                {permissions.canDeleteHarvestOrFinance && (
                  <th className="py-2.5 font-semibold text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledgerWithBalance.length === 0 ? (
                <tr>
                  <td
                    colSpan={permissions.canDeleteHarvestOrFinance ? 8 : 7}
                    className="py-6 text-center text-xs text-slate-500"
                  >
                    Belum ada transaksi kas tercatat.
                  </td>
                </tr>
              ) : (
                ledgerWithBalance.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {f.date}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-900">{f.description}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-600">
                      {f.quantity}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-800">
                      {f.income > 0 ? `+${f.income.toLocaleString('id-ID')}` : '-'}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-700">
                      {f.expense > 0 ? `-${f.expense.toLocaleString('id-ID')}` : '-'}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {f.balance.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-slate-500">
                      {f.treasurerInitials}
                    </td>
                    {permissions.canDeleteHarvestOrFinance && (
                      <td className="py-2.5 text-right">
                        {confirmDeleteFinanceId === f.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingFinanceId === f.id}
                              onClick={() => void handleConfirmDeleteFinance(f.id)}
                              className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                            >
                              {deletingFinanceId === f.id ? '...' : 'Yakin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFinanceId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFinanceId(f.id)}
                            aria-label={`Hapus transaksi kas ${f.description}`}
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
