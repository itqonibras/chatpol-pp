-- Simpan URL foto profil LINE pada tabel participants untuk podium dashboard.
-- Aman dijalankan ulang setelah 001, 002, dan 003.

ALTER TABLE participants ADD COLUMN IF NOT EXISTS picture_url text;
