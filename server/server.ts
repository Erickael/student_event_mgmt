import "reflect-metadata";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import multer from "multer";
import helmet from "helmet";
import path from "node:path";
import rateLimit from "express-rate-limit";
import { AppDataSource } from "./data-source";
import authRoutes from "./routes/auth";
import alumniRoutes from "./routes/alumni";
import adminRoutes from "./routes/admin";
import connectionsRoutes from "./routes/connections";
import eventsRoutes, {
  myRegistrationsRouter,
  registrationsRouter,
} from "./routes/events";
import jobsRoutes from "./routes/jobs";
import newsRoutes from "./routes/news";
import { validateInput } from "./middleware/validateInput";

const app = express();
const PORT = Number(process.env.PORT || 5000);
const clientOrigin = process.env.CLIENT_URL;
if (process.env.NODE_ENV === "production" && !clientOrigin) {
  throw new Error("CLIENT_URL must be configured in production.");
}
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many requests. Try again in 15 minutes.",
    code: 429,
  },
});

app.use(
  cors({
    origin: clientOrigin || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(helmet());
app.use(apiLimiter);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    validateInput(req, res, next);
    return;
  }
  next();
});
app.use(
  "/uploads/profiles",
  express.static(path.resolve(process.cwd(), "uploads", "profiles"), {
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);
app.use(
  "/uploads/events",
  express.static(path.resolve(process.cwd(), "uploads", "events"), {
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);

app.use("/api/auth", authRoutes);
app.use("/api/alumni", alumniRoutes);
app.use("/api/connections", connectionsRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/my-registrations", myRegistrationsRouter);
app.use("/api/registrations", registrationsRouter);
app.use("/api/jobs", jobsRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/admin", adminRoutes);

app.get("/health", (req, res) => {
  res.json({ status: "API Health Status : Fine" });
});

app.use((req, res) => {
  res.status(404).json({ message: "Endpoint not found." });
});

app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Unhandled API Error:", error);
    if (error instanceof multer.MulterError) {
      res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Profile pictures must be 2 MB or smaller."
            : "The uploaded file could not be accepted.",
      });
      return;
    }
    res.status(500).json({ message: "An unexpected server error occurred." });
  },
);

AppDataSource.initialize()
  .then(() => {
    console.log("Database connected successfully!");
    app.listen(PORT, () => {
      console.log(`Server up and running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database connection failed:", error);
    process.exit(1);
  });
