
alter table tc.stock_transaction drop constraint stock_transaction_quantity_change_check;
alter table tc.stock_transaction add constraint stock_transaction_change_or_cost_check check(quantity_change<>0 or (transaction_type='Correction' and unit_purchase_cost is not null));
create or replace view tc.item_names with (security_invoker=true) as
select l.store_product_id,l.sme_id,s.store_name,l.variation_id,v.stock_unit,v.variation_name,v.allow_price_reference,v.status variation_status,p.product_id,p.product_name,p.model_or_style,b.brand_name,c.category_name,c.product_type
from tc.store_product l join tc.store s using(sme_id) join tc.variation v using(variation_id) join tc.product p using(product_id) join tc.category c using(category_id) left join tc.brand b using(brand_id);
create or replace view tc.price_names with (security_invoker=true) as
select sp.store_price_id,sp.regular_price current_price,n.*,u.unit_name from tc.store_price sp join tc.item_names n using(store_product_id) join tc.selling_unit u on u.unit_id=sp.unit_id;
create or replace view tc.report_details with (security_invoker=true) as
select r.*,n.sme_id,n.store_name,n.product_name,n.brand_name,n.variation_name,n.unit_name,a.full_name customer_name
from tc.customer_report r join tc.price_names n using(store_price_id) join tc.account a on a.user_id=r.customer_id;
create or replace view tc.request_details with (security_invoker=true) as
select r.*,n.sme_id,n.store_name,n.product_name,n.brand_name,n.variation_name,n.unit_name,n.current_price,a.full_name submitted_by_name,b.full_name reviewed_by_name,
coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('store_name',s.store_name)) from tc.price_reference x join tc.store s on s.sme_id=x.reference_sme_id where x.price_request_id=r.price_request_id),'[]'::jsonb) "references"
from tc.price_request r join tc.price_names n using(store_price_id) join tc.account a on a.user_id=r.submitted_by left join tc.account b on b.user_id=r.reviewed_by;
create or replace view tc.history_details with (security_invoker=true) as
select h.*,n.sme_id,n.store_name,n.product_name,n.brand_name,n.variation_name,n.unit_name,a.full_name reviewed_by_name from tc.price_history h join tc.price_names n using(store_price_id) left join tc.account a on a.user_id=h.reviewed_by;
create or replace view tc.product_request_details with (security_invoker=true) as
select r.*,s.store_name,a.full_name submitted_by_name,b.full_name reviewed_by_name from tc.product_request r join tc.store s using(sme_id) join tc.account a on a.user_id=r.submitted_by left join tc.account b on b.user_id=r.reviewed_by;
create or replace view tc.promo_details with (security_invoker=true) as
select e.*,m.promotion_name,m.starts_at,m.ends_at,m.status promotion_status,n.sme_id,n.store_name,n.product_name,n.brand_name,n.variation_name,n.unit_name,n.current_price,a.full_name submitted_by_name
from tc.promotion_entry e join tc.promotion m using(promotion_id) join tc.price_names n using(store_price_id) join tc.account a on a.user_id=e.submitted_by;
create or replace view tc.transaction_details with (security_invoker=true) as
select t.*,n.sme_id,n.store_name,n.product_name,n.brand_name,n.variation_name,n.stock_unit,u.unit_name,a.full_name recorded_by_name,exists(select 1 from tc.stock_transaction x where x.correction_of_id=t.stock_transaction_id and x.transaction_type='Reversal') reversed
from tc.stock_transaction t join tc.item_names n using(store_product_id) left join tc.selling_unit u using(unit_id) join tc.account a on a.user_id=t.recorded_by;
create or replace function tc.catalog_json() returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('categories',coalesce((select jsonb_agg(to_jsonb(c) order by c.category_name) from tc.category c),'[]'::jsonb),'brands',coalesce((select jsonb_agg(to_jsonb(b) order by b.brand_name) from tc.brand b),'[]'::jsonb),'products',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('category_name',c.category_name,'product_type',c.product_type,'brand_name',b.brand_name,'variations',coalesce((select jsonb_agg(to_jsonb(v)||jsonb_build_object('units',coalesce((select jsonb_agg(to_jsonb(u) order by u.unit_id) from tc.selling_unit u where u.variation_id=v.variation_id),'[]'::jsonb)) order by v.variation_id) from tc.variation v where v.product_id=p.product_id),'[]'::jsonb)) order by p.product_name) from tc.product p join tc.category c using(category_id) left join tc.brand b using(brand_id)),'[]'::jsonb))
$$;
create or replace function public.api_customer(p_token text,p_action text default null,p_body jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a tc.account; l tc.public_listing; desc_text text:=trim(p_body->>'description');
begin
a:=tc.require_account(p_token,'Customer');
if p_action is null then return public.api_public()||jsonb_build_object('reports',coalesce((select jsonb_agg(to_jsonb(r)-'customer_id' order by r.submitted_at desc) from tc.report_details r where r.customer_id=a.user_id),'[]'::jsonb)); end if;
if p_action='submit_report' then
select * into l from tc.public_listing where store_price_id=(p_body->>'store_price_id')::bigint;
if not found or coalesce(length(desc_text),0) not between 1 and 4000 then raise sqlstate 'PT400' using message='Choose an available listing and describe the concern.'; end if;
insert into tc.customer_report(store_price_id,customer_id,listed_price,charged_price,transaction_at,description,evidence_reference,regular_price_then,promotion_then)
values(l.store_price_id,a.user_id,l.price,nullif(p_body->>'charged_price','')::numeric,nullif(p_body->>'transaction_at','')::timestamptz,desc_text,nullif(p_body->>'evidence_reference',''),l.regular_price,case when l.promotion_price is not null then jsonb_build_object('promotion_name',l.promotion_name,'promotion_price',l.promotion_price) end);
return '{"ok":true,"message":"Report received."}';
end if;
raise sqlstate 'PT400' using message='Unknown customer action.';
end $$;
create or replace function public.api_admin(p_token text,p_action text default null,p_body jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a tc.account;
begin
a:=tc.require_account(p_token,'Administrator');
if p_action is null then return jsonb_build_object(
'catalog',tc.catalog_json(),
'stores',coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('owner_name',u.full_name,'owner_status',u.status,'products',(select count(*) from tc.store_product p where p.sme_id=s.sme_id and p.status='Active'))) from tc.store s join tc.account u on u.user_id=s.owner_id),'[]'::jsonb),
'accounts',coalesce((select jsonb_agg(tc.account_json(u)||jsonb_build_object('created_at',u.created_at)) from tc.account u),'[]'::jsonb),
'product_requests',coalesce((select jsonb_agg(to_jsonb(r)) from tc.product_request_details r),'[]'::jsonb),
'rules',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('created_by_name',u.full_name)) from tc.price_rule r join tc.account u on u.user_id=r.created_by),'[]'::jsonb),
'price_requests',coalesce((select jsonb_agg(to_jsonb(r)) from tc.request_details r),'[]'::jsonb),
'price_history',coalesce((select jsonb_agg(to_jsonb(r)) from tc.history_details r),'[]'::jsonb),
'promotions',coalesce((select jsonb_agg(to_jsonb(r)) from tc.promotion r),'[]'::jsonb),
'promotion_entries',coalesce((select jsonb_agg(to_jsonb(r)) from tc.promo_details r),'[]'::jsonb),
'reports',coalesce((select jsonb_agg(to_jsonb(r)) from tc.report_details r),'[]'::jsonb));
end if;
case p_action
when 'create_admin' then perform tc.create_account(p_body,'Administrator');
when 'set_store_status' then update tc.store set status=p_body->>'status' where sme_id=(p_body->>'sme_id')::bigint; if not found then raise sqlstate 'PT404' using message='Store not found.'; end if;
when 'set_account_status' then update tc.account set status=p_body->>'status' where user_id=(p_body->>'user_id')::bigint and user_id<>a.user_id; if not found then raise sqlstate 'PT400' using message='Cannot change that account.'; end if; if p_body->>'status'='Inactive' then delete from tc.app_session where user_id=(p_body->>'user_id')::bigint; end if;
when 'add_category' then insert into tc.category(category_name,product_type) values(trim(p_body->>'category_name'),p_body->>'product_type');
when 'set_product_status' then update tc.product set status=p_body->>'status' where product_id=(p_body->>'product_id')::bigint;
when 'set_variation' then update tc.variation set status=coalesce(p_body->>'status',status),allow_price_reference=coalesce((p_body->>'allow_price_reference')::boolean,allow_price_reference) where variation_id=(p_body->>'variation_id')::bigint;
when 'add_unit' then insert into tc.selling_unit(variation_id,unit_name,stock_units,gtin) values((p_body->>'variation_id')::bigint,trim(p_body->>'unit_name'),(p_body->>'stock_units')::numeric,nullif(p_body->>'gtin',''));
when 'set_price_rule' then perform pg_advisory_xact_lock(20261204); update tc.price_rule set status='Inactive' where status='Active'; insert into tc.price_rule(allowance_percent,minimum_stores,maximum_age_days,created_by) values((p_body->>'allowance_percent')::numeric,(p_body->>'minimum_stores')::int,(p_body->>'maximum_age_days')::int,a.user_id);
when 'create_promotion' then insert into tc.promotion(promotion_name,description,starts_at,ends_at) values(trim(p_body->>'promotion_name'),nullif(p_body->>'description',''),(p_body->>'starts_at')::timestamptz,(p_body->>'ends_at')::timestamptz);
when 'cancel_promotion' then update tc.promotion set status='Cancelled' where promotion_id=(p_body->>'promotion_id')::bigint and status='Open';
when 'start_report_review' then update tc.customer_report set status='Under Review' where customer_report_id=(p_body->>'customer_report_id')::bigint and status='Open';
when 'close_report' then update tc.customer_report set status='Closed',outcome=p_body->>'outcome',outcome_details=p_body->>'outcome_details',closed_at=now() where customer_report_id=(p_body->>'customer_report_id')::bigint and status<>'Closed';
else raise sqlstate 'PT501' using message='This migration action is not implemented yet.';
end case;
return '{"ok":true}';
end $$;
create or replace function public.api_owner(p_token text,p_sme bigint default null,p_action text default null,p_body jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a tc.account; s tc.store;
begin
a:=tc.require_account(p_token,'Owner');
if p_action='register_store' then insert into tc.store(owner_id,store_name,business_type,address) values(a.user_id,trim(p_body->>'store_name'),trim(p_body->>'business_type'),trim(p_body->>'address')); return '{"ok":true}'; end if;
select * into s from tc.store where owner_id=a.user_id and (p_sme is null or sme_id=p_sme) order by sme_id limit 1;
if p_sme is not null and not found then raise sqlstate 'PT403' using message='Store does not belong to this account.'; end if;
if p_action is null then return jsonb_build_object('stores',coalesce((select jsonb_agg(to_jsonb(x)-'owner_id' order by x.sme_id) from tc.store x where x.owner_id=a.user_id),'[]'::jsonb),'store',case when s.sme_id is not null then to_jsonb(s)-'owner_id' end,'catalog',tc.catalog_json(),
'listings',coalesce((select jsonb_agg(to_jsonb(l)||to_jsonb(n)||jsonb_build_object('units',coalesce((select jsonb_agg(to_jsonb(u)) from tc.selling_unit u where u.variation_id=l.variation_id),'[]'::jsonb),'prices',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('unit_name',u.unit_name,'stock_units',u.stock_units,'pending_request_id',(select r.price_request_id from tc.price_request r where r.store_price_id=p.store_price_id and r.status='Pending Price Review'),'promotion_price',pub.promotion_price,'promotion_name',pub.promotion_name,'promo_ends_at',pub.promo_ends_at)) from tc.store_price p join tc.selling_unit u using(unit_id) left join tc.public_listing pub using(store_price_id) where p.store_product_id=l.store_product_id),'[]'::jsonb))) from tc.store_product l join tc.item_names n using(store_product_id) where l.sme_id=s.sme_id),'[]'::jsonb),
'price_requests',coalesce((select jsonb_agg(to_jsonb(r)-'references') from tc.request_details r where r.sme_id=s.sme_id),'[]'::jsonb),
'price_history',coalesce((select jsonb_agg(to_jsonb(r)) from tc.history_details r where r.sme_id=s.sme_id),'[]'::jsonb),
'transactions',coalesce((select jsonb_agg(to_jsonb(r)) from tc.transaction_details r where r.sme_id=s.sme_id),'[]'::jsonb),
'product_requests',coalesce((select jsonb_agg(to_jsonb(r)) from tc.product_request_details r where r.sme_id=s.sme_id),'[]'::jsonb),
'promotions',coalesce((select jsonb_agg(to_jsonb(r)) from tc.promotion r),'[]'::jsonb),
'promotion_entries',coalesce((select jsonb_agg(to_jsonb(r)) from tc.promo_details r where r.sme_id=s.sme_id),'[]'::jsonb),
'reports',coalesce((select jsonb_agg(to_jsonb(r)-'customer_id'-'customer_name') from tc.report_details r where r.sme_id=s.sme_id and r.status<>'Open'),'[]'::jsonb));
end if;
if s.sme_id is null or s.status<>'Active' then raise sqlstate 'PT403' using message='Store approval is required.'; end if;
case p_action
when 'set_low_stock' then update tc.store_product set low_stock_level=(p_body->>'level')::numeric where sme_id=s.sme_id and store_product_id=(p_body->>'store_product_id')::bigint; if not found then raise sqlstate 'PT404' using message='Product not found.'; end if;
when 'respond_report' then update tc.customer_report r set owner_response=trim(p_body->>'response'),responded_at=now() from tc.price_names n where n.store_price_id=r.store_price_id and n.sme_id=s.sme_id and r.customer_report_id=(p_body->>'customer_report_id')::bigint and r.status='Under Review'; if not found then raise sqlstate 'PT404' using message='Report not found.'; end if;
else raise sqlstate 'PT501' using message='This migration action is not implemented yet.';
end case;
return '{"ok":true}';
end $$;
revoke all on all tables in schema tc from public,anon,authenticated;
revoke all on all functions in schema tc from public,anon,authenticated;
revoke all on function public.api_customer(text,text,jsonb),public.api_admin(text,text,jsonb),public.api_owner(text,bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.api_customer(text,text,jsonb),public.api_admin(text,text,jsonb),public.api_owner(text,bigint,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
