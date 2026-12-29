-- 公考日课：用户学习进度云端表
-- 在 Supabase SQL Editor 中执行一次即可。

create table if not exists public.gongkao_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.gongkao_progress enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update on table public.gongkao_progress to authenticated;
revoke all on table public.gongkao_progress from anon;

drop policy if exists "Users can read own progress" on public.gongkao_progress;
create policy "Users can read own progress" on public.gongkao_progress
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own progress" on public.gongkao_progress;
create policy "Users can insert own progress" on public.gongkao_progress
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own progress" on public.gongkao_progress;
create policy "Users can update own progress" on public.gongkao_progress
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

notify pgrst, 'reload schema';

-- 本项目面向个人学习，使用邮箱+密码注册；自动确认邮箱，让新用户注册后可以立即登录。
-- 若你希望强制用户验证邮箱所有权，请删除这个触发器和函数。
create or replace function public.auto_confirm_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update auth.users
    set email_confirmed_at = coalesce(email_confirmed_at, now())
    where id = new.id;
  return new;
end;
$$;

revoke all on function public.auto_confirm_new_user() from public, anon, authenticated;

drop trigger if exists gongkao_auto_confirm_new_user on auth.users;
create trigger gongkao_auto_confirm_new_user
  after insert on auth.users
  for each row execute function public.auto_confirm_new_user();
