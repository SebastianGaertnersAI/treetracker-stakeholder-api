// Explicit recovery for the December 2026 dev reimport. Default is rollback.
// Supply private DATABASE_URL, PGSSLROOTCERT and ORGANIZATION_CLEANUP_AUDIT_FILE externally.
const fs = require('fs'),
  assert = require('assert/strict'),
  { Pool } = require('pg');
assert(
  process.env.DATABASE_URL &&
    process.env.PGSSLROOTCERT &&
    process.env.ORGANIZATION_CLEANUP_AUDIT_FILE,
  'Private database/TLS/fresh audit settings are required',
);
const url = new URL(process.env.DATABASE_URL);
for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey'])
  assert(
    !url.searchParams.has(key),
    'Explicit CA settings must not be overridden by URL parameters',
  );
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 7000,
    statement_timeout: 15000,
    ssl: {
      ca: fs.readFileSync(process.env.PGSSLROOTCERT, 'utf8'),
      rejectUnauthorized: true,
    },
  }),
  q = (x) => '"' + x.replace(/"/g, '""') + '"';
(async () => {
  const db = await pool.connect();
  try {
    const identity = (
      await db.query(
        'select current_database() db,inet_server_addr()::text server',
      )
    ).rows[0];
    assert.equal(identity.db, 'treetracker');
    assert.equal(identity.server, '64.227.49.124/32');
    const audit = JSON.parse(
      fs.readFileSync(process.env.ORGANIZATION_CLEANUP_AUDIT_FILE),
    );
    assert(audit.keycloakChecked && audit.stripeSandboxChecked);
    assert(
      Date.now() - Date.parse(audit.generated_at) < 3600000,
      'Fresh external-link audit required',
    );
    await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
    await db.query("SET LOCAL lock_timeout='3s'");
    const rows = (
      await db.query(
        `select s.id,s.entity_id,e.id cleanup_id,e.canonical_organization_id,to_jsonb(s) snapshot from stakeholder.organization_cleanup_event e join stakeholder.stakeholder s on s.id=e.original_organization_id and s.active join stakeholder.stakeholder canonical on canonical.id=e.canonical_organization_id and canonical.active where lower(regexp_replace(btrim(s.org_name),'\\s+',' ','g'))=lower(regexp_replace(btrim(canonical.org_name),'\\s+',' ','g')) order by s.id for update of s`,
      )
    ).rows;
    assert.equal(
      rows.length,
      265,
      'Unexpected restored-record set; review before proceeding',
    );
    const check = new Map(
      audit.groups.flatMap((g) => g.organizations).map((o) => [o.id, o]),
    );
    assert(
      rows.every(
        (r) => check.has(r.id) && check.get(r.id).external.length === 0,
      ),
      'External link found',
    );
    const refs = (
      await db.query(
        `select c.table_schema,c.table_name,c.column_name,c.udt_name from information_schema.columns c join information_schema.tables t using(table_schema,table_name) where t.table_type='BASE TABLE' and c.table_schema in ('stakeholder','treetracker','field_data','herbarium','contracts','earnings','messaging','regions','reporting','token_management') and (c.column_name ilike '%organization%' or c.column_name in ('owner_id','funder_id','stakeholder_id','parent_id','parent_entity_id','child_id','org_id','v1_legacy_organization')) and c.udt_name in ('uuid','text','varchar','int4','int8','numeric') and c.table_name not in ('organization_cleanup_event','organization_merge_event','organization_retirement_event') order by 1,2,3`,
      )
    ).rows;
    const fks = (
      await db.query(
        `select n.nspname table_schema,t.relname table_name,a.attname column_name,ty.typname udt_name from pg_constraint f join pg_class t on t.oid=f.conrelid join pg_namespace n on n.oid=t.relnamespace join pg_attribute a on a.attrelid=t.oid and a.attnum=any(f.conkey) join pg_type ty on ty.oid=a.atttypid where f.contype='f' and f.confrelid='stakeholder.stakeholder'::regclass and t.relname not in ('organization_cleanup_event','organization_merge_event','organization_retirement_event')`,
      )
    ).rows;
    const references = [
        ...new Map(
          [...refs, ...fks].map((r) => [
            r.table_schema + '.' + r.table_name + '.' + r.column_name,
            r,
          ]),
        ).values(),
      ],
      ids = rows.map((r) => r.id),
      legacy = rows
        .filter((r) => r.entity_id != null)
        .map((r) => String(r.entity_id));
    for (const table of [
      ...new Set(
        references.map((r) => q(r.table_schema) + '.' + q(r.table_name)),
      ),
    ].sort())
      await db.query('LOCK TABLE ' + table + ' IN SHARE MODE');
    for (const r of references) {
      const kind =
          r.udt_name === 'uuid'
            ? 'uuid'
            : ['int4', 'int8', 'numeric'].includes(r.udt_name)
            ? 'bigint'
            : 'text',
        values =
          kind === 'uuid'
            ? ids
            : kind === 'bigint'
            ? legacy
            : [...ids, ...legacy];
      if (!values.length) continue;
      assert.equal(
        (
          await db.query(
            `select 1 from ${q(r.table_schema)}.${q(r.table_name)} where ${q(
              r.column_name,
            )}=any($1::${kind}[]) limit 1`,
            [values],
          )
        ).rowCount,
        0,
        'Business reference requires reconciliation: ' +
          r.table_schema +
          '.' +
          r.table_name +
          '.' +
          r.column_name,
      );
    }
    await db.query(
      `insert into stakeholder.organization_retirement_event(organization_id,canonical_organization_id,source_cleanup_event_id,restored_record,reason,requested_by,execution_source) select id,canonical_organization_id,cleanup_id,snapshot,'Previously audited empty duplicates reimported after deletion; retain inactive identities to avoid missing-row recreation','Sebastian via Codex','verified-dev-maintenance' from jsonb_to_recordset($1::jsonb) r(id uuid,canonical_organization_id uuid,cleanup_id uuid,snapshot jsonb)`,
      [JSON.stringify(rows)],
    );
    const updated = await db.query(
      'update stakeholder.stakeholder set active=false,updated_at=clock_timestamp() where id=any($1::uuid[]) returning id',
      [ids],
    );
    assert.equal(updated.rowCount, 265);
    assert.equal(
      (
        await db.query(
          "select lower(regexp_replace(btrim(org_name),'\\s+',' ','g')) name from stakeholder.stakeholder where active and lower(type)='organization' and nullif(btrim(org_name),'') is not null group by 1 having count(*)>1",
        )
      ).rowCount,
      0,
      'Unexpected active named duplicates remain',
    );
    const apply = process.argv.includes('--apply');
    await db.query(apply ? 'COMMIT' : 'ROLLBACK');
    const report = {
      identity,
      retired: updated.rowCount,
      committed: apply,
      hardDeleted: 0,
      at: new Date().toISOString(),
    };
    console.log(JSON.stringify(report));
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally {
    db.release();
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
