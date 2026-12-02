import type {CycleReflection, GardenState} from '../types/garden';

export interface ReflectionFieldMeta {
  key: keyof CycleReflection;
  label: string;
  options: {label: string; value: string}[];
}

export const REFLECTION_FIELD_OPTIONS: ReflectionFieldMeta[] = [
  {
    key: 'cageur',
    label: 'Cageur: Bagaimana kegiatan kebun membuat kami lebih sehat?',
    options: [
      {
        label: 'Aktivitas fisik pagi/sore & konsumsi sayur organik',
        value:
          'Aktivitas menyiram, menggemburkan media, dan merawat kebun di pagi serta sore hari membuat anggota lebih bugar, terpapar sinar matahari sehat, dan terbiasa mengonsumsi sayuran organik bebas pestisida kimia.',
      },
      {
        label: 'Menyegarkan pikiran dari kepenatan belajar',
        value:
          'Merawat kebun bersama di lingkungan sekolah yang hijau membantu menyegarkan pikiran, mengurangi kejenuhan belajar di kelas, serta menjaga kebugaran jasmani dan rohani anggota IRMA.',
      },
      {
        label: 'Kebiasaan hidup bersih & konsumsi gizi seimbang',
        value:
          'Kegiatan panen selada, pakcoy, dan kangkung segar mendorong kebiasaan mencuci tangan, menjaga kebersihan alat kebun, serta memenuhi asupan serat dan vitamin bagi warga sekolah.',
      },
      {
        label: 'Pola kerja sama sehat di luar ruangan',
        value:
          'Piket rutin pagi dan sore melatih ritme gerak yang teratur di udara terbuka sehingga tubuh tetap aktif, sehat, dan bersemangat mengikuti pembelajaran.',
      },
    ],
  },
  {
    key: 'bageur',
    label: 'Bageur: Kepada siapa hasil panen kami bagikan?',
    options: [
      {
        label: 'Guru, pembina, tenaga kependidikan & warga sekolah',
        value:
          'Sebagian hasil panen dibagikan kepada guru, pembina ekstrakurikuler, petugas kebersihan sekolah, serta warga sekitar masjid sekolah sebagai wujud kepedulian dan berbagi keberkahan.',
      },
      {
        label: 'Anggota piket aktif, siswa & masyarakat sekitar',
        value:
          'Hasil panen dibagikan kepada anggota IRMA yang aktif piket, siswa lain sebagai edukasi pangan sehat, serta warga sekitar SMA Negeri 2 Ciamis yang membutuhkan.',
      },
      {
        label: 'Kombinasi berbagi sosial & penjualan untuk kas benih',
        value:
          'Sebagian hasil panen disedekahkan kepada guru dan petugas sekolah, sementara sebagian lainnya dijual kepada warga sekolah untuk membiayai pembelian benih dan pupuk siklus berikutnya.',
      },
      {
        label: 'Kegiatan Jumat Berkah & santunan sekolah',
        value:
          'Sayuran segar hasil kebun dimanfaatkan untuk mendukung program berbagi Jumat Berkah bersama keluarga besar IRMA Nurul Ihsan SMAN 2 Ciamis.',
      },
    ],
  },
  {
    key: 'bener',
    label: 'Bener: Apakah data pertumbuhan & keuangan dicatat jujur dan lengkap?',
    options: [
      {
        label: 'Tercatat jujur, lengkap & terverifikasi Pembina',
        value:
          'Ya, seluruh data pengukuran tinggi 3 tanaman sampel, jumlah daun, foto dokumentasi mingguan, hasil panen dalam gram, serta pemasukan dan pengeluaran kas dicatat secara jujur, transparan, dan diperiksa Pembina.',
      },
      {
        label: 'Laporan sesuai kondisi nyata di lapangan',
        value:
          'Data pengamatan harian dan kas bendahara dicatat apa adanya sesuai kondisi riil di bedengan, termasuk kendala cuaca atau serangan hama beserta tindakan penanganannya.',
      },
      {
        label: 'Transparansi kas bendahara & bukti panen',
        value:
          'Setiap rupiah pemasukan hasil penjualan panen dan pengeluaran pembelian bibit atau pupuk tercatat lengkap beserta tanggal, jumlah, dan paraf bendahara.',
      },
      {
        label: 'Tertib pengisian jurnal harian secara berkala',
        value:
          'Anggota piket dan sekretaris rutin mengisi jurnal harian tanpa rekayasa angka sehingga grafik pertumbuhan dan laporan PDF mencerminkan perkembangan kebun yang sebenarnya.',
      },
    ],
  },
  {
    key: 'pinter',
    label: 'Pinter: Ilmu baru apa yang dipelajari tentang budidaya & olah data?',
    options: [
      {
        label: 'Teknik semai, POC organik & pencatatan digital',
        value:
          'Kami mempelajari teknik penyemaian yang tepat, pengaturan pH dan kompos media tanam, pembuatan pupuk organik cair (POC), pengendalian hama alami, serta pengolahan data pertumbuhan dan kas secara digital.',
      },
      {
        label: 'Pengukuran sampel & analisis produktivitas panen',
        value:
          'Anggota memahami cara mengukur tinggi sampel tanaman secara konsisten, membaca grafik pertumbuhan mingguan, menghitung bobot panen total, dan menyusun laporan PDF berbasis data.',
      },
      {
        label: 'Manajemen jadwal perawatan & pemanfaatan QR',
        value:
          'Kami belajar merancang jadwal penyiraman sesuai cuaca, mengenal kebutuhan nutrisi spesifik Selada, Pakcoy, dan Kangkung, serta membuat papan nama QR ensiklopedia tanaman.',
      },
      {
        label: 'Budidaya ramah lingkungan & ekonomi sirkular',
        value:
          'Kami memahami cara mengelola limbah organik menjadi kompos dan memutar hasil penjualan panen menjadi modal mandiri untuk siklus tanam berikutnya.',
      },
    ],
  },
  {
    key: 'singer',
    label: 'Singer: Keterampilan apa yang meningkat (merawat, mengolah, memasarkan)?',
    options: [
      {
        label: 'Terampil merawat, memanen higienis & memasarkan',
        value:
          'Keterampilan menyiram dengan takaran tepat, menyiangi gulma, memanen sayuran secara higienis, mengemas produk segar dengan rapi, serta memasarkan dan membuat konten dokumentasi Instagram semakin meningkat.',
      },
      {
        label: 'Ketangkasan kerja tim piket & komunikasi publik',
        value:
          'Anggota semakin cekatan membagi tugas piket harian, menyiapkan media polybag/bedengan dengan cepat, serta terampil mempromosikan hasil panen kepada warga sekolah.',
      },
      {
        label: 'Penanganan pascapanen & pengemasan bernilai jual',
        value:
          'Keterampilan mencuci bersih hasil panen, meniriskan agar tetap renyah, menimbang akurat dalam gram, dan menata kemasan agar menarik minat pembeli meningkat signifikan.',
      },
      {
        label: 'Dokumentasi visual & pelaporan koordinasi',
        value:
          'Tim IT dan anggota piket lebih sigap mendokumentasikan fase tanam melalui foto/video serta menyusun laporan mingguan yang informatif bagi grup koordinasi.',
      },
    ],
  },
  {
    key: 'nilaiIslam',
    label: 'Nilai Islam: Makna tugas manusia sebagai khalifah di bumi?',
    options: [
      {
        label: 'Amanah memakmurkan bumi & menjaga kelestarian alam',
        value:
          'Menanam dan merawat tanaman mengajarkan bahwa manusia sebagai khalifah fil ardh memikul amanah untuk memakmurkan bumi, tidak berbuat kerusakan, menjaga ekosistem, dan menghadirkan manfaat bagi sesama makhluk.',
      },
      {
        label: 'Syukur atas rezeki Allah & kesabaran dalam proses',
        value:
          'Menyaksikan benih tumbuh hingga panen menumbuhkan rasa syukur atas kebesaran Allah SWT, melatih kesabaran dalam ikhtiar perawatan, serta menanamkan nilai sedekah dari hasil kebun.',
      },
      {
        label: 'Ibadah ekologis yang diawali basmalah & doa',
        value:
          'Setiap kegiatan merawat tanaman dimulai dengan basmalah sebagai wujud ibadah, memperkuat kesadaran bahwa menjaga lingkungan dan menanam pohon adalah amal jariyah yang terus mengalir pahalanya.',
      },
      {
        label: 'Tanggung jawab & kejujuran dalam mengelola amanah',
        value:
          'Peran khalifah menuntut sikap amanah, disiplin menjaga titipan alam di lingkungan sekolah, serta jujur dalam mencatat hasil maupun mengelola kas umat.',
      },
    ],
  },
  {
    key: 'perbaikanBerikutnya',
    label: 'Perbaikan untuk siklus berikutnya',
    options: [
      {
        label: 'Perkuat drainase hujan, naungan paranet & tambah varietas',
        value:
          'Menambah saluran drainase bedengan saat musim hujan, memasang naungan paranet tipis untuk bibit muda, memperkaya kompos dasar sebelum tanam, serta menambah variasi tanaman cepat panen.',
      },
      {
        label: 'Disiplin rotasi piket & percepat jadwal pemupukan POC',
        value:
          'Meningkatkan kedisiplinan pergantian petugas piket pagi/sore, menjaga jadwal pemberian pupuk organik cair tepat waktu setiap 7 hari, dan memperketat pemantauan hama daun sejak minggu kedua.',
      },
      {
        label: 'Optimalisasi pengemasan & pemasaran prapanen',
        value:
          'Menyiapkan sistem pemesanan awal (pre-order) bagi guru dan warga sekolah sebelum panen berlangsung agar seluruh hasil panen terserap dalam kondisi paling segar.',
      },
      {
        label: 'Pembaruan papan nama QR & perluasan media tanam',
        value:
          'Memperbanyak polybag dan bedengan cadangan, melaminasi papan nama QR ensiklopedia tanaman agar tahan hujan, serta mendokumentasikan setiap fase secara lebih rutin.',
      },
    ],
  },
];

export interface ReflectionPacket {
  id: string;
  label: string;
  description: string;
  values: CycleReflection;
}

export const REFLECTION_PACKETS: ReflectionPacket[] = [
  {
    id: 'panen-optimal',
    label: 'Paket 1: Siklus Panen Optimal & Berbagi',
    description: 'Cocok untuk akhir siklus panen yang sukses dan hasilnya dibagikan/dijual',
    values: {
      cageur: REFLECTION_FIELD_OPTIONS[0].options[0].value,
      bageur: REFLECTION_FIELD_OPTIONS[1].options[2].value,
      bener: REFLECTION_FIELD_OPTIONS[2].options[0].value,
      pinter: REFLECTION_FIELD_OPTIONS[3].options[0].value,
      singer: REFLECTION_FIELD_OPTIONS[4].options[0].value,
      nilaiIslam: REFLECTION_FIELD_OPTIONS[5].options[0].value,
      perbaikanBerikutnya: REFLECTION_FIELD_OPTIONS[6].options[0].value,
    },
  },
  {
    id: 'pembinaan-karakter',
    label: 'Paket 2: Pembinaan Karakter & Disiplin Piket',
    description: 'Menekankan kedisiplinan piket, kejujuran pencatatan, dan nilai ibadah',
    values: {
      cageur: REFLECTION_FIELD_OPTIONS[0].options[1].value,
      bageur: REFLECTION_FIELD_OPTIONS[1].options[0].value,
      bener: REFLECTION_FIELD_OPTIONS[2].options[1].value,
      pinter: REFLECTION_FIELD_OPTIONS[3].options[1].value,
      singer: REFLECTION_FIELD_OPTIONS[4].options[1].value,
      nilaiIslam: REFLECTION_FIELD_OPTIONS[5].options[2].value,
      perbaikanBerikutnya: REFLECTION_FIELD_OPTIONS[6].options[1].value,
    },
  },
  {
    id: 'evaluasi-lahan',
    label: 'Paket 3: Evaluasi Cuaca & Pengolahan Lahan',
    description: 'Fokus pada ketangguhan merawat kebun, pascapanen, dan pembenahan lahan',
    values: {
      cageur: REFLECTION_FIELD_OPTIONS[0].options[2].value,
      bageur: REFLECTION_FIELD_OPTIONS[1].options[3].value,
      bener: REFLECTION_FIELD_OPTIONS[2].options[2].value,
      pinter: REFLECTION_FIELD_OPTIONS[3].options[2].value,
      singer: REFLECTION_FIELD_OPTIONS[4].options[2].value,
      nilaiIslam: REFLECTION_FIELD_OPTIONS[5].options[1].value,
      perbaikanBerikutnya: REFLECTION_FIELD_OPTIONS[6].options[2].value,
    },
  },
];

export function buildDynamicReflectionFromState(state: GardenState): CycleReflection {
  const totalHarvestGrams = state.harvests.reduce((acc, h) => acc + h.weightGrams, 0);
  const totalHarvestKg = (totalHarvestGrams / 1000).toFixed(2);
  const totalBalance = state.finances.reduce((acc, f) => acc + f.income - f.expense, 0);
  const plantNames =
    state.plants.length > 0
      ? state.plants.map((p) => p.name).join(', ')
      : 'Selada, Pakcoy, dan Kangkung';
  const advisorNames = state.metadata.advisors.join(' & ');

  return {
    cageur: `Kegiatan piket rutin merawat ${plantNames} di pagi dan sore hari membuat anggota ${state.metadata.clubName} lebih bugar secara fisik, segar pikirannya, dan terbiasa mengonsumsi sayuran organik sehat.`,
    bageur: `Hasil panen seberat ${totalHarvestKg} kg (${state.harvests.length} kali panen) dimanfaatkan bersama warga ${state.metadata.schoolName}, dibagikan kepada guru serta petugas sekolah, dan sebagian dijual untuk dana benih berikutnya.`,
    bener: `Sebanyak ${state.journals.length} catatan jurnal pertumbuhan dan transaksi kas dengan saldo Rp ${totalBalance.toLocaleString('id-ID')} dicatat secara jujur, lengkap, dan dipantau oleh Pembina (${advisorNames}).`,
    pinter: `Kami mempelajari teknik budidaya ${plantNames}, pemupukan POC organik, pengukuran sampel tinggi tanaman, serta pengelolaan data kebun dan papan nama QR digital secara terstruktur.`,
    singer: `Anggota semakin terampil menyiram, menyiangi gulma, memanen bersih sebanyak ${totalHarvestKg} kg, mengemas produk dengan rapi, dan mempublikasikan ${state.photos.length} dokumentasi kegiatan.`,
    nilaiIslam: `Merawat kebun mengajarkan amanah manusia sebagai khalifah di bumi untuk memakmurkan lingkungan sekolah, mensyukuri nikmat tumbuh-tumbuhan dari Allah SWT, dan menebar manfaat bagi sesama.`,
    perbaikanBerikutnya: `Meningkatkan ketepatan jadwal penyiraman dan pemupukan POC mingguan, memperkuat drainase saat hujan, serta memperluas budidaya ${plantNames} pada siklus berikutnya.`,
  };
}
