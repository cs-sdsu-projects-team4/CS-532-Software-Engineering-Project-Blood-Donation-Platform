import { useState, type FormEvent } from "react";
import { createClinicMember } from "../lib/admin-api";
import {
  STAFF_ROLES,
  type CreateMemberInput,
  type StaffRole,
} from "../types/clinic";

/** "clinic_admin" -> "Clinic admin" for the role dropdown. */
function roleLabel(role: StaffRole): string {
  const spaced = role.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export default function AddMemberForm({
  clinicId,
  onCreated,
}: {
  clinicId: number;
  onCreated: () => void;
}) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("clinic_employee");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const input: CreateMemberInput = {
      email: email.trim(),
      password,
      full_name: fullName.trim(),
      role,
    };
    if (phone.trim()) input.phone = phone.trim();

    try {
      await createClinicMember(clinicId, input);
      setEmail("");
      setFullName("");
      setPhone("");
      setPassword("");
      setRole("clinic_employee");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add staff");
    } finally {
      setSubmitting(false);
    }
  }

  const fieldClass =
    "mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500";

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 rounded-lg border border-gray-200 bg-white p-5"
    >
      <h3 className="text-sm font-semibold text-gray-900">Add staff</h3>
      <p className="mt-1 text-xs text-gray-500">
        Creates a login for this clinic. Share the password with the staff
        member so they can sign in.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-gray-700">
          Full name
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={fieldClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Phone <span className="font-normal text-gray-400">(optional)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={fieldClass}
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Role
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            className={fieldClass}
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-gray-700 sm:col-span-2">
          Temporary password
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={fieldClass}
          />
          <span className="mt-1 block text-xs font-normal text-gray-500">
            At least 8 characters.
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-4 rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Adding…" : "Add staff member"}
      </button>
    </form>
  );
}
