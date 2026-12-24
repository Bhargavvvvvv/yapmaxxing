CREATE TABLE IF NOT EXISTS vocabulary (
  id INTEGER PRIMARY KEY,
  word TEXT NOT NULL UNIQUE COLLATE NOCASE,
  sound TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('adjective','adverb','noun','verb')),
  meaning TEXT NOT NULL,
  scenes TEXT NOT NULL CHECK(json_valid(scenes) AND json_array_length(scenes) >= 2)
);
