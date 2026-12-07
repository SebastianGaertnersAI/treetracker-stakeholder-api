-- Audit storage only. This migration does not delete or merge organizations.
CREATE TABLE stakeholder.organization_cleanup_event (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 original_organization_id uuid NOT NULL UNIQUE,
 canonical_organization_id uuid NOT NULL REFERENCES stakeholder.stakeholder(id),
 operation text NOT NULL CHECK(operation='delete_empty_duplicate'),
 original_record jsonb NOT NULL,
 reason text NOT NULL,
 requested_by text NOT NULL,
 execution_source text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
