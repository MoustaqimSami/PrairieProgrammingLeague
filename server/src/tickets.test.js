import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTickets } from './tickets.js';

const ada = { id: 1, username: 'ada-l', name: 'Ada Lovelace' };
const bob = { id: 2, username: 'bob9', name: 'Bob Smith' };
const sam = { id: 3, username: 'shared-acct', name: 'shared-acct' };
const mia = { id: 4, username: 'mia-x', name: 'Mia X' };

const results = [
  { round: 1, kind: 'contest', teamId: 10, team: 'Prairie Dogs', solved: 5, members: [ada, bob] },
  { round: 1, kind: 'upsolve', teamId: 11, team: 'ada', solved: 2, members: [ada] },
  { round: 1, kind: 'contest', teamId: 12, team: 'Nexus', solved: 3, members: [sam] },
  { round: 2, kind: 'contest', teamId: 13, team: 'Solo Mia', solved: 1, members: [mia] },
  { round: 2, kind: 'contest', teamId: 14, team: 'Mystery', solved: 2, members: [] },
];
const roster = [
  { id: 1, name: 'Ada Lovelace', university: 'UCalgary', kattisId: 'ADA-L', attended: [1] },
  { id: 2, name: 'Bob Smith', university: 'UCalgary', kattisId: null, attended: [1, 2] },
  { id: 3, name: 'Pat One', university: 'USask', kattisId: 'shared-acct', attended: [1] },
  { id: 4, name: 'Pat Two', university: 'USask', kattisId: 'shared-acct', attended: [] },
  { id: 5, name: 'Mia Xu', university: 'ULeth', kattisId: 'solo mia', attended: [2] },
  { id: 6, name: 'No Show', university: 'ULeth', kattisId: 'nobody', attended: [] },
];

test('tickets: attendance, team solves for each member, individual upsolves', () => {
  const board = computeTickets(results, roster);
  const by = Object.fromEntries(board.map((e) => [e.name, e]));
  // Ada: attended (10) + 5 solved x 6 (30) + 2 upsolved x 2 (4)
  assert.equal(by['Ada Lovelace'].tickets, 44);
  assert.deepEqual(by['Ada Lovelace'].by_round[1], { attended: true, solved: 5, upsolved: 2, team: 'Prairie Dogs', tickets: 44 });
  assert.equal(by['Ada Lovelace'].school, 'UCalgary');
  // Bob matched by name: 10 + 30 in round 1, 10 in round 2
  assert.equal(by['Bob Smith'].tickets, 50);
  // Two students sharing one Kattis account each get its result
  assert.equal(by['Pat One'].tickets, 28);
  assert.equal(by['Pat Two'].tickets, 18);
  assert.equal(by['shared-acct'], undefined);
  // Kattis ID was a team name; its one member is linked, not listed twice
  assert.equal(by['Mia Xu'].tickets, 16);
  assert.equal(by['Mia X'], undefined);
  // A team without known members is listed under its team name
  assert.equal(by['Mystery'].tickets, 12);
  // Nobody with zero tickets
  assert.equal(by['No Show'], undefined);
});

test('ranks by tickets, ties share a rank', () => {
  const board = computeTickets(results, roster);
  assert.deepEqual(board.map((e) => [e.rank, e.name, e.tickets]), [
    [1, 'Bob Smith', 50],
    [2, 'Ada Lovelace', 44],
    [3, 'Pat One', 28],
    [4, 'Pat Two', 18],
    [5, 'Mia Xu', 16],
    [6, 'Mystery', 12],
  ]);
});

test('without a roster, everyone on Kattis still gets tickets for problems', () => {
  const board = computeTickets(results, []);
  assert.equal(board.find((e) => e.name === 'Ada Lovelace').tickets, 34);
});
