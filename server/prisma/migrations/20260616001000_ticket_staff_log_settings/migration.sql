ALTER TABLE `Setting`
  ADD COLUMN `ticketStaffRoleIds` JSON NULL,
  ADD COLUMN `ticketLogChannelId` VARCHAR(191) NULL;
