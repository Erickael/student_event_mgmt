import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from "typeorm";

@Entity("news_comments")
export class NewsComment {
  @PrimaryGeneratedColumn({ unsigned: true })
  comment_id!: number;

  @Column("int", { unsigned: true })
  news_id!: number;

  @Column("int", { unsigned: true })
  user_id!: number;

  @Column("text")
  body!: string;

  @CreateDateColumn({ type: "datetime" })
  created_at!: Date;
}
