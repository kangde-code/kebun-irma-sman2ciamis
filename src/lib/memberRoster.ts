import type {GardenGroup, PicketDay} from '../types/garden';

export interface OfficialMemberProfile {
  username: string;
  displayName: string;
  className: string;
  picketDay: PicketDay;
  groupId: GardenGroup;
  jabatan: string;
}

export const OFFICIAL_IRMA_MEMBERS: OfficialMemberProfile[] = [
  // SENIN
  {
    username: 'rifqii.nurfajar',
    displayName: 'Rifqii Nadhir Fairuz Nurfajar',
    className: 'XII F6',
    picketDay: 'Senin',
    groupId: 'Kelompok Senin',
    jabatan: 'Anggota Piket Senin (XII F6)',
  },
  {
    username: 'achmad.arifin',
    displayName: 'Achmad Arifin Nurzaman',
    className: 'X E11',
    picketDay: 'Senin',
    groupId: 'Kelompok Senin',
    jabatan: 'Anggota Piket Senin (X E11)',
  },
  {
    username: 'kharisma.rahmawati',
    displayName: 'Kharisma Rahmawati',
    className: 'XII F5',
    picketDay: 'Senin',
    groupId: 'Kelompok Senin',
    jabatan: 'Anggota Piket Senin (XII F5)',
  },
  {
    username: 'vela.andani',
    displayName: 'Vela Andani',
    className: 'XII F11',
    picketDay: 'Senin',
    groupId: 'Kelompok Senin',
    jabatan: 'Anggota Piket Senin (XII F11)',
  },

  // SELASA
  {
    username: 'resky.satrianto',
    displayName: 'Resky Andina Satrianto',
    className: 'XII F3',
    picketDay: 'Selasa',
    groupId: 'Kelompok Selasa',
    jabatan: 'Anggota Piket Selasa (XII F3)',
  },
  {
    username: 'luqhi.iqbal',
    displayName: 'Luqhi Iqbal',
    className: 'X E7',
    picketDay: 'Selasa',
    groupId: 'Kelompok Selasa',
    jabatan: 'Anggota Piket Selasa (X E7)',
  },
  {
    username: 'yulita.zein',
    displayName: 'Yulita Zahwa Zein',
    className: 'XII F11',
    picketDay: 'Selasa',
    groupId: 'Kelompok Selasa',
    jabatan: 'Anggota Piket Selasa (XII F11)',
  },
  {
    username: 'zahra.xif4',
    displayName: 'Zahra',
    className: 'XI F4',
    picketDay: 'Selasa',
    groupId: 'Kelompok Selasa',
    jabatan: 'Anggota Piket Selasa (XI F4)',
  },

  // RABU
  {
    username: 'azhar.zauhari',
    displayName: 'Azhar Zauhari',
    className: 'XII F6',
    picketDay: 'Rabu',
    groupId: 'Kelompok Rabu',
    jabatan: 'Anggota Piket Rabu (XII F6)',
  },
  {
    username: 'rafa.ramadhan',
    displayName: 'Muhammad Rafa Putra Ramadhan',
    className: 'XI F5',
    picketDay: 'Rabu',
    groupId: 'Kelompok Rabu',
    jabatan: 'Anggota Piket Rabu (XI F5)',
  },
  {
    username: 'nabila.haura',
    displayName: 'Nabila Haura',
    className: 'XII F12',
    picketDay: 'Rabu',
    groupId: 'Kelompok Rabu',
    jabatan: 'Anggota Piket Rabu (XII F12)',
  },
  {
    username: 'dewanti.xiif7',
    displayName: 'Dewanti',
    className: 'XII F7',
    picketDay: 'Rabu',
    groupId: 'Kelompok Rabu',
    jabatan: 'Anggota Piket Rabu (XII F7)',
  },

  // KAMIS
  {
    username: 'rafi.maulana',
    displayName: 'Rafi Alfian Maulana',
    className: 'XII F4',
    picketDay: 'Kamis',
    groupId: 'Kelompok Kamis',
    jabatan: 'Anggota Piket Kamis (XII F4)',
  },
  {
    username: 'rifki.riza',
    displayName: 'Rifki Ainur Riza',
    className: 'XII F6',
    picketDay: 'Kamis',
    groupId: 'Kelompok Kamis',
    jabatan: 'Anggota Piket Kamis (XII F6)',
  },
  {
    username: 'nida.wardah',
    displayName: 'Nida Wardah',
    className: 'XI F3',
    picketDay: 'Kamis',
    groupId: 'Kelompok Kamis',
    jabatan: 'Anggota Piket Kamis (XI F3)',
  },
  {
    username: 'dalfa.ramadhani',
    displayName: 'Dalfa Zakiya Ramadhani',
    className: 'XI F4',
    picketDay: 'Kamis',
    groupId: 'Kelompok Kamis',
    jabatan: 'Anggota Piket Kamis (XI F4)',
  },
  {
    username: 'dini.fauziah',
    displayName: 'Dini Fauziah',
    className: 'XI F6',
    picketDay: 'Kamis',
    groupId: 'Kelompok Kamis',
    jabatan: 'Anggota Piket Kamis (XI F6)',
  },

  // JUMAT
  {
    username: 'rizki.xif6',
    displayName: 'Rizki',
    className: 'XI F6',
    picketDay: 'Jumat',
    groupId: 'Kelompok Jumat',
    jabatan: 'Anggota Piket Jumat (XI F6)',
  },
  {
    username: 'rizki.muharram',
    displayName: 'Rizki Muharram',
    className: 'X E2',
    picketDay: 'Jumat',
    groupId: 'Kelompok Jumat',
    jabatan: 'Anggota Piket Jumat (X E2)',
  },
  {
    username: 'azka.tarian',
    displayName: 'Azka Fairuz Putri Tarian',
    className: 'XII F11',
    picketDay: 'Jumat',
    groupId: 'Kelompok Jumat',
    jabatan: 'Anggota Piket Jumat (XII F11)',
  },
  {
    username: 'vilya.xiif11',
    displayName: 'Vilya',
    className: 'XII F11',
    picketDay: 'Jumat',
    groupId: 'Kelompok Jumat',
    jabatan: 'Anggota Piket Jumat (XII F11)',
  },
];

export function normalizeMemberName(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function groupIdToPicketDay(groupId?: string): PicketDay | undefined {
  if (!groupId) return undefined;
  const cleaned = groupId.replace(/^Kelompok\s+/i, '').trim() as PicketDay;
  if (['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].includes(cleaned)) {
    return cleaned;
  }
  return undefined;
}
