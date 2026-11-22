-- Added through the Admin Panel NDM integration. Existing memberships are not invented as historical events.
CREATE TABLE stakeholder.project_grower_event (
 id uuid PRIMARY KEY,
 request_id uuid NOT NULL,
 request_hash varchar(64) NOT NULL,
 project_id uuid NOT NULL REFERENCES stakeholder.project(id),
 grower_account_id uuid NOT NULL,
 organization_id uuid NOT NULL REFERENCES stakeholder.stakeholder(id),
 action text NOT NULL CHECK (action IN ('assign','remove')),
 actor_id uuid NOT NULL,
 actor_name text NOT NULL,
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
 previous_joined_at timestamptz,
 previous_left_at timestamptz,
 source text NOT NULL CHECK (source IN ('project_management','organization_transfer')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(request_id,project_id,grower_account_id)
);
CREATE INDEX project_grower_event_history ON stakeholder.project_grower_event(project_id,created_at DESC);
CREATE INDEX project_grower_event_grower_history ON stakeholder.project_grower_event(grower_account_id,created_at DESC);
COMMENT ON TABLE stakeholder.project_grower_event IS 'Append-only application audit of project membership changes; authenticated actor, reason, previous membership and source. Admin Panel domain integration.';
