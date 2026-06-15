export const ADMINISTRATOR = 0x0000000000000008n;
export const MANAGE_GUILD = 0x0000000000000020n;

export const canManageGuild = (permissions) => {
  const bits = BigInt(permissions ?? 0);
  return (bits & ADMINISTRATOR) === ADMINISTRATOR || (bits & MANAGE_GUILD) === MANAGE_GUILD;
};
