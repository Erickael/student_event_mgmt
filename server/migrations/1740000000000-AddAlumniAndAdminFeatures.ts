import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAlumniAndAdminFeatures1740000000000
  implements MigrationInterface
{
  name = "AddAlumniAndAdminFeatures1740000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.addColumnIfMissing(
      queryRunner,
      "users",
      "is_active",
      "ALTER TABLE `users` ADD COLUMN `is_active` tinyint NOT NULL DEFAULT 1",
    );
    await this.addColumnIfMissing(
      queryRunner,
      "alumni_profiles",
      "is_approved",
      "ALTER TABLE `alumni_profiles` ADD COLUMN `is_approved` tinyint NOT NULL DEFAULT 0",
    );
    await this.addColumnIfMissing(
      queryRunner,
      "alumni_profiles",
      "work_history",
      "ALTER TABLE `alumni_profiles` ADD COLUMN `work_history` text NULL",
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`news_posts\` (
        \`news_id\` int UNSIGNED NOT NULL AUTO_INCREMENT,
        \`title\` varchar(200) NOT NULL,
        \`body\` text NOT NULL,
        \`author_id\` int UNSIGNED NOT NULL,
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`news_id\`),
        INDEX \`IDX_news_posts_author_id\` (\`author_id\`),
        CONSTRAINT \`FK_news_posts_author_id\` FOREIGN KEY (\`author_id\`)
          REFERENCES \`users\` (\`user_id\`) ON DELETE RESTRICT ON UPDATE CASCADE
      ) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`news_comments\` (
        \`comment_id\` int UNSIGNED NOT NULL AUTO_INCREMENT,
        \`news_id\` int UNSIGNED NOT NULL,
        \`user_id\` int UNSIGNED NOT NULL,
        \`body\` text NOT NULL,
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`comment_id\`),
        INDEX \`IDX_news_comments_news_id\` (\`news_id\`),
        CONSTRAINT \`FK_news_comments_news_id\` FOREIGN KEY (\`news_id\`)
          REFERENCES \`news_posts\` (\`news_id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`FK_news_comments_user_id\` FOREIGN KEY (\`user_id\`)
          REFERENCES \`users\` (\`user_id\`) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`alumni_connections\` (
        \`connection_id\` int UNSIGNED NOT NULL AUTO_INCREMENT,
        \`requester_id\` int UNSIGNED NOT NULL,
        \`receiver_id\` int UNSIGNED NOT NULL,
        \`status\` enum('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`connection_id\`),
        UNIQUE INDEX \`UQ_alumni_connection_pair\` (\`requester_id\`, \`receiver_id\`),
        INDEX \`IDX_alumni_connections_receiver_id\` (\`receiver_id\`),
        CONSTRAINT \`FK_alumni_connections_requester_id\` FOREIGN KEY (\`requester_id\`)
          REFERENCES \`users\` (\`user_id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`FK_alumni_connections_receiver_id\` FOREIGN KEY (\`receiver_id\`)
          REFERENCES \`users\` (\`user_id\`) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TABLE IF EXISTS `alumni_connections`");
    await queryRunner.query("DROP TABLE IF EXISTS `news_comments`");
    await queryRunner.query("DROP TABLE IF EXISTS `news_posts`");
    await this.dropColumnIfExists(queryRunner, "alumni_profiles", "work_history");
    await this.dropColumnIfExists(queryRunner, "alumni_profiles", "is_approved");
    await this.dropColumnIfExists(queryRunner, "users", "is_active");
  }

  private async addColumnIfMissing(
    queryRunner: QueryRunner,
    tableName: string,
    columnName: string,
    alterQuery: string,
  ): Promise<void> {
    const rows: Array<{ column_name: string }> = await queryRunner.query(
      `SELECT COLUMN_NAME AS column_name
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [tableName, columnName],
    );
    if (rows.length === 0) await queryRunner.query(alterQuery);
  }

  private async dropColumnIfExists(
    queryRunner: QueryRunner,
    tableName: string,
    columnName: string,
  ): Promise<void> {
    const rows: Array<{ column_name: string }> = await queryRunner.query(
      `SELECT COLUMN_NAME AS column_name
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [tableName, columnName],
    );
    if (rows.length > 0) {
      await queryRunner.query(
        `ALTER TABLE \`${tableName}\` DROP COLUMN \`${columnName}\``,
      );
    }
  }
}
