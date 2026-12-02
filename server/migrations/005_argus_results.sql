-- Results of finished games against Argus on the Play Argus page, for the engine's statistics.
-- Nothing here identifies the player: no IP address, no account, only the day the game ended.
CREATE TABLE argus_results (
  id bigserial PRIMARY KEY,
  version text NOT NULL,
  -- Who won, from Argus's side: 'argus', 'player' or 'draw'
  winner text NOT NULL CHECK (winner IN ('argus', 'player', 'draw')),
  reason text NOT NULL,
  player_color text NOT NULL CHECK (player_color IN ('white', 'black')),
  plies integer NOT NULL CHECK (plies >= 0),
  move_time_ms integer NOT NULL,
  played_on date NOT NULL DEFAULT current_date
);

CREATE INDEX argus_results_version_idx ON argus_results (version);
