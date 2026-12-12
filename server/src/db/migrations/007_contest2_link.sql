-- Kattis link for Contest 2 (December 12, 2026). Its upsolve link is added later,
-- from the sheet's "Contest Links" tab or with:
--   npm run scrape -- --links --round 2 --upsolve <url>
UPDATE rounds
SET kattis_url = 'https://open.kattis.com/contests/pz2uni'
WHERE number = 2
  AND season_id = (SELECT id FROM seasons WHERE name = '2026–27');
