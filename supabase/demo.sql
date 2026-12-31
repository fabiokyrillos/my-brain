-- The house of the demonstration: Helena and Otávio. Everything in it is invented. How it is used: docs/DEMO.md.
--
-- Run by hand, whole, in a project of its own that has every migration, `seed.sql` and the two accounts below, made by
-- hand before. It is no migration, and nothing in the app reads it. It refuses to run, before it touches a row, in a
-- project that has any other account. Run again it empties what is there and fills it anew: the same rows, with their
-- days counted from the day it is run. It writes as each of the two, under RLS, through the app's own functions.

begin;

do $$
begin
  if exists (select 1 from auth.users u where lower(coalesce(u.email, '')) not in ('helena@demo.invalid', 'otavio@demo.invalid')) then
    raise exception 'Nada foi mudado. Este projeto tem uma conta que não é da demonstração, e este arquivo apaga tudo o que há nele: rode só num projeto criado para isso.';
  end if;
  if (select count(*) from auth.users u where lower(u.email) in ('helena@demo.invalid', 'otavio@demo.invalid')) <> 2 then
    raise exception 'Nada foi mudado. Crie antes as duas contas, helena@demo.invalid e otavio@demo.invalid (Authentication, Users).';
  end if;
  if not exists (select 1 from public.countries) then
    raise exception 'Nada foi mudado. Rode antes o supabase/seed.sql, que tem os países.';
  end if;
end $$;

-- 1. Empty, but for the countries.
truncate
  public.attachments, public.board_notes, public.calendar_links, public.categories, public.category_limits,
  public.chore_completions, public.chores, public.cities, public.city_tips, public.companies, public.conversations,
  public.entries, public.entry_people, public.finance_settings, public.important_dates, public.installment_plans,
  public.members, public.messages, public.moments, public.pending_actions, public.people, public.place_visits,
  public.places, public.recurring_costs, public.reminders, public.shopping_items, public.statement_imports,
  public.subcategories, public.tidy_dismissed, public.tip_photos, public.transactions, public.trip_bookings,
  public.trip_checklist_items, public.trip_photos, public.trip_stops, public.trips, public.visit_items,
  public.visit_photos, public.visited_marks, public.weekly_summaries;

-- 2. What no screen makes: the two members, the categories, and the month until which the records are complete.
insert into public.members (id, display_name)
select u.id, case when lower(u.email) = 'helena@demo.invalid' then 'Helena' else 'Otávio' end from auth.users u;

insert into public.categories (kind, name) values
  ('expense', 'Assinaturas'), ('expense', 'Compras'), ('expense', 'Educação'), ('expense', 'Impostos e taxas'),
  ('expense', 'Lazer'), ('expense', 'Mercado'), ('expense', 'Moradia'), ('expense', 'Pets'), ('expense', 'Restaurantes'),
  ('expense', 'Saúde'), ('expense', 'Transporte'), ('expense', 'Viagens'),
  ('income', 'Freelance'), ('income', 'Reembolsos'), ('income', 'Rendimentos'), ('income', 'Salário');

insert into public.finance_settings (records_complete_until)
values ((date_trunc('month', public.finance_today()) - interval '1 day')::date);

-- 3. The money, first only told: `m` is the month, counted from this one, and `d` the day (28 at most).
create temporary table demo_money (
  on_date date not null, kind text not null default 'expense', description text not null, amount numeric(12, 2) not null,
  category text not null, sub text, method text, card text, payer text, installments integer, trip text
) on commit drop;

-- What comes again: on the days `days` of each month from `first` to `last`; `spread` is how far an amount may be from
-- `base`, by a number made of its name and its day, which is always the same.
insert into demo_money (on_date, kind, description, amount, category, sub, method, card, payer)
select x.on_date, r.kind, r.description,
       round(r.base * (1 + r.spread * ((('x' || substr(md5(r.description || m || '/' || d), 1, 6))::bit(24)::integer % 2001) - 1000) / 1000.0), 2),
       r.category, r.sub, r.method, r.card, r.payer
from (values
  ('expense', 'Aluguel', 'Moradia', 'Aluguel e condomínio', 'boleto_debit', null, null, array[5], 2480.00, 0, -13, -4),
  ('expense', 'Aluguel', 'Moradia', 'Aluguel e condomínio', 'boleto_debit', null, null, array[5], 2610.40, 0, -3, 0),
  ('expense', 'Condomínio', 'Moradia', 'Aluguel e condomínio', 'boleto_debit', null, null, array[10], 587.35, 0, -13, 0),
  ('expense', 'Conta de luz', 'Moradia', 'Contas da casa', 'boleto_debit', null, null, array[12], 218.00, 0.28, -13, 0),
  ('expense', 'Conta de água', 'Moradia', 'Contas da casa', 'boleto_debit', null, null, array[17], 94.00, 0.14, -13, 0),
  ('expense', 'Internet', 'Moradia', 'Contas da casa', 'boleto_debit', null, null, array[2], 119.90, 0, -13, -1),
  ('expense', 'Internet', 'Moradia', 'Contas da casa', 'boleto_debit', null, null, array[2], 129.90, 0, 0, 0),
  ('expense', 'Seguro do apartamento', 'Moradia', 'Contas da casa', 'boleto_debit', null, null, array[1], 64.80, 0, -13, -1),
  ('expense', 'Diarista', 'Moradia', 'Limpeza', 'pix', null, null, array[8, 22], 170.00, 0, -13, 0),
  ('expense', 'Plano de saúde', 'Saúde', 'Plano de saúde', 'boleto_debit', null, null, array[7], 712.60, 0, -13, 0),
  ('expense', 'Aula de violão', 'Educação', 'Cursos', 'pix', null, null, array[4], 240.00, 0, -9, 0),
  ('expense', 'Feira de sábado', 'Mercado', 'Feira', 'pix', null, null, array[6, 13, 20, 27], 62.00, 0.35, -13, 0),
  ('expense', 'Supermercado Bom Dia', 'Mercado', 'Supermercado', 'credit_card', 'Banco Aurora', null, array[3, 11, 19, 26], 248.00, 0.30, -13, 0),
  ('expense', 'Padaria da esquina', 'Mercado', 'Padaria', 'credit_card', 'Banco Aurora', null, array[2, 7, 14, 21, 25], 31.00, 0.40, -13, 0),
  ('expense', 'Farmácia Central', 'Saúde', 'Farmácia', 'credit_card', 'Banco Aurora', null, array[9, 23], 58.00, 0.60, -13, 0),
  ('expense', 'Academia', 'Lazer', 'Esporte', 'credit_card', 'Banco Aurora', null, array[6], 129.90, 0, -13, 0),
  ('expense', 'Música sem anúncio', 'Assinaturas', null, 'credit_card', 'Banco Aurora', null, array[14], 21.90, 0, -13, 0),
  ('expense', 'Cinema', 'Lazer', 'Cinema e shows', 'credit_card', 'Banco Aurora', null, array[16], 78.00, 0.25, -13, 0),
  ('expense', 'Ração e areia', 'Pets', null, 'credit_card', 'Banco Aurora', null, array[18], 164.00, 0.15, -13, 0),
  ('expense', 'Jantar na Casa da Serra', 'Restaurantes', 'Jantar', 'credit_card', 'Banco Aurora', null, array[17], 168.00, 0.30, -13, 0),
  ('expense', 'Posto da Avenida', 'Transporte', 'Combustível', 'credit_card', 'Banco Lume', null, array[4, 18], 187.00, 0.20, -13, 0),
  ('expense', 'Carro por aplicativo', 'Transporte', 'Aplicativo', 'credit_card', 'Banco Lume', null, array[5, 12, 20, 27], 24.00, 0.50, -13, 0),
  ('expense', 'Estacionamento do centro', 'Transporte', 'Estacionamento', 'credit_card', 'Banco Lume', null, array[10, 24], 22.00, 0.30, -13, 0),
  ('expense', 'Filmes e séries', 'Assinaturas', null, 'credit_card', 'Banco Lume', null, array[13], 44.90, 0, -13, 0),
  ('expense', 'Almoço no Quintal da Lia', 'Restaurantes', 'Almoço', 'credit_card', 'Banco Lume', null, array[6, 15, 24], 46.00, 0.30, -13, 0),
  ('expense', 'Pizza em casa', 'Restaurantes', 'Entrega', 'credit_card', 'Banco Lume', null, array[8, 22], 72.00, 0.20, -13, 0),
  ('income', 'Salário da Helena', 'Salário', null, 'pix', null, 'Náutica', array[5], 6120.35, 0, -13, 0),
  ('income', 'Salário do Otávio', 'Salário', null, 'pix', null, 'Colégio Horizonte', array[6], 3790.20, 0, -13, 0),
  ('income', 'Rendimento da reserva', 'Rendimentos', null, 'pix', null, 'Banco Aurora', array[28], 46.00, 0.25, -13, 0)
) r (kind, description, category, sub, method, card, payer, days, base, spread, first, last)
cross join lateral generate_series(r.first, r.last) m
cross join lateral unnest(r.days) d
cross join lateral (select (date_trunc('month', public.finance_today()) + make_interval(months => m, days => d - 1))::date as on_date) x
where x.on_date <= public.finance_today();

-- What happened once. With `installments`, the amount is that of each one. `trip` is the trip that it is said to be of.
insert into demo_money (on_date, kind, description, amount, category, sub, method, card, payer, installments, trip)
select x.on_date, r.kind, r.description, r.amount, r.category, r.sub, r.method, r.card, r.payer, r.installments, r.trip
from (values
  (-13, 9, 'expense', 'Sofá da sala', 289.90, 'Compras', 'Casa', 'credit_card', 'Banco Aurora', null, 6, null),
  (-12, 12, 'expense', 'Passagens para Bonito', 271.80, 'Viagens', 'Passagens', 'credit_card', 'Banco Aurora', null, 4, 'Bonito'),
  (-11, 20, 'expense', 'Óculos novos', 156.30, 'Compras', 'Outros', 'credit_card', 'Banco Lume', null, 4, null),
  (-11, 21, 'income', 'Projeto de estoque', 1850.00, 'Freelance', null, 'pix', null, 'Aço Norte', null, null),
  (-10, 3, 'expense', 'Pousada das Águas', 1284.00, 'Viagens', 'Hospedagem', 'pix', null, null, null, null),
  (-10, 3, 'expense', 'Carro alugado', 612.40, 'Viagens', 'Transporte', 'credit_card', 'Banco Aurora', null, null, null),
  (-10, 4, 'expense', 'Flutuação no rio', 438.00, 'Viagens', 'Passeios', 'pix', null, null, null, null),
  (-10, 5, 'expense', 'Entrada da gruta', 186.00, 'Viagens', 'Passeios', 'pix', null, null, null, null),
  (-10, 5, 'expense', 'Almoço de peixe', 142.60, 'Viagens', 'Alimentação', 'credit_card', 'Banco Lume', null, null, null),
  (-10, 6, 'expense', 'Jantar na praça', 187.30, 'Viagens', 'Alimentação', 'credit_card', 'Banco Lume', null, null, null),
  (-10, 7, 'expense', 'Lembranças de Bonito', 96.50, 'Viagens', 'Compras', 'credit_card', 'Banco Aurora', null, null, null),
  (-10, 19, 'expense', 'Licenciamento do carro', 168.40, 'Impostos e taxas', null, 'boleto_debit', null, null, null, null),
  (-9, 20, 'expense', 'IPTU', 1284.35, 'Impostos e taxas', null, 'boleto_debit', null, null, null, null),
  (-8, 15, 'expense', 'Geladeira', 342.15, 'Compras', 'Casa', 'credit_card', 'Banco Aurora', null, 10, null),
  (-8, 20, 'expense', 'Revisão do carro', 842.70, 'Transporte', 'Manutenção', 'credit_card', 'Banco Lume', null, null, null),
  (-8, 23, 'income', 'Projeto de estoque', 2120.00, 'Freelance', null, 'pix', null, 'Aço Norte', null, null),
  (-7, 15, 'expense', 'Dentista', 380.00, 'Saúde', 'Consultas', 'pix', null, null, null, null),
  (-7, 22, 'expense', 'Pousada da Ladeira', 1120.00, 'Viagens', 'Hospedagem', 'credit_card', 'Banco Aurora', null, null, 'Minas'),
  (-6, 10, 'expense', 'Combustível da estrada', 236.90, 'Viagens', 'Transporte', 'credit_card', 'Banco Lume', null, null, null),
  (-6, 11, 'expense', 'Museu do ouro', 60.00, 'Viagens', 'Passeios', 'pix', null, null, null, null),
  (-6, 11, 'expense', 'Jantar mineiro', 174.20, 'Viagens', 'Alimentação', 'credit_card', 'Banco Aurora', null, null, null),
  (-6, 13, 'expense', 'Café na estação', 48.70, 'Viagens', 'Alimentação', 'credit_card', 'Banco Lume', null, null, null),
  (-6, 13, 'expense', 'Passeio de trem', 156.00, 'Viagens', 'Passeios', 'pix', null, null, null, null),
  (-6, 14, 'expense', 'Pousada do Largo', 780.00, 'Viagens', 'Hospedagem', 'credit_card', 'Banco Lume', null, null, null),
  (-6, 15, 'expense', 'Panela de pedra', 138.50, 'Viagens', 'Compras', 'credit_card', 'Banco Aurora', null, null, null),
  (-6, 15, 'expense', 'Jantar na serra', 212.40, 'Viagens', 'Alimentação', 'credit_card', 'Banco Aurora', null, null, null),
  (-6, 24, 'income', 'Reembolso de consulta', 210.00, 'Reembolsos', null, 'pix', null, 'Plano de saúde', null, null),
  (-5, 11, 'expense', 'Notebook', 398.70, 'Compras', 'Eletrônicos', 'credit_card', 'Banco Lume', null, 12, null),
  (-5, 19, 'expense', 'Vacina do gato', 145.00, 'Pets', null, 'pix', null, null, null, null),
  (-5, 22, 'income', 'Projeto de estoque', 1980.00, 'Freelance', null, 'pix', null, 'Aço Norte', null, null),
  (-4, 14, 'expense', 'Compra de milhas', 350.00, 'Viagens', 'Milhas e pontos', 'credit_card', 'Banco Aurora', null, null, null),
  (-4, 16, 'expense', 'Encanador', 260.00, 'Moradia', 'Reparos', 'pix', null, null, null, null),
  (-4, 21, 'expense', 'Tênis de corrida', 379.90, 'Compras', 'Roupas e calçados', 'credit_card', 'Banco Lume', null, null, null),
  (-3, 7, 'expense', 'Passagens para Montevidéu', 318.45, 'Viagens', 'Passagens', 'credit_card', 'Banco Aurora', null, 6, 'Uruguai'),
  (-3, 18, 'expense', 'Curso de fotografia', 420.00, 'Educação', 'Cursos', 'pix', null, null, null, null),
  (-2, 10, 'expense', 'Presente da Dona Célia', 184.60, 'Compras', 'Presentes', 'credit_card', 'Banco Aurora', null, null, null),
  (-2, 13, 'expense', 'Mala nova', 329.90, 'Viagens', 'Compras', 'credit_card', 'Banco Lume', null, null, null),
  (-2, 23, 'income', 'Projeto de estoque', 2240.00, 'Freelance', null, 'pix', null, 'Aço Norte', null, null),
  (-1, 12, 'expense', 'Livros', 138.70, 'Educação', 'Livros', 'credit_card', 'Banco Aurora', null, null, null),
  (-1, 19, 'expense', 'Hotel em Montevidéu', 1460.80, 'Viagens', 'Hospedagem', 'pix', null, null, null, 'Uruguai'),
  (-1, 24, 'income', 'Reembolso de consulta', 195.00, 'Reembolsos', null, 'pix', null, 'Plano de saúde', null, null),
  -- For "Para arrumar": one name written in two ways, one shop in two categories, one thing twice, one income of nobody, one with no subcategory.
  (-3, 9, 'income', 'Venda da bicicleta', 650.00, 'Reembolsos', null, 'pix', null, null, null, null),
  (-2, 12, 'expense', 'Farmácia Central', 87.40, 'Compras', 'Beleza', 'credit_card', 'Banco Aurora', null, null, null),
  (-1, 16, 'expense', 'Lavagem do carro', 45.00, 'Transporte', 'Manutenção', 'pix', null, null, null, null),
  (-1, 16, 'expense', 'Lavagem do carro', 45.00, 'Transporte', 'Manutenção', 'pix', null, null, null, null),
  (-1, 19, 'expense', 'Chaveiro', 90.00, 'Moradia', null, 'pix', null, null, null, null),
  (-1, 27, 'expense', 'padaria da esquina', 27.80, 'Mercado', 'Padaria', 'credit_card', 'Banco Aurora', null, null, null),
  -- This month passes the limit of "Restaurantes" from its first days.
  (0, 1, 'expense', 'Almoço de domingo', 244.80, 'Restaurantes', 'Almoço', 'credit_card', 'Banco Lume', null, null, null),
  (0, least(extract(day from public.finance_today())::integer, 3), 'expense', 'Jantar de aniversário', 386.40, 'Restaurantes', 'Jantar', 'credit_card', 'Banco Aurora', null, null, null)
) r (m, d, kind, description, amount, category, sub, method, card, payer, installments, trip)
cross join lateral (select (date_trunc('month', public.finance_today()) + make_interval(months => r.m, days => r.d - 1))::date as on_date) x
where x.on_date <= public.finance_today();

grant select on demo_money to authenticated;
select set_config('demo.helena', (select m.id::text from public.members m where m.display_name = 'Helena'), true) is not null
   and set_config('demo.otavio', (select m.id::text from public.members m where m.display_name = 'Otávio'), true) is not null as members;

-- From here on, as one of the two, and never more than what each may do.
set local role authenticated;

-- 4. The money of the house. The card "Banco Aurora" is of Helena and closes on the 28th, to be paid on the 8th; "Banco
-- Lume" is of Otávio, closes on the 5th and is paid on the 15th. What a closed statement has is imported with it.
do $$
declare
  today constant date := public.finance_today();
  this_month constant date := date_trunc('month', public.finance_today())::date;
  helena constant text := json_build_object('sub', current_setting('demo.helena'), 'role', 'authenticated')::text;
  otavio constant text := json_build_object('sub', current_setting('demo.otavio'), 'role', 'authenticated')::text;
  c record; r record; x record;
  closed date; before date; due date; purchases jsonb; total numeric; made uuid;
begin
  perform set_config('request.jwt.claims', helena, true);
  for r in select distinct s.category, s.sub from demo_money s where s.sub is not null order by 1, 2 loop
    perform public.subcategory_add((select k.id from public.categories k where k.kind = 'expense' and k.name = r.category), r.sub);
  end loop;
  perform public.subcategory_add((select k.id from public.categories k where k.name = 'Viagens'), 'Outros');

  for c in select * from (values ('Banco Aurora', '4412', 28, 1, 8, helena), ('Banco Lume', '7730', 5, 0, 15, otavio)) v (bank, card, closes, later, due_day, who) loop
    perform set_config('request.jwt.claims', c.who, true);
    before := null;
    for m in -13 .. 0 loop
      closed := (this_month + make_interval(months => m, days => c.closes - 1))::date;
      exit when closed >= today;
      due := (date_trunc('month', closed) + make_interval(months => c.later, days => c.due_day - 1))::date;
      select jsonb_agg(jsonb_build_object('occurred_on', s.on_date, 'description', s.description, 'amount', s.amount, 'category_id', k.id,
               'installments', s.installments, 'card_last4', c.card, 'statement_text', upper(s.description), 'subcategory_id', b.id) order by s.on_date, s.description),
             sum(s.amount)
        into purchases, total
        from demo_money s
        join public.categories k on k.kind = s.kind and k.name = s.category
        left join public.subcategories b on b.category_id = k.id and b.name = s.sub
       where s.card = c.bank and s.on_date <= closed and (before is null or s.on_date > before);
      -- The later instalments of what was bought in months before are of this statement too.
      select total + coalesce(sum(t.amount), 0) into total
        from public.transactions t where t.bank = c.bank and t.occurred_on <= closed and (before is null or t.occurred_on > before);
      made := public.statement_import_apply(c.bank, due, 'fatura-' || to_char(due, 'YYYY-MM') || '.csv', purchases, total, closed);
      before := closed;
    end loop;

    -- What was bought after the last statement was closed, launched by hand.
    for r in select s.*, k.id as category_id, b.id as sub_id from demo_money s
              join public.categories k on k.kind = s.kind and k.name = s.category
              left join public.subcategories b on b.category_id = k.id and b.name = s.sub
             where s.card = c.bank and s.on_date > before order by s.on_date, s.description loop
      select array_agg(a.transaction_id) as ids into x
        from public.add_transaction(p_kind => r.kind, p_occurred_on => r.on_date, p_description => r.description, p_amount => r.amount,
               p_category_id => r.category_id, p_payment_method => r.method, p_installments => r.installments, p_bank => c.bank, p_card_last4 => c.card) a;
      if r.sub_id is not null then
        perform public.transactions_bulk_set(x.ids, cardinality(x.ids), jsonb_build_object('subcategory_id', r.sub_id));
      end if;
    end loop;
  end loop;

  -- What goes out of the account by itself, and what comes in: what is of the house by Helena, the rest by Otávio.
  for r in select s.*, k.id as category_id, b.id as sub_id from demo_money s
            join public.categories k on k.kind = s.kind and k.name = s.category
            left join public.subcategories b on b.category_id = k.id and b.name = s.sub
           where s.card is null order by s.on_date, s.description loop
    perform set_config('request.jwt.claims', case when r.category in ('Moradia', 'Mercado', 'Saúde') or r.payer in ('Náutica', 'Aço Norte') then helena else otavio end, true);
    select array_agg(a.transaction_id) as ids into x
      from public.add_transaction(p_kind => r.kind, p_occurred_on => r.on_date, p_description => r.description, p_amount => r.amount,
             p_category_id => r.category_id, p_payment_method => r.method, p_counterparty => r.payer) a;
    if r.sub_id is not null then
      perform public.transactions_bulk_set(x.ids, 1, jsonb_build_object('subcategory_id', r.sub_id));
    end if;
  end loop;

  perform set_config('request.jwt.claims', helena, true);
  insert into public.recurring_costs (name, category_id, due_day, amount_kind, payment_method)
  select v.name, k.id, v.due_day, v.amount_kind, v.method
  from (values
    ('Aluguel', 'Moradia', 5, 'fixed', 'boleto_debit'), ('Condomínio', 'Moradia', 10, 'fixed', 'boleto_debit'),
    ('Conta de luz', 'Moradia', 12, 'variable', 'boleto_debit'), ('Conta de água', 'Moradia', 17, 'variable', 'boleto_debit'),
    ('Internet', 'Moradia', 2, 'fixed', 'boleto_debit'), ('Seguro do apartamento', 'Moradia', 1, 'fixed', 'boleto_debit'),
    ('Diarista', 'Moradia', null, 'fixed', 'pix'), ('Plano de saúde', 'Saúde', 7, 'fixed', 'boleto_debit'),
    ('Aula de violão', 'Educação', 4, 'fixed', 'pix'), ('Academia', 'Lazer', null, 'fixed', 'credit_card'),
    ('Música sem anúncio', 'Assinaturas', null, 'fixed', 'credit_card'), ('Filmes e séries', 'Assinaturas', null, 'fixed', 'credit_card')
  ) v (name, category, due_day, amount_kind, method)
  join public.categories k on k.kind = 'expense' and k.name = v.category;

  insert into public.category_limits (category_id, monthly_limit)
  select k.id, v.most from (values ('Mercado', 1400), ('Restaurantes', 600), ('Lazer', 260), ('Transporte', 620)) v (name, most)
  join public.categories k on k.kind = 'expense' and k.name = v.name;
end $$;

-- 5. The house, as Helena.
select set_config('request.jwt.claims', json_build_object('sub', current_setting('demo.helena'), 'role', 'authenticated')::text, true) is not null as helena;

do $$
declare
  today constant date := public.finance_today();
  helena constant uuid := current_setting('demo.helena')::uuid;
  otavio constant uuid := current_setting('demo.otavio')::uuid;
  r record; chore uuid; k integer; place uuid;
begin
  -- `last`: how many days ago each was done last; `turns`: who did the ones before it, the latest first ("h" and "o").
  for r in select * from (values
    ('Trocar a roupa de cama', 14, 9, 'hoho', null),
    ('Aspirar a sala', 7, 7, 'ohoh', null),
    ('Limpar o banheiro', 7, 9, 'hoho', null),
    ('Regar as plantas', 3, 2, 'hhhh', null),
    ('Lavar a caixa de areia', 2, 2, 'oooo', 'o'),
    ('Limpar o filtro do ar', 90, 84, 'oh', null),
    ('Limpar a geladeira', 30, 52, 'ho', null)
  ) v (title, every_days, last, turns, always) loop
    insert into public.chores (title, every_days, next_due_on, assigned_to)
    values (r.title, r.every_days, today - r.last - r.every_days * (length(r.turns) - 1), case r.always when 'o' then otavio end)
    returning id into chore;
    for k in reverse length(r.turns) .. 1 loop
      perform public.complete_chore(chore, today - r.last - r.every_days * (k - 1), case substr(r.turns, k, 1) when 'h' then helena else otavio end);
    end loop;
  end loop;

  -- Bought before, so that "Comprar de novo" has what to offer, and what is to be bought now.
  insert into public.shopping_items (name, quantity, added_at, bought_at, bought_by)
  select v.name, v.quantity, now() - make_interval(days => v.ago + 2), now() - make_interval(days => v.ago), case v.who when 'h' then helena else otavio end
  from (values ('Café', '500 g', 6, 'h'), ('Arroz', '2 kg', 6, 'h'), ('Detergente', null, 6, 'h'), ('Café', '500 g', 20, 'o'), ('Azeite', null, 20, 'o'), ('Leite', '6 l', 13, 'o')) v (name, quantity, ago, who);
  perform public.shopping_add(v.name, v.quantity) from (values ('Leite', '6 l'), ('Banana', null), ('Papel-toalha', '2 pacotes'), ('Queijo minas', '400 g'), ('Lâmpada da varanda', null)) v (name, quantity);

  insert into public.important_dates (title, event_date, is_yearly, kind, notify_days_before, year_known) values
    ('Aniversário da Dona Célia', (today + 9 - interval '63 years')::date, true, 'birthday', 7, true),
    ('Aniversário do Otávio', (today + 47 - interval '36 years')::date, true, 'birthday', 14, true),
    ('Aniversário da Helena', (today + 171 - interval '34 years')::date, true, 'birthday', 14, true),
    ('Nosso casamento', (today + 96 - interval '6 years')::date, true, 'anniversary', 14, true),
    ('Reunião do condomínio', today + 16, false, 'other', 3, false);

  insert into public.board_notes (content, created_at) values
    ('A chave reserva está com a vizinha do 302.', now() - interval '6 days'),
    ('Quem chegar primeiro liga o forno: tem lasanha pronta.', now() - interval '3 hours');
  insert into public.board_notes (content, created_at, done_at, done_by) values
    ('Descer as caixas de papelão para a coleta.', now() - interval '4 days', now() - interval '3 days', otavio);

  -- Places, in Curitiba, and the visits to them.
  insert into public.places (name, kind, cuisines, neighborhood, city, latitude, longitude, wants_to_go, notes) values
    ('Casa da Serra', 'restaurant', '{Italiana}', 'São Francisco', 'Curitiba', -25.4268, -49.2758, false, 'Mesa perto da janela.'),
    ('Quintal da Lia', 'restaurant', '{Brasileira}', 'Mercês', 'Curitiba', -25.4252, -49.2921, false, null),
    ('Café do Trilho', 'cafe', '{Café}', 'Rebouças', 'Curitiba', -25.4445, -49.2630, false, null),
    ('Bar da Esquina Azul', 'bar', '{Petiscos}', 'Água Verde', 'Curitiba', -25.4531, -49.2811, false, null),
    ('Parque do lago', 'outing', '{}', 'Bigorrilho', 'Curitiba', -25.4334, -49.3021, false, 'Bom para ir de bicicleta.'),
    ('Tempero do Norte', 'restaurant', '{Nordestina}', 'Centro', 'Curitiba', -25.4307, -49.2687, true, 'Quem indicou foi o Raul.'),
    ('Sorveteria Dois Sabores', 'cafe', '{Sorvete}', 'Batel', 'Curitiba', -25.4419, -49.2889, true, null),
    ('Teatro de bonecos', 'outing', '{}', 'Centro', 'Curitiba', -25.4290, -49.2712, true, null);
  for r in select * from (values
    ('Casa da Serra', 12, 4.5, 'Noite calma, sem fila.', null, '[{"name": "Ravióli de abóbora", "rating": "5"}, {"name": "Tiramisù", "rating": "4"}]'),
    ('Casa da Serra', 131, 4.0, null, null, '[{"name": "Nhoque ao sugo", "rating": "4"}]'),
    ('Casa da Serra', 342, 5.0, 'A primeira vez.', null, '[]'),
    ('Quintal da Lia', 27, 4.0, 'Prato do dia bem servido.', 'Dona Célia', '[{"name": "Feijão tropeiro", "rating": "4.5"}]'),
    ('Quintal da Lia', 88, 3.5, null, null, '[]'),
    ('Café do Trilho', 5, 4.5, null, null, '[{"name": "Bolo de fubá", "rating": "5", "notes": "Pedir quente."}]'),
    ('Café do Trilho', 64, 4.0, null, null, '[]'),
    ('Bar da Esquina Azul', 214, 3.0, 'Barulhento demais para conversar.', 'Raul', '[{"name": "Bolinho de queijo", "rating": "4"}]'),
    ('Parque do lago', 40, 5.0, 'Piquenique com o Bento.', 'Bento', '[]')
  ) v (name, ago, rating, notes, companions, items) order by ago desc loop
    select p.id into place from public.places p where p.name = r.name;
    perform public.add_place_visit(p_place_id => place, p_visited_on => today - r.ago, p_rating => r.rating, p_notes => r.notes, p_companions => r.companions, p_items => r.items::jsonb);
  end loop;

  insert into public.moments (title, body, happened_on, marked_by) values
    ('O gato escolheu a caixa', 'Compramos a cama mais macia da loja. Ele dorme na caixa em que ela veio.', today - 8, helena),
    ('Primeira música inteira', 'O Otávio tocou uma música do começo ao fim, sem parar. Os vizinhos bateram palmas.', today - 33, helena),
    ('Chuva no parque', 'Corremos do piquenique com a toalha na cabeça e rimos até em casa.', today - 40, null),
    ('A geladeira nova', 'Passamos a noite decidindo onde cada ímã ia ficar.', today - 236, otavio),
    ('Panqueca às dez da noite', 'Faltou luz, e o fogão a gás salvou o jantar.', today - 158, null),
    ('A lua na água', 'Flutuamos no rio e, na volta, a lua já estava na água.', today - 297, helena),
    ('Seis anos', 'Refizemos a foto do primeiro ano, no mesmo banco.', (today + 96 - interval '1 year')::date, null);
  -- Folded in the jar.
  insert into public.moments (title, body, happened_on, marked_by, in_pot_at) values
    ('Bilhete na lancheira', 'Achei o seu bilhete no meio da reunião. Guardei.', today - 21, otavio, now() - interval '21 days'),
    ('O caminho mais longo', 'Voltamos a pé só para conversar mais.', today - 75, helena, now() - interval '75 days'),
    ('Café na cama', 'Queimou a torrada, e foi o melhor café do ano.', today - 119, null, now() - interval '119 days');
end $$;

-- 6. The trips, as Helena: two that were made, by the days of their purchases, one that is near, and one that is only an idea.
do $$
declare
  today constant date := public.finance_today();
  this_month constant date := date_trunc('month', public.finance_today())::date;
  bonito uuid; minas uuid; uruguai uuid; r record;
begin
  insert into public.cities (name, country_code, state_code) values
    ('Curitiba', 'BR', 'PR'), ('Bonito', 'BR', 'MS'), ('Ouro Preto', 'BR', 'MG'), ('Tiradentes', 'BR', 'MG'), ('Montevidéu', 'UY', null), ('Colônia do Sacramento', 'UY', null);
  insert into public.trips (title, notes) values ('Bonito', 'Ir na seca, quando a água é mais clara.') returning id into bonito;
  insert into public.trips (title) values ('Minas') returning id into minas;
  insert into public.trips (title, notes) values ('Uruguai', 'Alugar bicicletas em Colônia.') returning id into uruguai;
  insert into public.trips (title, notes) values ('Patagônia', 'Um dia. Ver quando venta menos.');

  insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
  select v.trip, c.id, v.starts_on, v.ends_on
  from (values
    (bonito, 'Bonito', (this_month + interval '-10 months 2 days')::date, (this_month + interval '-10 months 7 days')::date),
    (minas, 'Ouro Preto', (this_month + interval '-6 months 9 days')::date, (this_month + interval '-6 months 12 days')::date),
    (minas, 'Tiradentes', (this_month + interval '-6 months 12 days')::date, (this_month + interval '-6 months 15 days')::date),
    (uruguai, 'Montevidéu', today + 24, today + 28),
    (uruguai, 'Colônia do Sacramento', today + 28, today + 30)
  ) v (trip, city, starts_on, ends_on) join public.cities c on c.name = v.city;

  insert into public.trip_bookings (trip_id, kind, title, starts_at, ends_at, location, confirmation_code, notes) values
    (uruguai, 'flight', 'Curitiba → Montevidéu', today + 24 + time '09:35', today + 24 + time '12:10', 'Portão no cartão de embarque', 'DEMO41', null),
    (uruguai, 'lodging', 'Hotel da Rambla', today + 24 + time '14:00', today + 28 + time '11:00', 'Perto da orla', 'DEMO-7788', 'Café da manhã incluso.'),
    (uruguai, 'ticket', 'Ônibus para Colônia', today + 28 + time '12:30', today + 28 + time '15:15', 'Terminal', 'DEMO-112', null),
    (uruguai, 'lodging', 'Pousada do Farol', today + 28 + time '16:00', today + 30 + time '10:00', 'Centro antigo', null, null),
    (uruguai, 'flight', 'Montevidéu → Curitiba', today + 30 + time '19:20', today + 30 + time '21:55', null, 'DEMO41', null),
    (minas, 'lodging', 'Pousada da Ladeira', this_month + interval '-6 months 9 days 14 hours', this_month + interval '-6 months 12 days 11 hours', 'Centro', null, null),
    (minas, 'lodging', 'Pousada do Largo', this_month + interval '-6 months 12 days 15 hours', this_month + interval '-6 months 15 days 11 hours', 'Largo principal', null, null);

  insert into public.trip_checklist_items (trip_id, title, category, position)
  select minas, v.title, v.category, v.position
  from (values ('Documentos', 'Antes de ir', 0), ('Remédios de uso diário', 'Mala', 1), ('Carregadores', 'Mala', 2), ('Casaco para a noite', 'Mala', 3), ('Deixar comida para o gato', 'Antes de ir', 4)) v (title, category, position);
  update public.trip_checklist_items set is_done = true, done_by = (select auth.uid()), done_at = now() - interval '6 months' where trip_id = minas;
  perform public.copy_trip_checklist(minas, uruguai);
  insert into public.trip_checklist_items (trip_id, title, category, position) values
    (uruguai, 'Trocar dinheiro', 'Antes de ir', 5), (uruguai, 'Seguro de viagem', 'Antes de ir', 6), (uruguai, 'Baixar o mapa da cidade', 'Antes de ir', 7);
  update public.trip_checklist_items set is_done = true, done_by = (select auth.uid()), done_at = now() - interval '1 day'
   where trip_id = uruguai and title in ('Documentos', 'Seguro de viagem');

  -- What was paid on other days, given to its trip; the bag, of no trip.
  for r in select distinct on (s.description) s.trip, t.id from demo_money s
            join public.transactions t on t.description = s.description and t.occurred_on = s.on_date
           where s.trip is not null order by s.description, t.occurred_on loop
    perform public.set_purchase_trip(r.id, case r.trip when 'Bonito' then bonito when 'Minas' then minas else uruguai end);
  end loop;
  perform public.set_purchase_no_trip(t.id, true) from public.transactions t where t.description = 'Mala nova';
  -- In Minas, one purchase is of the whole trip, and one of the day of two cities is said to be of the second; the other of that day waits.
  perform public.set_purchases_part(minas, array(select t.id from public.transactions t where t.description = 'Combustível da estrada'), null, true);
  perform public.set_purchases_part(minas, array(select t.id from public.transactions t where t.description = 'Passeio de trem'), (select c.id from public.cities c where c.name = 'Tiradentes'));

  insert into public.city_tips (city_id, title, body, categories, status, must_see, cost)
  select c.id, v.title, v.body, v.categories::text[], v.status, v.must_see, v.cost
  from (values
    ('Montevidéu', 'Pôr do sol na orla', 'Levar uma manta: venta muito depois das seis.', '{Passeio}', 'want', true, 'cheap'),
    ('Montevidéu', 'Mercado do porto', 'Chegar antes do meio-dia, quando ainda há mesa.', '{Comida}', 'want', false, 'medium'),
    ('Montevidéu', 'Feira de domingo', 'Discos, livros e antiguidades, por várias quadras.', '{Compras,Passeio}', 'want', false, 'cheap'),
    ('Colônia do Sacramento', 'Subir no farol', 'A escada é estreita. A vista é a cidade inteira.', '{Passeio}', 'want', true, 'cheap'),
    ('Colônia do Sacramento', 'Bicicleta pela costa', null, '{Passeio}', 'want', false, 'medium'),
    ('Ouro Preto', 'Igreja no alto da ladeira', 'De manhã a luz entra pela porta da frente.', '{História}', 'done', true, 'cheap'),
    ('Ouro Preto', 'Doce de leite na praça', null, '{Comida}', 'done', false, 'cheap'),
    ('Tiradentes', 'Trem a vapor', 'Comprar a volta junto.', '{Passeio}', 'done', true, 'medium'),
    ('Tiradentes', 'Oficina de estanho', 'Fecha às segundas.', '{Compras}', 'want', false, 'expensive'),
    ('Bonito', 'Flutuação de manhã cedo', 'O primeiro grupo encontra a água parada.', '{Passeio}', 'done', true, 'expensive')
  ) v (city, title, body, categories, status, must_see, cost) join public.cities c on c.name = v.city;

  insert into public.visited_marks (kind, code) values ('state', 'PR'), ('state', 'SC'), ('state', 'SP'), ('state', 'RJ'), ('country', 'AR'), ('country', 'PT');
end $$;

-- 7. Records, reminders and what expires: those of the two, and a little that is only of Helena, her work among it.
do $$
declare
  today constant date := public.finance_today();
  day_at constant timestamptz := public.finance_today()::timestamp at time zone 'America/Recife';
  nautica uuid; aco uuid; marta uuid; ivo uuid; lucia uuid; celia uuid; r record;
begin
  insert into public.people (name, relation, birthday, visibility) values ('Dona Célia', 'mãe da Helena', (today + 9 - interval '63 years')::date, 'household') returning id into celia;
  insert into public.people (name, relation, visibility) values ('Raul', 'amigo', 'household'), ('Bento', 'sobrinho', 'household');

  insert into public.entries (visibility, occurred_at, kind, area, summary, raw_text) values
    ('household', day_at - interval '2 days' + interval '20 hours 10 minutes', 'decision', 'home', 'Pintar a sala de verde-claro', 'Decidimos pintar a sala de verde-claro, só a parede da estante. O Raul empresta os rolos.'),
    ('household', day_at - interval '9 days' + interval '13 hours', 'fact', 'home', 'Medidas da janela da cozinha', 'A janela da cozinha tem 1,20 m por 0,95 m. A cortina precisa de 10 cm a mais de cada lado.'),
    ('household', day_at - interval '34 days' + interval '19 hours 30 minutes', 'idea', 'travel', 'Patagônia de carro', 'E se a Patagônia for de carro, com duas semanas? Precisa de um lugar para o gato.'),
    ('household', day_at - interval '62 days' + interval '11 hours', 'event', 'health', 'Vacina do gato em dia', 'O gato tomou a vacina. A próxima é daqui a um ano, e a carteirinha ficou na gaveta da entrada.'),
    ('private', day_at - interval '4 days' + interval '22 hours', 'idea', 'ideas', 'Presente do Otávio', 'Ideia para o aniversário do Otávio: um banquinho para o violão. Não contar.'),
    ('private', day_at - interval '15 days' + interval '8 hours 20 minutes', 'note', 'health', 'Dor de cabeça à tarde', 'Dor de cabeça três tardes seguidas. Beber mais água e contar na consulta.');
  insert into public.entry_people (entry_id, person_id) select e.id, p.id from public.entries e, public.people p where e.summary = 'Pintar a sala de verde-claro' and p.name = 'Raul';

  insert into public.entries (visibility, kind, area, summary, raw_text, expires_on, warn_days, transaction_id) values
    ('household', 'fact', 'home', 'Garantia da geladeira', 'Garantia de um ano, com a nota na pasta azul.', today + 125, 30, (select t.id from public.transactions t where t.description = 'Geladeira' and t.installment_number = 1)),
    ('household', 'fact', 'finance', 'Seguro do carro', 'Vence todo ano. Pedir três preços antes de renovar.', today + 12, 30, null),
    ('household', 'fact', 'home', 'Extintor do carro', 'Trocar no posto.', today - 3, 15, null),
    ('private', 'fact', 'travel', 'Passaporte da Helena', 'Renovar antes de comprar a próxima viagem.', today + 41, 60, null);

  insert into public.reminders (visibility, title, notes, due_at, recurrence) values
    ('household', 'Ligar para o pintor', null, day_at - interval '1 day' + interval '10 hours', 'none'),
    ('household', 'Buscar a encomenda na portaria', null, day_at + interval '19 hours', 'none'),
    ('household', 'Separar o lixo reciclável', 'O caminhão passa cedo.', day_at + interval '2 days 20 hours', 'weekly'),
    ('household', 'Trocar dinheiro para a viagem', null, day_at + interval '15 days 11 hours', 'none'),
    ('household', 'Devolver os livros da Dona Célia', null, day_at - interval '23 days' + interval '18 hours', 'none'),
    ('private', 'Marcar o exame de sangue', 'Em jejum.', day_at + interval '4 days 9 hours', 'none'),
    ('private', 'Encomendar o banquinho do violão', null, day_at + interval '20 days 9 hours', 'none');

  insert into public.companies (name, aliases) values ('Náutica', '{Estaleiro}') returning id into nautica;
  insert into public.companies (name, aliases) values ('Aço Norte', '{Norte}') returning id into aco;
  insert into public.people (name, relation, company_id) values ('Marta', 'gerente de compras', nautica) returning id into marta;
  insert into public.people (name, relation, company_id) values ('Ivo', 'chefe do almoxarifado', nautica) returning id into ivo;
  insert into public.people (name, relation, company_id) values ('Lúcia', 'diretora', aco) returning id into lucia;

  perform public.save_meeting('Revisão dos fornecedores', day_at - interval '6 days' + interval '14 hours', nautica, array[marta, ivo],
    'Conversa com a Marta e o Ivo. A Marta pediu a comparação dos três fornecedores de resina até a semana que vem. O Ivo quer rever a contagem do almoxarifado. Fiquei de mandar o modelo da planilha. Ficou decidido que o pedido mínimo passa a ser mensal.', 'app',
    jsonb_build_array(
      jsonb_build_object('kind', 'request', 'summary', 'Comparar os três fornecedores de resina', 'asked_by', marta, 'due_on', today + 3),
      jsonb_build_object('kind', 'request', 'summary', 'Rever a contagem do almoxarifado', 'asked_by', ivo),
      jsonb_build_object('kind', 'commitment', 'summary', 'Mandar o modelo da planilha', 'due_on', today - 2),
      jsonb_build_object('kind', 'decision', 'summary', 'O pedido mínimo passa a ser mensal')));
  perform public.save_meeting('Começo do inventário', day_at - interval '27 days' + interval '9 hours 30 minutes', nautica, array[ivo],
    'O Ivo mostrou o almoxarifado. Pediu etiquetas novas para as prateleiras do fundo. Combinei de desenhar o caminho da contagem.', 'app',
    jsonb_build_array(
      jsonb_build_object('kind', 'request', 'summary', 'Fazer as etiquetas das prateleiras do fundo', 'asked_by', ivo),
      jsonb_build_object('kind', 'commitment', 'summary', 'Desenhar o caminho da contagem')));
  perform public.save_meeting('Projeto de estoque', day_at - interval '13 days' + interval '16 hours', aco, array[lucia],
    'A Lúcia quer ver o estoque por cidade, e não só o total. Pediu um exemplo com dois depósitos. Disse que o orçamento do ano que vem já saiu.', 'app',
    jsonb_build_array(
      jsonb_build_object('kind', 'request', 'summary', 'Montar um exemplo com dois depósitos', 'asked_by', lucia, 'due_on', today + 8),
      jsonb_build_object('kind', 'fact', 'summary', 'O orçamento do ano que vem já saiu')));
  perform public.set_work_done(array(select e.id from public.entries e where e.summary in ('Fazer as etiquetas das prateleiras do fundo', 'Desenhar o caminho da contagem')), true);
end $$;

-- 8. A little that is only of Otávio.
select set_config('request.jwt.claims', json_build_object('sub', current_setting('demo.otavio'), 'role', 'authenticated')::text, true) is not null as otavio;

do $$
declare day_at constant timestamptz := public.finance_today()::timestamp at time zone 'America/Recife';
begin
  insert into public.entries (visibility, occurred_at, kind, area, summary, raw_text) values
    ('household', day_at - interval '5 days' + interval '18 hours 40 minutes', 'note', 'home', 'O portão da garagem está lento', 'O portão da garagem está demorando para fechar. Avisei o síndico.'),
    ('private', day_at - interval '3 days' + interval '21 hours', 'idea', 'leisure', 'Música para o casamento', 'Aprender a música da Helena até o nosso aniversário de casamento. É surpresa.');
  insert into public.reminders (visibility, title, due_at, recurrence) values
    ('private', 'Corrigir as provas do 9º ano', day_at + interval '1 day 19 hours', 'none'),
    ('private', 'Treinar a música da surpresa', day_at + interval '3 days 21 hours', 'weekly');
end $$;

reset role;
commit;
