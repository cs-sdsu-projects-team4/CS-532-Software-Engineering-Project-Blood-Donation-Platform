import type { ComponentType } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Building2,
  Calendar,
  ClipboardList,
  Clock,
  Droplet,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Settings,
  UserCircle,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/useAuth";
import { useDonorLocation } from "../hooks/useDonorLocation";
import type { Role } from "../types/auth";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  labelKey: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
  roles: Role[];
}

const navItems: NavItem[] = [
  {
    to: "/",
    labelKey: "nav.dashboard",
    icon: LayoutDashboard,
    end: true,
    roles: ["clinic_employee", "clinic_admin", "system_admin", "donor"],
  },
  {
    to: "/donor/matches",
    labelKey: "nav.myRequests",
    icon: HeartPulse,
    roles: ["donor"],
  },
  {
    to: "/donor/appointments",
    labelKey: "nav.myAppointments",
    icon: Calendar,
    roles: ["donor"],
  },
  {
    to: "/donor/records",
    labelKey: "nav.records",
    icon: FileText,
    roles: ["donor"],
  },
  {
    to: "/requests",
    labelKey: "nav.requests",
    icon: ClipboardList,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/appointments",
    labelKey: "nav.appointments",
    icon: Calendar,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/slots",
    labelKey: "nav.availability",
    icon: Clock,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/records",
    labelKey: "nav.clinicRecords",
    icon: FileText,
    roles: ["clinic_employee", "clinic_admin"],
  },
  {
    to: "/admin/clinics",
    labelKey: "nav.clinics",
    icon: Building2,
    roles: ["system_admin"],
  },
  {
    to: "/admin/activity",
    labelKey: "nav.activity",
    icon: Activity,
    roles: ["system_admin"],
  },
];

function roleLabel(role: Role, t: (k: string) => string): string {
  return t(`roles.${role}`);
}

export default function RootLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // A donor who hasn't finished stage 2 (screening + blood type) is funnelled to
  // /screening until they complete it. The header (incl. sign out) stays usable.
  const mustOnboard =
    user?.role === "donor" &&
    user.onboarding_complete === false &&
    location.pathname !== "/screening";
  const { t } = useTranslation();

  // Capture the donor's browser location silently (for distance matching). If
  // they've hard-denied it, show a dismissible hint — we can't re-prompt.
  const { denied: locationDenied, dismiss: dismissLocation } = useDonorLocation(
    user?.role === "donor",
  );

  const visibleItems = user
    ? navItems.filter((item) => item.roles.includes(user.role))
    : [];

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
      isActive
        ? "bg-sidebar-accent text-sidebar-accent-foreground"
        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
    );

  return (
    <div className="bg-muted/30 flex min-h-screen">
      <a
        href="#main"
        className="bg-background text-foreground focus:ring-ring sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:px-4 focus:py-2 focus:text-sm focus:shadow-md focus:outline-none focus:ring-2"
      >
        {t("common.skipToContent")}
      </a>
      {/* Sidebar (md and up) */}
      <aside className="bg-sidebar hidden w-64 shrink-0 flex-col border-r md:flex">
        <div className="flex h-14 items-center gap-2 border-b px-5">
          <Droplet className="text-primary size-5 fill-current" />
          <span className="font-semibold">{t("brand")}</span>
        </div>
        <nav aria-label="Primary" className="flex flex-col gap-1 p-3">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navLinkClass}
            >
              <item.icon className="size-4" />
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="bg-background flex h-14 items-center gap-2 border-b px-4 sm:px-6">
          {/* Mobile nav */}
          <div className="md:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("nav.menu")}>
                  <Menu className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {visibleItems.map((item) => (
                  <DropdownMenuItem key={item.to} asChild>
                    <NavLink to={item.to} end={item.end}>
                      <item.icon className="size-4" />
                      {t(item.labelKey)}
                    </NavLink>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Droplet className="text-primary size-5 fill-current" />
            <span className="font-semibold">{t("brand")}</span>
          </div>

          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <LanguageSwitcher />
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    <span className="hidden text-left leading-tight sm:block">
                      <span className="block text-sm font-medium">
                        {user.full_name}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {roleLabel(user.role, t)}
                      </span>
                    </span>
                    <span
                      className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full text-sm font-medium"
                      aria-hidden
                    >
                      {user.full_name.charAt(0).toUpperCase()}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>
                    <div className="leading-tight">
                      <div className="font-medium">{user.full_name}</div>
                      <div className="text-muted-foreground text-xs">
                        {roleLabel(user.role, t)}
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {user.role === "donor" && (
                    <DropdownMenuItem asChild>
                      <NavLink to="/donor/profile">
                        <UserCircle className="size-4" />
                        {t("nav.myProfile")}
                      </NavLink>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem asChild>
                    <NavLink to="/settings">
                      <Settings className="size-4" />
                      {t("nav.settings")}
                    </NavLink>
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                    <LogOut className="size-4" />
                    {t("common.signOut")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {locationDenied && (
            <div
              role="status"
              className="mb-6 flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p className="flex-1">{t("location.denied")}</p>
              <button
                type="button"
                onClick={dismissLocation}
                aria-label={t("common.dismiss")}
                className="text-amber-700/70 hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-100"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
          {mustOnboard ? <Navigate to="/screening" replace /> : <Outlet />}
        </main>
      </div>
    </div>
  );
}
