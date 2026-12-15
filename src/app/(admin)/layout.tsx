import { AdminShell } from "@/components/shell/AdminShell";
import { requireAdmin } from "@/lib/auth";

/** Every page in this group requires a valid admin session (checked here and in proxy.ts). */
export default async function AdminLayout({ children }: LayoutProps<"/">) {
  const session = await requireAdmin();
  const storefrontUrl = process.env.STOREFRONT_URL?.replace(/\/+$/, "") || null;
  return (
    <AdminShell email={session.email} storefrontUrl={storefrontUrl}>
      {children}
    </AdminShell>
  );
}
