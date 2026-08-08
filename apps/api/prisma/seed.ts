import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://launchflow:launchflow@localhost:5432/launchflow';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const permissions = [
  { key: 'product.create', description: 'Create products' },
  { key: 'product.read', description: 'View products' },
  { key: 'product.update', description: 'Update products' },
  { key: 'product.delete', description: 'Delete products' },
  { key: 'customer.create', description: 'Create customers' },
  { key: 'customer.read', description: 'View customers' },
  { key: 'customer.update', description: 'Update customers' },
  { key: 'customer.delete', description: 'Delete customers' },
  { key: 'order.create', description: 'Create orders' },
  { key: 'order.read', description: 'View orders' },
  { key: 'order.update', description: 'Update orders' },
  { key: 'order.cancel', description: 'Cancel orders' },
  { key: 'invoice.create', description: 'Create invoices' },
  { key: 'invoice.read', description: 'View invoices' },
  { key: 'invoice.update', description: 'Update invoices' },
  { key: 'invoice.generate', description: 'Generate invoice PDFs' },
  { key: 'invoice.delete', description: 'Delete invoices' },
  { key: 'payment.read', description: 'View payments' },
  { key: 'payment.record', description: 'Record payments' },
  { key: 'analytics.read', description: 'View analytics' },
  { key: 'team.invite', description: 'Invite team members' },
  { key: 'team.manage', description: 'Manage team members' },
  { key: 'organization.update', description: 'Update organization settings' },
  { key: 'billing.manage', description: 'Manage billing and subscriptions' },
  { key: 'audit.read', description: 'View audit logs' },
];

const roles: Record<string, string[]> = {
  OWNER: permissions.map((permission) => permission.key),
  MANAGER: [
    'product.create',
    'product.read',
    'product.update',
    'product.delete',
    'customer.create',
    'customer.read',
    'customer.update',
    'customer.delete',
    'order.create',
    'order.read',
    'order.update',
    'order.cancel',
    'invoice.create',
    'invoice.read',
    'invoice.update',
    'invoice.generate',
    'invoice.delete',
    'payment.read',
    'analytics.read',
    'team.manage',
  ],
  EMPLOYEE: [
    'product.read',
    'customer.read',
    'order.create',
    'order.read',
    'order.update',
    'invoice.read',
    'payment.read',
  ],
};

async function main(): Promise<void> {
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { description: permission.description },
      create: permission,
    });
  }

  for (const [key, rolePermissions] of Object.entries(roles)) {
    const role = await prisma.role.upsert({
      where: { key },
      update: { name: key },
      create: { key, name: key, description: `${key} role` },
    });

    for (const permissionKey of rolePermissions) {
      const permission = await prisma.permission.findUnique({
        where: { key: permissionKey },
      });
      if (!permission) {
        throw new Error(`Missing permission: ${permissionKey}`);
      }
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  console.log('Seeded roles and permissions');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
