-- A one-time copy of the coaches' attendance sheet (rows 4 to 53, as of 2026-12-14),
-- so the leaderboard can count in-person tickets without connecting the sheet.
-- Kattis IDs are as typed in the sheet (some are team names; one email address is left out).
-- Later changes come from `npm run sheet:sync` or the admin pages, not from this file.
WITH sheet (sheet_row, name, university, kattis_id, nov, dec) AS (VALUES
  (4, 'Mason Hughes', 'USaskatchewan', 'machine girl', 'JL', 'JL'),
  (5, 'Ahmed Noor', 'USaskatchewan', NULL, 'JL', NULL),
  (6, 'Abdullah Shams', 'USaskatchewan', 'shams9101976', 'JL', NULL),
  (7, 'Vlod Kurtseba', 'USaskatchewan', 'usask1', 'JL', 'JL'),
  (8, 'Richard Bassey', 'USaskatchewan', 'unknown-wonder', 'JL', NULL),
  (9, 'Lukis Castillo', 'USaskatchewan', 'unknown-wonder', 'JL', NULL),
  (10, 'Raphel de los Reyes', 'USaskatchewan', 'unknown-wonder', 'JL', NULL),
  (11, 'Max McDonald', 'USaskatchewan', 'machine girl', NULL, 'JL'),
  (12, 'Sean Friesen', 'USaskatchewan', 'sean f', NULL, 'JL'),
  (13, 'Brenden Duda', 'ULethbridge', 'brenden-duda', 'BF', 'HC'),
  (14, 'Rhett Robinson', 'ULethbridge', 'rhett-robinson', 'BF', NULL),
  (15, 'Heidi Andres', 'ULethbridge', 'heidi-andres-9200', 'BF', 'HC'),
  (16, 'Mani Marami', 'ULethbridge', 'mani-marami', 'BF', NULL),
  (17, 'MaKi', 'ULethbridge', 'deroax', 'BF', NULL),
  (18, 'Clayton Reeves', 'ULethbridge', 'clayton-reeves', 'BF', NULL),
  (19, 'Arman', 'ULethbridge', 'arman1', 'BF', 'HC'),
  (20, 'Arrol Cardoz', 'ULethbridge', 'arrol-cardoz', 'BF', 'HC'),
  (21, 'Hashem Alkadri', 'ULethbridge', 'hashem-alkadri', 'DB', NULL),
  (22, 'Austin Mah', 'ULethbridge', 'austin-mah', NULL, 'HC'),
  (23, 'Talaal Irtija', 'UCalgary', 'talaal-irtija', 'DB', NULL),
  (24, 'Alyan Qureshi', 'UCalgary', 'alyan-qureshi', 'DB', NULL),
  (25, 'Jaisumer Sandhu', 'UCalgary', 'jaisumer-sandhu', 'DB', NULL),
  (26, 'Parastesh Moradiani', 'UCalgary', 'parastesh-moradiani1', 'DB', NULL),
  (27, 'Erik Lusk', 'UCalgary', 'erik-l2', 'DB', 'DB'),
  (28, 'Aleksandar Knezevic', 'UCalgary', 'aleksandar-knezevic', 'DB', NULL),
  (29, 'Daniel Bogorad', 'UCalgary', 'daniel85', 'DB', 'DB'),
  (30, 'Manav Patel', 'UCalgary', 'manav-2805', 'DB', 'DB'),
  (31, 'Jayden Wong', 'UCalgary', 'jayden-wong-6606', 'DB', 'DB'),
  (32, 'Brian Li', 'UCalgary', 'brian-li8', 'DB', NULL),
  (33, 'Eduard Tsyvinskyi', 'UCalgary', 'eduard-tsyvinskyi-5800', 'DB', NULL),
  (34, 'Mohammad Moustaqim', 'UCalgary', 'mohammad-moustaqim-5205', 'DB', 'DB'),
  (35, 'Brian Kehrig', 'UCalgary', 'brian-kehrig-0235', 'DB', 'DB'),
  (36, 'Anika Kehrig', 'UCalgary', 'anika-kehrig', 'DB', NULL),
  (37, 'Kaia Carroll', 'UCalgary', 'kaia-carroll', 'DB', NULL),
  (38, 'Tamjeed Ekram', 'UCalgary', 'tamjeed-ekram', 'DB', NULL),
  (39, 'Abdullah Rashid', 'UCalgary', 'abdullahr', 'DB', NULL),
  (40, 'Yiming Jin', 'UCalgary', 'yiming-jin-3525', 'DB', 'DB'),
  (41, 'Eric Ross', 'UCalgary', 'eric-ross', 'DB', 'DB'),
  (42, 'Subhabrata Nandi', 'UCalgary', 'subhabrata-nandi', 'DB', NULL),
  (43, 'Laiba Umer', 'UCalgary', 'laiba-umer', NULL, 'DB'),
  (44, 'Lucas Chow', 'UCalgary', 'lucas-chow', NULL, 'DB'),
  (45, 'Abdul rehman Hamid', 'UCalgary', 'abdulrahman-hamid', NULL, 'DB'),
  (46, 'Jamal Akcay', 'UCalgary', 'cemal-akcay1', NULL, 'DB'),
  (47, 'Jordan Weiss', 'UCalgary', 'jordan-weiss', NULL, 'DB'),
  (48, 'Duy Khanh Nguyen', 'UCalgary', 'khanh-duy-nguyen', NULL, 'DB'),
  (49, 'Harshith Chiluveri', 'UCalgary', 'harshith-chiluveri', NULL, 'DB'),
  (50, 'Luis Ruangle', 'UCalgary', 'luis-rangel', NULL, 'DB'),
  (51, 'Casey Clarke', 'UAlberta', 'casey-clarke', NULL, 'PZ'),
  (52, 'Sean Huang', 'UAlberta', 'sean-huang-8688', NULL, 'PZ'),
  (53, 'Evan Liang', 'UAlberta', 'evan-liang2', NULL, 'PZ')
),
season AS (SELECT id FROM seasons WHERE name = '2026–27'),
added AS (
  INSERT INTO roster (sheet_row, name, university, kattis_id)
  SELECT sheet_row, name, university, kattis_id FROM sheet
  WHERE NOT EXISTS (SELECT 1 FROM roster)
  RETURNING id, sheet_row
)
INSERT INTO attendance (roster_id, round_id, initials)
SELECT a.id, r.id, m.initials
FROM added a
JOIN sheet s ON s.sheet_row = a.sheet_row
CROSS JOIN LATERAL (VALUES (1, s.nov), (2, s.dec)) AS m(number, initials)
JOIN rounds r ON r.number = m.number AND r.season_id = (SELECT id FROM season)
WHERE m.initials IS NOT NULL;
