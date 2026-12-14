-- The first admin, so the admin area can be used without running any commands.
-- Only a scrypt hash of a long random password is stored here; the password itself was
-- given to Sami privately, to be changed on first sign-in (Account page).
-- Sign-in email starts as a placeholder; change it under Account.
-- More admins are added on the site (Admins page), or with: npm run admin:create
INSERT INTO admins (email, name, password_hash)
VALUES ('sami@prairieprogrammingleague.com', 'Sami', 'scrypt$Uxcd9PZ4k2mlDXX5scVfKQ$zCUpnh0aLoH--ypFG80X5PNfvmsu8VfPXNnnoXohN0u-Rfpoz4CGpzk02pPd4dPajlLUAkmEI3p9BXMdxJ9uVA')
ON CONFLICT (email) DO NOTHING;
