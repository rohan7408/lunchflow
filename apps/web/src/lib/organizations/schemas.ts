import { z } from "zod";

export const orgRoles = ["OWNER", "MANAGER", "EMPLOYEE"] as const;
export type OrgRole = (typeof orgRoles)[number];

export const inviteRoles = ["MANAGER", "EMPLOYEE"] as const;
export type InviteRole = (typeof inviteRoles)[number];

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1, "Organization name is required").max(100),
  slug: z
    .union([
      z
        .string()
        .trim()
        .regex(slugPattern, "Slug may only contain lowercase letters, numbers, and dashes")
        .max(60),
      z.literal(""),
    ])
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(1, "Organization name is required").max(100),
  slug: z
    .string()
    .trim()
    .regex(slugPattern, "Slug may only contain lowercase letters, numbers, and dashes")
    .max(60),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(inviteRoles),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export function roleLabel(role: OrgRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}
