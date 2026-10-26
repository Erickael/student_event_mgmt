import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { Suspense, lazy } from "react";
import { AuthProvider } from "./lib/auth-provider";
import { useAuth } from "./lib/auth-context";

const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const EventDetails = lazy(() => import("./pages/EventDetails"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const MyRegistrations = lazy(() => import("./pages/MyRegistrations"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <p role="status" className="text-sm font-medium text-muted-foreground">
          Loading your session...
        </p>
      </div>
    );
  }

  return user ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace state={{ from: location }} />
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-background px-4">
              <p role="status" className="text-sm font-medium text-muted-foreground">
                Loading page...
              </p>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/events/:id" element={<EventDetails />} />
              <Route
                path="/my-registrations"
                element={<MyRegistrations />}
              />
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </Router>
  );
}

export default App;
