
import { NextRequest, NextResponse } from "next/server";
import { all, run, transaction } from "@/db";
import { nid, notify, nowIso } from "@/lib/records";

type RenewalContract = {
  id: string;
  tenantId: string;
  name: string;
  ownerId: string | null;
  endDate: string;
  renewalLeadDays: number;
};

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 },
    );
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date().toISOString().slice(0, 10);

  const contracts = await all<RenewalContract>(
    `select
       id,
       tenant_id as "tenantId",
       name,
       owner_id as "ownerId",
       end_date as "endDate",
       renewal_lead_days as "renewalLeadDays"
     from contracts
     where status = 'Active'
       and owner_id is not null
       and (end_date::date - renewal_lead_days) = ?::date`,
    today,
  );

  let sent = 0;

  for (const contract of contracts) {
    const reminderDate = new Date(
      `${contract.endDate.slice(0, 10)}T00:00:00.000Z`,
    );

    reminderDate.setUTCDate(
      reminderDate.getUTCDate() - contract.renewalLeadDays,
    );

    const reminderKey = reminderDate.toISOString().slice(0, 10);
    const now = nowIso();

    const inserted = await transaction(async () => {
      const result = await run(
        `insert into renewal_reminders
         (id, tenant_id, contract_id, reminder_date, sent_at)
         values (?, ?, ?, ?, ?)
         on conflict(contract_id, reminder_date) do nothing`,
        nid("rmd"),
        contract.tenantId,
        contract.id,
        reminderKey,
        now,
      );

      if (Number(result.changes) === 0) return false;

      return true;
    });

    if (inserted) {
      await notify({
        tenantId: contract.tenantId,
        userId: contract.ownerId!,
        title: "Contract renewal reminder",
        body: `${contract.name} expires on ${contract.endDate}. Please review its renewal.`,
        href: "/renewals",
      });

      sent++;
    }
  }

  return NextResponse.json({
    success: true,
    checked: contracts.length,
    notificationsSent: sent,
    date: today,
  });
}
