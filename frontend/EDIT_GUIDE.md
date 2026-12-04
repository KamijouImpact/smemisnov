# Where to change things (React front end)

| I want to change... | Open this file |
|---|---|
| Welcome page text | `src/screens/Welcome.tsx` |
| Sign in / register forms | `src/screens/SignIn.tsx`, `Register.tsx`, `RegisterCustomer.tsx` |
| Public product search and customer report form | `src/screens/PublicGuide.tsx` |
| Owner menu and pages | `src/owner/OwnerShell.tsx`, then one file per page (`Prices.tsx`, `Stock.tsx`, ...) |
| Administrator menu and pages | `src/admin/AdminShell.tsx`, then one file per page |
| Product / variation / unit form (fields per product type) | `src/shared/ProductForm.tsx` and `typeFields` in `src/lib/helpers.ts` (keep it the same as `type_fields` in the `tc.type_fields` function in the database) |
| Reports | `src/shared/ReportsView.tsx` (data comes from `tc.management_report` in the database) |
| Buttons, text boxes, tables, pop-ups | `src/components/ui.tsx` |
| Colors and spacing | `src/index.css` |
| Business types list | `businessTypes` in `src/lib/helpers.ts` |
| What the data looks like | `src/types.ts` (same names as the database fields) |
| Calls to the back end (Supabase) | `src/lib/api.ts` |
