begin;
do $test$
declare aid bigint; oid bigint; sid bigint; cid bigint; ids jsonb; lid bigint; pid bigint; rid bigint; txid bigint; atok text:=encode(extensions.gen_random_bytes(32),'hex'); otok text:=encode(extensions.gen_random_bytes(32),'hex'); z jsonb; typ text;
begin
insert into tc.account(role,full_name,login_name,password_hash) values('Administrator','Temporary migration check','tc_test_'||gen_random_uuid()::text,'disabled-test-hash') returning user_id into aid;
insert into tc.account(role,full_name,login_name,password_hash) values('Owner','Temporary migration check','tc_test_'||gen_random_uuid()::text,'disabled-test-hash') returning user_id into oid;
insert into tc.app_session(token_hash,user_id,expires_at) values(encode(extensions.digest(atok,'sha256'),'hex'),aid,now()+interval '1 hour'),(encode(extensions.digest(otok,'sha256'),'hex'),oid,now()+interval '1 hour');
insert into tc.store(owner_id,store_name,business_type,address,status) values(oid,'Test store','Retail','Test address','Active') returning sme_id into sid;
insert into tc.category(category_name,product_type) values('Test '||gen_random_uuid()::text,'General Retail') returning category_id into cid;
ids:=public.api_admin(atok,'create_product',jsonb_build_object('category_id',cid,'product_name','Test product','stock_unit','piece','unit_name','pack','stock_units',2,'allow_price_reference',true));
perform public.api_owner(otok,sid,'add_listing',jsonb_build_object('variation_id',ids->'variation_id','unit_ids',jsonb_build_array(ids->'unit_id')));
select store_product_id into lid from tc.store_product where sme_id=sid;
select store_price_id into pid from tc.store_price where store_product_id=lid;
z:=public.api_owner(otok,sid,'submit_price_request',jsonb_build_object('store_price_id',pid,'proposed_price',40)); rid:=(z->>'price_request_id')::bigint;
if z->>'status' is distinct from 'Pending Price Review' then raise exception 'Expected pending price'; end if;
perform public.api_admin(atok,'review_price_request',jsonb_build_object('price_request_id',rid,'decision','approve'));
perform public.api_owner(otok,sid,'record_stock',jsonb_build_object('store_product_id',lid,'type','Opening','unit_id',ids->'unit_id','quantity',5,'total_cost',100));
perform public.api_owner(otok,sid,'record_sales',jsonb_build_object('lines',jsonb_build_array(jsonb_build_object('store_price_id',pid,'quantity',2))));
if (select stock_quantity from tc.store_product where store_product_id=lid)<>6 then raise exception 'Stock mismatch'; end if;
z:=public.api_report(otok,'sales',current_date-1,current_date+1,sid);
if (z->'totals'->>'sales')::numeric<>80 or (z->'totals'->>'profit')::numeric<>40 then raise exception 'Sales report mismatch: %',z; end if;
begin perform public.api_owner(otok,sid,'record_sales',jsonb_build_object('lines',jsonb_build_array(jsonb_build_object('store_price_id',pid,'quantity',100)))); raise exception 'Oversale guard failed'; exception when sqlstate 'PT409' then null; end;
select stock_transaction_id into txid from tc.stock_transaction where store_product_id=lid and transaction_type='Sale';
perform public.api_owner(otok,sid,'record_stock',jsonb_build_object('type','Reversal','transaction_id',txid,'reason','Test correction'));
if (select stock_quantity from tc.store_product where store_product_id=lid)<>10 then raise exception 'Reversal mismatch'; end if;
foreach typ in array array['sales','purchases','stock','losses','prices','pending'] loop
z:=public.api_report(otok,typ,current_date-1,current_date+1,sid);
if jsonb_typeof(z->'rows') is distinct from 'array' then raise exception 'Report shape failed: %',typ; end if;
end loop;
end $test$;
rollback;