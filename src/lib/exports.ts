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

export function exportMonthlyProgressPdf(state: GardenState, selectedMonth = '2026-11'): void {
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});

  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN PROGRES BULANAN KEBUN EKSKUL', 14, 13);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Aksi Ekologi ${state.metadata.clubName} • ${state.metadata.schoolName} • ${state.metadata.academicYear}`,
    14,
    20,
  );
  doc.text(`Periode Laporan: ${selectedMonth} | Lokasi: ${state.metadata.locationName}`, 14, 26);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Ringkasan Eksekutif & Kepengurusan', 14, 40);

  const monthHarvests = state.harvests.filter((h) => h.monthKey === selectedMonth || selectedMonth === 'ALL');
  const totalGrams = monthHarvests.reduce((acc, h) => acc + h.weightGrams, 0);
  const totalPlantsHarvested = monthHarvests.reduce((acc, h) => acc + h.quantityPlants, 0);
  const totalIncome = state.finances.reduce((acc, f) => acc + f.income, 0);
  const totalExpense = state.finances.reduce((acc, f) => acc + f.expense, 0);
  const balance = totalIncome - totalExpense;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Pembina: ${state.metadata.advisors.join('; ')}`, 14, 47);
  doc.text(`Koordinator: ${state.metadata.coordinator}`, 14, 52);
  doc.text(
    `Total Jurnal Tercatat: ${state.journals.length} entri | Panen Periode (${selectedMonth}): ${(
      totalGrams / 1000
    ).toFixed(2)} kg (${totalPlantsHarvested} tanaman)`,
    14,
    57,
  );
  doc.text(
    `Kas Kebun: Pemasukan Rp ${totalIncome.toLocaleString('id-ID')} | Pengeluaran Rp ${totalExpense.toLocaleString(
      'id-ID',
    )} | Saldo Rp ${balance.toLocaleString('id-ID')}`,
    14,
    62,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Rekap Pertumbuhan Tanaman Sampel', 14, 72);

  autoTable(doc, {
    startY: 75,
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
  const signY = afterHarvestY > pageHeight - 45 ? (doc.addPage(), 25) : afterHarvestY;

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
  doc.text(`Jurnal Harian Kebun Ekskul IRMA Nurul Ihsan • Hal. ${pageNum}`, w / 2, h - 8, {
    align: 'center',
  });
}

export function exportOfficialJournalPdf(state: GardenState): void {
  // Page 1: Portrait A4 Cover, Instructions & Picket Schedule (mirrors uploaded PDF Page 1)
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const primaryGreen: [number, number, number] = [43, 93, 42];
  const softGreen: [number, number, number] = [232, 240, 229];

  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('JURNAL HARIAN KEBUN EKSKUL', 105, 22, {align: 'center'});

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Aksi Ekologi ${state.metadata.clubName} • ${state.metadata.schoolName} • ${state.metadata.academicYear}`,
    105,
    29,
    {align: 'center'},
  );

  const primaryPlants = state.plants.map((p) => `${p.name} (${p.latinName})`).join(', ');
  const latestCycle = state.plants[0]?.cycleNumber ?? 1;
  const plantedDate = state.plants[0]?.plantedDate ?? '-';
  const latestRecorder =
    state.weeklyReports[0]?.recorderName ||
    state.journals[state.journals.length - 1]?.recorderName ||
    state.metadata.secretary;

  autoTable(doc, {
    startY: 35,
    theme: 'grid',
    styles: {fontSize: 9, cellPadding: 2.2, lineColor: [180, 195, 175], textColor: [15, 23, 42]},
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

  const afterIdY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 7;
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Petunjuk Pengisian', 14, afterIdY);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const rules = [
    '1. Jurnal diisi petugas piket setiap hari setelah menyiram sore melalui aplikasi atau formulir cetak.',
    '2. Centang kegiatan yang dikerjakan (siram pagi/sore, gulma, pupuk, hama) dan kondisi cuaca hari itu.',
    '3. Ukur tinggi 3 tanaman sampel (cm) dan hitung jumlah daunnya secara konsisten.',
    '4. Tulis masalah yang ditemukan (daun layu, berlubang, menguning, ada hama) beserta tindakan yang dilakukan.',
    '5. Tandai kolom Dok. bila kegiatan hari itu sudah difoto atau direkam untuk unggahan Instagram mingguan.',
    '6. Setiap Jumat, Sekretaris/Pencatat memindahkan data ke Rekap Pertumbuhan dan meminta paraf pembina.',
    '7. Bendahara mencatat setiap pengeluaran dan penjualan pada lembar Catatan Produk dan Penjualan.',
  ];
  let ruleY = afterIdY + 5;
  rules.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 182);
    doc.text(wrapped, 14, ruleY);
    ruleY += wrapped.length * 4.2;
  });

  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Jadwal Piket Kebun', 14, ruleY + 4);

  autoTable(doc, {
    startY: ruleY + 7,
    theme: 'grid',
    head: [['Hari', 'Petugas Piket']],
    body: [
      ...state.picketSchedule
        .filter((p) => p.day !== 'Sabtu' && p.day !== 'Minggu')
        .map((p) => [p.day, p.members.join(', ')]),
      ['Sabtu/Minggu/Libur', 'Petugas sukarela yang ditunjuk Ketua Umum'],
    ],
    headStyles: {fillColor: primaryGreen, textColor: [255, 255, 255], fontSize: 9},
    styles: {fontSize: 8.5, cellPadding: 2.2, lineColor: [180, 195, 175], textColor: [15, 23, 42]},
    columnStyles: {0: {fontStyle: 'bold', cellWidth: 38}},
  });

  const afterPicketY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 6;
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

  // Weekly Pages (Landscape A4 — mirrors Pages 2..11 of uploaded PDF)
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
    const dateRangeLabel = weekReport?.dateRange || (minDate !== '-' ? `${minDate} s.d. ${maxDate}` : '.........................');

    doc.setTextColor(...primaryGreen);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`JURNAL HARIAN KEBUN EKSKUL — MINGGU KE-${weekNum}`, 148.5, 16, {align: 'center'});

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Tanggal: ${dateRangeLabel}     Tahap: ${stageStr}`, 14, 23);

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
      startY: 27,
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
        fontSize: 8,
        halign: 'center',
        valign: 'middle',
      },
      styles: {
        fontSize: 7.5,
        cellPadding: 2,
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

    const afterWeekY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Refleksi minggu ini (apa yang dipelajari dan nilai Panca Waluya yang tampak):', 14, afterWeekY);
    const reflText =
      weekReport?.pancaWaluyaReflection ||
      '..........................................................................................................................................................................................';
    const reflWrapped = doc.splitTextToSize(reflText, 210);
    doc.text(reflWrapped, 14, afterWeekY + 5);

    const igLink = weekReport?.instagramLink || weekPhotos[0]?.instagramUrl || '-';
    const recorderInfo = weekReport?.recorderName || weekJournals[0]?.recorderName || state.metadata.secretary;
    doc.text(`Tautan unggahan Instagram: ${igLink}`, 14, afterWeekY + 17);
    doc.text(`Nama Pencatat Laporan: ${recorderInfo}`, 14, afterWeekY + 22);

    doc.text('Mengetahui,', 250, afterWeekY + 2, {align: 'center'});
    doc.text('Pembina', 250, afterWeekY + 6.5, {align: 'center'});
    doc.text('(.......................................)', 250, afterWeekY + 22, {align: 'center'});

    addJournalFooter(doc, pageCounter);
  }

  // Page: Rekap Pertumbuhan Mingguan (mirrors Page 12-13)
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('REKAP PERTUMBUHAN MINGGUAN', 148.5, 16, {align: 'center'});
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'Diisi Sekretaris/Pencatat setiap Jumat berdasarkan data pengukuran tinggi sampel (cm) dan jumlah daun',
    148.5,
    22,
    {align: 'center'},
  );

  autoTable(doc, {
    startY: 27,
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
    styles: {fontSize: 8.5, cellPadding: 2.5, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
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

  // Page: Catatan Panen (mirrors Page 14)
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('CATATAN PANEN', 148.5, 16, {align: 'center'});
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Panen pagi hari dengan alat bersih, lalu cuci, tiriskan, timbang, dan catat', 148.5, 22, {
    align: 'center',
  });

  autoTable(doc, {
    startY: 27,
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
    styles: {fontSize: 8.5, cellPadding: 2.5, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
  });
  addJournalFooter(doc, pageCounter);

  // Page: Catatan Produk dan Penjualan (mirrors Page 15-16)
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('CATATAN PRODUK DAN PENJUALAN', 148.5, 16, {align: 'center'});
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'Diisi Bendahara; hasil penjualan dipakai untuk membeli benih dan keperluan siklus berikutnya',
    148.5,
    22,
    {align: 'center'},
  );

  let runningSaldo = 0;
  autoTable(doc, {
    startY: 27,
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
    styles: {fontSize: 8.5, cellPadding: 2.5, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
  });
  addJournalFooter(doc, pageCounter);

  // Page: Log Unggahan Instagram Mingguan (mirrors Page 17)
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('LOG UNGGAHAN INSTAGRAM MINGGUAN', 148.5, 16, {align: 'center'});
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'Unggah minimal 1 kali per minggu ke Instagram kelas/IRMA dan tandai akun Instagram sekolah',
    148.5,
    22,
    {align: 'center'},
  );

  autoTable(doc, {
    startY: 27,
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
    styles: {fontSize: 8.5, cellPadding: 2.5, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
  });
  addJournalFooter(doc, pageCounter);

  // Page: Refleksi Akhir Siklus (mirrors Page 18)
  pageCounter += 1;
  doc.addPage('a4', 'landscape');
  doc.setTextColor(...primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('REFLEKSI AKHIR SIKLUS', 148.5, 16, {align: 'center'});

  autoTable(doc, {
    startY: 22,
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
    styles: {fontSize: 8.5, cellPadding: 3, lineColor: [165, 185, 160], textColor: [15, 23, 42]},
    columnStyles: {0: {cellWidth: 95, fontStyle: 'bold'}},
  });

  const endReflY = (doc as unknown as {lastAutoTable: {finalY: number}}).lastAutoTable.finalY + 12;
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
