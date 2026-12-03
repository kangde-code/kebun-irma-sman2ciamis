import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {DailyJournalEntry, GardenState, GrowthStage} from '../types/garden';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeCsv(val: string | number | boolean): string {
  const str = String(val ?? '');
  if (/[",\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportJournalsCsv(state: GardenState): void {
  const headers = [
    'Tanggal',
    'Hari',
    'Minggu Ke',
    'Tahap',
    'Tanaman',
    'Nama Pencatat',
    'Cuaca',
    'Siram Pagi',
    'Siram Sore',
    'Gulma',
    'Pupuk',
    'Hama',
    'Tinggi Sampel 1 (cm)',
    'Tinggi Sampel 2 (cm)',
    'Tinggi Sampel 3 (cm)',
    'Rata-rata Tinggi (cm)',
    'Jumlah Daun',
    'Kondisi Tanaman',
    'Masalah & Tindakan',
    'Petugas Piket',
    'Dokumentasi',
    'Paraf Pembina',
  ];

  const plantNameMap = new Map(state.plants.map((p) => [p.id, p.name]));

  const rows = state.journals.map((j) => {
    const avg = ((j.sample1Cm + j.sample2Cm + j.sample3Cm) / 3).toFixed(2);
    return [
      j.date,
      j.dayName,
      j.weekNumber,
      j.stage,
      plantNameMap.get(j.plantId) ?? j.plantId,
      j.recorderName || j.petugas[0] || '-',
      j.weather,
      j.activities.siramPagi ? 'Ya' : 'Tidak',
      j.activities.siramSore ? 'Ya' : 'Tidak',
      j.activities.gulma ? 'Ya' : 'Tidak',
      j.activities.pupuk ? 'Ya' : 'Tidak',
      j.activities.hama ? 'Ya' : 'Tidak',
      j.sample1Cm,
      j.sample2Cm,
      j.sample3Cm,
      avg,
      j.leafCount,
      j.condition,
      j.issueAndAction,
      j.petugas.join('; '),
      j.documented ? 'Sudah' : 'Belum',
      j.supervisorInitials || '-',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
  triggerDownload(
    new Blob([csvContent], {type: 'text/csv;charset=utf-8;'}),
    `rekap-jurnal-irma-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

export function exportHarvestsCsv(state: GardenState): void {
  const headers = [
    'Tanggal Panen',
    'Bulan',
    'Siklus',
    'Nama Tanaman',
    'Jumlah Tanaman Dipanen',
    'Berat Total (gram)',
    'Kualitas',
    'Pemanfaatan',
    'Petugas Panen',
    'Catatan',
  ];

  const rows = state.harvests.map((h) =>
    [
      h.date,
      h.monthKey,
      h.cycle,
      h.plantName,
      h.quantityPlants,
      h.weightGrams,
      h.quality,
      h.utilization,
      h.officer,
      h.notes,
    ]
      .map(escapeCsv)
      .join(','),
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
  triggerDownload(
    new Blob([csvContent], {type: 'text/csv;charset=utf-8;'}),
    `catatan-panen-irma-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

export function exportFinancesCsv(state: GardenState): void {
  const headers = [
    'Tanggal',
    'Uraian (Produk/Pembelian)',
    'Jumlah',
    'Harga Satuan (Rp)',
    'Pemasukan (Rp)',
    'Pengeluaran (Rp)',
    'Saldo Berjalan (Rp)',
    'Paraf Bendahara',
  ];

  let runningBalance = 0;
  const rows = state.finances.map((f) => {
    runningBalance += f.income - f.expense;
    return [
      f.date,
      f.description,
      f.quantity,
      f.unitPrice,
      f.income,
      f.expense,
      runningBalance,
      f.treasurerInitials,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
  triggerDownload(
    new Blob([csvContent], {type: 'text/csv;charset=utf-8;'}),
    `keuangan-kebun-irma-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

const LOGO_SCHOOL_URL = '/assets/aistudio/images__1__848b234c.jpg';
const LOGO_IRMA_URL = '/assets/aistudio/logo_irma_nurul_ihsan_72c5b009.png';

interface LoadedPdfImage {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

interface DualLogos {
  school: LoadedPdfImage | null;
  irma: LoadedPdfImage | null;
}

let cachedLogosPromise: Promise<DualLogos> | null = null;

function loadImageAsDataUrl(
  url: string,
  format: 'PNG' | 'JPEG',
): Promise<LoadedPdfImage | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        if (format === 'JPEG') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, 0.92);
        resolve({dataUrl, format, width: w, height: h});
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function getDualLogos(): Promise<DualLogos> {
  if (!cachedLogosPromise) {
    cachedLogosPromise = Promise.all([
      loadImageAsDataUrl(LOGO_SCHOOL_URL, 'JPEG'),
      loadImageAsDataUrl(LOGO_IRMA_URL, 'PNG'),
    ]).then(([school, irma]) => ({school, irma}));
  }
  return cachedLogosPromise;
}

/**
 * Draw logo inside a square bounding box preserving native aspect ratio (aturan proporsi logo)
 * and centering within the box for clear-space consistency.
 */
function drawProportionalLogo(
  doc: jsPDF,
  logo: LoadedPdfImage | null,
  boxX: number,
  boxY: number,
  maxW: number,
  maxH: number,
  alignRight = false,
): void {
  if (!logo) return;
  const ratio = Math.min(maxW / logo.width, maxH / logo.height);
  const drawW = logo.width * ratio;
  const drawH = logo.height * ratio;
  const x = alignRight ? boxX + (maxW - drawW) : boxX + (maxW - drawW) / 2;
  const y = boxY + (maxH - drawH) / 2;
  doc.addImage(logo.dataUrl, logo.format, x, y, drawW, drawH, undefined, 'FAST');
}

function drawLandscapeKopHeader(
  doc: jsPDF,
  logos: DualLogos,
  title: string,
  subtitle: string,
  primaryGreen: [number, number, number],
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const logoSize = 12.5;

  drawProportionalLogo(doc, logos.school, marginX, 7.5, logoSize, logoSize, false);
  drawProportionalLogo(
    doc,
    logos.irma,
    pageWidth - marginX - logoSize,
    7.5,
    logoSize,
    logoSize,
    true,
  );

  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text(title, pageWidth / 2, 13, {align: 'center'});

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(subtitle, pageWidth / 2, 18.2, {align: 'center'});

  doc.setDrawColor(...primaryGreen);
  doc.setLineWidth(0.45);
  doc.line(marginX, 21.8, pageWidth - marginX, 21.8);
}

export async function exportMonthlyProgressPdf(
  state: GardenState,
  selectedMonth = '2026-11',
): Promise<void> {
  const logos = await getDualLogos();
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const primaryGreen: [number, number, number] = [22, 101, 52];

  // Clean white official Kop Surat (sesuai aturan penerapan logo di latar terang dengan clear space)
  drawProportionalLogo(doc, logos.school, 14, 10, 19, 19, false);
  drawProportionalLogo(doc, logos.irma, 210 - 14 - 19, 10, 19, 19, true);

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(state.metadata.schoolName.toUpperCase(), 105, 13.5, {align: 'center'});

  doc.setTextColor(...primaryGreen);
  doc.setFontSize(10);
  doc.text(`IKATAN REMAJA MASJID (IRMA) NURUL IHSAN`, 105, 18.5, {align: 'center'});

  doc.setFontSize(12.5);
  doc.text('LAPORAN PROGRES BULANAN KEBUN EKSKUL', 105, 24.5, {align: 'center'});

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Periode: ${selectedMonth} | Lokasi: ${state.metadata.locationName} | ${state.metadata.academicYear}`,
    105,
    29.5,
    {align: 'center'},
  );

  doc.setDrawColor(...primaryGreen);
  doc.setLineWidth(0.7);
  doc.line(14, 33, 196, 33);
  doc.setLineWidth(0.25);
  doc.line(14, 34.2, 196, 34.2);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Ringkasan Eksekutif & Kepengurusan', 14, 42);

  const monthHarvests = state.harvests.filter(
    (h) => h.monthKey === selectedMonth || selectedMonth === 'ALL',
  );
  const totalGrams = monthHarvests.reduce((acc, h) => acc + h.weightGrams, 0);
  const totalPlantsHarvested = monthHarvests.reduce((acc, h) => acc + h.quantityPlants, 0);
  const totalIncome = state.finances.reduce((acc, f) => acc + f.income, 0);
  const totalExpense = state.finances.reduce((acc, f) => acc + f.expense, 0);
  const balance = totalIncome - totalExpense;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Pembina: ${state.metadata.advisors.join('; ')}`, 14, 49);
  doc.text(`Koordinator: ${state.metadata.coordinator}`, 14, 54);
  doc.text(
    `Total Jurnal Tercatat: ${state.journals.length} entri | Panen Periode (${selectedMonth}): ${(
      totalGrams / 1000
    ).toFixed(2)} kg (${totalPlantsHarvested} tanaman)`,
    14,
    59,
  );
  doc.text(
    `Kas Kebun: Pemasukan Rp ${totalIncome.toLocaleString('id-ID')} | Pengeluaran Rp ${totalExpense.toLocaleString(
      'id-ID',
    )} | Saldo Rp ${balance.toLocaleString('id-ID')}`,
    14,
    64,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Rekap Pertumbuhan Tanaman Sampel', 14, 74);

  autoTable(doc, {
    startY: 77,
    head: [['Tanggal', 'Minggu', 'Tahap', 'Sampel 1-3 (cm)', 'Rata2', 'Daun', 'Kondisi & Tindakan']],
    body: state.journals.map((j) => {
      const avg = ((j.sample1Cm + j.sample2Cm + j.sample3Cm) / 3).toFixed(1);
      return [
        j.date,
        `M-${j.weekNumber}`,
        j.stage,
        `${j.sample1Cm} / ${j.sample2Cm} / ${j.sample3Cm}`,
        `${avg} cm`,
        String(j.leafCount),
        `${j.condition}. ${j.issueAndAction}`,
      ];
    }),
    styles: {fontSize: 8, cellPadding: 2},
    headStyles: {fillColor: [22, 101, 52]},
  });

  const afterGrowthY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3. Catatan Hasil Panen', 14, afterGrowthY);

  autoTable(doc, {
    startY: afterGrowthY + 3,
    head: [['Tanggal', 'Siklus', 'Tanaman', 'Jumlah', 'Berat (g)', 'Kualitas', 'Pemanfaatan', 'Petugas']],
    body: monthHarvests.map((h) => [
      h.date,
      String(h.cycle),
      h.plantName,
      String(h.quantityPlants),
      String(h.weightGrams),
      h.quality,
      h.utilization,
      h.officer,
    ]),
    styles: {fontSize: 8, cellPadding: 2},
    headStyles: {fillColor: [21, 128, 61]},
  });

  const afterHarvestY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 10;
  const pageHeight = doc.internal.pageSize.getHeight();
  const signY = afterHarvestY > pageHeight - 48 ? (doc.addPage(), 25) : afterHarvestY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('4. Refleksi Nilai Panca Waluya & Pengesahan', 14, signY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const reflectionLines = doc.splitTextToSize(
    `Cageur: ${state.cycleReflection.cageur} | Bageur: ${state.cycleReflection.bageur} | Nilai Islam: ${state.cycleReflection.nilaiIslam}`,
    182,
  );
  doc.text(reflectionLines, 14, signY + 6);

  const footerSignY = signY + 24;
  doc.setFontSize(9);
  doc.text('Koordinator Kebun Ekskul,', 14, footerSignY);
  doc.text(`Ciamis, ${new Date().toLocaleDateString('id-ID')}`, 132, footerSignY);
  doc.text('Pembina IRMA Nurul Ihsan,', 132, footerSignY + 5);

  doc.setFont('helvetica', 'bold');
  doc.text('Rifqii Nadhir Fairuz Nurfajar', 14, footerSignY + 22);
  doc.text('Dede Suherman, S.Kom.', 132, footerSignY + 22);

  doc.save(`Laporan-Bulanan-Kebun-IRMA-${selectedMonth}.pdf`);
}

function addJournalFooter(doc: jsPDF, pageNum: number) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Jurnal Harian Kebun Ekskul IRMA Nurul Ihsan • SMA Negeri 2 Ciamis • Hal. ${pageNum}`,
    w / 2,
    h - 8,
    {
      align: 'center',
    },
  );
}

export async function exportOfficialJournalPdf(state: GardenState): Promise<void> {
  const logos = await getDualLogos();

  // Page 1: Portrait A4 Cover, Official Dual-Logo Kop Surat, Instructions & Picket Schedule
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const primaryGreen: [number, number, number] = [43, 93, 42];
  const softGreen: [number, number, number] = [232, 240, 229];

  // Official Kop Surat (Logo Sekolah kiri, Kop tengah, Logo Organisasi kanan + garis ganda)
  drawProportionalLogo(doc, logos.school, 14, 10, 19.5, 19.5, false);
  drawProportionalLogo(doc, logos.irma, 210 - 14 - 19.5, 10, 19.5, 19.5, true);

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(state.metadata.schoolName.toUpperCase(), 105, 14, {align: 'center'});

  doc.setTextColor(...primaryGreen);
  doc.setFontSize(10.5);
  doc.text('IKATAN REMAJA MASJID (IRMA) NURUL IHSAN', 105, 19, {align: 'center'});

  doc.setFontSize(14);
  doc.text('JURNAL HARIAN KEBUN EKSKUL', 105, 25.5, {align: 'center'});

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Aksi Ekologi ${state.metadata.clubName} • Tahun Pelajaran ${state.metadata.academicYear}`,
    105,
    30.5,
    {align: 'center'},
  );

  doc.setDrawColor(...primaryGreen);
  doc.setLineWidth(0.7);
  doc.line(14, 34, 196, 34);
  doc.setLineWidth(0.25);
  doc.line(14, 35.2, 196, 35.2);

  const primaryPlants = state.plants.map((p) => `${p.name} (${p.latinName})`).join(', ');
  const latestCycle = state.plants[0]?.cycleNumber ?? 1;
  const plantedDate = state.plants[0]?.plantedDate ?? '-';
  const latestRecorder =
    state.weeklyReports[0]?.recorderName ||
    state.journals[state.journals.length - 1]?.recorderName ||
    state.metadata.secretary;

  autoTable(doc, {
    startY: 39,
    theme: 'grid',
    styles: {fontSize: 8.8, cellPadding: 2, lineColor: [180, 195, 175], textColor: [15, 23, 42]},
    columnStyles: {
      0: {fillColor: softGreen, fontStyle: 'bold', cellWidth: 46},
      1: {cellWidth: 136},
    },
    body: [
      ['Ekstrakurikuler', state.metadata.clubName],
      ['Tanaman', primaryPlants],
      ['Lokasi tanam', state.metadata.locationName],
      ['Siklus ke-', `Siklus ke-${latestCycle}   |   Tanggal mulai tanam: ${plantedDate}`],
      ['Pembina', state.metadata.advisors.join('; ')],
      ['Koordinator', state.metadata.coordinator],
      ['Pencatat data / laporan', `${state.metadata.secretary} (${latestRecorder})`],
      ['Pencatat keuangan', state.metadata.treasurer],
      ['Konten Instagram', state.metadata.instagramTeam],
    ],
  });

  const afterIdY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 6.5;
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Petunjuk Pengisian', 14, afterIdY);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  const rules = [
    '1. Jurnal diisi petugas piket setiap hari setelah menyiram sore melalui aplikasi atau formulir cetak.',
    '2. Centang kegiatan yang dikerjakan (siram pagi/sore, gulma, pupuk, hama) dan kondisi cuaca hari itu.',
    '3. Ukur tinggi 3 tanaman sampel (cm) dan hitung jumlah daunnya secara konsisten.',
    '4. Tulis masalah yang ditemukan (daun layu, berlubang, menguning, ada hama) beserta tindakan yang dilakukan.',
    '5. Tandai kolom Dok. bila kegiatan hari itu sudah difoto atau direkam untuk unggahan Instagram mingguan.',
    '6. Setiap Jumat, Sekretaris/Pencatat memindahkan data ke Rekap Pertumbuhan dan meminta paraf pembina.',
    '7. Bendahara mencatat setiap pengeluaran dan penjualan pada lembar Catatan Produk dan Penjualan.',
  ];
  let ruleY = afterIdY + 4.8;
  rules.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 182);
    doc.text(wrapped, 14, ruleY);
    ruleY += wrapped.length * 4;
  });

  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Jadwal Piket Kebun', 14, ruleY + 3.5);

  autoTable(doc, {
    startY: ruleY + 6.5,
    theme: 'grid',
    head: [['Hari', 'Petugas Piket']],
    body: [
      ...state.picketSchedule
        .filter((p) => p.day !== 'Sabtu' && p.day !== 'Minggu')
        .map((p) => [p.day, p.members.join(', ')]),
      ['Sabtu/Minggu/Libur', 'Petugas sukarela yang ditunjuk Ketua Umum'],
    ],
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 9},
    styles: {fontSize: 8.4, cellPadding: 2, lineColor: [180, 195, 175], textColor: [15, 23, 42]},
    columnStyles: {0: {fontStyle: 'bold', cellWidth: 38}},
  });

  const afterPicketY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 5.5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Sebelum bekerja, petugas membaca basmalah. Ingat: tanaman yang dimakan manusia atau hewan bernilai sedekah bagi penanamnya (HR. Bukhari dan Muslim).',
    105,
    afterPicketY,
    {align: 'center', maxWidth: 180},
  );

  let pageCounter = 1;
  addJournalFooter(doc, pageCounter);

  // Weekly Pages (Landscape A4)
  const weekNumbers = Array.from(
    new Set([
      ...state.journals.map((j) => j.weekNumber),
      ...state.weeklyReports.map((w) => w.weekNumber),
    ]),
  ).sort((a, b) => a - b);

  if (weekNumbers.length === 0) weekNumbers.push(1);

  const dayRowsOrder = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu/Minggu'];
  const allStages: GrowthStage[] = [
    'Persiapan',
    'Semai',
    'Pindah tanam',
    'Pemeliharaan',
    'Panen',
    'Pengolahan/Pemasaran',
  ];

  for (const weekNum of weekNumbers) {
    pageCounter += 1;
    doc.addPage('a4', 'landscape');

    const weekJournals = state.journals.filter((j) => j.weekNumber === weekNum);
    const weekReport = state.weeklyReports.find((r) => r.weekNumber === weekNum);
    const weekPhotos = state.photos.filter((p) => p.weekNumber === weekNum);

    const activeStages = new Set(weekJournals.map((j) => j.stage));
    const stageStr = allStages
      .map((s) => `${activeStages.has(s) ? '[v]' : '[ ]'} ${s}`)
      .join('  ');

    const minDate = weekJournals[0]?.date ?? '-';
    const maxDate = weekJournals[weekJournals.length - 1]?.date ?? '-';
    const dateRangeLabel =
      weekReport?.dateRange ||
      (minDate !== '-' ? `${minDate} s.d. ${maxDate}` : '.........................');

    drawLandscapeKopHeader(
      doc,
      logos,
      `JURNAL HARIAN KEBUN EKSKUL — MINGGU KE-${weekNum}`,
      `${state.metadata.schoolName} • ${state.metadata.clubName} • ${state.metadata.academicYear}`,
      primaryGreen,
    );

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(`Tanggal: ${dateRangeLabel}     Tahap: ${stageStr}`, 14, 26.5);

    const rowsByDay = dayRowsOrder.map((dayLabel, idx) => {
      const match: DailyJournalEntry | undefined = weekJournals.find((j) => {
        if (dayLabel === 'Sabtu/Minggu') {
          return j.dayName === 'Sabtu' || j.dayName === 'Minggu';
        }
        return j.dayName === dayLabel;
      });

      if (!match) {
        return [
          String(idx + 1),
          `${dayLabel},\n................`,
          '',
          '[ ] Cerah\n[ ] Berawan\n[ ] Hujan',
          '[ ] Siram pagi  [ ] Siram sore\n[ ] Gulma  [ ] Pupuk  [ ] Hama',
          '',
          '',
          '',
          '',
          '[ ]',
          '',
        ];
      }

      const avgHeight = ((match.sample1Cm + match.sample2Cm + match.sample3Cm) / 3).toFixed(1);
      const cuacaStr = ['Cerah', 'Berawan', 'Hujan']
        .map((c) => `${match.weather === c ? '[v]' : '[ ]'} ${c}`)
        .join('\n');
      const kegStr = [
        `${match.activities.siramPagi ? '[v]' : '[ ]'} Siram pagi`,
        `${match.activities.siramSore ? '[v]' : '[ ]'} Siram sore`,
        `${match.activities.gulma ? '[v]' : '[ ]'} Gulma`,
        `${match.activities.pupuk ? '[v]' : '[ ]'} Pupuk`,
        `${match.activities.hama ? '[v]' : '[ ]'} Hama`,
      ];
      const kegiatanFormatted = `${kegStr[0]}  ${kegStr[1]}\n${kegStr[2]}  ${kegStr[3]}  ${kegStr[4]}`;

      return [
        String(idx + 1),
        `${dayLabel},\n${match.date}`,
        match.petugas.join(', '),
        cuacaStr,
        kegiatanFormatted,
        avgHeight,
        String(match.leafCount),
        match.condition,
        match.issueAndAction,
        match.documented ? '[v]' : '[ ]',
        match.supervisorInitials || '',
      ];
    });

    autoTable(doc, {
      startY: 29.5,
      theme: 'grid',
      head: [
        [
          'No',
          'Hari / Tanggal',
          'Petugas Piket',
          'Cuaca',
          'Kegiatan',
          'Tinggi\n(cm)',
          'Jml\nDaun',
          'Kondisi\nTanaman',
          'Masalah dan Tindakan',
          'Dok.',
          'Paraf',
        ],
      ],
      body: rowsByDay,
      headStyles: {
        fillColor: primaryGreen,
        textColor: [255, 255, 255],
        fontSize: 7.8,
        halign: 'center',
        valign: 'middle',
      },
      styles: {
        fontSize: 7.4,
        cellPadding: 1.8,
        lineColor: [165, 185, 160],
        textColor: [15, 23, 42],
        valign: 'top',
      },
      columnStyles: {
        0: {cellWidth: 8, halign: 'center'},
        1: {cellWidth: 25},
        2: {cellWidth: 36},
        3: {cellWidth: 22},
        4: {cellWidth: 50},
        5: {cellWidth: 15, halign: 'center'},
        6: {cellWidth: 13, halign: 'center'},
        7: {cellWidth: 28},
        8: {cellWidth: 46},
        9: {cellWidth: 12, halign: 'center'},
        10: {cellWidth: 14, halign: 'center'},
      },
    });

    const afterWeekY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(
      'Refleksi minggu ini (apa yang dipelajari dan nilai Panca Waluya yang tampak):',
      14,
      afterWeekY,
    );
    const reflText =
      weekReport?.pancaWaluyaReflection ||
      '..........................................................................................................................................................................................';
    const reflWrapped = doc.splitTextToSize(reflText, 210);
    doc.text(reflWrapped, 14, afterWeekY + 4.5);

    const igLink = weekReport?.instagramLink || weekPhotos[0]?.instagramUrl || '-';
    const recorderInfo =
      weekReport?.recorderName || weekJournals[0]?.recorderName || state.metadata.secretary;
    doc.text(`Tautan unggahan Instagram: ${igLink}`, 14, afterWeekY + 15.5);
    doc.text(`Nama Pencatat Laporan: ${recorderInfo}`, 14, afterWeekY + 20);

    doc.text('Mengetahui,', 250, afterWeekY + 2, {align: 'center'});
    doc.text('Pembina', 250, afterWeekY + 6.5, {align: 'center'});
    doc.text('(.......................................)', 250, afterWeekY + 20, {align: 'center'});

    addJournalFooter(doc, pageCounter);
  }

  // Page: Rekap Pertumbuhan Mingguan
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  drawLandscapeKopHeader(
    doc,
    logos,
    'REKAP PERTUMBUHAN MINGGUAN',
    'Diisi Sekretaris/Pencatat setiap Jumat berdasarkan data pengukuran tinggi sampel (cm) dan jumlah daun',
    primaryGreen,
  );

  autoTable(doc, {
    startY: 26,
    theme: 'grid',
    head: [
      [
        'Minggu ke-',
        'Tanggal Pengukuran',
        'Tinggi Sampel 1 (cm)',
        'Tinggi Sampel 2 (cm)',
        'Tinggi Sampel 3 (cm)',
        'Rata-rata Jumlah Daun',
        'Kondisi Umum',
        'Keterangan',
      ],
    ],
    body: state.journals.map((j) => [
      String(j.weekNumber),
      j.date,
      String(j.sample1Cm),
      String(j.sample2Cm),
      String(j.sample3Cm),
      String(j.leafCount),
      j.condition,
      j.issueAndAction,
    ]),
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 8.5, halign: 'center'},
    styles: {fontSize: 8.5, cellPadding: 2.4, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
    columnStyles: {
      0: {halign: 'center', cellWidth: 22},
      1: {halign: 'center', cellWidth: 34},
      2: {halign: 'center', cellWidth: 28},
      3: {halign: 'center', cellWidth: 28},
      4: {halign: 'center', cellWidth: 28},
      5: {halign: 'center', cellWidth: 30},
    },
  });
  addJournalFooter(doc, pageCounter);

  // Page: Catatan Panen
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  drawLandscapeKopHeader(
    doc,
    logos,
    'CATATAN PANEN',
    'Panen pagi hari dengan alat bersih, lalu cuci, tiriskan, timbang, dan catat',
    primaryGreen,
  );

  autoTable(doc, {
    startY: 26,
    theme: 'grid',
    head: [
      [
        'Tanggal Panen',
        'Siklus',
        'Tanaman',
        'Jumlah Tanaman Dipanen',
        'Berat Total (gram)',
        'Kualitas (Baik/Sedang/Kurang)',
        'Pemanfaatan (dijual/dibagikan/diolah)',
        'Petugas Panen',
      ],
    ],
    body: state.harvests.map((h) => [
      h.date,
      String(h.cycle),
      h.plantName,
      String(h.quantityPlants),
      String(h.weightGrams),
      h.quality,
      h.utilization,
      h.officer,
    ]),
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 8.5, halign: 'center'},
    styles: {fontSize: 8.5, cellPadding: 2.4, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
  });
  addJournalFooter(doc, pageCounter);

  // Page: Catatan Produk dan Penjualan
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  drawLandscapeKopHeader(
    doc,
    logos,
    'CATATAN PRODUK DAN PENJUALAN',
    'Diisi Bendahara; hasil penjualan dipakai untuk membeli benih dan keperluan siklus berikutnya',
    primaryGreen,
  );

  let runningSaldo = 0;
  autoTable(doc, {
    startY: 26,
    theme: 'grid',
    head: [
      [
        'Tanggal',
        'Uraian (produk/pembelian)',
        'Jumlah',
        'Harga Satuan (Rp)',
        'Pemasukan (Rp)',
        'Pengeluaran (Rp)',
        'Saldo (Rp)',
        'Paraf Bendahara',
      ],
    ],
    body: state.finances.map((f) => {
      runningSaldo += f.income - f.expense;
      return [
        f.date,
        f.description,
        String(f.quantity),
        f.unitPrice.toLocaleString('id-ID'),
        f.income > 0 ? f.income.toLocaleString('id-ID') : '-',
        f.expense > 0 ? f.expense.toLocaleString('id-ID') : '-',
        runningSaldo.toLocaleString('id-ID'),
        f.treasurerInitials,
      ];
    }),
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 8.5, halign: 'center'},
    styles: {fontSize: 8.5, cellPadding: 2.4, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
  });
  addJournalFooter(doc, pageCounter);

  // Page: Log Unggahan Instagram Mingguan
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  drawLandscapeKopHeader(
    doc,
    logos,
    'LOG UNGGAHAN INSTAGRAM MINGGUAN',
    'Unggah minimal 1 kali per minggu ke Instagram kelas/IRMA dan tandai akun Instagram sekolah',
    primaryGreen,
  );

  autoTable(doc, {
    startY: 26,
    theme: 'grid',
    head: [
      [
        'Minggu ke-',
        'Tanggal Unggah',
        'Tahap Kegiatan',
        'Jenis Konten (foto/video/reels)',
        'Petugas Konten',
        'Diperiksa Pembina',
        'Tautan Unggahan',
      ],
    ],
    body: state.photos.map((p) => [
      String(p.weekNumber),
      p.date,
      p.stage,
      p.contentType,
      p.officer,
      p.verifiedByAdvisor ? '[v] Sudah' : '[ ] Belum',
      p.instagramUrl || '-',
    ]),
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 8.5, halign: 'center'},
    styles: {fontSize: 8.5, cellPadding: 2.4, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
  });
  addJournalFooter(doc, pageCounter);

  // Page: Refleksi Akhir Siklus
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  drawLandscapeKopHeader(
    doc,
    logos,
    'REFLEKSI AKHIR SIKLUS',
    `${state.metadata.schoolName} • Evaluasi Nilai Panca Waluya (Cageur, Bageur, Bener, Pinter, Singer) & Nilai Islam`,
    primaryGreen,
  );

  autoTable(doc, {
    startY: 26,
    theme: 'grid',
    head: [['Pertanyaan Refleksi', 'Jawaban']],
    body: [
      ['Cageur: Bagaimana kegiatan kebun membuat kami lebih sehat?', state.cycleReflection.cageur],
      ['Bageur: Kepada siapa hasil panen kami bagikan?', state.cycleReflection.bageur],
      [
        'Bener: Apakah data pertumbuhan dan keuangan dicatat dengan jujur dan lengkap?',
        state.cycleReflection.bener,
      ],
      [
        'Pinter: Ilmu baru apa yang kami pelajari tentang budidaya dan pengolahan data?',
        state.cycleReflection.pinter,
      ],
      [
        'Singer: Keterampilan apa yang meningkat (merawat, mengolah, memasarkan)?',
        state.cycleReflection.singer,
      ],
      [
        'Nilai Islam: Apa makna tugas manusia sebagai khalifah di bumi setelah kegiatan ini?',
        state.cycleReflection.nilaiIslam,
      ],
      ['Perbaikan untuk siklus berikutnya', state.cycleReflection.perbaikanBerikutnya],
    ],
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 9},
    styles: {fontSize: 8.3, cellPadding: 2.6, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
    columnStyles: {0: {cellWidth: 95, fontStyle: 'bold'}},
  });

  let endReflY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 10;
  if (endReflY + 24 > 195) {
    addJournalFooter(doc, pageCounter);
    pageCounter += 1;
    doc.addPage('a4', 'landscape');
    endReflY = 30;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Koordinator Kebun Ekskul,', 40, endReflY);
  doc.text(`Ciamis, ${new Date().toLocaleDateString('id-ID')}`, 205, endReflY - 5);
  doc.text('Pembina IRMA Nurul Ihsan,', 205, endReflY);

  doc.setFont('helvetica', 'bold');
  doc.text('Rifqii Nadhir Fairuz Nurfajar', 40, endReflY + 20);
  doc.text('Dede Suherman, S.Kom.', 205, endReflY + 20);

  addJournalFooter(doc, pageCounter);

  doc.save(`Jurnal-Harian-Kebun-IRMA-Resmi-${new Date().toISOString().slice(0, 10)}.pdf`);
}
