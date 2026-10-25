import { useState, useEffect } from "react";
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
import { Eye, EyeOff } from "lucide-react";

export default function Auth() {
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [role, setRole] = useState<"student" | "alumni">("student");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const lengthValid = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const strengthScore = [lengthValid, hasUpper, hasNumber].filter(
    Boolean,
  ).length;
  const isPasswordValid = strengthScore === 3;
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };
  const isNameValid = /^[a-zA-Z\s]{2,}$/.test(name.trim());

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const isCollegeIdValid = /^[a-zA-Z0-9]{3,15}$/.test(collegeId.trim());

  const isFormValid =
    isNameValid &&
    isEmailValid &&
    isCollegeIdValid &&
    isPasswordValid &&
    passwordsMatch;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    useEffect(() => {
      const urlParams = new URLSearchParams(window.location.search);

      if (urlParams.get("verified") === "true") {
        alert("Email verified successfully! You can now log in.");
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      } else if (urlParams.get("error")) {
        alert("Email verification failed or token expired.");
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      }
    }, []);

    try {
      const response = await fetch("http://localhost:5000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          role,
          college_id: collegeId,
          password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert(data.message);
        setActiveTab("login");
      } else {
        alert(data.message || "Registration failed.");
      }
    } catch (err) {
      console.error("Submit Error:", err);
      alert("Server error. Check if backend is running on port 5000.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div layout className="w-full max-w-md">
        <Card className="w-full shadow-chill border-0 sm:p-2 overflow-hidden">
          <Tabs
            selectedKey={activeTab}
            onSelectionChange={(key) =>
              setActiveTab(key as "login" | "register")
            }
          >
            <CardHeader className="text-center space-y-4 pb-6">
              <div className="relative h-[60px] w-full">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={activeTab}
                    className="absolute inset-0 flex flex-col items-center justify-center space-y-2 w-full"
                    initial={{ opacity: 0, filter: "blur(4px)", y: 8 }}
                    animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                    exit={{ opacity: 0, filter: "blur(4px)", y: -8 }}
                    transition={{ duration: 0.25, ease: "easeInOut" }}
                  >
                    <CardTitle className="text-2xl font-bold tracking-tight">
                      {activeTab === "login"
                        ? "Welcome Back"
                        : "Create Account"}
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
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, filter: "blur(4px)", y: 10 }}
                  animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                  exit={{ opacity: 0, filter: "blur(4px)", y: -10 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="w-full"
                >
                  {activeTab === "login" ? (
                    <form
                      className="flex flex-col gap-5 mt-4"
                      onSubmit={(e) => e.preventDefault()}
                    >
                      <div className="flex flex-col gap-2.5">
                        <label className="text-sm font-medium">Email</label>
                        <Input
                          type="email"
                          placeholder="student@college.edu"
                          className="bg-muted/50 border-transparent focus-visible:border-ring h-11 px-4"
                        />
                      </div>
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <label className="text-sm font-medium">
                            Password
                          </label>
                          <a
                            href="#"
                            className="text-xs text-accent hover:underline"
                          >
                            Forgot password?
                          </a>
                        </div>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            className="bg-muted/50 border-transparent focus-visible:border-ring pr-10 h-11 px-4"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                          >
                            {showPassword ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>
                      <Button
                        type="submit"
                        className="w-full bg-accent hover:bg-accent/90 text-white font-medium h-11 mt-6"
                      >
                        Sign In
                      </Button>
                    </form>
                  ) : (
                    <form
                      className="flex flex-col gap-2 mt-4"
                      onSubmit={handleRegisterSubmit}
                    >
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="name" className="text-sm font-medium">
                          Full Name
                        </label>
                        <Input
                          id="name"
                          name="name"
                          type="text"
                          placeholder="John Doe"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          onBlur={() => handleBlur("name")}
                          required
                          className={`bg-muted/50 border-transparent focus-visible:border-ring h-11 px-4 ${
                            touched.name && !isNameValid
                              ? "border-destructive focus-visible:border-destructive"
                              : ""
                          }`}
                        />
                        {touched.name && !isNameValid && (
                          <p className="text-xs text-destructive mt-0.5">
                            Please enter a valid name (letters only, min 2
                            characters).
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="email" className="text-sm font-medium">
                          Email
                        </label>
                        <Input
                          id="email"
                          name="email"
                          type="email"
                          placeholder="student@college.edu"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          onBlur={() => handleBlur("email")}
                          required
                          className={`bg-muted/50 border-transparent focus-visible:border-ring h-11 px-4 ${
                            touched.email && !isEmailValid
                              ? "border-destructive focus-visible:border-destructive"
                              : ""
                          }`}
                        />
                        {touched.email && !isEmailValid && (
                          <p className="text-xs text-destructive mt-0.5">
                            Please enter a valid email address (e.g.,
                            user@domain.com).
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="role" className="text-sm font-medium">
                            Role
                          </label>
                          <select
                            id="role"
                            name="role"
                            value={role}
                            onChange={(e) =>
                              setRole(e.target.value as "student" | "alumni")
                            }
                            required
                            className="w-full h-11 px-3 rounded-chill bg-muted/50 border-transparent text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                          >
                            <option value="student">Student</option>
                            <option value="alumni">Alumni</option>
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="college_id"
                            className="text-sm font-medium"
                          >
                            College ID
                          </label>
                          <Input
                            id="college_id"
                            name="college_id"
                            type="text"
                            placeholder="MITWPU"
                            value={collegeId}
                            onChange={(e) => setCollegeId(e.target.value)}
                            onBlur={() => handleBlur("college_id")}
                            required
                            className={`bg-muted/50 border-transparent focus-visible:border-ring h-11 px-4 ${
                              touched.college_id && !isCollegeIdValid
                                ? "border-destructive focus-visible:border-destructive"
                                : ""
                            }`}
                          />
                          {touched.college_id && !isCollegeIdValid && (
                            <p className="text-xs text-destructive mt-0.5">
                              3-15 alphanumeric chars.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="password"
                          className="text-sm font-medium"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <Input
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onBlur={() => handleBlur("password")}
                            required
                            className="bg-muted/50 border-transparent focus-visible:border-ring pr-10 h-11 px-4"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                          >
                            {showPassword ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>

                        {password.length > 0 && (
                          <div className="mt-1 space-y-1.5">
                            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  strengthScore === 1
                                    ? "w-1/3 bg-destructive"
                                    : strengthScore === 2
                                      ? "w-2/3 bg-amber-500"
                                      : strengthScore === 3
                                        ? "w-full bg-emerald-500"
                                        : "w-0"
                                }`}
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-1 text-[11px]">
                              <span
                                className={
                                  lengthValid
                                    ? "text-emerald-600 font-medium"
                                    : "text-muted-foreground"
                                }
                              >
                                {lengthValid ? "✓" : "○"} Min 8 chars
                              </span>
                              <span
                                className={
                                  hasUpper
                                    ? "text-emerald-600 font-medium"
                                    : "text-muted-foreground"
                                }
                              >
                                {hasUpper ? "✓" : "○"} 1 Uppercase
                              </span>
                              <span
                                className={
                                  hasNumber
                                    ? "text-emerald-600 font-medium"
                                    : "text-muted-foreground"
                                }
                              >
                                {hasNumber ? "✓" : "○"} 1 Number
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="confirm_password"
                          className="text-sm font-medium"
                        >
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Input
                            id="confirm_password"
                            name="confirm_password"
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            onBlur={() => handleBlur("confirm_password")}
                            required
                            className={`bg-muted/50 border-transparent focus-visible:border-ring pr-10 h-11 px-4 ${
                              confirmPassword.length > 0
                                ? passwordsMatch
                                  ? "border-emerald-500 focus-visible:border-emerald-500"
                                  : "border-destructive focus-visible:border-destructive"
                                : ""
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowConfirmPassword(!showConfirmPassword)
                            }
                            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                          >
                            {showConfirmPassword ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                        {confirmPassword.length > 0 && (
                          <p
                            className={`text-xs font-medium flex items-center gap-1 mt-0.5 ${
                              passwordsMatch
                                ? "text-emerald-600"
                                : "text-destructive"
                            }`}
                          >
                            {passwordsMatch
                              ? "✓ Passwords match"
                              : "✕ Passwords do not match"}
                          </p>
                        )}
                      </div>

                      <Button
                        type="submit"
                        isDisabled={!isFormValid}
                        className="w-full bg-accent hover:bg-accent/90 text-white font-medium h-11 mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Create Account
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
