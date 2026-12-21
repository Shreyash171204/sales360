import { redirect } from "next/navigation";
import { EntityForm } from "@/components/entity-form";
import { Notice, PageHeader, Pill } from "@/components/ui";
import { deleteAllOtherUsers, deleteUser, inviteUser, revokeInvite } from "@/lib/actions/auth";
import { ConfirmForm } from "@/components/confirm-form";
import { getCurrentUser } from "@/lib/auth";
import { ROLES, type Role } from "@/lib/types";
import { canGrantRole, canManageTenant, roleLabel } from "@/lib/permissions";
import { usersInTenant } from "@/lib/queries";
import { q } from "@/lib/search";

export const instant = false;

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  if (!canManageTenant(user.role)) redirect("/dashboard?notice=You do not have access to that area");
  const sp = await searchParams;
  const people = await usersInTenant(user.tenantId);
  const invite = q(sp.invite);
  const canDeleteAny = people.some((person) => person.id !== user.id && (person.role !== "super_admin" || user.role === "super_admin"));
  return (
    <div className="stack">
      <PageHeader
        eyebrow="Administration"
        title="Users and roles"
        action={
          canDeleteAny ? (
            <ConfirmForm
              action={deleteAllOtherUsers}
              title="Delete all other users?"
              message="This permanently removes every other active, disabled, and invited user in this workspace and reassigns their records to you."
              confirmLabel="Delete all"
            >
              <button className="btn-danger">Delete all other users</button>
            </ConfirmForm>
          ) : undefined
        }
      />
      <Notice text={q(sp.notice)} />
      {invite ? <p className="banner">Invitation link: /invite/{invite}</p> : null}
      <EntityForm
        action={inviteUser}
        submitLabel="Send invitation"
        fields={[
          { name: "name", label: "Name", required: true },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "role", label: "Role", type: "select", required: true, options: ROLES.filter((role) => canGrantRole(user.role, role)).map((role) => ({ value: role, label: roleLabel(role) })) },
          { name: "team", label: "Team" },
        ]}
      />
      <div className="table-wrap">
        <table>
          <thead><tr>{["Name", "Email", "Role", "Status", ""].map((item) => <th key={item}>{item}</th>)}</tr></thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id}>
                <td>{person.name}</td>
                <td>{person.email}</td>
                <td>{roleLabel(person.role as Role)}</td>
                <td><Pill value={person.status} /></td>
                <td>
                  <div style={{ display: "flex", gap: 8 }}>
                    {person.status === "invited" ? (
                      <ConfirmForm action={revokeInvite} title="Revoke this invitation?" message="This person will not be able to use the invite link." confirmLabel="Revoke"><input type="hidden" name="id" value={person.id} /><button className="btn-ghost">Revoke</button></ConfirmForm>
                    ) : null}
                    {person.id !== user.id && (person.role !== "super_admin" || user.role === "super_admin") ? (
                      <ConfirmForm
                        action={deleteUser}
                        title={`Delete ${person.name}?`}
                        message="This permanently removes the user (active, disabled, or invited) and reassigns their records to you."
                        confirmLabel="Delete"
                      >
                        <input type="hidden" name="id" value={person.id} />
                        <button className="btn-danger">Delete</button>
                      </ConfirmForm>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
