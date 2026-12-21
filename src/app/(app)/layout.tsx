import { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { RANGE_COOKIE } from "@/lib/date-range";
import { navFor } from "@/lib/permissions";
import { unreadCount } from "@/lib/queries";
import { Shell } from "@/components/shell";

export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="boot">Opening your workspace…</div>}>
      <Workspace>{children}</Workspace>
    </Suspense>
  );
}

async function Workspace({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getCurrentUser();
  const unread = await unreadCount(user);
  const range = (await cookies()).get(RANGE_COOKIE)?.value;
  return (
    <Shell user={user} nav={navFor(user.role)} unread={unread} range={range}>
      {children}
    </Shell>
  );
}
