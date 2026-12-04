
create or replace function public.api_report(p_token text,p_type text,p_from date,p_to date,p_sme bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a tc.account; result jsonb; rows_json jsonb; totals_json jsonb; pr jsonb; pp jsonb; pe jsonb; start_at timestamptz; end_at timestamptz;
begin
a:=tc.require_account(p_token);
if a.role not in ('Owner','Administrator') then raise sqlstate 'PT403' using message='Reports require store or administrator access.'; end if;
if a.role='Owner' and (p_sme is null or not exists(select 1 from tc.store s where s.sme_id=p_sme and s.owner_id=a.user_id and s.status='Active')) then raise sqlstate 'PT403' using message='Store access denied.'; end if;
if p_type not in ('sales','purchases','stock','losses','prices','pending') or p_type is null then raise sqlstate 'PT400' using message='Unknown report type.'; end if;
if p_type not in ('stock','pending') and (p_from is null or p_to is null or p_from>p_to) then raise sqlstate 'PT400' using message='Invalid date range.'; end if;
start_at:=p_from::timestamp at time zone 'Asia/Manila'; end_at:=(p_to+1)::timestamp at time zone 'Asia/Manila';
case p_type
when 'sales' then
with d as (select t.sme_id,t.store_name,t.store_product_id,t.product_name,t.brand_name,t.variation_name,sum(-quantity_change) units_sold,sum(total_sale_amount) sales,sum(-quantity_change*unit_purchase_cost) cost,sum(total_sale_amount-(-quantity_change*unit_purchase_cost)) filter(where unit_purchase_cost is not null) profit,count(*) filter(where unit_purchase_cost is null) missing_cost,bool_and(unit_purchase_cost is not null) complete
from tc.transaction_details t where transaction_type='Sale' and not reversed and recorded_at>=start_at and recorded_at<end_at and (p_sme is null or t.sme_id=p_sme) group by 1,2,3,4,5,6)
select coalesce(jsonb_agg(to_jsonb(d)),'[]'::jsonb),jsonb_build_object('units_sold',coalesce(sum(units_sold),0),'sales',coalesce(sum(sales),0),'cost',sum(cost),'profit',sum(profit),'missing_cost',coalesce(sum(missing_cost),0),'complete',coalesce(bool_and(complete),true)) into rows_json,totals_json from d;
when 'purchases' then
with d as (select t.sme_id,t.store_name,t.store_product_id,t.product_name,t.brand_name,t.variation_name,sum(quantity_change) units_received,sum(total_purchase_cost) purchases,count(*) filter(where total_purchase_cost is null) missing_cost
from tc.transaction_details t where transaction_type in ('Opening','Restock') and not reversed and recorded_at>=start_at and recorded_at<end_at and (p_sme is null or t.sme_id=p_sme) group by 1,2,3,4,5,6)
select coalesce(jsonb_agg(to_jsonb(d)),'[]'::jsonb),jsonb_build_object('units_received',coalesce(sum(units_received),0),'purchases',sum(purchases),'missing_cost',coalesce(sum(missing_cost),0)) into rows_json,totals_json from d;
when 'stock' then
with d as (select n.*,l.stock_quantity,l.low_stock_level,l.latest_unit_cost,l.status,l.stock_quantity*l.latest_unit_cost stock_value,l.stock_quantity<=l.low_stock_level low from tc.store_product l join tc.item_names n using(store_product_id) where p_sme is null or l.sme_id=p_sme)
select coalesce(jsonb_agg(to_jsonb(d)),'[]'::jsonb),jsonb_build_object('products',count(*) filter(where status='Active'),'low',count(*) filter(where status='Active' and low),'value',sum(stock_value) filter(where status='Active'),'unknown_cost',count(*) filter(where status='Active' and latest_unit_cost is null)) into rows_json,totals_json from d;
when 'losses' then
with d as (select t.sme_id,t.store_name,t.store_product_id,t.product_name,t.brand_name,t.variation_name,transaction_type kind,sum(-quantity_change) units from tc.transaction_details t where transaction_type in ('Loss','Spoilage','Damage') and not reversed and recorded_at>=start_at and recorded_at<end_at and (p_sme is null or t.sme_id=p_sme) group by 1,2,3,4,5,6,7)
select coalesce(jsonb_agg(to_jsonb(d)),'[]'::jsonb),jsonb_build_object('Loss',coalesce(sum(units) filter(where kind='Loss'),0),'Spoilage',coalesce(sum(units) filter(where kind='Spoilage'),0),'Damage',coalesce(sum(units) filter(where kind='Damage'),0)) into rows_json,totals_json from d;
when 'prices' then select coalesce(jsonb_agg(to_jsonb(h) order by effective_at desc),'[]'::jsonb) into rows_json from tc.history_details h where (p_sme is null or h.sme_id=p_sme) and effective_at>=start_at and effective_at<end_at; totals_json:='{}';
when 'pending' then
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into pr from tc.product_request_details r where status='Pending Product Review' and (p_sme is null or r.sme_id=p_sme);
select coalesce(jsonb_agg(to_jsonb(r)-'references'),'[]'::jsonb) into pp from tc.request_details r where status='Pending Price Review' and (p_sme is null or r.sme_id=p_sme);
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into pe from tc.promo_details r where status='Pending' and (p_sme is null or r.sme_id=p_sme);
rows_json:='[]'; totals_json:=jsonb_build_object('products',jsonb_array_length(pr),'prices',jsonb_array_length(pp),'promotions',jsonb_array_length(pe));
end case;
result:=jsonb_build_object('type',p_type,'from',p_from,'to',p_to,'rows',rows_json,'totals',totals_json);
if p_type='pending' then result:=result||jsonb_build_object('products',pr,'prices',pp,'promotions',pe); end if;
return result;
end $$;
revoke all on function public.api_report(text,text,date,date,bigint) from public,anon,authenticated;
grant execute on function public.api_report(text,text,date,date,bigint) to anon,authenticated;
notify pgrst,'reload schema';
