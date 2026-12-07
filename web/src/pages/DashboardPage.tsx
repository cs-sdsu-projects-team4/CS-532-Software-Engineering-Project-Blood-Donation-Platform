import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import type { Role } from "../types/auth";

interface Shortcut {
  to: string;
  title: string;
  description: string;
  roles: Role[];
}

const shortcuts: Shortcut[] = [
  {
    to: "/requests",
    title: "Blood requests",
    description: "Review open requests and track their status.",
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/requests/new",
    title: "New request",
    description: "Raise a request and match nearby eligible donors.",
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/appointments",
    title: "Appointments",
    description: "See booked slots and record donation outcomes.",
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/admin/clinics",
    title: "Clinics",
    description: "Provision clinics and manage their staff accounts.",
    roles: ["system_admin"],
  },
  {
    to: "/admin/activity",
    title: "Activity log",
    description: "Audit recent actions across the platform.",
    roles: ["system_admin"],
  },
];

export default function DashboardPage() {
  const { user } = useAuth();

  const visible = user
    ? shortcuts.filter((s) => s.roles.includes(user.role))
    : [];
  const firstName = user?.full_name.split(" ")[0] ?? "there";

  return (
    <section>
      <h1 className="text-2xl font-semibold">Welcome back, {firstName}</h1>
      <p className="mt-2 text-gray-600">
        Here's what you can do with your account.
      </p>

      {visible.length > 0 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {visible.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="rounded-lg border border-gray-200 bg-white p-5 transition hover:border-red-300 hover:shadow-sm"
            >
              <h2 className="font-semibold text-red-700">{s.title}</h2>
              <p className="mt-1 text-sm text-gray-600">{s.description}</p>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-6 text-gray-500">
          Your account doesn't have dashboard tools assigned. Donors manage
          donations from the mobile app.
        </p>
      )}
    </section>
  );
}
