import { Link, NavLink, useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { useAuth } from "../lib/auth-context";

export default function PortalHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
      <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-[1fr_auto] items-center gap-x-3 gap-y-3 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:gap-6 sm:px-6 sm:py-4 lg:px-8">
        <Link to="/dashboard" className="text-lg font-bold tracking-tight">
          Campus Events
        </Link>
        <nav
          aria-label="Main navigation"
          className="col-span-2 flex items-center justify-center gap-1 border-t pt-2 sm:col-span-1 sm:border-0 sm:pt-0"
        >
          <NavLink to="/dashboard" end className={linkClass}>
            Events
          </NavLink>
          <NavLink
            to="/my-registrations"
            className={({ isActive }) =>
              `${linkClass({ isActive })} whitespace-nowrap`
            }
          >
            My Registrations
          </NavLink>
        </nav>
        <div className="flex items-center justify-end gap-3">
          <span className="hidden max-w-40 truncate text-sm text-muted-foreground md:inline">
            {user?.name}
          </span>
          <Button variant="outline" size="sm" onPress={handleLogout}>
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
