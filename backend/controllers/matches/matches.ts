import { getMatchData } from '../../db/matches/matches';
import express from "express";

async function FetchMatch(req: express.Request, res: express.Response) {
    // get the match
    try {
        const { regionalCode, matchNumber } = req.params;
        const match = await getMatchData(regionalCode, matchNumber);
        if (match) {
            res.status(200).json(match);
        } else {
            res.status(404).json({ message: 'Match not found' });
        }
        
    } catch (error) {
        res.status(500).json({ message: 'Internal server error', error });
    }
    
}

export {
    FetchMatch,
}