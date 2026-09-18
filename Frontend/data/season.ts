export const SEASON_YEAR = 2027;

export const EVENTS = [
  { code: '2027caven',  label: 'Ventura District Competition',      internal: true  },
  { code: '2027caasv',  label: 'Aerospace District Competition',    internal: true  },
  { code: 'Demo',       label: 'Demo Mode',                         internal: true  },
] as const;

export const teamAvatarUrl = (teamNumber: number) =>
  `https://www.thebluealliance.com/avatar/${SEASON_YEAR}/frc${teamNumber}.png`;