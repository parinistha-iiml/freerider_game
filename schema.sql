-- Run once in the Neon SQL Editor.
CREATE TABLE IF NOT EXISTS plays (
  id          TEXT PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  nick        TEXT NOT NULL,
  mode        TEXT NOT NULL CHECK (mode IN ('standard', 'report')),
  play_no     INT  NOT NULL DEFAULT 1,
  score       INT  NOT NULL,
  excluded    BOOLEAN NOT NULL DEFAULT false,
  data        JSONB NOT NULL          -- the full play record (hours by week, team, reports, scores, motive)
);
CREATE INDEX IF NOT EXISTS plays_mode_idx ON plays (mode) WHERE NOT excluded;

-- Handy views for the write-up (optional).
CREATE OR REPLACE VIEW play_weeks AS
SELECT p.id, p.nick, p.mode, p.play_no, p.excluded, w.ord AS week,
       (w.wk->>'you')::int AS player_hours,
       (w.wk->'bots'->>0)::int + (w.wk->'bots'->>1)::int + (w.wk->'bots'->>2)::int + (w.wk->>'you')::int AS group_hours
FROM plays p, jsonb_array_elements(p.data->'weeks') WITH ORDINALITY AS w(wk, ord);
