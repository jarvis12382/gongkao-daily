-- 云端定时：由 Supabase Cron 触发 GitHub Actions 的 workflow_dispatch。
-- 依赖：pg_cron、pg_net、supabase_vault。
-- 先在 Vault 中创建名为 gongkao_github_token 的 GitHub 令牌（不要写进本文件）：
--   select vault.create_secret('<token>', 'gongkao_github_token', 'GitHub Actions dispatch');
-- 然后用有权限的管理员执行本文件。
-- 数据库时区为 UTC，下面对应北京时间 06:35、12:35、18:35。

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.gongkao_dispatch_github()
returns bigint
language sql
security definer
set search_path = public, vault, net
as $function$
  select net.http_post(
    url := 'https://api.github.com/repos/jarvis12382/gongkao-daily/actions/workflows/update-and-deploy.yml/dispatches',
    body := '{"ref":"main"}'::jsonb,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'gongkao_github_token'),
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'gongkao-daily-supabase-cron'
    ),
    timeout_milliseconds := 30000
  );
$function$;

revoke all on function public.gongkao_dispatch_github() from public;
revoke all on function public.gongkao_dispatch_github() from anon, authenticated;

select cron.schedule('gongkao-daily-0635', '35 22 * * *', $$select public.gongkao_dispatch_github();$$);
select cron.schedule('gongkao-daily-1235', '35 4 * * *', $$select public.gongkao_dispatch_github();$$);
select cron.schedule('gongkao-daily-1835', '35 10 * * *', $$select public.gongkao_dispatch_github();$$);
