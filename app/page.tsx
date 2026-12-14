import { Suspense } from "react";
import { AccountMenu } from "@/components/account-menu";
import { SidebarLayout } from "@/components/sidebar-layout";
import { SiteHeader } from "@/components/site-header";
import { getViewer } from "@/lib/viewer";

async function Catalog() {
  const viewer = await getViewer();

  return (
    <SidebarLayout
      canManageBusiness={Boolean(
        viewer &&
          !viewer.suspended &&
          (viewer.role === "owner" || viewer.role === "admin"),
      )}
      canManageAccounts={viewer?.role === "admin"}
      accountMenu={
        <AccountMenu
          account={
            viewer ? { email: viewer.email, role: viewer.roleName } : undefined
          }
        />
      }
    >
      <div className="page-intro"><h1 className="text-3xl font-semibold tracking-tight">Products</h1><p>Browse products from local businesses.</p></div>
      <section className="flex min-h-64 flex-col items-center justify-center rounded-lg border bg-card p-8 text-center">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mb-4 size-10 text-muted-foreground"><path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/></svg>
        <h2 className="text-lg font-semibold">Product catalog</h2><p className="mt-2 max-w-sm text-sm text-muted-foreground">Product listings are not available yet.</p>
      </section>
    </SidebarLayout>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-svh flex-col">
      <Suspense fallback={<SiteHeader />}>
        <Catalog />
      </Suspense>
    </div>
  );
}
