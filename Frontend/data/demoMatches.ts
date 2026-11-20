const teams = (nums: number[]) => nums.map((n) => `frc${n}`);

export const getDemoMatches = () => {
  const now = Math.floor(Date.now() / 1000);
  return [
    {
      key: "demo_qm1", comp_level: "qm", set_number: 1, match_number: 1,
      predicted_time: now - 3600, actual_time: now - 3500, // finished
      alliances: {
        red: { score: 120, team_keys: teams([589, 254, 1678]) },
        blue: { score: 95, team_keys: teams([971, 118, 148]) },
      },
    },
    {
      key: "demo_qm2", comp_level: "qm", set_number: 1, match_number: 2,
      predicted_time: now + 3600, actual_time: null, // upcoming
      alliances: {
        red: { score: -1, team_keys: teams([589, 1323, 604]) },
        blue: { score: -1, team_keys: teams([973, 2056, 4414]) },
      },
    },
    {
      key: "demo_qm3", comp_level: "qm", set_number: 1, match_number: 3,
      predicted_time: now + 7200, actual_time: null,
      alliances: {
        red: { score: -1, team_keys: teams([1114, 254, 5940]) },
        blue: { score: -1, team_keys: teams([6328, 3310, 330]) },
      },
    },
  ];
};