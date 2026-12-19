-- World Skill Battle friend challenges. Every plausible stored result gets an
-- opaque public ID that serves as its challenge link, so a challenge always
-- points at a genuine server-checked score. Practice-only results get none.
alter table public.wsb_results
  add column public_id text unique check (public_id ~ '^[A-Za-z0-9]{10}$'),
  add check (public_id is null or eligible);
