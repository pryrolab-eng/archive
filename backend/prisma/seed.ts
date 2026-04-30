import { PrismaClient, UserStatus, Permission } from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

/**
 * Default role definitions.
 * Only ADMIN and USER are seeded as default roles.
 * All other capabilities are permissions assigned to users or custom roles.
 */
const ROLE_DEFINITIONS: {
  name: string;
  description: string;
  permissions: Permission[];
}[] = [
  {
    name: "ADMIN",
    description: "Full system access with all permissions.",
    permissions: Object.values(Permission),
  },
  {
    name: "USER",
    description: "Standard user. Can browse approved documents and request access.",
    permissions: [],
  },
];

async function main() {
  console.log("Starting seeding...");

  // 1. Upsert all default roles and their permissions
  const roleMap: Record<string, string> = {};

  for (const def of ROLE_DEFINITIONS) {
    console.log(`Upserting role: ${def.name}`);

    const role = await prisma.role.upsert({
      where: { name: def.name },
      update: { description: def.description },
      create: { name: def.name, description: def.description },
    });

    roleMap[def.name] = role.id;

    // Sync permissions: add new ones, leave existing ones
    for (const permission of def.permissions) {
      await prisma.rolePermission.upsert({
        where: { roleId_permission: { roleId: role.id, permission } },
        update: {},
        create: { roleId: role.id, permission },
      });
    }
  }

  // 2. Create or update the admin user
  const adminEmail = "admin@ubumwe.com";
  const adminPassword = "admin123";
  const adminRoleId = roleMap["ADMIN"];

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (existingAdmin) {
    console.log(`Admin user already exists. Ensuring ADMIN role is assigned.`);
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: { roleId: adminRoleId },
    });
  } else {
    console.log(`Creating admin user: ${adminEmail}`);
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        name: "System Administrator",
        roleId: adminRoleId,
        status: UserStatus.ACTIVE,
      },
    });
  }

  console.log("Seeding finished.");
}

main()
  .catch((e) => {
    console.error("Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
