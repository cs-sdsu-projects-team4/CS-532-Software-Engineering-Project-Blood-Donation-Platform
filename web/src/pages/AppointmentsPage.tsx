import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import AppointmentStatusBadge from "../components/AppointmentStatusBadge";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import {
  listClinicAppointments,
  updateAppointmentStatus,
} from "../lib/appointments-api";
import type { Appointment, AppointmentOutcome } from "../types/appointment";

const OUTCOME_ACTIONS: {
  status: AppointmentOutcome;
  label: string;
  className: string;
}[] = [
  {
    status: "completed",
    label: "Completed",
    className:
      "bg-green-700 text-white hover:bg-green-800",
  },
  {
    status: "no_show",
    label: "No show",
    className:
      "border border-amber-300 text-amber-800 hover:bg-amber-50",
  },
  {
    status: "cancelled",
    label: "Cancel",
    className: "border border-red-300 text-red-700 hover:bg-red-50",
  },
];

function AppointmentRow({
  appt,
  onChanged,
}: {
  appt: Appointment;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function record(status: AppointmentOutcome) {
    setBusy(true);
    setError(null);
    try {
      await updateAppointmentStatus(appt.id, status);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update");
      setBusy(false);
    }
  }

  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3 font-medium">#{appt.id}</td>
      <td className="px-4 py-3">
        <Link
          to={`/requests/${appt.request_id}`}
          className="font-medium text-red-700 hover:underline"
        >
          #{appt.request_id}
        </Link>
      </td>
      <td className="px-4 py-3">Donor #{appt.donor_user_id}</td>
      <td className="px-4 py-3">{formatDateTime(appt.scheduled_at)}</td>
      <td className="px-4 py-3">
        <AppointmentStatusBadge status={appt.status} />
      </td>
      <td className="px-4 py-3">
        {appt.status === "scheduled" ? (
          <div className="flex flex-wrap gap-2">
            {OUTCOME_ACTIONS.map((action) => (
              <button
                key={action.status}
                type="button"
                disabled={busy}
                onClick={() => record(action.status)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 ${action.className}`}
              >
                {action.label}
              </button>
            ))}
            {error && (
              <span role="alert" className="text-xs text-red-700">
                {error}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-gray-400">—</span>
        )}
      </td>
    </tr>
  );
}

export default function AppointmentsPage() {
  const load = useCallback(() => listClinicAppointments(), []);
  const { data, error, loading, reload } = useAsync(load);

  return (
    <section>
      <h1 className="text-2xl font-semibold">Appointments</h1>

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
        <p className="mt-6 text-gray-500">No appointments booked yet.</p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Request</th>
                <th className="px-4 py-3 font-medium">Donor</th>
                <th className="px-4 py-3 font-medium">Scheduled</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Record outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((appt) => (
                <AppointmentRow key={appt.id} appt={appt} onChanged={reload} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
