import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  OneToMany,
  JoinColumn,
} from "typeorm";
import { User } from "./User";
import { JobPost } from "./JobPost";

@Entity("alumni_profiles")
export class AlumniProfile {
  @PrimaryGeneratedColumn({ unsigned: true })
  alumni_id!: number;

  @Column("int", { unsigned: true, nullable: false, unique: true })
  user_id!: number;

  @OneToOne(() => User, (user) => user.alumni_profile, {
    nullable: false,
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "user_id",
    referencedColumnName: "user_id",
    foreignKeyConstraintName: "FK_alumni_profiles_user_id",
  })
  user!: User;

  @Column("smallint", { unsigned: true, nullable: false })
  graduation_year!: number;

  @Column("varchar", { length: 100, nullable: false })
  degree!: string;

  @Column("varchar", { length: 150, nullable: true })
  company!: string | null;

  @Column("varchar", { length: 150, nullable: true })
  designation!: string | null;

  @Column("varchar", { length: 255, nullable: true })
  linkedin_url!: string | null;

  @Column("text", { nullable: true })
  bio!: string | null;

  @Column("varchar", { length: 2048, nullable: true })
  profile_pic_url!: string | null;

  @Column("boolean", { default: false, nullable: false })
  is_approved!: boolean;

  @Column("text", { nullable: true })
  work_history!: string | null;

  @OneToMany(() => JobPost, (job) => job.alumni)
  job_posts!: JobPost[];
}
