import { redirect } from "next/navigation";
import { href, type Lang } from "@/lib/i18n";

// The old account page moved into the dashboard.
export default async function AccountPage({ params }: { params: Promise<{ lang: string }> }) {
  redirect(href((await params).lang as Lang, "/dashboard"));
}
