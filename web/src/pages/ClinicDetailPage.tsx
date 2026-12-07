import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import ClinicMembers from "../components/ClinicMembers";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { getClinic } from "../lib/admin-api";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-gray-100 py-3 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
        {children}
      </dd>
    </div>
  );
}

export default function ClinicDetailPage() {
  const { id } = useParams();
  const clinicId = Number(id);

  const load = useCallback(() => getClinic(clinicId), [clinicId]);
  const { data: clinic, error, loading, reload } = useAsync(load);

  return (
    <section className="max-w-2xl">
      <Link
        to="/admin/clinics"
        className="text-sm text-gray-600 hover:text-gray-900"
      >
        ← Back to clinics
      </Link>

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

      {!loading && !error && clinic && (
        <>
          <h1 className="mt-4 text-2xl font-semibold">{clinic.name}</h1>

          <dl className="mt-6 rounded-lg border border-gray-200 bg-white px-5 py-2">
            <Field label="Contact email">{clinic.contact_email ?? "—"}</Field>
            <Field label="Contact phone">{clinic.contact_phone ?? "—"}</Field>
            <Field label="Address">{clinic.address ?? "—"}</Field>
            <Field label="Location">
              {clinic.latitude != null && clinic.longitude != null
                ? `${clinic.latitude}, ${clinic.longitude}`
                : "—"}
            </Field>
            <Field label="Created">
              {formatDateTime(clinic.created_at)}
            </Field>
          </dl>

          <ClinicMembers clinicId={clinic.id} />
        </>
      )}
    </section>
  );
}
