-- Audit storage only; organization merging is an explicit maintenance operation.
CREATE TABLE stakeholder.organization_merge_event (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 original_organization_id uuid NOT NULL UNIQUE REFERENCES stakeholder.stakeholder(id),
 canonical_organization_id uuid NOT NULL REFERENCES stakeholder.stakeholder(id),
 original_record jsonb NOT NULL,
 canonical_record jsonb NOT NULL,
 affected_records jsonb NOT NULL,
 change_counts jsonb NOT NULL,
 reason text NOT NULL,
 requested_by text NOT NULL,
 execution_source text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(original_organization_id<>canonical_organization_id)
);
