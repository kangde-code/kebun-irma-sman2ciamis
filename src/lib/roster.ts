import type {GardenState} from '../types/garden';

export interface RosterGroup {
  groupLabel: string;
  options: string[];
}

export function getIrmaRosterGroups(state: GardenState): RosterGroup[] {
  const advisors = state.metadata.advisors.map((name) => `${name} (Pembina)`);

  const memberSet = new Set<string>();
  state.picketSchedule.forEach((day) => {
    day.members.forEach((m) => {
      if (!m.toLowerCase().includes('petugas sukarela')) {
        memberSet.add(m);
      }
    });
  });

  // Add latest weekly report or journal custom recorders if any
  const members = Array.from(memberSet);

  return [
    {
      groupLabel: 'Pembina IRMA Nurul Ihsan',
      options: advisors,
    },
    {
      groupLabel: 'Anggota & Pengurus Piket Kebun IRMA',
      options: members,
    },
  ];
}
