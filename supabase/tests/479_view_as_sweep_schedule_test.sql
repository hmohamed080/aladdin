-- pgTAP: the View-As sweep is scheduled (20261210160001_view_as_sweep_schedule.sql).
create extension if not exists pgtap;

begin;
select plan(3);

select has_extension('pg_cron');
select is(
  (select count(*)::int from cron.job
    where jobname = 'view-as-sweep-expired' and schedule = '* * * * *' and command = 'select app.view_as_sweep_expired()' and active),
  1, 'the sweep runs every minute, once');
select is((select count(*)::int from cron.job where jobname = 'cron-history-purge' and active), 1, 'run history is purged');

select * from finish();
rollback;
