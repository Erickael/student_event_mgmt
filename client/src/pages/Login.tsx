import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, Eye, EyeOff } from "lucide-react";
import { ApiError, register } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type AuthTab = "login" | "register";
const currentYear = new Date().getFullYear();

interface LoginLocationState {
  notice?: string;
  from?: {
    pathname?: string;
  };
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const locationState = location.state as LoginLocationState | null;
  const [activeTab, setActiveTab] = useState<AuthTab>("login");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(locationState?.notice ?? "");
  const [isError, setIsError] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [degree, setDegree] = useState("");
  const [company, setCompany] = useState("");
  const [designation, setDesignation] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [role, setRole] = useState<"student" | "alumni">("student");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const nameIsValid = /^[a-zA-Z\s]{2,}$/.test(name.trim());
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const collegeIdIsValid = /^[a-zA-Z0-9]{3,15}$/.test(collegeId.trim());
  const graduationYearIsValid =
    Number.isInteger(Number(graduationYear)) &&
    Number(graduationYear) >= 1950 &&
    Number(graduationYear) <= currentYear + 10;
  const degreeIsValid = degree.trim().length >= 2;
  const passwordLengthIsValid = password.length >= 8;
  const passwordHasUppercase = /[A-Z]/.test(password);
  const passwordHasNumber = /[0-9]/.test(password);
  const passwordStrength = [
    passwordLengthIsValid,
    passwordHasUppercase,
    passwordHasNumber,
  ].filter(Boolean).length;
  const passwordIsValid = passwordStrength === 3;
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const registrationIsValid =
    nameIsValid &&
    emailIsValid &&
    collegeIdIsValid &&
    (role !== "alumni" || (graduationYearIsValid && degreeIsValid)) &&
    passwordIsValid &&
    passwordsMatch;

  const markTouched = (field: string) => {
    setTouched((previous) => ({ ...previous, [field]: true }));
  };

  const showFieldError = (field: string, isValid: boolean) =>
    Boolean(touched[field] && !isValid);

  const verificationError = searchParams.has("error");
  const verificationMessage = searchParams.get("verified")
    ? "Email verified successfully. You can now sign in."
    : verificationError
      ? "Email verification failed or the link has expired."
      : "";

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    try {
      await login(email.trim(), password);
      navigate(locationState?.from?.pathname || "/dashboard", {
        replace: true,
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

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!registrationIsValid) {
      setTouched({
        name: true,
        email: true,
        collegeId: true,
        password: true,
        confirmPassword: true,
      });
      return;
    }
    setIsLoading(true);
    setMessage("");
    try {
      const result = await register({
        name: name.trim(),
        email: email.trim(),
        role,
        college_id: collegeId.trim(),
        password,
        ...(role === "alumni"
          ? {
              graduationYear: Number(graduationYear),
              degree: degree.trim(),
              company: company.trim(),
              designation: designation.trim(),
              linkedinUrl: linkedinUrl.trim(),
            }
          : {}),
      });
      setIsError(false);
      setMessage(result.message);
      setActiveTab("login");
      setPassword("");
      setConfirmPassword("");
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
      <motion.div layout className="w-full max-w-xl">
        <Card className="w-full overflow-hidden rounded-3xl border-0 bg-card shadow-xl shadow-slate-900/5 sm:p-2">
          <Tabs
            selectedKey={activeTab}
            onSelectionChange={(key) =>
              setActiveTab(key === "register" ? "register" : "login")
            }
          >
            <CardHeader className="text-center space-y-4 pb-6">
              <div className="mb-1 flex items-center justify-center gap-2 text-sm font-bold tracking-wide text-accent">
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent/10">
                  <CalendarDays aria-hidden="true" size={18} />
                </span>
                CAMPUS EVENTS
              </div>
              <div className="relative h-[60px] w-full">
                <AnimatePresence initial={false} mode="wait">
                  <motion.div
                    key={activeTab}
                    className="absolute inset-0 flex flex-col items-center justify-center space-y-2 w-full"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                    <CardTitle className="text-2xl font-bold tracking-tight">
                      {activeTab === "login" ? "Welcome Back" : "Create Account"}
                    </CardTitle>
                    <CardDescription className="text-muted-foreground">
                      {activeTab === "login"
                        ? "Enter your credentials to access the portal"
                        : "Fill in your details to get started"}
                    </CardDescription>
                  </motion.div>
                </AnimatePresence>
              </div>
              <TabsList className="grid w-full grid-cols-2 bg-muted/60 p-1.5 rounded-chill">
                <TabsTrigger id="login" className="rounded-chill py-2">
                  Sign In
                </TabsTrigger>
                <TabsTrigger id="register" className="rounded-chill py-2">
                  Register
                </TabsTrigger>
              </TabsList>
            </CardHeader>

            <CardContent>
              {(message || verificationMessage) && (
                <p
                  role={
                    isError || (!message && verificationError)
                      ? "alert"
                      : "status"
                  }
                  className={`mb-4 text-sm text-center font-medium ${
                    isError || (!message && verificationError)
                      ? "text-destructive"
                      : "text-emerald-600"
                  }`}
                >
                  {message || verificationMessage}
                </p>
              )}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="w-full"
                >
                  {activeTab === "login" ? (
                    <form
                      className="mt-4 flex flex-col gap-5"
                      onSubmit={handleLogin}
                    >
                      <div className="flex flex-col gap-2.5">
                        <label htmlFor="login-email" className="text-sm font-medium">
                          Email
                        </label>
                        <Input
                          id="login-email"
                          type="email"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          required
                          autoComplete="email"
                          placeholder="student@college.edu"
                        />
                      </div>
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="login-password" className="text-sm font-medium">
                            Password
                          </label>
                          <Link
                            to="/forgot-password"
                            className="text-xs text-accent hover:underline"
                          >
                            Forgot password?
                          </Link>
                        </div>
                        <div className="relative">
                          <Input
                            id="login-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                            autoComplete="current-password"
                            placeholder="••••••••"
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
                      </div>
                      <Button
                        type="submit"
                        isDisabled={isLoading}
                        className="w-full bg-accent hover:bg-accent/90 text-white font-medium h-11"
                      >
                        {isLoading ? "Signing in..." : "Sign In"}
                      </Button>
                    </form>
                  ) : (
                    <form
                      className="mt-4 flex flex-col gap-4"
                      onSubmit={handleRegister}
                    >
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-name" className="text-sm font-medium">
                          Full Name
                        </label>
                        <Input
                          id="register-name"
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          onBlur={() => markTouched("name")}
                          aria-invalid={showFieldError("name", nameIsValid)}
                          required
                          autoComplete="name"
                          placeholder="John Doe"
                          className={
                            showFieldError("name", nameIsValid)
                              ? "border-destructive focus-visible:border-destructive"
                              : ""
                          }
                        />
                        {showFieldError("name", nameIsValid) && (
                          <p className="text-xs text-destructive">
                            Please enter a valid name (letters only, min 2 characters).
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-email" className="text-sm font-medium">
                          Email
                        </label>
                        <Input
                          id="register-email"
                          type="email"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          onBlur={() => markTouched("email")}
                          aria-invalid={showFieldError("email", emailIsValid)}
                          required
                          autoComplete="email"
                          placeholder="student@college.edu"
                          className={
                            showFieldError("email", emailIsValid)
                              ? "border-destructive focus-visible:border-destructive"
                              : ""
                          }
                        />
                        {showFieldError("email", emailIsValid) && (
                          <p className="text-xs text-destructive">
                            Please enter a valid email address (e.g., user@domain.com).
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="register-role" className="text-sm font-medium">
                            Role
                          </label>
                          <select
                            id="register-role"
                            value={role}
                            onChange={(event) =>
                              setRole(event.target.value as "student" | "alumni")
                            }
                            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                          >
                            <option value="student">Student</option>
                            <option value="alumni">Alumni</option>
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="register-college-id" className="text-sm font-medium">
                            College ID
                          </label>
                          <Input
                            id="register-college-id"
                            value={collegeId}
                            onChange={(event) => setCollegeId(event.target.value)}
                            onBlur={() => markTouched("collegeId")}
                            aria-invalid={showFieldError(
                              "collegeId",
                              collegeIdIsValid,
                            )}
                            required
                            placeholder="MITWPU"
                            className={
                              showFieldError("collegeId", collegeIdIsValid)
                                ? "border-destructive focus-visible:border-destructive"
                                : ""
                            }
                          />
                          {showFieldError("collegeId", collegeIdIsValid) && (
                            <p className="text-xs text-destructive">
                              3-15 alphanumeric characters.
                            </p>
                          )}
                        </div>
                      </div>
                      {role === "alumni" && (
                        <div className="space-y-4 rounded-2xl border bg-muted/30 p-4">
                          <div>
                            <h3 className="text-sm font-semibold">Alumni details</h3>
                            <p className="mt-1 text-xs text-muted-foreground">
                              These details help verify and complete your alumni profile.
                            </p>
                          </div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-1.5">
                              <label htmlFor="register-graduation-year" className="text-sm font-medium">
                                Graduation year
                              </label>
                              <Input
                                id="register-graduation-year"
                                type="number"
                                min={1950}
                                max={currentYear + 10}
                                value={graduationYear}
                                onChange={(event) => setGraduationYear(event.target.value)}
                                onBlur={() => markTouched("graduationYear")}
                                required
                                aria-invalid={touched.graduationYear && !graduationYearIsValid}
                                placeholder="2020"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label htmlFor="register-degree" className="text-sm font-medium">
                                Degree / program
                              </label>
                              <Input
                                id="register-degree"
                                value={degree}
                                onChange={(event) => setDegree(event.target.value)}
                                onBlur={() => markTouched("degree")}
                                required
                                aria-invalid={touched.degree && !degreeIsValid}
                                placeholder="B.Tech Computer Science"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label htmlFor="register-company" className="text-sm font-medium">
                                Current company <span className="font-normal text-muted-foreground">(optional)</span>
                              </label>
                              <Input
                                id="register-company"
                                value={company}
                                onChange={(event) => setCompany(event.target.value)}
                                placeholder="Company"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label htmlFor="register-designation" className="text-sm font-medium">
                                Designation <span className="font-normal text-muted-foreground">(optional)</span>
                              </label>
                              <Input
                                id="register-designation"
                                value={designation}
                                onChange={(event) => setDesignation(event.target.value)}
                                placeholder="Software Engineer"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="register-linkedin" className="text-sm font-medium">
                              LinkedIn profile <span className="font-normal text-muted-foreground">(optional)</span>
                            </label>
                            <Input
                              id="register-linkedin"
                              type="url"
                              value={linkedinUrl}
                              onChange={(event) => setLinkedinUrl(event.target.value)}
                              placeholder="https://www.linkedin.com/in/your-profile"
                            />
                          </div>
                        </div>
                      )}
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-password" className="text-sm font-medium">
                          Password
                        </label>
                        <div className="relative">
                          <Input
                            id="register-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            onBlur={() => markTouched("password")}
                            aria-invalid={showFieldError(
                              "password",
                              passwordIsValid,
                            )}
                            required
                            autoComplete="new-password"
                            placeholder="At least 8 characters"
                            className={`pr-10 ${
                              showFieldError("password", passwordIsValid)
                                ? "border-destructive focus-visible:border-destructive"
                                : ""
                            }`}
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
                        {password.length > 0 && (
                          <div className="mt-1 space-y-1.5">
                            <div
                              className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
                              role="meter"
                              aria-label="Password strength"
                              aria-valuemin={0}
                              aria-valuemax={3}
                              aria-valuenow={passwordStrength}
                            >
                              <div
                                className={`h-full transition-all duration-300 ${
                                  passwordStrength === 1
                                    ? "w-1/3 bg-destructive"
                                    : passwordStrength === 2
                                      ? "w-2/3 bg-amber-500"
                                      : passwordStrength === 3
                                        ? "w-full bg-emerald-500"
                                        : "w-0"
                                }`}
                              />
                            </div>
                            <div className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-3">
                              <span
                                className={
                                  passwordLengthIsValid
                                    ? "text-emerald-600 font-medium"
                                    : "text-muted-foreground"
                                }
                              >
                                {passwordLengthIsValid ? "✓" : "○"} Min 8 chars
                              </span>
                              <span
                                className={
                                  passwordHasUppercase
                                    ? "text-emerald-600 font-medium"
                                    : "text-muted-foreground"
                                }
                              >
                                {passwordHasUppercase ? "✓" : "○"} 1 Uppercase
                              </span>
                              <span
                                className={
                                  passwordHasNumber
                                    ? "text-emerald-600 font-medium"
                                    : "text-muted-foreground"
                                }
                              >
                                {passwordHasNumber ? "✓" : "○"} 1 Number
                              </span>
                            </div>
                          </div>
                        )}
                        {showFieldError("password", passwordIsValid) && (
                          <p className="text-xs text-destructive">
                            Meet all password requirements above.
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="confirm-password" className="text-sm font-medium">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Input
                            id="confirm-password"
                            type={showConfirmPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                            onBlur={() => markTouched("confirmPassword")}
                            aria-invalid={showFieldError(
                              "confirmPassword",
                              passwordsMatch,
                            )}
                            required
                            autoComplete="new-password"
                            placeholder="Repeat your password"
                            className={`pr-10 ${
                              showFieldError("confirmPassword", passwordsMatch)
                                ? "border-destructive focus-visible:border-destructive"
                                : ""
                            }`}
                          />
                          <button
                            type="button"
                            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            onClick={() =>
                              setShowConfirmPassword((value) => !value)
                            }
                            className="absolute right-1 top-1 inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {showConfirmPassword ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                        {showFieldError("confirmPassword", passwordsMatch) && (
                          <p className="text-xs text-destructive">
                            Passwords do not match.
                          </p>
                        )}
                      </div>
                      <Button
                        type="submit"
                        isDisabled={isLoading || !registrationIsValid}
                        className="w-full bg-accent hover:bg-accent/90 text-white font-medium h-11 mt-2"
                      >
                        {isLoading ? "Creating account..." : "Create Account"}
                      </Button>
                    </form>
                  )}
                </motion.div>
              </AnimatePresence>
            </CardContent>
          </Tabs>
        </Card>
      </motion.div>
    </div>
  );
}
