import "reflect-metadata";
import "./config";
import { DataSource } from "typeorm";
import { User } from "./entities/User";
import { Event } from "./entities/Event";
import {
  EventRegistration,
  RegistrationStatus,
} from "./entities/EventRegistration";
import { AlumniProfile } from "./entities/AlumniProfile";
import { JobPost } from "./entities/JobPost";
import { AddEventCapacityCheck1730000000000 } from "./migrations/1730000000000-AddEventCapacityCheck";

export const AppDataSource = new DataSource({
  type: "mysql",
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "event",
  entities: [User, Event, EventRegistration, AlumniProfile, JobPost],
  migrations: [AddEventCapacityCheck1730000000000],
  migrationsTableName: "migrations",
  synchronize: false,
  logging: process.env.NODE_ENV !== "production",
});
