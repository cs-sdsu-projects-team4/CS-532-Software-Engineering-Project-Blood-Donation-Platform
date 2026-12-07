import { useCallback } from "react";
import AddMemberForm from "./AddMemberForm";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { listClinicMembers } from "../lib/admin-api";

/** Turn a staff role enum into a human label ("clinic_admin" -> "Clinic admin"). */
function roleLabel(role: string): string {
  const spaced = role.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export default function ClinicMembers({ clinicId }: { clinicId: number }) {
  const load = useCallback(() => listClinicMembers(clinicId), [clinicId]);
  const { data, error, loading, reload } = useAsync(load);

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">Staff</h2>

      {loading && <p className="mt-3 text-sm text-gray-500">Loading…</p>}

      {error && !loading && (
        <div className="mt-3 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}{" "}
          <button
            type="button"
            onClick={reload}
            className="font-medium underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data && data.length === 0 && (
        <p className="mt-3 text-sm text-gray-500">
          No staff accounts yet for this clinic.
        </p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((member) => (
                <tr key={member.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{member.full_name}</td>
                  <td className="px-4 py-3">
                    <a
                      href={`mailto:${member.email}`}
                      className="text-red-700 hover:underline"
                    >
                      {member.email}
                    </a>
                  </td>
                  <td className="px-4 py-3">{roleLabel(member.role)}</td>
                  <td className="px-4 py-3">
                    {formatDateTime(member.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AddMemberForm clinicId={clinicId} onCreated={reload} />
    </section>
  );
}
