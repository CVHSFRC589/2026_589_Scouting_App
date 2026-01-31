/*

Made for Falkon Robotics 589's Scouting App
For gathering data for FRC's 2026 Rebuilt
Started Jan 12, 2026
Made with ❤️ by 589's Scouting Subsystem Team

*/

import express from 'express';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import routes from './routes/routes';

dotenv.config(); // Reads secrets from .env file

const app = express(); // Initializes express
const PORT = process.env.PORT || 3000; // Sets port
const supaBaseClient = createClient( // Initializes Supabase
    process.env.SUPABASE_URL || '',
    process.env.SUPABASE_KEY || ''
);
const limiter = rateLimit({ // Creates a rate limiter to prevent malicious attacks
    windowMs: 5 * 60 * 1000, // Creates a 5 minute window
    max: 1000 // Limit each IP to 1000 requests per windowMs
});

app.use(limiter); // Applies the rate limiter to the express server
app.use(express.json({ limit: '10mb' })); // Middleware to allow the server to read JSON bodies (form-data)
app.use(express.urlencoded({ extended: true, limit: '10mb' })); // Middleware to allow the server to read URL-encoded bodies (x-www-form-urlencoded)

app.get('/', (req: express.Request, res: express.Response) => { // Route that handles SERVER.URL/ GET requests
    res.status(200).json({ // Returns status 200 (OK) with JSON
        message: "We're up!",
        request: "GET /",
    })
});

app.post('/', (req: express.Request, res: express.Response) => { // Route that handles SERVER.URL/ POST requests
    res.status(200).json({ // Returns status 200 (OK) with JSON
        message: "We're up!",
        request: "POST /",
    })
});

app.use(routes);

interface currentEventResponse {
    name: String,
}

app.listen(PORT, () => {
    if (!process.env.CURRENT_EVENT) {
        console.warn("SET CURRENT_EVENT in .env TO THE CURRENT EVENT CODE (ex: 2026caven)");
        if (process.env.node_env != "development") {
            process.exit(1);
        }
    }
    else {
        fetch(`https://www.thebluealliance.com/api/v3/event/${process.env.CURRENT_EVENT}`, {
            headers: {
                'X-TBA-Auth-Key': process.env.BLUE_ALLIANCE_KEY || ''
            }
        }).then(async (res: Response) => {
            let data: currentEventResponse = await res.json() as unknown as currentEventResponse;
            console.log("Current event set to " + data.name + ". CHANGE THIS IF WRONG");
        })
    }
    console.log(`Server is running on http://localhost:${PORT}`);
    if (process.env.node_env === 'development') {
        console.log('Running in development mode. CHANGE THIS TO PRODUCTION BEFORE DEPLOYING!');
    }
});