
create or replace function tc.record_stock(a bigint,s bigint,b jsonb) returns void language plpgsql set search_path='' as $$
declare l tc.store_product; t tc.stock_transaction; u tc.selling_unit; k text:=b->>'type'; reason text:=nullif(trim(b->>'reason'),''); qty numeric; delta numeric; cost numeric; uc numeric; lid bigint; uid bigint; mult numeric; orig bigint;
begin
if k='Reversal' then
select x.* into t from tc.stock_transaction x join tc.store_product lp using(store_product_id) where x.stock_transaction_id=(b->>'transaction_id')::bigint and lp.sme_id=s;
if not found or t.transaction_type='Reversal' or t.quantity_change=0 or reason is null then raise sqlstate 'PT400' using message='Choose a reversible entry and provide a reason.'; end if;
lid:=t.store_product_id; orig:=t.stock_transaction_id; delta:=-t.quantity_change;
else lid:=(b->>'store_product_id')::bigint;
end if;
select * into l from tc.store_product where store_product_id=lid and sme_id=s for update;
if not found or l.status<>'Active' then raise sqlstate 'PT404' using message='Active store product not found.'; end if;
case k
when 'Reversal' then
if exists(select 1 from tc.stock_transaction where correction_of_id=orig and transaction_type='Reversal') then raise sqlstate 'PT409' using message='Entry was already reversed.'; end if;
when 'Opening','Restock' then
if k='Opening' and exists(select 1 from tc.stock_transaction x where x.store_product_id=lid and x.transaction_type='Opening') then raise sqlstate 'PT409' using message='Opening stock was already recorded.'; end if;
select * into u from tc.selling_unit where unit_id=(b->>'unit_id')::bigint and variation_id=l.variation_id and status='Active';
qty:=nullif(b->>'quantity','')::numeric; cost:=nullif(b->>'total_cost','')::numeric;
if not found or qty is null or qty<=0 or cost<0 then raise sqlstate 'PT400' using message='Enter valid quantity, unit and cost.'; end if;
uid:=u.unit_id; mult:=u.stock_units; delta:=qty*mult; uc:=round(cost/delta,4);
when 'Loss','Spoilage','Damage' then qty:=nullif(b->>'quantity','')::numeric; if qty is null or qty<=0 or reason is null then raise sqlstate 'PT400' using message='Enter positive quantity and reason.'; end if; delta:=-qty;
when 'Correction' then delta:=nullif(b->>'change','')::numeric; uc:=nullif(b->>'unit_cost','')::numeric; if delta is null or reason is null or (delta=0 and uc is null) or uc<0 or (delta<>0 and uc is not null) then raise sqlstate 'PT400' using message='Provide a valid correction and reason.'; end if;
else raise sqlstate 'PT400' using message='Unknown stock action.';
end case;
if delta is null or l.stock_quantity+delta<0 then raise sqlstate 'PT409' using message='Not enough stock.'; end if;
insert into tc.stock_transaction(store_product_id,transaction_type,quantity_change,unit_id,entered_quantity,units_per_package,total_purchase_cost,unit_purchase_cost,correction_of_id,reason,recorded_by)
values(lid,k,delta,uid,qty,mult,cost,uc,orig,reason,a);
update tc.store_product set stock_quantity=stock_quantity+delta,latest_unit_cost=case when k in ('Opening','Restock') then uc when k='Correction' and delta=0 then uc when k='Reversal' and t.transaction_type in ('Opening','Restock') then (select x.unit_purchase_cost from tc.stock_transaction x where x.store_product_id=lid and (x.transaction_type in ('Opening','Restock') or (x.transaction_type='Correction' and x.quantity_change=0)) and not exists(select 1 from tc.stock_transaction v where v.correction_of_id=x.stock_transaction_id and v.transaction_type='Reversal') order by x.recorded_at desc,x.stock_transaction_id desc limit 1) else latest_unit_cost end where store_product_id=lid;
end $$;
create or replace function tc.record_sales(a bigint,s bigint,b jsonb) returns void language plpgsql set search_path='' as $$
declare x record; l tc.store_product; p tc.public_listing; qty numeric; delta numeric;
begin
if jsonb_typeof(b->'lines') is distinct from 'array' or jsonb_array_length(b->'lines') not between 1 and 200 then raise sqlstate 'PT400' using message='Select sale items.'; end if;
if exists(select 1 from jsonb_array_elements(b->'lines') z where coalesce((z->>'quantity')::numeric,0)<=0 or z->>'store_price_id' is null) then raise sqlstate 'PT400' using message='Sale quantities must be positive.'; end if;
perform 1 from tc.store_product lp where lp.sme_id=s and lp.store_product_id in(select sp.store_product_id from tc.store_price sp where sp.store_price_id in(select (z->>'store_price_id')::bigint from jsonb_array_elements(b->'lines') z)) order by lp.store_product_id for update;
for x in select (z->>'store_price_id')::bigint id,sum((z->>'quantity')::numeric) n from jsonb_array_elements(b->'lines') z group by 1 order by 1 loop
select * into p from tc.public_listing where store_price_id=x.id and sme_id=s;
if not found then raise sqlstate 'PT400' using message='Selling price is not active.'; end if;
select lp.* into l from tc.store_product lp join tc.store_price sp using(store_product_id) where sp.store_price_id=x.id and lp.sme_id=s;
qty:=x.n; delta:=qty*p.stock_units;
if delta>l.stock_quantity then raise sqlstate 'PT409' using message='Not enough stock for this sale.'; end if;
insert into tc.stock_transaction(store_product_id,transaction_type,quantity_change,unit_id,entered_quantity,units_per_package,total_sale_amount,unit_purchase_cost,recorded_by) values(l.store_product_id,'Sale',-delta,p.unit_id,qty,p.stock_units,round(qty*p.price,2),l.latest_unit_cost,a);
update tc.store_product set stock_quantity=stock_quantity-delta where store_product_id=l.store_product_id;
end loop;
end $$;
alter function public.api_owner(text,bigint,text,jsonb) set schema tc;
alter function tc.api_owner(text,bigint,text,jsonb) rename to owner_base;
revoke all on function tc.owner_base(text,bigint,text,jsonb) from public,anon,authenticated;
create function public.api_owner(p_token text,p_sme bigint default null,p_action text default null,p_body jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a tc.account; s tc.store; l tc.store_product; p tc.store_price; r tc.price_request; e tc.promotion_entry; c tc.category; vid bigint; uid bigint; prev bigint; eid bigint; reason text:=nullif(trim(p_body->>'reason'),''); amount numeric(14,2); details jsonb;
begin a:=tc.require_account(p_token,'Owner');
if p_action is null or p_action in ('register_store','set_low_stock','respond_report') then return tc.owner_base(p_token,p_sme,p_action,p_body); end if;
select * into s from tc.store where sme_id=p_sme and owner_id=a.user_id and status='Active';
if not found then raise sqlstate 'PT403' using message='Active store access required.'; end if;
case p_action
when 'add_listing' then
vid:=(p_body->>'variation_id')::bigint;
if not exists(select 1 from tc.variation v join tc.product pr using(product_id) join tc.category c using(category_id) where v.variation_id=vid and v.status='Active' and pr.status='Active' and c.status='Active') or jsonb_typeof(p_body->'unit_ids') is distinct from 'array' or jsonb_array_length(p_body->'unit_ids')=0 then raise sqlstate 'PT400' using message='Select active variation and units.'; end if;
insert into tc.store_product(sme_id,variation_id) values(s.sme_id,vid) on conflict(sme_id,variation_id) do update set status='Active' returning * into l;
for uid in select distinct value::bigint from jsonb_array_elements_text(p_body->'unit_ids') loop
if not exists(select 1 from tc.selling_unit where unit_id=uid and variation_id=vid and status='Active') then raise sqlstate 'PT400' using message='Invalid selling unit.'; end if;
insert into tc.store_price(store_product_id,variation_id,unit_id) values(l.store_product_id,vid,uid) on conflict(store_product_id,unit_id) do update set status='Active';
end loop;
when 'set_listing_status' then
if p_body->>'kind'='product' then update tc.store_product set status=p_body->>'status' where sme_id=s.sme_id and store_product_id=(p_body->>'id')::bigint;
elsif p_body->>'kind'='price' then update tc.store_price sp set status=p_body->>'status' from tc.store_product lp where sp.store_product_id=lp.store_product_id and lp.sme_id=s.sme_id and sp.store_price_id=(p_body->>'id')::bigint;
else raise sqlstate 'PT400' using message='Invalid listing type.'; end if;
if not found then raise sqlstate 'PT404' using message='Listing not found.'; end if;
when 'request_product' then
select * into c from tc.category where category_id=(p_body->>'category_id')::bigint and status='Active';
if not found or coalesce(length(trim(p_body->>'product_name')),0)=0 or coalesce(length(trim(p_body->>'stock_unit')),0)=0 or coalesce(length(trim(p_body->>'unit_name')),0)=0 or coalesce((p_body->>'stock_units')::numeric,0)<=0 then raise sqlstate 'PT400' using message='Complete required product details.'; end if;
details:=p_body||jsonb_build_object('category_name',c.category_name,'product_type',c.product_type,'allow_price_reference',false,'net_quantity',nullif(p_body->>'net_quantity','')::numeric);
insert into tc.product_request(sme_id,submitted_by,details) values(s.sme_id,a.user_id,details);
when 'submit_price_request' then return tc.submit_price(a.user_id,s.sme_id,p_body);
when 'explain_price_request','withdraw_price_request' then
select req.* into r from tc.price_request req join tc.price_names n using(store_price_id) where n.sme_id=s.sme_id and req.price_request_id=(p_body->>'price_request_id')::bigint for update of req;
if not found or r.status<>'Pending Price Review' then raise sqlstate 'PT409' using message='Pending request not found.'; end if;
if p_action='explain_price_request' then update tc.price_request set owner_reason=nullif(trim(p_body->>'owner_reason'),'') where price_request_id=r.price_request_id;
else if reason is null then raise sqlstate 'PT400' using message='Withdrawal reason required.'; end if; update tc.price_request set status='Withdrawn',decided_at=now(),decision_reason=reason where price_request_id=r.price_request_id; end if;
when 'record_stock' then perform tc.record_stock(a.user_id,s.sme_id,p_body);
when 'record_sales' then perform tc.record_sales(a.user_id,s.sme_id,p_body);
when 'submit_promotion_entry' then
eid:=(p_body->>'promotion_id')::bigint; prev:=nullif((p_body->>'previous_entry_id')::bigint,0); amount:=(p_body->>'promotion_price')::numeric;
select sp.* into p from tc.store_price sp join tc.store_product lp using(store_product_id) where sp.store_price_id=(p_body->>'store_price_id')::bigint and lp.sme_id=s.sme_id and sp.status='Active' and lp.status='Active' for update of sp;
if not found or amount is null or p.regular_price is null or amount<=0 or amount>=p.regular_price or not exists(select 1 from tc.promotion where promotion_id=eid and status='Open' and ends_at>now()) then raise sqlstate 'PT400' using message='Promotion price must be below the active regular price in an open event.'; end if;
if prev is not null and not exists(select 1 from tc.promotion_entry where promotion_entry_id=prev and promotion_id=eid and store_price_id=p.store_price_id and status in ('Rejected','Withdrawn')) then raise sqlstate 'PT400' using message='Invalid prior entry.'; end if;
insert into tc.promotion_entry(promotion_id,store_price_id,promotion_price,regular_at_entry,submitted_by,previous_entry_id) values(eid,p.store_price_id,amount,p.regular_price,a.user_id,prev);
when 'withdraw_promotion_entry' then
select pe.* into e from tc.promotion_entry pe join tc.price_names n using(store_price_id) where n.sme_id=s.sme_id and pe.promotion_entry_id=(p_body->>'promotion_entry_id')::bigint for update of pe;
if not found or e.status not in ('Pending','Approved') or reason is null then raise sqlstate 'PT400' using message='Choose a live entry and provide a reason.'; end if;
update tc.promotion_entry set status='Withdrawn',decision_reason=reason where promotion_entry_id=e.promotion_entry_id;
else raise sqlstate 'PT400' using message='Unknown owner action.';
end case;
return '{"ok":true}';
end $$;
revoke all on all functions in schema tc from public,anon,authenticated;
revoke all on function public.api_owner(text,bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.api_owner(text,bigint,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
