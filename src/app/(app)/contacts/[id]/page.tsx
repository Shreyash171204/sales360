import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EntityForm } from "@/components/entity-form";
import { Notice, PageHeader, Pill } from "@/components/ui";
import { saveContact } from "@/lib/actions/crm";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, canWrite } from "@/lib/permissions";
import { accountsFor, getContact } from "@/lib/queries";
import { q } from "@/lib/search";

export const instant = false;

export default async function ContactDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!canAccess(user.role, "contacts")) redirect("/dashboard?notice=You do not have access to that area");
  const { id } = await params;
  const contact = await getContact(user, id);
  if (!contact) notFound();
  const sp = await searchParams;
  const canEdit = canWrite(user.role, "contacts");
  const editing = q(sp.edit) === "1" && canEdit;
  return (
    <div className="stack">
      <PageHeader
        eyebrow="Contact"
        title={String(contact.name)}
        action={
          canEdit ? (
            <span className="page-actions">
              {editing ? (
                <Link className="btn-ghost" href={`/contacts/${id}`}>Cancel</Link>
              ) : (
                <Link className="btn-primary" href={`/contacts/${id}?edit=1`}>Edit contact</Link>
              )}
            </span>
          ) : null
        }
      />
      <Notice text={q(sp.notice)} />
      {editing ? (
        <EntityForm
          action={saveContact}
          submitLabel="Save contact"
          hidden={{ id, version: String(contact.version ?? 1) }}
          fields={[
            { name: "name", label: "Name", required: true, defaultValue: String(contact.name ?? "") },
            { name: "accountId", label: "Account", type: "select", required: true, defaultValue: String(contact.accountId ?? ""), options: (await accountsFor(user)).map((account) => ({ value: account.id, label: account.name })) },
            { name: "title", label: "Title", defaultValue: String(contact.title ?? "") },
            { name: "department", label: "Department", defaultValue: String(contact.department ?? "") },
            { name: "email", label: "Email", type: "email", defaultValue: String(contact.email ?? "") },
            { name: "phone", label: "Phone", defaultValue: String(contact.phone ?? "") },
            { name: "country", label: "Country", defaultValue: String(contact.country ?? "") },
            { name: "state", label: "State", defaultValue: String(contact.state ?? "") },
            { name: "city", label: "City", defaultValue: String(contact.city ?? "") },
            { name: "buyingRole", label: "Role in the buy", defaultValue: String(contact.buyingRole ?? "") },
            { name: "consent", label: "Consent", type: "select", defaultValue: String(contact.consent ?? "unknown"), options: [{ value: "unknown", label: "Unknown" }, { value: "opted_in", label: "Yes" }, { value: "opted_out", label: "No" }, { value: "dnc", label: "DNC(Do Not Contact)" }] },
            { name: "isPrimary", label: "Primary contact for this account", type: "checkbox", defaultValue: contact.isPrimary ? "yes" : "" },
          ]}
        />
      ) : (
        <article className="card stack">
          <p>{String(contact.title ?? "")} · <Link href={`/accounts/${contact.accountId}`}>{String(contact.accountName ?? "Account")}</Link></p>
          <p>{String(contact.email ?? "No email")} · {String(contact.phone ?? "No phone")}</p>
          <p>Location: {String(contact.city ?? "—")}, {String(contact.state ?? "—")}, {String(contact.country ?? "—")}</p>
          <p>Buying role: {String(contact.buyingRole ?? "Not set")} · Preferred channel: {String(contact.channel ?? "Email")}</p>
          <p>Consent <Pill value={String(contact.consent)} />. Check this before a campaign or email.</p>
          {contact.isPrimary ? <p>Primary contact for this account.</p> : null}
          {canEdit ? <p><Link className="btn-primary" href={`/contacts/${id}?edit=1`}>Edit contact</Link></p> : null}
        </article>
      )}
    </div>
  );
}
