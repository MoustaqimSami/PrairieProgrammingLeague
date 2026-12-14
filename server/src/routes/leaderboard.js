import { Router } from 'express';
import { pool } from '../db/pool.js';
import { computeTickets } from '../tickets.js';

export const leaderboardRouter = Router();

const currentSeason = `(SELECT id FROM seasons ORDER BY starts_on DESC LIMIT 1)`;

// GET /api/leaderboard: everyone's prize-draw tickets for the season, most first.
// Results come from Kattis (in-person and upsolve contests), attendance from the coaches'
// sheet (copied by `npm run sheet:sync`). The ticket rules live in ../tickets.js.
leaderboardRouter.get('/', async (req, res) => {
  const { rows: results } = await pool.query(`
    SELECT r.number AS round, res.kind, res.team_id AS "teamId", t.kattis_name AS team, res.solved,
           COALESCE((SELECT json_agg(json_build_object('id', p.id, 'username', p.kattis_username, 'name', p.name))
                     FROM team_members tm JOIN people p ON p.id = tm.person_id
                     WHERE tm.round_id = res.round_id AND tm.kind = res.kind
                       AND tm.kattis_team_id = res.kattis_team_id), '[]') AS members
    FROM results res
    JOIN rounds r ON r.id = res.round_id
    JOIN teams t ON t.id = res.team_id
    WHERE r.season_id = ${currentSeason}
  `);
  res.json(computeTickets(results, await roster()));
});

// The attendance sheet's people, with the contests they attended in person.
async function roster() {
  try {
    const { rows } = await pool.query(`
      SELECT ro.id, ro.name, ro.university, ro.kattis_id AS "kattisId",
             COALESCE(array_agg(r.number) FILTER (WHERE r.id IS NOT NULL), '{}') AS attended
      FROM roster ro
      LEFT JOIN attendance a ON a.roster_id = ro.id
      LEFT JOIN rounds r ON r.id = a.round_id AND r.season_id = ${currentSeason}
      GROUP BY ro.id
    `);
    return rows;
  } catch (err) {
    // The roster tables arrive with a migration; until it runs, count results only.
    if (err.code === '42P01') return [];
    throw err;
  }
}
