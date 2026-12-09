-- Storage only: retirement is an explicit, checked dev maintenance operation.
CREATE TABLE stakeholder.organization_retirement_event (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 organization_id uuid NOT NULL UNIQUE REFERENCES stakeholder.stakeholder(id),
 canonical_organization_id uuid NOT NULL REFERENCES stakeholder.stakeholder(id),
 source_cleanup_event_id uuid NOT NULL REFERENCES stakeholder.organization_cleanup_event(id),
 restored_record jsonb NOT NULL,
 reason text NOT NULL,
 requested_by text NOT NULL,
 execution_source text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(organization_id<>canonical_organization_id)
);
