-- Invite-only account roles. This migration is intentionally manual: do not run
-- it from the application or build process. Run it in the Neon SQL editor
-- before deploying the matching application version.

ALTER TABLE public.profiles
  ALTER COLUMN role SET DEFAULT 'pending';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('developer', 'owner', 'staff', 'pending'));

CREATE TABLE IF NOT EXISTS public.invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = lower(email)),
  restaurant_id uuid NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  member_role text NOT NULL DEFAULT 'owner' CHECK (member_role IN ('owner', 'staff')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz NULL,
  created_by text REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invites_email ON public.invites(email);

ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
