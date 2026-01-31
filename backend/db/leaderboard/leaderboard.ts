import { supabase } from "../../db/connect";

async function shootingStatsDB(regionalCode: string) {
    const { data, error } = await supabase
        .from('teams')
        .select('avg_total_fuel_scored, team_number')
        .eq('regional_code', regionalCode)
        .order('avg_total_fuel_scored', { ascending: false });
    
    return data;
}

export { 
    shootingStatsDB,
};