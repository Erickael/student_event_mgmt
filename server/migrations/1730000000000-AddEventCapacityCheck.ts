import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddEventCapacityCheck1730000000000
  implements MigrationInterface
{
  name = "AddEventCapacityCheck1730000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const checks: Array<{ constraint_name: string }> =
      await queryRunner.query(
        `SELECT CONSTRAINT_NAME AS constraint_name
         FROM information_schema.TABLE_CONSTRAINTS
         WHERE CONSTRAINT_SCHEMA = DATABASE()
           AND TABLE_NAME = 'events'
           AND CONSTRAINT_NAME = 'CHK_events_capacity_nonnegative'
           AND CONSTRAINT_TYPE = 'CHECK'`,
      );

    if (checks.length === 0) {
      await queryRunner.query(
        "ALTER TABLE `events` ADD CONSTRAINT `CHK_events_capacity_nonnegative` CHECK (`capacity` >= 0)",
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const checks: Array<{ constraint_name: string }> =
      await queryRunner.query(
        `SELECT CONSTRAINT_NAME AS constraint_name
         FROM information_schema.TABLE_CONSTRAINTS
         WHERE CONSTRAINT_SCHEMA = DATABASE()
           AND TABLE_NAME = 'events'
           AND CONSTRAINT_NAME = 'CHK_events_capacity_nonnegative'
           AND CONSTRAINT_TYPE = 'CHECK'`,
      );

    if (checks.length > 0) {
      await queryRunner.query(
        "ALTER TABLE `events` DROP CHECK `CHK_events_capacity_nonnegative`",
      );
    }
  }
}
