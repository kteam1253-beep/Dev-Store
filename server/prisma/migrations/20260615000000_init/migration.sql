-- Initial MySQL migration generated for the Discord dashboard schema.
CREATE TABLE `User` (
  `id` VARCHAR(191) NOT NULL,
  `discordId` VARCHAR(191) NOT NULL,
  `username` VARCHAR(191) NOT NULL,
  `discriminator` VARCHAR(191) NULL,
  `avatar` VARCHAR(191) NULL,
  `accessToken` TEXT NOT NULL,
  `refreshToken` TEXT NOT NULL,
  `tokenExpiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `User_discordId_key`(`discordId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Guild` (
  `id` VARCHAR(191) NOT NULL,
  `discordId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `icon` VARCHAR(191) NULL,
  `ownerId` VARCHAR(191) NULL,
  `botJoined` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `Guild_discordId_key`(`discordId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Setting` (
  `id` VARCHAR(191) NOT NULL,
  `guildId` VARCHAR(191) NOT NULL,
  `prefix` VARCHAR(191) NOT NULL DEFAULT '!',
  `welcomeEnabled` BOOLEAN NOT NULL DEFAULT false,
  `welcomeChannelId` VARCHAR(191) NULL,
  `welcomeMessage` TEXT NULL,
  `leaveEnabled` BOOLEAN NOT NULL DEFAULT false,
  `leaveChannelId` VARCHAR(191) NULL,
  `leaveMessage` TEXT NULL,
  `autoRoleEnabled` BOOLEAN NOT NULL DEFAULT false,
  `autoRoleIds` JSON NULL,
  `loggingEnabled` BOOLEAN NOT NULL DEFAULT false,
  `logChannelId` VARCHAR(191) NULL,
  `ticketsEnabled` BOOLEAN NOT NULL DEFAULT false,
  `ticketCategoryId` VARCHAR(191) NULL,
  `verificationEnabled` BOOLEAN NOT NULL DEFAULT false,
  `verificationRoleId` VARCHAR(191) NULL,
  `moderationEnabled` BOOLEAN NOT NULL DEFAULT true,
  `muteRoleId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `Setting_guildId_key`(`guildId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Embed` (
  `id` VARCHAR(191) NOT NULL,
  `guildId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `description` VARCHAR(191) NULL,
  `payload` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `Embed_guildId_idx`(`guildId`),
  INDEX `Embed_userId_idx`(`userId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ButtonTemplate` (
  `id` VARCHAR(191) NOT NULL,
  `guildId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `payload` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `ButtonTemplate_guildId_idx`(`guildId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Ticket` (
  `id` VARCHAR(191) NOT NULL,
  `guildId` VARCHAR(191) NOT NULL,
  `openerDiscordId` VARCHAR(191) NOT NULL,
  `channelId` VARCHAR(191) NULL,
  `subject` VARCHAR(191) NULL,
  `status` ENUM('OPEN','CLOSED') NOT NULL DEFAULT 'OPEN',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `Ticket_channelId_key`(`channelId`),
  INDEX `Ticket_guildId_idx`(`guildId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Warning` (
  `id` VARCHAR(191) NOT NULL,
  `guildDiscordId` VARCHAR(191) NOT NULL,
  `userDiscordId` VARCHAR(191) NOT NULL,
  `moderatorId` VARCHAR(191) NOT NULL,
  `reason` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `Warning_guildDiscordId_userDiscordId_idx`(`guildDiscordId`, `userDiscordId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Log` (
  `id` VARCHAR(191) NOT NULL,
  `guildId` VARCHAR(191) NULL,
  `userId` VARCHAR(191) NULL,
  `type` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `Log_guildId_idx`(`guildId`),
  INDEX `Log_type_idx`(`type`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Setting` ADD CONSTRAINT `Setting_guildId_fkey` FOREIGN KEY (`guildId`) REFERENCES `Guild`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Embed` ADD CONSTRAINT `Embed_guildId_fkey` FOREIGN KEY (`guildId`) REFERENCES `Guild`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Embed` ADD CONSTRAINT `Embed_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ButtonTemplate` ADD CONSTRAINT `ButtonTemplate_guildId_fkey` FOREIGN KEY (`guildId`) REFERENCES `Guild`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ButtonTemplate` ADD CONSTRAINT `ButtonTemplate_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Ticket` ADD CONSTRAINT `Ticket_guildId_fkey` FOREIGN KEY (`guildId`) REFERENCES `Guild`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Log` ADD CONSTRAINT `Log_guildId_fkey` FOREIGN KEY (`guildId`) REFERENCES `Guild`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Log` ADD CONSTRAINT `Log_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
