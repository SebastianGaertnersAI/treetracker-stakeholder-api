# Project ownership and multi-organization enrollment

Each project belongs to one Stakeholder organization. A grower can have several active rows in `treetracker.grower_account_org` and can be enrolled in projects across those organizations. The project-grower primary key is per project/grower pair; it is not a one-project or one-organization constraint on a grower.

Enrollment eligibility accepts the project's active organization membership, not only equality with a grower's legacy primary organization. Adding another membership does not close previous enrollments or move observations. Primary organization is compatibility/profile context only; confirmed session project determines capture ownership through its owning organization. Project enrollments describe availability/participation, while each session records its own allocation. Never infer a session project by selecting an arbitrary enrollment.

Android offline project selection and backend confirmation remain a separate ingestion contract. Cached choices or QR content are not authorization. Missing or conflicting destinations remain unresolved until explicitly confirmed. Admin corrections require Greenstand-admin permission and a reason/history; changing affiliations must not silently rewrite observations, contracts or earnings.

Grower membership is not Keycloak admin-panel access. Organization users see only their authorized scope's activity even when another organization shares the same grower account. This schema PR does not grant admin roles or alter Keycloak.
