import { createHash, timingSafeEqual } from "crypto";
import { Router, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { body, validationResult } from "express-validator";
import rateLimit from "express-rate-limit";
import { sendEmail } from "../utils/mailer";
import { AppDataSource } from "../data-source";
import { User, UserRole } from "../entities/User";
import { AlumniProfile } from "../entities/AlumniProfile";
import { passwordResetSecret, jwtSecret, refreshSecret } from "../config";

const router = Router();
const userRepository = AppDataSource.getRepository(User);
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many login attempts. Try again in 15 minutes.",
    code: 429,
  },
});
const rejectInvalidFields = (req: Request, res: Response, next: () => void) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      message: "Please check the submitted fields.",
      errors: errors
        .array()
        .map((error) => ({ message: error.msg })),
    });
    return;
  }
  next();
};
const resetRequestMessage =
  "If an account exists, a reset link has been sent.";
const passwordRequirements =
  "Password must be at least 8 characters and include an uppercase letter and a number.";
const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokenMatchesHash(token: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const actualHash = Buffer.from(hashToken(token), "hex");
  const expectedHash = Buffer.from(storedHash, "hex");
  return (
    actualHash.length === expectedHash.length &&
    timingSafeEqual(actualHash, expectedHash)
  );
}

function verifyToken(token: string, secret: string): JwtPayload {
  const decoded = jwt.verify(token, secret);
  if (typeof decoded === "string") {
    throw new Error("Invalid token payload.");
  }
  return decoded;
}

function isValidPassword(password: unknown): password is string {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

function createVerificationEmail(token: string): string {
  const apiUrl = process.env.API_URL || "http://localhost:5000";
  const verificationUrl = `${apiUrl.replace(/\/+$/, "")}/api/auth/verify/${encodeURIComponent(token)}`;
  return `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h2>Verify your email</h2>
      <p>Click the link below to verify your account:</p>
      <a href="${verificationUrl}">Verify email</a>
      <p>This link expires in 24 hours.</p>
    </div>
  `;
}

async function sendVerificationEmail(user: User): Promise<void> {
  const token = jwt.sign(
    { userId: user.user_id, type: "email_verification" },
    jwtSecret,
    { expiresIn: "24h" },
  );
  await sendEmail(
    user.email,
    "Verify Your Email",
    createVerificationEmail(token),
  );
}

function generateTokens(user: User) {
  const accessToken = jwt.sign(
    {
      userId: user.user_id,
      email: user.email,
      role: user.role,
      type: "access",
    },
    jwtSecret,
    { expiresIn: "15m" },
  );

  const refreshToken = jwt.sign(
    { userId: user.user_id, type: "refresh" },
    refreshSecret,
    { expiresIn: "7d" },
  );

  return { accessToken, refreshToken };
}

function publicUser(user: User) {
  return {
    id: user.user_id,
    name: user.name,
    role: user.role,
  };
}

router.post(
  "/register",
  body("email").isEmail().withMessage("Provide a valid email address."),
  body("password")
    .isLength({ min: 8 })
    .matches(/[A-Z]/)
    .matches(/[0-9]/)
    .withMessage(passwordRequirements),
  body("role").isIn([UserRole.STUDENT, UserRole.ALUMNI]),
  rejectInvalidFields,
  async (req: Request, res: Response) => {
  const { name, email, role, college_id: collegeId, password } = req.body ?? {};
  const { graduationYear, degree, company, designation, linkedinUrl } =
    req.body ?? {};
  const normalizedEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  const parsedGraduationYear = Number(graduationYear);
  const currentYear = new Date().getFullYear();

  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 100 ||
    !/^[a-zA-Z\s]+$/.test(name.trim()) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    typeof collegeId !== "string" ||
    !/^[a-zA-Z0-9]{3,15}$/.test(collegeId.trim()) ||
    (role !== UserRole.STUDENT && role !== UserRole.ALUMNI) ||
    !isValidPassword(password) ||
    (role === UserRole.ALUMNI &&
      (!Number.isInteger(parsedGraduationYear) ||
        parsedGraduationYear < 1950 ||
        parsedGraduationYear > currentYear + 10 ||
        typeof degree !== "string" ||
        degree.trim().length < 2 ||
        degree.trim().length > 100 ||
        (company !== undefined && typeof company !== "string") ||
        (designation !== undefined && typeof designation !== "string") ||
        (linkedinUrl &&
          (typeof linkedinUrl !== "string" ||
            !/^https:\/\/(www\.)?linkedin\.com\//i.test(linkedinUrl)))))
  ) {
    return res.status(400).json({
      message: `Provide valid registration details. ${passwordRequirements}`,
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const outcome = await AppDataSource.transaction(async (manager) => {
      const repository = manager.getRepository(User);
      const existingUser = await repository.findOneBy({
        email: normalizedEmail,
      });
      if (existingUser) {
        if (existingUser.is_verified) {
          return "already-verified" as const;
        }
        await sendVerificationEmail(existingUser);
        return "verification-resent" as const;
      }

      const user = repository.create({
        name: name.trim(),
        email: normalizedEmail,
        role,
        college_id: collegeId.trim(),
        password_hash: passwordHash,
        is_verified: false,
        refresh_token: null,
        is_active: true,
      });
      await repository.save(user);
      if (role === UserRole.ALUMNI) {
        await manager.getRepository(AlumniProfile).save(
          manager.getRepository(AlumniProfile).create({
            user_id: user.user_id,
            graduation_year: parsedGraduationYear,
            degree: degree.trim(),
            company: typeof company === "string" ? company.trim().slice(0, 150) || null : null,
            designation:
              typeof designation === "string"
                ? designation.trim().slice(0, 150) || null
                : null,
            linkedin_url:
              typeof linkedinUrl === "string"
                ? linkedinUrl.trim().slice(0, 255) || null
                : null,
            is_approved: false,
          }),
        );
      }
      await sendVerificationEmail(user);
      return "created" as const;
    });

    if (outcome === "already-verified") {
      return res.status(409).json({ message: "An account already exists." });
    }
    if (outcome === "verification-resent") {
      return res.status(200).json({
        message: "A verification email has been sent. Please check your inbox.",
      });
    }

    return res.status(201).json({
      message: "Account created. Please verify your email before logging in.",
    });
  } catch (error) {
    console.error("Registration Error:", error);
    return res.status(500).json({ message: "Unable to create the account." });
  }
  },
);

router.post(
  "/login",
  loginLimiter,
  body("email").isEmail().withMessage("Provide a valid email address."),
  body("password").isString().notEmpty().withMessage("Password is required."),
  rejectInvalidFields,
  async (req: Request, res: Response) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }

    const user = await userRepository.findOneBy({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials." });
    }
    if (!user.is_active) {
      return res.status(403).json({ message: "This account has been suspended." });
    }

    if (!user.is_verified) {
      return res
        .status(403)
        .json({ message: "Please verify your email before logging in." });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    user.refresh_token = hashToken(refreshToken);
    await userRepository.save(user);

    res.cookie("refreshToken", refreshToken, refreshCookieOptions);

    return res.status(200).json({
      message: "Login successful.",
      accessToken,
      user: publicUser(user),
      },
    );
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ message: "Internal server error." });
  }
});

router.post("/refresh", async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken || typeof refreshToken !== "string") {
    return res.status(401).json({ message: "No refresh token provided." });
  }

  let decoded: JwtPayload;
  try {
    decoded = verifyToken(refreshToken, refreshSecret);
  } catch {
    res.clearCookie("refreshToken", refreshCookieOptions);
    return res.status(401).json({ message: "Expired or invalid refresh token." });
  }

  if (decoded.type !== "refresh" || typeof decoded.userId !== "number") {
    res.clearCookie("refreshToken", refreshCookieOptions);
    return res.status(401).json({ message: "Invalid refresh token." });
  }

  try {
    const user = await userRepository.findOneBy({ user_id: decoded.userId });
    if (
      !user ||
      !user.is_active ||
      !tokenMatchesHash(refreshToken, user.refresh_token)
    ) {
      res.clearCookie("refreshToken", refreshCookieOptions);
      return res.status(401).json({ message: "Invalid refresh token." });
    }

    const tokens = generateTokens(user);
    user.refresh_token = hashToken(tokens.refreshToken);
    await userRepository.save(user);
    res.cookie("refreshToken", tokens.refreshToken, refreshCookieOptions);

    return res.status(200).json({
      accessToken: tokens.accessToken,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Refresh Session Error:", error);
    return res.status(500).json({ message: "Unable to refresh the session." });
  }
});

router.post("/logout", async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;

  try {
    if (typeof refreshToken === "string") {
      let decoded: JwtPayload | null = null;
      try {
        decoded = verifyToken(refreshToken, refreshSecret);
      } catch {
        // The cookie is cleared below even when the token has expired.
      }

      if (
        decoded?.type === "refresh" &&
        typeof decoded.userId === "number"
      ) {
        const user = await userRepository.findOneBy({
          user_id: decoded.userId,
        });
        if (user && tokenMatchesHash(refreshToken, user.refresh_token)) {
          user.refresh_token = null;
          await userRepository.save(user);
        }
      }
    }

    res.clearCookie("refreshToken", refreshCookieOptions);
    return res.status(200).json({ message: "Logged out successfully." });
  } catch (error) {
    console.error("Logout Error:", error);
    return res.status(500).json({ message: "Unable to log out." });
  }
});

router.get(
  "/verify/:token",
  async (req: Request<{ token: string }>, res: Response) => {
    const frontendUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const loginUrl = `${frontendUrl.replace(/\/+$/, "")}/login`;

    let decoded: JwtPayload;
    try {
      decoded = verifyToken(req.params.token, jwtSecret);
    } catch {
      return res.redirect(`${loginUrl}?error=invalid_token`);
    }

    if (
      decoded.type !== "email_verification" ||
      typeof decoded.userId !== "number"
    ) {
      return res.redirect(`${loginUrl}?error=invalid_token`);
    }

    try {
      const user = await userRepository.findOneBy({
        user_id: decoded.userId,
      });
      if (!user) {
        return res.redirect(`${loginUrl}?error=user_not_found`);
      }

      if (!user.is_verified) {
        user.is_verified = true;
        await userRepository.save(user);
      }
      return res.redirect(`${loginUrl}?verified=true`);
    } catch (error) {
      console.error("Verification Error:", error);
      return res.redirect(`${loginUrl}?error=verification_failed`);
    }
  },
);

router.post(
  "/forgot-password",
  body("email").isEmail().withMessage("Provide a valid email address."),
  rejectInvalidFields,
  async (req: Request, res: Response) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Provide a valid email address." });
  }

  try {
    const user = await userRepository.findOneBy({ email });
    if (user) {
      const resetToken = jwt.sign(
        {
          userId: user.user_id,
          type: "password_reset",
          passwordVersion: hashToken(user.password_hash),
        },
        passwordResetSecret,
        { expiresIn: "1h" },
      );
      const frontendUrl = process.env.CLIENT_URL || "http://localhost:5173";
      const resetUrl = `${frontendUrl.replace(/\/+$/, "")}/reset-password/${encodeURIComponent(resetToken)}`;
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>Password Reset Request</h2>
          <p>You requested a password reset. Use the link below to set a new password:</p>
          <a href="${resetUrl}" style="display: inline-block; padding: 10px 20px; background-color: #EF4444; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
          <p style="margin-top: 15px; color: #666;">This link expires in 1 hour.</p>
        </div>
      `;

      await sendEmail(email, "Reset Your Password", emailHtml);
    }

    return res.status(200).json({ message: resetRequestMessage });
  } catch (error) {
    console.error("Forgot Password Error:", error);
    return res.status(500).json({ message: "Unable to process the request." });
  }
  },
);

router.post(
  "/reset-password/:token",
  body("newPassword")
    .isLength({ min: 8 })
    .matches(/[A-Z]/)
    .matches(/[0-9]/)
    .withMessage(passwordRequirements),
  rejectInvalidFields,
  async (req: Request<{ token: string }>, res: Response) => {
    const newPassword: unknown = req.body?.newPassword;
    if (!isValidPassword(newPassword)) {
      return res.status(400).json({ message: passwordRequirements });
    }

    let decoded: JwtPayload;
    try {
      decoded = verifyToken(req.params.token, passwordResetSecret);
    } catch {
      return res
        .status(400)
        .json({ message: "Invalid or expired reset token." });
    }

    if (
      decoded.type !== "password_reset" ||
      typeof decoded.userId !== "number"
    ) {
      return res
        .status(400)
        .json({ message: "Invalid or expired reset token." });
    }

    try {
      const user = await userRepository.findOneBy({
        user_id: decoded.userId,
      });
      if (
        !user ||
        typeof decoded.passwordVersion !== "string" ||
        decoded.passwordVersion !== hashToken(user.password_hash)
      ) {
        return res
          .status(400)
          .json({ message: "Invalid or expired reset token." });
      }

      const result = await userRepository.update(
        { user_id: user.user_id, password_hash: user.password_hash },
        {
          password_hash: await bcrypt.hash(newPassword, 10),
          refresh_token: null,
        },
      );
      if (result.affected !== 1) {
        return res
          .status(400)
          .json({ message: "Invalid or expired reset token." });
      }
      res.clearCookie("refreshToken", refreshCookieOptions);

      return res
        .status(200)
        .json({ message: "Password reset successfully. You can now log in." });
    } catch (error) {
      console.error("Reset Password Error:", error);
      return res.status(500).json({ message: "Unable to reset the password." });
    }
  },
);

export default router;
