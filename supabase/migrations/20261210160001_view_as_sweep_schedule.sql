-- 20261210160001_view_as_sweep_schedule.sql
--
-- Admin View-As (ADR-0043): `app.view_as_sweep_expired()` closes lapsed views and deletes their Auth sessions, but
-- 20261209220001 schedules it only when pg_cron is already installed, and it is installed on no hosted project. This
-- installs pg_cron and schedules the sweep every minute. `cron.schedule` with a job name replaces a job of that name,
-- so this is safe where the earlier migration already scheduled it.

create extension if not exists pg_cron;

select cron.schedule('view-as-sweep-expired', '* * * * *', 'select app.view_as_sweep_expired()');

-- pg_cron keeps one history row per run (1440 a day for the sweep): keep a week.
select cron.schedule('cron-history-purge', '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
