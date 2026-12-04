
create or replace function tc.make_product(b jsonb) returns jsonb language plpgsql set search_path='' as $$
declare pid bigint:=nullif(b->>'product_id','')::bigint; cid bigint; bid bigint; vid bigint; uid bigint; cat tc.category; pn text:=trim(b->>'product_name'); bn text:=nullif(trim(b->>'brand_name'),''); vn text; 
begin
 if pid is not null and pid>0 then select p.category_id into cid from tc.product p where product_id=pid and status='Active'; if not found then raise sqlstate 'PT400' using message='Choose an active product.'; end if;
 else cid:=(b->>'category_id')::bigint; if coalesce(length(pn),0)=0 then raise sqlstate 'PT400' using message='Product name required.'; end if;
 if bn is not null then perform pg_advisory_xact_lock(hashtext(lower(bn))); select brand_id into bid from tc.brand where lower(brand_name)=lower(bn) and status='Active'; if not found then insert into tc.brand(brand_name) values(bn) returning brand_id into bid; end if; end if;
 insert into tc.product(category_id,brand_id,product_name,model_or_style) values(cid,bid,pn,nullif(trim(b->>'model_or_style'),'')) returning product_id into pid;
 end if;
 select * into cat from tc.category where category_id=cid and status='Active'; if not found then raise sqlstate 'PT400' using message='Choose an active category.'; end if;
 if coalesce(length(trim(b->>'stock_unit')),0)=0 or coalesce(length(trim(b->>'unit_name')),0)=0 or coalesce((b->>'stock_units')::numeric,0)<=0 then raise sqlstate 'PT400' using message='Enter valid stock and selling units.'; end if;
 vn:=coalesce(nullif(concat_ws(' · ',nullif(trim(b->>'flavor'),''),nullif(trim(b->>'size'),''),nullif(trim(b->>'color'),''),nullif(trim(b->>'capacity'),''),case when nullif(b->>'net_quantity','') is not null then concat(b->>'net_quantity',' ',b->>'net_unit') end,case when b->>'condition'='Used' then 'Used' end,nullif(trim(b->>'other_details'),'')),''),'Standard');
 insert into tc.variation(product_id,variation_name,size,color,flavor,capacity,net_quantity,net_unit,condition,stock_unit,other_details,allow_price_reference) values(pid,vn,nullif(b->>'size',''),nullif(b->>'color',''),nullif(b->>'flavor',''),nullif(b->>'capacity',''),nullif(b->>'net_quantity','')::numeric,nullif(b->>'net_unit',''),coalesce(nullif(b->>'condition',''),'New'),trim(b->>'stock_unit'),nullif(b->>'other_details',''),coalesce((b->>'allow_price_reference')::boolean,false)) returning variation_id into vid;
 insert into tc.selling_unit(variation_id,unit_name,stock_units,gtin) values(vid,trim(b->>'unit_name'),(b->>'stock_units')::numeric,nullif(trim(b->>'gtin'),'')) returning unit_id into uid;
 return jsonb_build_object('product_id',pid,'variation_id',vid,'unit_id',uid);
end $$;
create or replace function tc.finish_price(rid bigint, actor bigint, source text, decision text, why text) returns void language plpgsql set search_path='' as $$
declare r tc.price_request; p tc.store_price;
begin
select * into r from tc.price_request where price_request_id=rid for update;
if not found or r.status<>'Pending Price Review' then raise sqlstate 'PT409' using message='Request is no longer pending.'; end if;
if decision not in ('approve','reject') or decision is null then raise sqlstate 'PT400' using message='Invalid decision.'; end if;
if decision='reject' and coalesce(length(trim(why)),0)=0 then raise sqlstate 'PT400' using message='A rejection reason is required.'; end if;
if decision='approve' then
select * into p from tc.store_price where store_price_id=r.store_price_id for update;
if p.status<>'Active' or not exists(select 1 from tc.store_product l join tc.store s using(sme_id) join tc.variation v using(variation_id) join tc.product pr using(product_id) join tc.selling_unit u on u.unit_id=p.unit_id where l.store_product_id=p.store_product_id and l.status='Active' and s.status='Active' and v.status='Active' and pr.status='Active' and u.status='Active') then raise sqlstate 'PT409' using message='Listing is no longer active.'; end if;
update tc.store_price set regular_price=r.proposed_price,price_updated_at=now() where store_price_id=p.store_price_id;
insert into tc.price_history(store_price_id,price_request_id,old_price,new_price,decision_source,reviewed_by) values(p.store_price_id,rid,p.regular_price,r.proposed_price,source,actor);
end if;
update tc.price_request set status=case decision when 'approve' then 'Approved' else 'Rejected' end,decision_source=source,reviewed_by=actor,decided_at=now(),decision_reason=nullif(trim(why),'') where price_request_id=rid;
end $$;
create or replace function tc.submit_price(a bigint,s bigint,b jsonb) returns jsonb language plpgsql set search_path='' as $$
declare p tc.store_price; l tc.store_product; r tc.price_rule; rid bigint; prev bigint:=nullif((b->>'previous_request_id')::bigint,0); proposed numeric(14,2):=(b->>'proposed_price')::numeric; med numeric; n integer:=0; allowed numeric; why text; refs jsonb:='[]'; reliable boolean;
begin
select sp.* into p from tc.store_price sp join tc.store_product lp using(store_product_id) where sp.store_price_id=(b->>'store_price_id')::bigint and lp.sme_id=s and sp.status='Active' and lp.status='Active' for update of sp;
if not found or proposed is null or proposed<=0 then raise sqlstate 'PT400' using message='Choose a listing and positive price.'; end if;
select * into l from tc.store_product where store_product_id=p.store_product_id;
select v.allow_price_reference into reliable from tc.variation v join tc.product pr using(product_id) join tc.selling_unit u on u.unit_id=p.unit_id where v.variation_id=p.variation_id and v.status='Active' and pr.status='Active' and u.status='Active';
if not found then raise sqlstate 'PT400' using message='Shared product is not active.'; end if;
if prev is not null and not exists(select 1 from tc.price_request where price_request_id=prev and store_price_id=p.store_price_id and status in ('Rejected','Withdrawn')) then raise sqlstate 'PT400' using message='Invalid previous request.'; end if;
select * into r from tc.price_rule where status='Active';
if not reliable then why:='Unreliable Product Match'; elsif r.rule_id is null then why:='No Active Rule'; else
select count(*),percentile_cont(0.5) within group(order by x.regular_price),coalesce(jsonb_agg(jsonb_build_object('sme_id',x.sme_id,'price',x.regular_price,'effective_at',x.price_updated_at)),'[]') into n,med,refs from (
select distinct on (lp.sme_id) lp.sme_id,sp.regular_price,sp.price_updated_at from tc.store_price sp join tc.store_product lp using(store_product_id) join tc.store st using(sme_id)
where lp.sme_id<>s and lp.variation_id=p.variation_id and sp.unit_id=p.unit_id and sp.regular_price is not null and sp.price_updated_at>=now()-make_interval(days=>r.maximum_age_days) and sp.status='Active' and lp.status='Active' and st.status='Active' order by lp.sme_id,sp.price_updated_at desc
) x;
allowed:=floor(med*(1+r.allowance_percent/100)*100)/100;
if n<r.minimum_stores then why:='Too Few References'; elsif proposed>allowed then why:='Above Reference'; end if;
end if;
insert into tc.price_request(store_price_id,previous_price,proposed_price,owner_reason,checked_at,reference_median,reference_count,allowed_price,allowance_percent,minimum_stores,maximum_age_days,review_reason,submitted_by,previous_request_id) values(p.store_price_id,p.regular_price,proposed,nullif(trim(b->>'owner_reason'),''),now(),med,n,allowed,r.allowance_percent,r.minimum_stores,r.maximum_age_days,why,a,prev) returning price_request_id into rid;
insert into tc.price_reference(price_request_id,reference_sme_id,new_price,effective_at) select rid,(x->>'sme_id')::bigint,(x->>'price')::numeric,(x->>'effective_at')::timestamptz from jsonb_array_elements(refs) x;
if why is null then perform tc.finish_price(rid,null,'System','approve','Within reference limit'); end if;
return jsonb_build_object('ok',true,'price_request_id',rid,'status',case when why is null then 'Approved' else 'Pending Price Review' end,'message',coalesce(why,'Price approved automatically.'));
exception when unique_violation then raise sqlstate 'PT409' using message='This selling unit already has a pending request.';
end $$;
alter function public.api_admin(text,text,jsonb) set schema tc;
alter function tc.api_admin(text,text,jsonb) rename to admin_base;
revoke all on function tc.admin_base(text,text,jsonb) from public,anon,authenticated;
create function public.api_admin(p_token text,p_action text default null,p_body jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a tc.account; r tc.product_request; e tc.promotion_entry; ids jsonb; decision text:=p_body->>'decision'; why text:=nullif(trim(p_body->>'reason'),''); vid bigint; uid bigint;
begin a:=tc.require_account(p_token,'Administrator');
case p_action
when 'create_product' then return jsonb_build_object('ok',true)||tc.make_product(p_body);
when 'review_product_request' then
select * into r from tc.product_request where product_request_id=(p_body->>'product_request_id')::bigint for update;
if not found or r.status<>'Pending Product Review' then raise sqlstate 'PT409' using message='Request is no longer pending.'; end if;
if decision='reject' then if why is null then raise sqlstate 'PT400' using message='Reason required.'; end if;
elsif decision='new' then ids:=tc.make_product(p_body); vid:=(ids->>'variation_id')::bigint; uid:=(ids->>'unit_id')::bigint;
elsif decision='match' then vid:=(p_body->>'variation_id')::bigint; uid:=(p_body->>'unit_id')::bigint;
if not exists(select 1 from tc.selling_unit u join tc.variation v using(variation_id) join tc.product p using(product_id) where u.unit_id=uid and v.variation_id=vid and u.status='Active' and v.status='Active' and p.status='Active') then raise sqlstate 'PT400' using message='Select a matching active variation and unit.'; end if;
else raise sqlstate 'PT400' using message='Invalid decision.'; end if;
update tc.product_request set status=case when decision='reject' then 'Rejected' else 'Approved' end,reviewed_by=a.user_id,reviewed_at=now(),decision_reason=why,approved_variation_id=vid,approved_unit_id=uid where product_request_id=r.product_request_id;
when 'review_price_request' then perform tc.finish_price((p_body->>'price_request_id')::bigint,a.user_id,'Administrator',decision,why);
when 'review_promotion_entry' then
select * into e from tc.promotion_entry where promotion_entry_id=(p_body->>'promotion_entry_id')::bigint for update;
if not found or e.status<>'Pending' then raise sqlstate 'PT409' using message='Entry no longer pending.'; end if;
if decision='approve' then
if not exists(select 1 from tc.promotion m join tc.store_price p on p.store_price_id=e.store_price_id join tc.store_product l using(store_product_id) join tc.store s using(sme_id) where m.promotion_id=e.promotion_id and m.status='Open' and m.ends_at>now() and p.regular_price>e.promotion_price and p.status='Active' and l.status='Active' and s.status='Active') then raise sqlstate 'PT400' using message='Promotion no longer qualifies.'; end if;
elsif decision='reject' then if why is null then raise sqlstate 'PT400' using message='Reason required.'; end if;
else raise sqlstate 'PT400' using message='Invalid decision.'; end if;
update tc.promotion_entry set status=case decision when 'approve' then 'Approved' else 'Rejected' end,decision_reason=why where promotion_entry_id=e.promotion_entry_id;
else return tc.admin_base(p_token,p_action,p_body);
end case;
return '{"ok":true}';
end $$;
revoke all on all functions in schema tc from public,anon,authenticated;
revoke all on function public.api_admin(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.api_admin(text,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
