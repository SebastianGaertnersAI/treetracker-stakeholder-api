# Dev organization duplicate cleanup

7 December 2026. Requested by Sebastian during admin-panel testing. Executed only against the verified `treetracker` dev database, not production. No Keycloak attributes, Stripe customers, legacy public tables, ownership-bearing data or organization membership records were rewritten.

Audit found 123 normalized-name duplicate groups, 390 organization rows and 267 extra entries. Matching used trimmed, case-insensitive names with whitespace collapsed; blank/unnamed organizations were not treated as the same organization. NDM organization/owner/funder/relationship references and declared foreign keys were checked, plus current dev Keycloak organization/binding attributes and Stripe sandbox customer metadata. This was not a production billing audit.

266 redundant entries had no checked references or current checked external links. One canonical record was retained per name, prioritizing existing references. Their deletion was rehearsed and rolled back, then revalidated/committed under reference-table locks. Complete original rows and canonical organization IDs were retained in `stakeholder.organization_cleanup_event`, with reason, request provenance and execution time. No Keycloak actor UUID is invented for this maintenance action. The migration creates the audit storage only; it does not run deletion in other environments.

The remaining FCC pair both have data. Three captures on the smaller record are already tree/token-linked. They and the associated growers/relationships were left unchanged pending an asset-aware identity/merge decision. A same-name match alone must not silently move issued assets or payment obligations.

Restoration, if needed, uses the original row JSON and original UUID from the audit table after checking current references and uniqueness. Dropping the audit table does not restore records and is not a valid cleanup rollback. No raw organization contact information, directory identities or billing metadata is committed to GitHub.
