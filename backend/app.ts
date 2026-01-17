import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from 'supabase-js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const supaBaseClient = createClient(
    process.env.SUPABASE_URL || '',
    process.env.SUPABASE_KEY || ''
);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req: express.Request, res: express.Response) => {
    res.send('Hello, World!');
});


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});