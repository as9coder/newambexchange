-- Enable RLS by default

-- Profiles table (extends auth.users)
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  balance numeric(12,2) not null default 100.00,
  holdings jsonb not null default '{}',
  is_admin boolean not null default false,
  created_at timestamptz default now()
);

alter table profiles enable row level security;

create policy "Users can read own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

-- Trigger to auto-create profile on signup
create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, balance, holdings)
  values (new.id, new.email, 100.00, '{}');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Stocks table
create table stocks (
  symbol text primary key,
  name text not null,
  ipoed boolean not null default false,
  shares_outstanding bigint,
  shares_float bigint,
  ipo_price numeric(12,2),
  prev_day_close numeric(12,2),
  current_price numeric(12,2) default 0,
  change numeric(12,2) default 0,
  change_percent numeric(12,4) default 0,
  market_cap text,
  volume text,
  volatility numeric(12,4) default 0
);

alter table stocks enable row level security;

create policy "Stocks are readable by everyone"
  on stocks for select
  to anon, authenticated
  using (true);

-- Candles table (OHLC history)
create table candles (
  id bigserial primary key,
  stock_symbol text references stocks(symbol) on delete cascade,
  time bigint not null,
  open numeric(12,2) not null,
  high numeric(12,2) not null,
  low numeric(12,2) not null,
  close numeric(12,2) not null,
  volume bigint not null
);

alter table candles enable row level security;

create policy "Candles are readable by everyone"
  on candles for select
  to anon, authenticated
  using (true);

-- Trades table
create table trades (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  symbol text references stocks(symbol) not null,
  type text not null check (type in ('buy', 'sell')),
  quantity integer not null,
  price numeric(12,2) not null,
  total numeric(12,2) not null,
  timestamp bigint not null
);

alter table trades enable row level security;

create policy "Users can read own trades"
  on trades for select
  using (auth.uid() = user_id);

create policy "Users can insert own trades"
  on trades for insert
  with check (auth.uid() = user_id);

-- News table
create table news (
  id uuid default gen_random_uuid() primary key,
  symbol text,
  headline text not null,
  summary text not null,
  sentiment text not null check (sentiment in ('positive', 'negative', 'neutral')),
  source text not null,
  published_at timestamptz default now()
);

alter table news enable row level security;

create policy "News is readable by everyone"
  on news for select
  to anon, authenticated
  using (true);
