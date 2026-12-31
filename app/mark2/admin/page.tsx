import AdminAuthzPanel from "./authz/ClientPanel";
import { listMemberships } from "./authz/actions";
import DataPageShell from "@/components/layout/DataPageShell";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import {
  SHARED_OPEN_GRAPH_FIELDS,
  SHARED_TWITTER_FIELDS,
} from "@/lib/seo/constants";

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
  openGraph: {
    ...SHARED_OPEN_GRAPH_FIELDS,
    title: pageTitle,
    description: pageDescription,
    url: "/mark2/admin",
    type: "website",
  },
  twitter: {
    ...SHARED_TWITTER_FIELDS,
    title: pageTitle,
    description: pageDescription,
  },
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
