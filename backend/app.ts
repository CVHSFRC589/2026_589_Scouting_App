import express from 'express';
import dotenv from 'dotenv';

dotenv.config();//hi

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req: express.Request, res: express.Response) => {
    res.send('Hello, World!');
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});