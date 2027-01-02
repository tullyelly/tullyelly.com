import AdminAuthzPanel from "./authz/ClientPanel";
import { listMemberships } from "./authz/actions";
import DataPageShell from "@/components/layout/DataPageShell";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import { genericPreview } from "@/lib/seo/builders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const pageTitle = "mark2 admin tools | tullyelly";
const pageDescription =
  "Manage mark2 memberships; grant or revoke access; refresh authorization caches for tullyelly operations.";

export const metadata = {
  robots: { index: false, follow: false },
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: canonicalUrl("mark2/admin") },
  openGraph: genericPreview().openGraph,
  twitter: genericPreview().twitter,
};

export default async function AdminPage() {
  const memberships = await listMemberships();
  return (
    <DataPageShell contentClassName="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Admin Tools</h1>
        <p className="text-sm text-gray-500">
          Memberships update immediately; grants and revokes refresh auth policy
          caches.
        </p>
      </header>
      <AdminAuthzPanel initialMemberships={memberships} />
    </DataPageShell>
  );
}
