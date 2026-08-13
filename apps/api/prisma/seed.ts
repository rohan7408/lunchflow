import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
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

function parseCSV(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) return [];
  const text = fs.readFileSync(filePath, 'utf-8');
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  const records: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const char of lines[i]) {
      if (char === '"') inQuotes = !inQuotes;
      else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());

    const record: Record<string, string> = {};
    headers.forEach((h, index) => {
      record[h] = values[index] ?? '';
    });
    records.push(record);
  }
  return records;
}

async function main(): Promise<void> {
  console.log('🌱 Starting database seed...');

  // 1. Permissions & Roles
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
      if (!permission) continue;
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  // 2. Local-development Demo Data Guard
  // Demo admin and sample dataset seeding runs strictly ONLY when NODE_ENV === 'development'.
  // For production, test, staging, or undefined environments, demo seed data is skipped.
  if (process.env.NODE_ENV !== 'development') {
    console.log(
      `[seed] Skipping demo admin and sample data seeding (NODE_ENV: "${process.env.NODE_ENV ?? 'undefined'}").`,
    );
    console.log(
      'To provision a Super Admin account, set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD, then run:',
    );
    console.log('   pnpm --filter @launchflow/api admin:create');
    return;
  }

  // 3. Organization & Admin User (Development Only)
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@demo.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'admin1234';
  const organizationName = process.env.SEED_ORG_NAME ?? 'Demo Company';

  const organization = await prisma.organization.upsert({
    where: { slug: 'demo-company' },
    update: {},
    create: { name: organizationName, slug: 'demo-company' },
  });

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash },
    create: {
      email: adminEmail,
      name: 'Demo Admin',
      passwordHash,
      isEmailVerified: true,
      isPlatformAdmin: true,
    },
  });

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: organization.id,
        userId: admin.id,
      },
    },
    update: { role: 'OWNER', status: 'ACTIVE' },
    create: {
      organizationId: organization.id,
      userId: admin.id,
      role: 'OWNER',
      status: 'ACTIVE',
    },
  });

  const tenantId = organization.id;

  // 3. Seed Products from product.csv
  const rootDir = path.resolve(__dirname, '../../..');
  const productCsvPath = path.join(rootDir, 'product.csv');
  const parsedProducts = parseCSV(productCsvPath);

  const createdProducts = [];
  if (parsedProducts.length > 0) {
    for (const item of parsedProducts) {
      const price = parseFloat(item.Price) || 12.99;
      const stock = parseInt(item.Stock, 10) || 30;
      const existing = await prisma.product.findFirst({
        where: { tenantId, name: item.Name },
      });

      if (!existing) {
        const p = await prisma.product.create({
          data: {
            tenantId,
            name: item.Name,
            price,
            stock,
            description: item.Description || null,
          },
        });
        createdProducts.push(p);
      } else {
        createdProducts.push(existing);
      }
    }
  }

  // 4. Seed Customers from cus.csv
  const cusCsvPath = path.join(rootDir, 'cus.csv');
  const parsedCustomers = parseCSV(cusCsvPath);

  const createdCustomers = [];
  if (parsedCustomers.length > 0) {
    for (const item of parsedCustomers) {
      const existing = await prisma.customer.findFirst({
        where: { tenantId, name: item.Name },
      });

      if (!existing) {
        const c = await prisma.customer.create({
          data: {
            tenantId,
            name: item.Name,
            email: item.Email || null,
            phone: item.Phone || null,
            address: item.Address || null,
            notes: item.Notes || null,
          },
        });
        createdCustomers.push(c);
      } else {
        createdCustomers.push(existing);
      }
    }
  }

  // 5. Seed Orders, Invoices, and Payments for Dashboard metrics simulation
  if (createdCustomers.length > 0 && createdProducts.length > 0) {
    console.log('📦 Refreshing realistic order history for 14-day dashboard simulation...');
    await prisma.payment.deleteMany({ where: { tenantId } });
    await prisma.invoice.deleteMany({ where: { tenantId } });
    await prisma.orderItem.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });

    const statuses = ['COMPLETED', 'PROCESSING', 'CONFIRMED', 'PENDING'] as const;

      for (let i = 1; i <= 28; i++) {
        const customer = createdCustomers[i % createdCustomers.length];
        const p1 = createdProducts[i % createdProducts.length];
        const p2 = createdProducts[(i + 1) % createdProducts.length];

        const item1Subtotal = Number(p1.price) * 2;
        const item2Subtotal = Number(p2.price) * 1;
        const subtotal = item1Subtotal + item2Subtotal;
        const tax = Math.round(subtotal * 0.08 * 100) / 100;
        const total = subtotal + tax;

        const dayOffset = (i % 14);
        const createdAt = new Date();
        createdAt.setDate(createdAt.getDate() - dayOffset);

        const order = await prisma.order.create({
          data: {
            tenantId,
            number: `ORD-${2000 + i}`,
            customerId: customer.id,
            createdById: admin.id,
            status: statuses[i % statuses.length],
            subtotal,
            tax,
            discount: 0,
            total,
            notes: `Lunch allowance order #${i}`,
            createdAt,
            items: {
              create: [
                {
                  tenantId,
                  productId: p1.id,
                  productName: p1.name,
                  unitPrice: p1.price,
                  quantity: 2,
                  lineTotal: item1Subtotal,
                },
                {
                  tenantId,
                  productId: p2.id,
                  productName: p2.name,
                  unitPrice: p2.price,
                  quantity: 1,
                  lineTotal: item2Subtotal,
                },
              ],
            },
          },
        });

        // Seed Invoice & Payment for 75% of orders
        if (i % 4 !== 0) {
          const invoice = await prisma.invoice.create({
            data: {
              tenantId,
              orderId: order.id,
              customerId: customer.id,
              number: `INV-${3000 + i}`,
              status: 'PAID',
              subtotal,
              tax,
              total,
              dueDate: new Date(createdAt.getTime() + 14 * 24 * 60 * 60 * 1000),
              createdAt,
            },
          });

          await prisma.payment.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              amount: total,
              status: 'SUCCEEDED',
              provider: 'Stripe',
              providerRef: `ch_3M${1000 + i}`,
              paidAt: createdAt,
              createdAt: createdAt,
            },
          });
        }
      }
  }

  // 6. Seed Notifications
  const existingNotifications = await prisma.notification.count({ where: { userId: admin.id } });
  if (existingNotifications === 0) {
    await prisma.notification.createMany({
      data: [
        {
          tenantId,
          userId: admin.id,
          type: 'order-created',
          title: 'New Lunch Order Received',
          body: 'Acme Corporation placed order #ORD-2005 ($45.98).',
        },
        {
          tenantId,
          userId: admin.id,
          type: 'low-stock',
          title: 'Low Stock Alert',
          body: '"Honey Glazed Salmon" is running low on stock (4 items left).',
        },
        {
          tenantId,
          userId: admin.id,
          type: 'payment-received',
          title: 'Payment Received',
          body: 'Received payment $34.50 from Sterling Cooper for Invoice #INV-3004.',
        },
      ],
    });
  }

  console.log(`✅ Seed complete! Admin: ${adminEmail} / ${adminPassword}`);
  console.log(`📊 Products seeded: ${createdProducts.length}`);
  console.log(`👥 Customers seeded: ${createdCustomers.length}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
