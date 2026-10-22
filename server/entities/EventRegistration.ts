import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
  Index,
} from "typeorm";
import { User } from "./User";
import { Event } from "./Event";

export enum RegistrationStatus {
  CONFIRMED = "confirmed",
  WAITLISTED = "waitlisted",
  CANCELLED = "cancelled",
}

@Entity("event_registrations")
@Unique("UQ_event_registrations_user_event", ["user_id", "event_id"])
@Index("IDX_event_registrations_user_id", ["user_id"])
@Index("IDX_event_registrations_event_id", ["event_id"])
export class EventRegistration {
  @PrimaryGeneratedColumn({ unsigned: true })
  reg_id!: number;

  @Column("int", { unsigned: true, nullable: false })
  user_id!: number;

  @ManyToOne(() => User, (user) => user.event_registrations, {
    nullable: false,
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "user_id",
    referencedColumnName: "user_id",
    foreignKeyConstraintName: "FK_event_registrations_user_id",
  })
  user!: User;

  @Column("int", { unsigned: true, nullable: false })
  event_id!: number;

  @ManyToOne(() => Event, (event) => event.registrations, {
    nullable: false,
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "event_id",
    referencedColumnName: "event_id",
    foreignKeyConstraintName: "FK_event_registrations_event_id",
  })
  event!: Event;

  @CreateDateColumn({ type: "datetime" })
  registered_at!: Date;

  @Column("enum", {
    enum: RegistrationStatus,
    default: RegistrationStatus.CONFIRMED,
    nullable: false,
  })
  status!: RegistrationStatus;
}
