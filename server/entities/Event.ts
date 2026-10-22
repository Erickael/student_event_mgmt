import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Check,
  Index,
} from "typeorm";
import { User } from "./User";
import { EventRegistration } from "./EventRegistration";

@Entity("events")
@Check("CHK_events_capacity_nonnegative", "capacity >= 0")
@Index("IDX_events_organizer_id", ["organizer_id"])
export class Event {
  @PrimaryGeneratedColumn({ unsigned: true })
  event_id!: number;

  @Column("varchar", { length: 200, nullable: false })
  title!: string;

  @Column("text", { nullable: false })
  description!: string;

  @Column("datetime", { nullable: false })
  date!: Date;

  @Column("varchar", { length: 200, nullable: false })
  venue!: string;

  @Column("int", { unsigned: true, nullable: false })
  capacity!: number;

  @Column("int", { unsigned: true, nullable: false })
  organizer_id!: number;

  @ManyToOne(() => User, (user) => user.organized_events, {
    nullable: false,
    onDelete: "RESTRICT",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "organizer_id",
    referencedColumnName: "user_id",
    foreignKeyConstraintName: "FK_events_organizer_id",
  })
  organizer!: User;

  @Column("varchar", { length: 100, nullable: false })
  category!: string;

  @Column("datetime", { nullable: false })
  registration_deadline!: Date;

  @Column("varchar", { length: 2048, nullable: true })
  banner_url!: string | null;

  @OneToMany(() => EventRegistration, (registration) => registration.event)
  registrations!: EventRegistration[];
}
