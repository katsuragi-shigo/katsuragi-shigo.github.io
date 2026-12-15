-- Supabase共有版の初期スキーマ案
-- 実運用前に管理者・担当部署と権限設計を確認してください。
create table if not exists public.field_records (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('地域の魅力','地域資源','道路・危険箇所','森林')),
  area text,
  status text not null default '未対応' check (status in ('未対応','対応中','報告済み','完了')),
  severity text not null default '該当なし' check (severity in ('該当なし','低','中','高','緊急')),
  observed_at timestamptz not null default now(),
  latitude double precision,
  longitude double precision,
  memo text,
  created_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'member' check (role in ('member','municipal','admin')),
  active boolean not null default true
);

alter table public.field_records enable row level security;
alter table public.user_profiles enable row level security;

-- 認証済みかつ有効なプロフィールを持つ利用者のみ記録を閲覧可能
create policy "active users can read field records"
on public.field_records for select to authenticated
using (exists (
  select 1 from public.user_profiles p
  where p.user_id = auth.uid() and p.active = true
));

create policy "active users can create field records"
on public.field_records for insert to authenticated
with check (exists (
  select 1 from public.user_profiles p
  where p.user_id = auth.uid() and p.active = true
));

create policy "active users can update field records"
on public.field_records for update to authenticated
using (exists (
  select 1 from public.user_profiles p
  where p.user_id = auth.uid() and p.active = true
))
with check (exists (
  select 1 from public.user_profiles p
  where p.user_id = auth.uid() and p.active = true
));

-- プロフィールの読み取りは本人に限定。管理者向けの招待・権限変更は
-- Supabase Dashboard等の信頼できる管理環境から行うこと。
create policy "users can read own profile"
on public.user_profiles for select to authenticated
using (user_id = auth.uid());

-- 注意：このSQLだけでは管理者によるプロフィール作成や写真Storageの
-- ポリシー、監査ログ、削除権限などは完成しません。公開前に追加設計が必要です。
