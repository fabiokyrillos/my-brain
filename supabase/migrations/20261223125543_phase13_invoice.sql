-- Phase 13: an imported statement keeps what the invoice asks to be paid, and the day it closed.
-- With them the app can say what leaves the account in a month: what was bought on the card in a
-- month is only paid with the invoice of the next one.

alter table public.statement_imports
  add column invoice_total numeric(12, 2) check (invoice_total >= 0),   -- the amount to pay, as the statement prints it
  add column invoice_closed_on date,                                    -- the last day of purchases in it
  add constraint statement_imports_closed_before_due check (invoice_closed_on is null or invoice_closed_on <= invoice_due_on);

-- The same function, with the two values at its end. Both may be left out: a file made before them
-- is still imported, without them.
drop function public.statement_import_apply(text, date, text, jsonb);
create function public.statement_import_apply(
  p_bank text,
  p_invoice_due_on date,
  p_file_name text,
  p_rows jsonb,
  p_invoice_total numeric default null,
  p_invoice_closed_on date default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_import uuid;
  x jsonb;
begin
  if nullif(btrim(p_bank), '') is null or p_invoice_due_on is null then
    raise exception 'bank and invoice due date are required';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'no rows to import';
  end if;

  insert into public.statement_imports (bank, invoice_due_on, file_name, invoice_total, invoice_closed_on)
  values (btrim(p_bank), p_invoice_due_on, nullif(btrim(p_file_name), ''), p_invoice_total, p_invoice_closed_on)
  returning id into v_import;

  for x in select * from jsonb_array_elements(p_rows) loop
    perform public.add_transaction(
      p_kind => 'expense',
      p_occurred_on => (x ->> 'occurred_on')::date,
      p_description => x ->> 'description',
      p_amount => (x ->> 'amount')::numeric,
      p_category_id => (x ->> 'category_id')::uuid,
      p_payment_method => 'credit_card',
      p_installments => nullif(x ->> 'installments', '')::integer,
      p_source => 'file',
      p_bank => btrim(p_bank),
      p_card_last4 => nullif(x ->> 'card_last4', ''),
      p_statement_text => nullif(x ->> 'statement_text', ''),
      p_import_id => v_import
    );
  end loop;
  return v_import;
end $$;

revoke all on function public.statement_import_apply(text, date, text, jsonb, numeric, date) from public, anon;
grant execute on function public.statement_import_apply(text, date, text, jsonb, numeric, date) to authenticated, service_role;
