import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";

export enum ConnectionStatus {
  PENDING = "pending",
  ACCEPTED = "accepted",
  REJECTED = "rejected",
}

@Entity("alumni_connections")
@Unique("UQ_alumni_connection_pair", ["requester_id", "receiver_id"])
export class AlumniConnection {
  @PrimaryGeneratedColumn({ unsigned: true })
  connection_id!: number;

  @Column("int", { unsigned: true })
  requester_id!: number;

  @Column("int", { unsigned: true })
  receiver_id!: number;

  @Column("enum", {
    enum: ConnectionStatus,
    default: ConnectionStatus.PENDING,
  })
  status!: ConnectionStatus;

  @CreateDateColumn({ type: "datetime" })
  created_at!: Date;
}
