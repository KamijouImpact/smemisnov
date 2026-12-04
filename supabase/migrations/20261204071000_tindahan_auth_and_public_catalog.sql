
create table if not exists tc.login_throttle (login_name text primary key, attempts integer not null default 0, window_start timestamptz not null default now());
alter table tc.login_throttle enable row level security;
revoke all on tc.login_throttle from public, anon, authenticated;
create or replace function tc.require_account(p_token text,p_role text default null) returns tc.account
language plpgsql security invoker set search_path='' as $$
declare a tc.account;
begin
 if p_token is null or length(p_token)<>64 then raise sqlstate 'PT401' using message='Sign in required.'; end if;
 select u.* into a from tc.account u join tc.app_session s on s.user_id=u.user_id where s.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and s.expires_at>now() and u.status='Active';
 if not found then raise sqlstate 'PT401' using message='Session expired. Sign in again.'; end if;
 if p_role is not null and a.role<>p_role then raise sqlstate 'PT403' using message='Permission denied.'; end if;
 return a;
end $$;
create or replace function tc.account_json(a tc.account) returns jsonb language sql immutable set search_path='' as $$
select jsonb_build_object('user_id',a.user_id,'role',a.role,'full_name',a.full_name,'login_name',a.login_name,'status',a.status)
$$;
create or replace function tc.create_account(b jsonb,r text) returns bigint language plpgsql set search_path='' as $$
declare i bigint; login text:=lower(trim(b->>'login_name')); pw text:=b->>'password';
begin
 if r not in ('Administrator','Owner','Customer') or r is null then raise exception 'Invalid role'; end if;
 if login is null or login !~ '^[a-z0-9._]{4,64}$' or pw is null or length(pw)<6 or octet_length(pw)>72 or coalesce(length(trim(b->>'full_name')),0) not between 1 and 200 then raise sqlstate 'PT400' using message='Check name, login and password (6–72 bytes).'; end if;
 insert into tc.account(role,full_name,login_name,password_hash) values(r,trim(b->>'full_name'),login,extensions.crypt(pw,extensions.gen_salt('bf',10))) returning user_id into i;
 return i;
exception when unique_violation then raise sqlstate 'PT409' using message='Login name is already taken.';
end $$;
create or replace function public.api_auth(p_action text,p_token text default null,p_body jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a tc.account; token text; login text:=lower(trim(p_body->>'login_name')); i bigint; attempts integer;
begin
 case p_action
 when 'login_name_available' then return jsonb_build_object('available',coalesce(login ~ '^[a-z0-9._]{4,64}$' and not exists(select 1 from tc.account where lower(login_name)=login),false));
 when 'register_owner' then
   if coalesce(length(trim(p_body->>'store_name')),0) not between 1 and 200 or coalesce(length(trim(p_body->>'business_type')),0)=0 or coalesce(length(trim(p_body->>'address')),0)=0 then raise sqlstate 'PT400' using message='Store name, type and address are required.'; end if;
   i:=tc.create_account(p_body,'Owner');
   insert into tc.store(owner_id,store_name,business_type,address) values(i,trim(p_body->>'store_name'),trim(p_body->>'business_type'),trim(p_body->>'address'));
   return '{"ok":true}';
 when 'register_customer' then i:=tc.create_account(p_body,'Customer'); return '{"ok":true}';
 when 'login' then
   if login is null or login !~ '^[a-z0-9._]{4,64}$' or p_body->>'password' is null or octet_length(p_body->>'password')>72 then raise sqlstate 'PT401' using message='Invalid login or password.'; end if;
   insert into tc.login_throttle(login_name,attempts) values(login,1) on conflict(login_name) do update set attempts=case when tc.login_throttle.window_start<now()-interval '15 minutes' then 1 else tc.login_throttle.attempts+1 end,window_start=case when tc.login_throttle.window_start<now()-interval '15 minutes' then now() else tc.login_throttle.window_start end returning tc.login_throttle.attempts into attempts;
   if attempts>10 then perform set_config('response.status','429',true); return '{"message":"Too many login attempts. Try again later."}'; end if;
   select * into a from tc.account u where lower(u.login_name)=login and u.status='Active';
   if not found then
     perform extensions.crypt(p_body->>'password',extensions.gen_salt('bf',10));
     perform set_config('response.status','401',true); return '{"message":"Invalid login or password."}';
   end if;
   if extensions.crypt(p_body->>'password',a.password_hash) is distinct from a.password_hash then perform set_config('response.status','401',true); return '{"message":"Invalid login or password."}'; end if;
   delete from tc.login_throttle t where t.login_name=login;
   token:=encode(extensions.gen_random_bytes(32),'hex');
   insert into tc.app_session(token_hash,user_id,expires_at) values(encode(extensions.digest(token,'sha256'),'hex'),a.user_id,now()+interval '30 days');
   return jsonb_build_object('ok',true,'token',token);
 when 'me' then a:=tc.require_account(p_token); return tc.account_json(a);
 when 'logout' then
   if p_token is not null then delete from tc.app_session where token_hash=encode(extensions.digest(p_token,'sha256'),'hex'); end if;
   return '{"ok":true}';
 else raise sqlstate 'PT400' using message='Unknown authentication action.';
 end case;
end $$;
create or replace view tc.public_listing with (security_invoker=true) as
select sp.store_price_id,s.sme_id,s.store_name,s.address,p.product_id,p.product_name,p.model_or_style,b.brand_name,c.category_name,v.variation_id,v.variation_name,u.unit_id,u.unit_name,u.stock_units,sp.regular_price,coalesce(pe.promotion_price,sp.regular_price) price,sp.price_updated_at,pe.promotion_price,pe.promotion_name,pe.starts_at promo_starts_at,pe.ends_at promo_ends_at,
case when l.stock_quantity<u.stock_units then 'out_of_stock' when l.stock_quantity<=l.low_stock_level then 'low_stock' else 'available' end availability
from tc.store_price sp join tc.store_product l using(store_product_id) join tc.store s using(sme_id) join tc.variation v on v.variation_id=l.variation_id join tc.product p using(product_id) join tc.category c using(category_id) left join tc.brand b using(brand_id) join tc.selling_unit u on u.unit_id=sp.unit_id
left join lateral (select e.promotion_price,m.promotion_name,m.starts_at,m.ends_at from tc.promotion_entry e join tc.promotion m using(promotion_id) where e.store_price_id=sp.store_price_id and e.status='Approved' and m.status='Open' and now()>=m.starts_at and now()<m.ends_at and e.promotion_price<sp.regular_price order by e.promotion_price,e.promotion_entry_id limit 1) pe on true
where s.status='Active' and l.status='Active' and v.status='Active' and p.status='Active' and c.status='Active' and u.status='Active' and sp.status='Active' and sp.regular_price is not null;
create or replace function public.api_public() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('categories',coalesce((select jsonb_agg(to_jsonb(c) order by c.category_name) from tc.category c where c.status='Active'),'[]'::jsonb),'listings',coalesce((select jsonb_agg(to_jsonb(l) order by l.product_name,l.store_name) from tc.public_listing l),'[]'::jsonb),'reports','[]'::jsonb)
$$;
revoke all on all functions in schema tc from public,anon,authenticated;
revoke all on tc.public_listing from public,anon,authenticated;
revoke all on function public.api_auth(text,text,jsonb),public.api_public() from public,anon,authenticated;
grant execute on function public.api_auth(text,text,jsonb),public.api_public() to anon,authenticated;
notify pgrst,'reload schema';
