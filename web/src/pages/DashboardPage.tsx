import { Link } from "react-router-dom";
import {
  Activity,
  Building2,
  Calendar,
  ClipboardList,
  HeartPulse,
  PlusCircle,
  UserCircle,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";
import type { Role } from "../types/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Shortcut {
  to: string;
  key: string;
  icon: LucideIcon;
  roles: Role[];
}

const shortcuts: Shortcut[] = [
  {
    to: "/donor/matches",
    key: "myRequests",
    icon: HeartPulse,
    roles: ["donor"],
  },
  {
    to: "/donor/appointments",
    key: "myAppointments",
    icon: Calendar,
    roles: ["donor"],
  },
  {
    to: "/donor/profile",
    key: "myProfile",
    icon: UserCircle,
    roles: ["donor"],
  },
  {
    to: "/requests",
    key: "requests",
    icon: ClipboardList,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/requests/new",
    key: "newRequest",
    icon: PlusCircle,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/appointments",
    key: "appointments",
    icon: Calendar,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/admin/clinics",
    key: "clinics",
    icon: Building2,
    roles: ["system_admin"],
  },
  {
    to: "/admin/activity",
    key: "activity",
    icon: Activity,
    roles: ["system_admin"],
  },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const visible = user
    ? shortcuts.filter((s) => s.roles.includes(user.role))
    : [];
  const firstName = user?.full_name.split(" ")[0] ?? "";

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("dashboard.welcome", { name: firstName })}
      </h1>
      <p className="text-muted-foreground mt-1">{t("dashboard.subtitle")}</p>

      {visible.length > 0 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((s) => (
            <Link key={s.to} to={s.to} className="group">
              <Card className="hover:border-primary/40 h-full gap-3 transition-colors">
                <CardHeader>
                  <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
                    <s.icon className="size-5" />
                  </div>
                  <CardTitle className="mt-2">
                    {t(`dashboard.${s.key}.title`)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground text-sm">
                    {t(`dashboard.${s.key}.desc`)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground mt-6">{t("dashboard.noTools")}</p>
      )}
    </section>
  );
}
