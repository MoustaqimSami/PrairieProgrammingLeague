// Works out everyone's prize-draw tickets for the season. A pure function (data in,
// data out), so it's easy to test without a database; routes/leaderboard.js feeds it.
//
// Tickets (see the Prizes page):
//   10 for each contest a student attends in person (initials in the attendance sheet)
//    6 for each problem their team solves in the in-person contest (each member gets 6)
//    2 for each problem they solve in that contest's upsolve
export const TICKETS = { attended: 10, solved: 6, upsolved: 2 };

const lower = (s) => (s ?? '').trim().toLowerCase();

// results: one row per team per Kattis contest:
//   { round: 1, kind: 'contest' | 'upsolve', teamId, team, solved,
//     members: [{ id, username, name }] }   (members empty if we couldn't read them)
// roster: one row per person in the attendance sheet:
//   { id, name, university, kattisId, attended: [1, 2] }   (round numbers)
//
// The sheet's "Kattis ID" column is filled in by hand, so it is matched loosely:
//   1. a Kattis username of someone on a team (the usual case)
//   2. otherwise the person's name, if exactly one person on Kattis has that name
//   3. otherwise a team name (some students typed their team's name)
// Several sheet rows can match the same Kattis account (students sharing one account);
// each of them gets that account's results.
// People on Kattis who aren't in the sheet are still listed, with tickets for problems.
export function computeTickets(results, roster) {
  const people = new Map(); // person id -> { id, username, name }
  for (const r of results) for (const m of r.members) people.set(m.id, m);

  const byUsername = new Map([...people.values()].map((p) => [lower(p.username), p]));
  const byName = new Map();
  for (const p of people.values()) {
    const list = byName.get(lower(p.name)) ?? [];
    list.push(p);
    byName.set(lower(p.name), list);
  }

  // Which Kattis people belong to each sheet row.
  const linked = new Map(roster.map((row) => [row.id, new Set()]));
  const claimed = new Set(); // person ids that belong to some sheet row
  for (const row of roster) {
    const person = byUsername.get(lower(row.kattisId));
    const sameName = byName.get(lower(row.name));
    const match = person ?? (sameName?.length === 1 ? sameName[0] : null);
    if (match) {
      linked.get(row.id).add(match.id);
      claimed.add(match.id);
    }
  }
  // Rows that matched nobody: try their Kattis ID as a team name.
  const teamMatches = new Map(); // sheet row id -> results matched by team name
  for (const row of roster) {
    if (linked.get(row.id).size || !row.kattisId) continue;
    const teams = results.filter((r) => r.kind === 'contest' && lower(r.team) === lower(row.kattisId));
    if (!teams.length) continue;
    teamMatches.set(row.id, teams);
    for (const r of teams) {
      // A one-person team whose member isn't in the sheet is this student's account.
      if (r.members.length === 1 && !claimed.has(r.members[0].id)) {
        linked.get(row.id).add(r.members[0].id);
        claimed.add(r.members[0].id);
      }
    }
  }

  const entries = [];
  const resultsFor = (personIds, extra = []) => {
    const has = (r) => r.members.some((m) => personIds.has(m.id));
    return [...results.filter(has), ...extra.filter((r) => !has(r))];
  };

  for (const row of roster) {
    entries.push(
      entry(`r${row.id}`, row.name, row.university, row.attended, resultsFor(linked.get(row.id), teamMatches.get(row.id))),
    );
  }
  for (const p of people.values()) {
    if (!claimed.has(p.id)) entries.push(entry(`p${p.id}`, p.name, null, [], resultsFor(new Set([p.id]))));
  }
  // Teams whose members we couldn't read from Kattis, and that no sheet row claimed.
  const teamClaimed = new Set([...teamMatches.values()].flat());
  for (const r of results) {
    if (!r.members.length && !teamClaimed.has(r)) entries.push(entry(`t${r.teamId}-${r.round}-${r.kind}`, r.team, null, [], [r]));
  }

  const ranked = entries
    .filter((e) => e.tickets > 0)
    .sort((a, b) => b.tickets - a.tickets || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  let rank = 0;
  return ranked.map((e, i) => {
    if (i === 0 || ranked[i - 1].tickets !== e.tickets) rank = i + 1;
    return { rank, ...e };
  });
}

// One person's tickets, per contest. If they somehow show up on two teams in the same
// contest (two accounts), the better result counts, never both.
function entry(key, name, school, attended, results) {
  const byRound = {};
  const round = (n) => (byRound[n] ??= { attended: false, solved: 0, upsolved: 0, team: null, tickets: 0 });
  for (const n of attended) round(n).attended = true;
  for (const r of results) {
    const b = round(r.round);
    if (r.kind === 'contest' && r.solved >= b.solved) {
      b.solved = r.solved;
      b.team = r.team;
    }
    if (r.kind === 'upsolve') b.upsolved = Math.max(b.upsolved, r.solved);
  }
  let tickets = 0;
  for (const b of Object.values(byRound)) {
    b.tickets = (b.attended ? TICKETS.attended : 0) + b.solved * TICKETS.solved + b.upsolved * TICKETS.upsolved;
    tickets += b.tickets;
  }
  return { key, name, school, tickets, by_round: byRound };
}
