import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Eye, EyeOff } from "lucide-react";
import { ApiError, resetPassword } from "@/lib/api";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const passwordIsValid =
    newPassword.length >= 8 &&
    /[A-Z]/.test(newPassword) &&
    /[0-9]/.test(newPassword);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    if (!token) {
      setIsError(true);
      setMessage("This password reset link is invalid.");
      return;
    }
    if (!passwordIsValid) {
      setIsError(true);
      setMessage(
        "Password must be at least 8 characters and include an uppercase letter and a number.",
      );
      return;
    }

    setIsLoading(true);
    try {
      const result = await resetPassword(token, newPassword);
      navigate("/login", {
        replace: true,
        state: { notice: result.message },
      });
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to connect to the server. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-background to-slate-100 px-4 py-8">
      <Card className="w-full max-w-md rounded-3xl border-0 bg-card shadow-xl shadow-slate-900/5">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-2xl font-bold">
            Create New Password
          </CardTitle>
          <CardDescription>Enter your new password below.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="new-password" className="text-sm font-medium">
                New Password
              </label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-1 top-1 inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Include at least 8 characters, one uppercase letter, and one
                number.
              </p>
            </div>

            {message && (
              <p
                role={isError ? "alert" : "status"}
                className={`text-sm text-center font-medium ${
                  isError ? "text-destructive" : "text-emerald-600"
                }`}
              >
                {message}
              </p>
            )}

            <Button
              type="submit"
              isDisabled={isLoading || !passwordIsValid}
              className="w-full bg-accent hover:bg-accent/90 text-white h-11 mt-2"
            >
              {isLoading ? "Resetting..." : "Reset Password"}
            </Button>
            <Link to="/login" className="text-sm text-center text-accent hover:underline">
              Back to login
            </Link>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
