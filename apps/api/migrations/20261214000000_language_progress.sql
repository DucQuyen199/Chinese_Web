CREATE TABLE language_progress (
    user_id text NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
    lang text NOT NULL CHECK (lang IN ('zh','ja','ko','en')),
    state jsonb NOT NULL DEFAULT '{}',
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(user_id,lang)
);