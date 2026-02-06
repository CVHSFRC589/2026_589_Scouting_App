import { supabase } from "../../db/connect";

interface defenseScoreData {
    team_number: number,
    defense_score: number,
}[]

async function shootingStatsDB(regionalCode: string) {
    const { data, error } = await supabase
        .from('teams')
        .select('avg_total_fuel_scored, team_number')
        .eq('regional_code', regionalCode)
        .order('avg_total_fuel_scored', { ascending: false });
    
    if (!data || data.length === 0) {
        return null;
    }
    
    let maxFuelScored = data[0].avg_total_fuel_scored;

    // Add scoringScore property to each team object
    const result = data.map(team => ({
        ...team,
        scoringScore: (team.avg_total_fuel_scored / maxFuelScored) * 100
    }));
    
    return result;
}

async function passingStatsDB(regionalCode: string) {
    const { data, error } = await supabase
        .from('teams')
        .select('avg_total_fuel_passed, team_number')
        .eq('regional_code', regionalCode)
        .order('avg_total_fuel_passed', { ascending: false });
    
    if (!data || data.length === 0) {
        return null;
    }
    
    let maxFuelPassed = data[0].avg_total_fuel_passed;

    // Add scoringScore property to each team object
    const result = data.map(team => ({
        ...team,
        scoringScore: (team.avg_total_fuel_passed / maxFuelPassed) * 100
    }));
    
    return result;
}

async function defenseStatsDB(regionalCode: string) {
    const { data, error } = await supabase
        .from('teams')
        .select('avg_total_fuel_scored, avg_total_fuel_passed, avg_driver_rating, amtdefense, team_number')
        .eq('regional_code', regionalCode)
    
    if (!data || data.length === 0) {
        return null;
    }

    let defenseData: defenseScoreData[] = [];

    for (let i = 0; i < data.length; i++) {
        let scoringScore = data[i].avg_total_fuel_scored;
        let passingScore = data[i].avg_total_fuel_passed;
        let defenseScore = (data[i].avg_driver_rating * 20) - ((scoringScore + (passingScore / 2)) / 3);

        if (data[i].amtdefense <= 1) {
            defenseScore /= 25; // Reduces defense score if they don't do defense
        }

        defenseData.push({
            team_number: data[i].team_number,
            defense_score: defenseScore
        });
    }

    defenseData.sort((a, b) => b.defense_score - a.defense_score);

    return defenseData;
}

export { 
    shootingStatsDB,
    passingStatsDB,
    defenseStatsDB,
};