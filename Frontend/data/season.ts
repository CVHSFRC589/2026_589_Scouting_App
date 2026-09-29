export const SEASON_YEAR = 2027;

export const EVENTS = [
  { code: '2026cass',   label: 'SoCal Showdown',                    internal: true  },
  // { code: '2027caven',  label: 'CA District Ventura County Event',  internal: true  },
  // { code: '2027caasv',  label: 'CA District Aerospace Valley Event', internal: true  },
  { code: 'Demo',       label: 'Demo Mode',                         internal: true  },
] as const;

export const teamAvatarUrl = (teamNumber: number) =>
  `https://www.thebluealliance.com/avatar/${SEASON_YEAR}/frc${teamNumber}.png`;
