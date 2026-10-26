import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiError, requestPasswordReset } from "@/lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");

    try {
      const result = await requestPasswordReset(email.trim());
      setIsError(false);
      setMessage(result.message);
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
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-chill border-0">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-2xl font-bold">Reset Password</CardTitle>
          <CardDescription>
            Enter your email address and we&apos;ll send you a link to reset your
            password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="forgot-email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="forgot-email"
                type="email"
                placeholder="student@college.edu"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
                className="bg-muted/50 border-transparent focus-visible:border-ring h-11 px-4"
              />
            </div>

            {message && (
              <p
                role="status"
                className={`text-sm text-center font-medium ${
                  isError ? "text-destructive" : "text-emerald-600"
                }`}
              >
                {message}
              </p>
            )}

            <Button
              type="submit"
              className="w-full bg-accent hover:bg-accent/90 text-white h-11"
              isDisabled={isLoading}
            >
              {isLoading ? "Sending..." : "Send Reset Link"}
            </Button>

            <Link
              to="/login"
              className="mt-2 rounded-full py-2 text-center text-sm hover:bg-muted"
            >
              Back to Login
            </Link>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
