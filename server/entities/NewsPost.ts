import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from "typeorm";

@Entity("news_posts")
export class NewsPost {
  @PrimaryGeneratedColumn({ unsigned: true })
  news_id!: number;

  @Column("varchar", { length: 200 })
  title!: string;

  @Column("text")
  body!: string;

  @Column("int", { unsigned: true })
  author_id!: number;

  @CreateDateColumn({ type: "datetime" })
  created_at!: Date;
}
