import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from "typeorm";
import { AlumniProfile } from "./AlumniProfile";

@Entity("job_posts")
@Index("IDX_job_posts_alumni_id", ["alumni_id"])
export class JobPost {
  @PrimaryGeneratedColumn({ unsigned: true })
  job_id!: number;

  @Column("int", { unsigned: true, nullable: false })
  alumni_id!: number;

  @ManyToOne(() => AlumniProfile, (profile) => profile.job_posts, {
    nullable: false,
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  })
  @JoinColumn({
    name: "alumni_id",
    referencedColumnName: "alumni_id",
    foreignKeyConstraintName: "FK_job_posts_alumni_id",
  })
  alumni!: AlumniProfile;

  @Column("varchar", { length: 200, nullable: false })
  title!: string;

  @Column("varchar", { length: 150, nullable: false })
  company!: string;

  @Column("varchar", { length: 150, nullable: false })
  location!: string;

  @Column("text", { nullable: false })
  description!: string;

  @CreateDateColumn({ type: "datetime" })
  posted_at!: Date;

  @Column("datetime", { nullable: false })
  deadline!: Date;
}
