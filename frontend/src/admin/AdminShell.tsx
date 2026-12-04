// Administrator menu and which page opens for each menu item.
import { useState } from "react";
import { Shell } from "../components/Shell";
import { ReportsView } from "../shared/ReportsView";
import { Account, AdminDB, AdminPage } from "../types";
import { CustomerReports } from "./CustomerReports";
import { Overview } from "./Overview";
import { PriceReview } from "./PriceReview";
import { PriceRules } from "./PriceRules";
import { ProductRequests } from "./ProductRequests";
import { Promotions } from "./Promotions";
import { SharedProducts } from "./SharedProducts";
import { Stores } from "./Stores";

export function AdminShell({ acc, ad, reload, onSignOut }: { acc: Account; ad: AdminDB; reload: () => Promise<void>; onSignOut: () => void }) {
  const [page, setPage] = useState<AdminPage>("Overview");
  const count = {
    stores: ad.stores.filter((s) => s.status === "Pending").length,
    products: ad.product_requests.filter((r) => r.status === "Pending Product Review").length,
    prices: ad.price_requests.filter((r) => r.status === "Pending Price Review").length,
    promos: ad.promotion_entries.filter((e) => e.status === "Pending").length,
    reports: ad.reports.filter((r) => r.status !== "Closed").length,
  };
  const groups = [
    { group: "OVERVIEW", pages: ["Overview"] },
    { group: "STORES", pages: ["Stores & accounts"], badge: { "Stores & accounts": count.stores } as Record<string, number> },
    { group: "PRODUCTS", pages: ["Shared products", "Product requests"], badge: { "Product requests": count.products } as Record<string, number> },
    { group: "PRICES", pages: ["Price review", "Price rules", "Promotions"], badge: { "Price review": count.prices, Promotions: count.promos } as Record<string, number> },
    { group: "CUSTOMERS", pages: ["Customer reports"], badge: { "Customer reports": count.reports } as Record<string, number> },
    { group: "INSIGHTS", pages: ["Reports"] },
  ];
  return <Shell title="Administrator" sub="Participating stores, shared products and price control" groups={groups} page={page} setPage={(p) => setPage(p as AdminPage)} acc={acc} onSignOut={onSignOut}>
    {(notify) => {
      const c = { ad, reload, notify };
      return page === "Overview" ? <Overview ad={ad} count={count} setPage={setPage} /> :
        page === "Stores & accounts" ? <Stores {...c} me={acc} /> :
        page === "Shared products" ? <SharedProducts {...c} /> :
        page === "Product requests" ? <ProductRequests {...c} /> :
        page === "Price review" ? <PriceReview {...c} /> :
        page === "Price rules" ? <PriceRules {...c} /> :
        page === "Promotions" ? <Promotions {...c} /> :
        page === "Customer reports" ? <CustomerReports {...c} /> :
        <ReportsView stores={ad.stores} />;
    }}
  </Shell>;
}
