import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { SidebarLayout } from "@/components/sidebar-layout";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getViewer } from "@/lib/viewer";

async function Account() {
  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login");
  const accountName = viewer.roleName;

  return (
    <SidebarLayout
      onAccountPage
      canManageBusiness={Boolean(
        viewer &&
          !viewer.suspended &&
          (viewer.role === "owner" || viewer.role === "admin"),
      )}
      canManageAccounts={viewer.role === "admin"}
      accountMenu={
        <AccountMenu
          account={{ email: viewer.email, role: accountName }}
          onAccountPage
        />
      }
    >
      <div className="page-intro"><h1 className=" text-2xl font-semibold tracking-tight sm:text-3xl">
        {accountName ? `${accountName} account` : "Account"}
      </h1><p>Manage your personal information and account security.</p></div>
      {viewer.suspended ? (
        <Card className="max-w-xl space-y-2 p-5 sm:p-6" role="status">
          <h2 className="text-lg font-semibold">Account suspended</h2>
          <p className="text-sm text-muted-foreground">
            Contact an Administrator to restore access to your account.
          </p>
        </Card>
      ) : (
        <>
          {!accountName && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              Could not load your account type.
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card className="min-w-0 space-y-4 p-5 sm:p-6">
              <h2 className="font-semibold">Account details</h2>
              <dl className="divide-y text-sm">
                <div className="py-3">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all font-medium">{viewer.email}</dd>
                </div>
                {accountName && (
                  <div className="py-3">
                    <dt className="text-muted-foreground">Account type</dt>
                    <dd className="font-medium">{accountName}</dd>
                  </div>
                )}
              </dl>
            </Card>
            <Card className="space-y-4 p-5 sm:p-6">
              <h2 className="font-semibold">Security</h2>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" className="min-h-11">
                  <Link href="/auth/update-password">Change password</Link>
                </Button>
              </div>
            </Card>
          </div>
        </>
      )}
    </SidebarLayout>
  );
}

export default function ProtectedPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <Suspense fallback={<SiteHeader />}>
        <Account />
      </Suspense>
    </div>
  );
}
