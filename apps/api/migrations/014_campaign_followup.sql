-- A follow-up goes to fans who just received the first offer, so the "one offer per fan every N days"
-- guardrail (which protects against automatic suggestions) is not applied to it. The manager still reviews it.
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS skip_offer_guard boolean NOT NULL DEFAULT false;
