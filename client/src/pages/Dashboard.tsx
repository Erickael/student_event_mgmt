import { useState } from "react";
import { Button } from "../components/ui/button";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth-context";

const Dashboard = () => {
  const { user, logout } = useAuth();
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogout = async () => {
    setErrorMessage("");
    try {
      await logout();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to contact the server. Your local session has been cleared.",
      );
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="p-8 bg-white rounded-lg shadow-md flex flex-col items-center gap-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Hello, {user?.name || "User"}!
        </h1>
        {errorMessage && (
          <p role="status" className="text-sm text-destructive">
            {errorMessage}
          </p>
        )}
        <Button onPress={handleLogout} variant="destructive">
          Logout
        </Button>
      </div>
    </div>
  );
};

export default Dashboard;
