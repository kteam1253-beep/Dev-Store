ALTER TABLE `User`
  MODIFY `discordId` VARCHAR(191) NULL,
  MODIFY `accessToken` TEXT NULL,
  MODIFY `refreshToken` TEXT NULL,
  MODIFY `tokenExpiresAt` DATETIME(3) NULL,
  ADD COLUMN `email` VARCHAR(191) NULL,
  ADD COLUMN `passwordHash` VARCHAR(255) NULL;

CREATE UNIQUE INDEX `User_email_key` ON `User`(`email`);

ALTER TABLE `Ticket`
  MODIFY `openerDiscordId` VARCHAR(191) NULL,
  ADD COLUMN `openerUserId` VARCHAR(191) NULL;

CREATE INDEX `Ticket_openerUserId_idx` ON `Ticket`(`openerUserId`);

ALTER TABLE `Ticket`
  ADD CONSTRAINT `Ticket_openerUserId_fkey` FOREIGN KEY (`openerUserId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
