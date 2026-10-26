import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "../lib/auth-context";

export default function PortalHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? "bg-accent text-white shadow-sm"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        <Link to="/dashboard" className="text-lg font-bold tracking-tight">
          Campus Events
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden max-w-40 truncate text-sm text-muted-foreground md:inline">
            {user?.name}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="portal-menu-toggle"
            aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMenuOpen}
            aria-controls="portal-navigation"
            onPress={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </Button>
          <Button variant="outline" size="sm" className="portal-desktop-logout" onPress={handleLogout}>
            Log out
          </Button>
        </div>
        <nav
          id="portal-navigation"
          aria-label="Main navigation"
          className={`portal-nav w-full gap-1 border-t pt-2 md:w-auto md:border-0 md:pt-0 ${
            isMenuOpen ? "is-open" : ""
          }`}
        >
          {[
            { to: "/dashboard", label: "Events" },
            { to: "/my-registrations", label: "Registrations" },
            { to: "/alumni", label: "Alumni" },
            { to: "/jobs", label: "Jobs" },
            { to: "/news", label: "News" },
            ...(user?.role === "alumni"
              ? [
                  { to: "/profile", label: "My Profile" },
                  { to: "/network", label: "My Network" },
                ]
              : []),
            ...(user?.role === "admin" ? [{ to: "/admin", label: "Admin" }] : []),
          ].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/dashboard"}
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) =>
                `${linkClass({ isActive })} min-h-11 whitespace-nowrap`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <Button variant="outline" className="portal-mobile-logout mt-1" onPress={handleLogout}>
            Log out
          </Button>
        </nav>
      </div>
    </header>
  );
}
