#!/usr/bin/env bash
# Builds Casa's database from this repository on a disposable Postgres and
# proves three things: the baseline and the brain functions load on an empty
# server; the result has the fingerprint in schema/expected.txt; and the
# behavioural harnesses pass. Connection comes from the PG* variables.
#
#   PGHOST=... PGPORT=... PGUSER=postgres bash tests/schema_check.sh [--write]
#
# --write rewrites schema/expected.txt from the build: do it in the same change
# that edits the schema or a function, and read the diff.
set -euo pipefail
cd "$(dirname "$0")/.."

run() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }
# `transaction_timeout` is a Postgres 17 setting; the dump names it.
load() { sed '/^SET transaction_timeout/d' "$2" | run -d "$1" >/dev/null; }

run -d postgres -c 'drop database if exists casa_schema_check' -c 'create database casa_schema_check' 2>/dev/null
for file in schema/local_stubs.sql schema/0001_baseline.sql schema/0002_grants.sql \
            brain_queries.sql brain_home.sql brain_house.sql brain_writes.sql brain_import.sql \
            schema/0003_revoke_anon.sql schema/0004_household_membership_policies.sql; do
  load casa_schema_check "$file" 2>/dev/null
done

actual="$(run -d casa_schema_check -At -F ' = ' -f schema/verify.sql)"
if [ "${1:-}" = "--write" ]; then
  printf '%s\n' "$actual" > schema/expected.txt
  echo "schema/expected.txt rewritten"
elif ! diff <(printf '%s\n' "$actual") schema/expected.txt; then
  echo "FAILED: the build does not match schema/expected.txt" >&2
  exit 1
else
  echo "ok: the build matches schema/expected.txt"
fi

# The policy harness runs against the build itself, in a transaction it rolls
# back: it tests the real policies, not a fixture.
run -d casa_schema_check -f tests/household_policies_local.sql >/dev/null 2>&1 || {
  echo "FAILED: tests/household_policies_local.sql" >&2
  run -d casa_schema_check -f tests/household_policies_local.sql 2>&1 | tail -5 >&2; exit 1; }
echo "ok: tests/household_policies_local.sql"

# The harnesses replace the schema with their own fixtures, so they get a
# database of their own.
run -d postgres -c 'drop database if exists casa_harness' -c 'create database casa_harness' 2>/dev/null
for harness in tests/brain_queries_local.sql tests/brain_home_local.sql tests/brain_house_local.sql tests/brain_writes_local.sql tests/brain_import_local.sql; do
  [ -f "$harness" ] || continue
  run -d casa_harness -f "$harness" >/dev/null 2>&1 || { echo "FAILED: $harness" >&2; run -d casa_harness -f "$harness" 2>&1 | tail -5 >&2; exit 1; }
  echo "ok: $harness"
done
