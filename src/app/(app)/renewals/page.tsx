
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Notice, PageHeader, Pill } from "@/components/ui";
import { ConfirmForm } from "@/components/confirm-form";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, money } from "@/lib/format";
import { canAccess, canWrite } from "@/lib/permissions";
import { upcomingRenewals } from "@/lib/queries";
import { updateRenewalStatus } from "@/lib/actions/commercial";
import { q } from "@/lib/search";

export const instant = false;

export default async function RenewalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  await connection();

  if (!canAccess(user.role, "renewals")) {
    redirect("/dashboard?notice=You do not have access to that area");
  }

  const notice = q((await searchParams).notice);
  const canUpdate = canWrite(user.role, "renewals");
  const rows = await upcomingRenewals(user);

  return (
    <div className="stack">
      <PageHeader eyebrow="Account growth" title="Renewals" />
      <Notice text={notice} />

      <p className="muted">
        Health on the account is advisory. Each date below links back to the
        contract record&apos;s account.
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Contract</th>
              <th>Account</th>
              <th>End Date &amp; Value</th>
              <th>Reminder</th>
              <th>Renewal Status</th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  No upcoming renewals.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const item = row as {
                  id: string;
                  name: string;
                  accountId: string;
                  accountName: string;
                  endDate: string;
                  value: number;
                  currency: string;
                  renewalLeadDays: number;
                  renewalStatus: string;
                };

                const reminderDate = new Date(
                  `${item.endDate.slice(0, 10)}T00:00:00`
                );

                reminderDate.setDate(
                  reminderDate.getDate() - item.renewalLeadDays
                );

                const due = new Date() >= reminderDate;
                const status = item.renewalStatus || "Not Started";

                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>

                    <td>
                      <Link href={`/accounts/${item.accountId}`}>
                        {item.accountName}
                      </Link>
                    </td>

                    <td>
                      <div>{formatDate(item.endDate, user.timezone)}</div>
                      <div className="muted">
                        {money(item.value, item.currency)}
                      </div>
                    </td>

                    <td className="muted">
                      {due
                        ? `Inside the ${item.renewalLeadDays}-day reminder window`
                        : `Reminder is set for ${item.renewalLeadDays} days before the end`}
                    </td>

                    <td style={{ minWidth: 260 }}>
                      <div style={{ display: "grid", gap: 8 }}>
                        <Pill value={status} />

                        {canUpdate ? (
                          <ConfirmForm
                            action={updateRenewalStatus}
                            title="Update this renewal?"
                            message="This saves the renewal status on the contract."
                            confirmLabel="Update status"
                          >
                            <input
                              type="hidden"
                              name="contractId"
                              value={item.id}
                            />

                            <div
                              style={{
                                display: "flex",
                                gap: 8,
                                alignItems: "center",
                                flexWrap: "wrap",
                              }}
                            >
                              <select
                                name="renewalStatus"
                                defaultValue={status}
                                required
                                aria-label={`Renewal status for ${item.name}`}
                                style={{
                                  padding: "8px 10px",
                                  borderRadius: 10,
                                  border: "1px solid var(--line)",
                                  background: "white",
                                }}
                              >
                                <option value="Not Started">Not Started</option>
                                <option value="In Discussion">In Discussion</option>
                                <option value="Renewed">Renewed</option>
                                <option value="Not Renewing">Not Renewing</option>
                              </select>

                              <button type="submit" className="btn-primary">
                                Update
                              </button>
                            </div>
                          </ConfirmForm>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
