-- Public access requests do not create Neon Auth accounts. Run manually in the
-- Neon SQL editor before deploying the code that reads this table.
CREATE TABLE IF NOT EXISTS public.access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL CHECK (email = lower(email)),
  phone text,
  restaurant_name text NOT NULL,
  city text,
  message text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'invited', 'rejected', 'spam')),
  invite_id uuid REFERENCES public.invites(id) ON DELETE SET NULL,
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_by text REFERENCES public.profiles(id) ON DELETE SET NULL,
  handled_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_access_requests_status_created
  ON public.access_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_requests_email
  ON public.access_requests (email);

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;
