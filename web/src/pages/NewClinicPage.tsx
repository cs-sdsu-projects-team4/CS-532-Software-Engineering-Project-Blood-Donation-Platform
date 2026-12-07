import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createClinic } from "../lib/admin-api";
import type { CreateClinicInput } from "../types/clinic";

export default function NewClinicPage() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Please enter a clinic name");
      return;
    }
    if ((latitude === "") !== (longitude === "")) {
      setError("Provide both latitude and longitude, or neither");
      return;
    }
    setError(null);
    setSubmitting(true);

    const input: CreateClinicInput = { name: name.trim() };
    if (contactEmail.trim()) input.contact_email = contactEmail.trim();
    if (contactPhone.trim()) input.contact_phone = contactPhone.trim();
    if (address.trim()) input.address = address.trim();
    if (latitude !== "" && longitude !== "") {
      input.latitude = Number(latitude);
      input.longitude = Number(longitude);
    }

    try {
      const created = await createClinic(input);
      navigate(`/admin/clinics/${created.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create clinic");
      setSubmitting(false);
    }
  }

  const fieldClass =
    "mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500";

  return (
    <section className="max-w-lg">
      <h1 className="text-2xl font-semibold">New clinic</h1>
      <p className="mt-1 text-sm text-gray-500">
        A location and coordinates let the backend default new requests to this
        clinic and match donors nearby.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-gray-700">
          Name
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={fieldClass}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          Contact email{" "}
          <span className="font-normal text-gray-400">(optional)</span>
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className={fieldClass}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          Contact phone{" "}
          <span className="font-normal text-gray-400">(optional)</span>
          <input
            type="tel"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className={fieldClass}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700">
          Address <span className="font-normal text-gray-400">(optional)</span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={fieldClass}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block text-sm font-medium text-gray-700">
            Latitude{" "}
            <span className="font-normal text-gray-400">(optional)</span>
            <input
              type="number"
              step="any"
              min={-90}
              max={90}
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Longitude{" "}
            <span className="font-normal text-gray-400">(optional)</span>
            <input
              type="number"
              step="any"
              min={-180}
              max={180}
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              className={fieldClass}
            />
          </label>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating…" : "Create clinic"}
          </button>
          <Link
            to="/admin/clinics"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
