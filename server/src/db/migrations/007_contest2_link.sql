-- Kattis links for Contest 2 (December 12, 2026): the in-person contest and its upsolve.
UPDATE rounds
SET kattis_url = 'https://open.kattis.com/contests/pz2uni',
    upsolve_kattis_url = 'https://open.kattis.com/contests/h5trrb'
WHERE number = 2
  AND season_id = (SELECT id FROM seasons WHERE name = '2026–27');
