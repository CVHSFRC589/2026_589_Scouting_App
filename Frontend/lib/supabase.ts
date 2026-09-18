// Frontend/lib/supabase.ts

import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

import { isWebServer, persistentStorage } from './storage';

// Get environment variables
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Validate that credentials are present
if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
        'Missing Supabase credentials!\n\n' +
        'Make sure you have a .env file in the Frontend folder with:\n' +
        '  EXPO_PUBLIC_SUPABASE_URL=your-project-url\n' +
        '  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key\n\n' +
        'Get these values from the Scouting Team Lead.'
    );
}

// Create and export the Supabase client
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
            storage: persistentStorage,
            autoRefreshToken: !isWebServer,
            persistSession: !isWebServer,
            detectSessionInUrl: false,
        },
});

// Export a function to check if connected (useful for testing)
export async function checkConnection(): Promise<boolean> {
    try {
        const { error } = await supabase
            .from('scouting_reports')
            .select('id')
            .limit(1);

        if (error) {
            console.error('Supabase connection error:', error.message);
            return false;
        }

        return true;
    } catch (err) {
        console.error('Failed to connect to Supabase:', err);
        return false;
    }
}
