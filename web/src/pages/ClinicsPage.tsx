import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { listClinics } from "../lib/admin-api";

export default function ClinicsPage() {
  const load = useCallback(() => listClinics(), []);
  const { data, error, loading, reload } = useAsync(load);

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Clinics</h1>
        <Link
          to="/admin/clinics/new"
          className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
        >
          New clinic
        </Link>
      </div>

      {loading && <p className="mt-6 text-gray-500">Loading…</p>}

      {error && !loading && (
        <div className="mt-6 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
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
        <p className="mt-6 text-gray-500">
          No clinics yet. Create one to get started.
        </p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Address</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((clinic) => (
                <tr key={clinic.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link
                      to={`/admin/clinics/${clinic.id}`}
                      className="font-medium text-red-700 hover:underline"
                    >
                      #{clinic.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-medium">{clinic.name}</td>
                  <td className="px-4 py-3">{clinic.contact_email ?? "—"}</td>
                  <td className="px-4 py-3">{clinic.address ?? "—"}</td>
                  <td className="px-4 py-3">
                    {formatDateTime(clinic.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
