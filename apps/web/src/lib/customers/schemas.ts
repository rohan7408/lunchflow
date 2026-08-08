import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(100),
  email: z
    .union([
      z.string().trim().email("Enter a valid email address").max(255),
      z.literal(""),
    ])
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  phone: z
    .string()
    .trim()
    .max(30, "Phone must be 30 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  address: z
    .string()
    .trim()
    .max(500, "Address must be 500 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export type CreateCustomerInput = z.input<typeof createCustomerSchema>;
