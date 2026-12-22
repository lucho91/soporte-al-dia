CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(120) NOT NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'email', 'web_chat')),
  priority text NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  reference varchar(240),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX tickets_created_at_id_idx ON tickets (created_at DESC, id DESC);
