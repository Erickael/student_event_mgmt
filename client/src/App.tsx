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
import ApiToastHost from "./components/ApiToastHost";

const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const EventDetails = lazy(() => import("./pages/EventDetails"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const MyRegistrations = lazy(() => import("./pages/MyRegistrations"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AlumniDirectory = lazy(() => import("./pages/AlumniDirectory"));
const AlumniProfile = lazy(() => import("./pages/AlumniProfile"));
const JobsBoard = lazy(() => import("./pages/JobsBoard"));
const NetworkPage = lazy(() => import("./pages/NetworkPage"));
const NewsPage = lazy(() => import("./pages/NewsPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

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

function RoleRoute({ roles }: { roles: string[] }) {
  const { user } = useAuth();
  return user && roles.includes(user.role) ? (
    <Outlet />
  ) : (
    <Navigate to="/dashboard" replace />
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <ApiToastHost />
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
              <Route path="/alumni" element={<AlumniDirectory />} />
              <Route path="/jobs" element={<JobsBoard />} />
              <Route path="/news" element={<NewsPage />} />
              <Route
                path="/my-registrations"
                element={<MyRegistrations />}
              />
              <Route element={<RoleRoute roles={["alumni"]} />}>
                <Route path="/profile" element={<AlumniProfile />} />
                <Route path="/network" element={<NetworkPage />} />
              </Route>
              <Route element={<RoleRoute roles={["admin"]} />}>
                <Route path="/admin" element={<AdminDashboard />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </Router>
  );
}

export default App;
