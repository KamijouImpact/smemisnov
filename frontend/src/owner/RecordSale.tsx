// Record a sale: tap items to add them to the cart; stock and the sale amount are recorded when you finish.
// A promotion price is used automatically when an approved promotion is running for that item.
import { useState } from "react";
import { ownerAct } from "../lib/api";
import { Button, Chip, PageHead } from "../components/ui";
import { itemName, makeRun, money, searchKey } from "../lib/helpers";
import { OwnerProps } from "../types";

export function RecordSale({ db, store, reload, notify }: OwnerProps) {
  const run = makeRun(reload, notify);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [q, setQ] = useState("");
  const items = db.listings.filter((l) => l.status === "Active").flatMap((l) => l.prices.filter((p) => p.status === "Active" && p.regular_price !== null).map((p) => ({ l, p, price: p.promotion_price ?? (p.regular_price as number) })));
  const shown = items.filter(({ l, p }) => searchKey(`${l.product_name} ${l.brand_name || ""} ${l.variation_name} ${p.unit_name}`).includes(searchKey(q)));
  const lines = items.filter((x) => cart[x.p.store_price_id] > 0);
  const total = lines.reduce((s, x) => s + cart[x.p.store_price_id] * x.price, 0);
  const used = (storeProduct: number) => lines.filter((x) => x.l.store_product_id === storeProduct).reduce((s, x) => s + cart[x.p.store_price_id] * x.p.stock_units, 0);
  const add = (x: (typeof items)[number]) => {
    if (used(x.l.store_product_id) + x.p.stock_units > x.l.stock_quantity) return notify(`Only ${x.l.stock_quantity} ${x.l.stock_unit} of ${itemName(x.l)} in stock.`);
    setCart({ ...cart, [x.p.store_price_id]: (cart[x.p.store_price_id] || 0) + 1 });
  };
  const finish = async () => {
    if (!lines.length) return;
    if (await run(() => ownerAct(store.sme_id, "record_sales", { lines: lines.map((x) => ({ store_price_id: x.p.store_price_id, quantity: cart[x.p.store_price_id] })) }), `Sale recorded · ${money(total)}`)) setCart({});
  };
  return <>
    <PageHead eyebrow="FAST CHECKOUT" title="Record sale" copy="Tap items to add them. Stock goes down and the sale is recorded when you finish." />
    <div className="sale-layout"><section>
      <div className="sale-search"><input placeholder="Search item" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="sale-products">{shown.length ? shown.map((x) => {
        const out = x.l.stock_quantity < x.p.stock_units;
        return <button key={x.p.store_price_id} onClick={() => add(x)} disabled={out} style={out ? { opacity: 0.5 } : undefined}><div>{x.l.product_name.charAt(0)}</div><b>{itemName(x.l)}</b>
          <span>{money(x.price)}{x.p.promotion_price !== null && " · promo"}</span><small>{x.l.variation_name === "Standard" ? "" : x.l.variation_name + " · "}per {x.p.unit_name}{x.p.stock_units > 1 ? ` (${x.p.stock_units})` : ""} · {x.l.stock_quantity} {x.l.stock_unit} left</small></button>; })
        : <p className="empty-note">{items.length ? "No items match your search." : "No items with an approved price yet. Set prices first."}</p>}</div></section>
      <aside className="panel cart"><div><h2>Current sale</h2>{lines.length > 0 && <button className="text-btn" onClick={() => setCart({})}>Clear</button>}</div>
        {!lines.length ? <div className="cart-empty"><b>No items yet</b><span>Tap an item to start a sale.</span></div> : lines.map((x) => <div className="cart-line" key={x.p.store_price_id}>
          <div><b>{itemName(x.l)}</b><small>{x.p.unit_name} · {money(x.price)}</small></div>
          <div><button className="icon-btn" onClick={() => setCart({ ...cart, [x.p.store_price_id]: cart[x.p.store_price_id] - 1 })}>−</button><b>{cart[x.p.store_price_id]}</b><button className="icon-btn" onClick={() => add(x)}>+</button></div>
          <b>{money(cart[x.p.store_price_id] * x.price)}</b></div>)}
        {lines.some((x) => x.p.promotion_price !== null) && <Chip tone="blue">Promotion prices applied</Chip>}
        <div className="cart-total"><span>Total</span><strong>{money(total)}</strong></div>
        <Button full disabled={!lines.length} onClick={finish}>Finish sale</Button></aside></div>
  </>;
}
