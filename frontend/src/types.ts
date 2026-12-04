// The names of the screens and pages, and the shape of the data that comes from the Supabase API.
// Field names are the same as in the Data Dictionary (proposal section 3.6), so they match the database.

export type Screen = "welcome" | "register" | "registerCustomer" | "signin" | "public" | "app";
export type OwnerPage = "Dashboard" | "My products" | "Prices" | "Stock" | "Record sale" | "Promotions" | "Customer reports" | "Reports";
export type AdminPage = "Overview" | "Stores & accounts" | "Shared products" | "Product requests" | "Price review" | "Price rules" | "Promotions" | "Customer reports" | "Reports";

export type Role = "Administrator" | "Owner" | "Customer";
export type ProductType = "Packaged Product" | "Clothing" | "Gadget" | "General Retail";
export type Account = { user_id: number; role: Role; full_name: string; login_name: string; status: string };

/* ---------- shared product list (D2) ---------- */
export type Unit = { unit_id: number; variation_id?: number; unit_name: string; stock_units: number; gtin?: string | null; status?: string };
export type Variation = {
  variation_id: number; product_id: number; variation_name: string; size: string | null; color: string | null; flavor: string | null; capacity: string | null;
  net_quantity: number | null; net_unit: string | null; condition: "New" | "Used"; stock_unit: string; other_details: string | null; allow_price_reference: boolean; status: string; units: Unit[];
};
export type CatProduct = { product_id: number; category_id: number; category_name: string; product_type: ProductType; brand_id: number | null; brand_name: string | null; product_name: string; model_or_style: string | null; status: string; variations: Variation[] };
export type Category = { category_id: number; category_name: string; product_type: ProductType; status: string };
export type Catalog = { categories: Category[]; brands: { brand_id: number; brand_name: string; status: string }[]; products: CatProduct[] };

/* ---------- a line that names a product (used in many tables) ---------- */
export type Named = { product_name: string; brand_name: string | null; variation_name: string; unit_name?: string | null };

/* ---------- stores ---------- */
export type StoreInfo = { sme_id: number; store_name: string; business_type: string; address: string; status: "Pending" | "Active" | "Inactive"; registered_at: string };

/* ---------- owner data ---------- */
export type ListingPrice = { store_price_id: number; store_product_id: number; unit_id: number; unit_name: string; stock_units: number; regular_price: number | null; price_updated_at: string | null; status: string; pending_request_id: number | null; promotion_price: number | null; promotion_name: string | null; promo_ends_at: string | null };
export type Listing = {
  store_product_id: number; variation_id: number; product_id: number; product_name: string; model_or_style: string | null; brand_name: string | null; category_name: string; product_type: ProductType;
  variation_name: string; stock_unit: string; allow_price_reference: boolean; variation_status: string; stock_quantity: number; low_stock_level: number; latest_unit_cost: number | null; status: string;
  prices: ListingPrice[]; units: { unit_id: number; variation_id: number; unit_name: string; stock_units: number }[];
};
export type PriceRequest = Named & {
  price_request_id: number; store_price_id: number; sme_id: number; store_name: string; previous_price: number | null; proposed_price: number; current_price: number | null; owner_reason: string | null; submitted_at: string;
  checked_at?: string | null; reference_median?: number | null; reference_count?: number; allowed_price?: number | null; allowance_percent?: number | null; minimum_stores?: number | null; maximum_age_days?: number | null;
  review_reason: "Above Reference" | "Too Few References" | "No Active Rule" | "Unreliable Product Match" | null; status: "Pending Price Review" | "Approved" | "Rejected" | "Withdrawn";
  decision_source: "System" | "Administrator" | null; decided_at: string | null; decision_reason: string | null; submitted_by_name: string; reviewed_by_name: string | null; previous_request_id: number | null;
  references?: { reference_sme_id: number; store_name: string; new_price: number; effective_at: string }[];
};
export type PriceHistory = Named & { price_history_id: number; store_price_id: number; old_price: number | null; new_price: number; effective_at: string; decision_source: string | null; reviewed_by_name: string | null; sme_id: number; store_name: string };
export type Tx = Named & {
  stock_transaction_id: number; store_product_id: number; transaction_type: string; quantity_change: number; unit_id: number | null; entered_quantity: number | null; units_per_package: number | null;
  total_purchase_cost: number | null; total_sale_amount: number | null; unit_purchase_cost: number | null; correction_of_id: number | null; reason: string | null; recorded_at: string; stock_unit: string; recorded_by_name: string; reversed: boolean;
};
export type ProductDetails = { category_id: number; category_name: string; product_type: ProductType; brand_name: string; product_name: string; model_or_style: string; size: string | null; color: string | null; flavor: string | null; capacity: string | null; net_quantity: number | null; net_unit: string | null; condition: string; other_details: string | null; stock_unit: string; unit_name: string; stock_units: number; gtin: string; note: string };
export type ProductRequest = { product_request_id: number; sme_id: number; store_name: string; submitted_by_name: string; submitted_at: string; status: "Pending Product Review" | "Approved" | "Rejected"; reviewed_by_name: string | null; reviewed_at: string | null; decision_reason: string | null; approved_variation_id: number | null; approved_unit_id: number | null; details: ProductDetails };
export type Promotion = { promotion_id: number; promotion_name: string; description: string | null; starts_at: string; ends_at: string; status: "Open" | "Cancelled" };
export type PromoEntry = Named & { promotion_entry_id: number; promotion_id: number; promotion_name: string; starts_at: string; ends_at: string; promotion_status: string; store_price_id: number; sme_id: number; store_name: string; promotion_price: number; current_price: number | null; regular_at_entry: number; status: "Pending" | "Approved" | "Rejected" | "Withdrawn"; decision_reason: string | null; submitted_at: string; submitted_by_name: string; previous_entry_id: number | null };
export type CustomerReport = Named & {
  customer_report_id: number; store_price_id: number; sme_id: number; store_name: string; customer_name?: string; listed_price: number; charged_price: number | null; transaction_at: string | null; description: string; evidence_reference: string | null;
  submitted_at: string; owner_response: string | null; responded_at: string | null; status: "Open" | "Under Review" | "Closed"; outcome: string | null; outcome_details: string | null; closed_at: string | null;
  regular_price_then?: number | null; promotion_then?: { promotion_name: string; promotion_price: number } | null;
};
export type OwnerDB = { stores: StoreInfo[]; store: StoreInfo | null; catalog: Catalog; listings: Listing[]; price_requests: PriceRequest[]; price_history: PriceHistory[]; transactions: Tx[]; product_requests: ProductRequest[]; promotions: Promotion[]; promotion_entries: PromoEntry[]; reports: CustomerReport[] };

/* ---------- administrator data ---------- */
export type AdminStore = StoreInfo & { owner_id: number; owner_name: string; owner_status: string; products: number };
export type AccountRow = { user_id: number; role: Role; full_name: string; login_name: string; status: string; created_at: string };
export type Rule = { rule_id: number; allowance_percent: number; minimum_stores: number; maximum_age_days: number; effective_from: string; status: "Active" | "Inactive"; created_by_name: string };
export type AdminDB = { catalog: Catalog; stores: AdminStore[]; accounts: AccountRow[]; product_requests: ProductRequest[]; rules: Rule[]; price_requests: PriceRequest[]; price_history: PriceHistory[]; promotions: Promotion[]; promotion_entries: PromoEntry[]; reports: CustomerReport[] };

/* ---------- public / customer ---------- */
export type PublicListing = {
  store_price_id: number; sme_id: number; store_name: string; address: string; product_id: number; product_name: string; model_or_style: string | null; brand_name: string | null; category_name: string;
  variation_id: number; variation_name: string; unit_id: number; unit_name: string; stock_units: number; regular_price: number; price: number; price_updated_at: string;
  promotion_price: number | null; promotion_name: string | null; promo_starts_at: string | null; promo_ends_at: string | null; availability: "available" | "low_stock" | "out_of_stock";
};
export type PublicDB = { categories: Category[]; listings: PublicListing[]; reports: CustomerReport[] };

/* ---------- management reports ---------- */
export type Report = { type: string; from: string; to: string; rows: any[]; totals: any; products?: ProductRequest[]; prices?: PriceRequest[]; promotions?: PromoEntry[] };

/* what every Owner page receives */
export type OwnerProps = { db: OwnerDB; store: StoreInfo; reload: () => Promise<void>; notify: (m: string) => void };

/* what every Administrator page receives */
export type AdminProps = { ad: AdminDB; reload: () => Promise<void>; notify: (m: string) => void };
