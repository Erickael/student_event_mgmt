import "reflect-metadata";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { AppDataSource } from "./data-source";
import authRoutes from "./routes/auth";
import eventsRoutes, {
  myRegistrationsRouter,
  registrationsRouter,
} from "./routes/events";

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/my-registrations", myRegistrationsRouter);
app.use("/api/registrations", registrationsRouter);

app.get("/health", (req, res) => {
  res.json({ status: "API Health Status : Fine" });
});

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
