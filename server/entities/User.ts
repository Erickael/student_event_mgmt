import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
  OneToOne,
} from "typeorm";
import { Event } from "./Event";
import { EventRegistration } from "./EventRegistration";
import { AlumniProfile } from "./AlumniProfile";

export enum UserRole {
  STUDENT = "student",
  ALUMNI = "alumni",
  ADMIN = "admin",
}

@Entity("users")
export class User {
  @PrimaryGeneratedColumn({ unsigned: true })
  user_id!: number;

  @Column("varchar", { length: 100, nullable: false })
  name!: string;

  @Column("varchar", { length: 255, nullable: false, unique: true })
  email!: string;

  @Column("varchar", { length: 255, nullable: false })
  password_hash!: string;

  @Column("enum", {
    enum: UserRole,
    default: UserRole.STUDENT,
    nullable: false,
  })
  role!: UserRole;

  @Column("varchar", { length: 50, nullable: true })
  college_id!: string | null;

  @CreateDateColumn({ type: "datetime" })
  created_at!: Date;

  @Column("boolean", { default: false, nullable: false })
  is_verified!: boolean;

  @Column("boolean", { default: true, nullable: false })
  is_active!: boolean;

  @Column("varchar", { length: 512, nullable: true })
  refresh_token!: string | null;

  @OneToMany(() => Event, (event) => event.organizer)
  organized_events!: Event[];

  @OneToMany(() => EventRegistration, (registration) => registration.user)
  event_registrations!: EventRegistration[];

  @OneToOne(() => AlumniProfile, (profile) => profile.user)
  alumni_profile!: AlumniProfile | null;
}
