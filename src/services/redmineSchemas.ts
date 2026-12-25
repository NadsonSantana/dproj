// Contratos das respostas da API REST do Redmine 6.1, validados em tempo de execução.
// Campos desconhecidos são descartados; campos ausentes que o código usa geram RespostaInvalidaError.
import { z } from "zod";

const ref = z.object({ id: z.number().int(), name: z.string() });

export const customFieldValueSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  multiple: z.boolean().optional(),
  value: z.union([z.string(), z.array(z.string()), z.null()]),
});

export const issueStatusSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  is_closed: z.boolean(),
});

export const journalSchema = z.object({
  id: z.number().int(),
  user: ref,
  notes: z.string().nullable(),
  created_on: z.string(),
  details: z.array(
    z.object({
      property: z.string(),
      name: z.string(),
      old_value: z.string().nullable().optional(),
      new_value: z.string().nullable().optional(),
    }),
  ),
});

export const issueSchema = z.object({
  id: z.number().int(),
  project: ref,
  tracker: ref,
  status: z.object({ id: z.number().int(), name: z.string(), is_closed: z.boolean().optional() }),
  priority: ref,
  author: ref,
  assigned_to: ref.optional(),
  fixed_version: ref.optional(),
  parent: z.object({ id: z.number().int() }).optional(),
  subject: z.string(),
  description: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  done_ratio: z.number(),
  is_private: z.boolean(),
  estimated_hours: z.number().nullable().optional(),
  spent_hours: z.number().optional(),
  custom_fields: z.array(customFieldValueSchema).optional(),
  created_on: z.string(),
  updated_on: z.string(),
  closed_on: z.string().nullable().optional(),
  journals: z.array(journalSchema).optional(),
  allowed_statuses: z.array(issueStatusSchema).optional(),
  children: z.array(z.object({ id: z.number().int() })).optional(),
});

export const projectSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  identifier: z.string(),
  description: z.string().nullable().optional(),
  status: z.number().int(),
  is_public: z.boolean(),
  parent: ref.optional(),
  custom_fields: z.array(customFieldValueSchema).optional(),
  created_on: z.string(),
  updated_on: z.string(),
});

export const trackerSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  default_status: ref.optional(),
});

export const versionSchema = z.object({
  id: z.number().int(),
  project: ref,
  name: z.string(),
  description: z.string().nullable().optional(),
  status: z.enum(["open", "locked", "closed"]),
  due_date: z.string().nullable().optional(),
  sharing: z.string(),
  created_on: z.string(),
  updated_on: z.string(),
});

export const customFieldDefinitionSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  customized_type: z.string(),
  field_format: z.string(),
  multiple: z.boolean().optional(),
  possible_values: z.array(z.object({ value: z.string(), label: z.string().optional() })).optional(),
  trackers: z.array(ref).optional(),
});

export const userSchema = z.object({
  id: z.number().int(),
  login: z.string(),
  firstname: z.string(),
  lastname: z.string(),
  admin: z.boolean().optional(),
  mail: z.string().optional(),
});

export const membershipSchema = z.object({
  id: z.number().int(),
  project: ref,
  user: ref.optional(),
  group: ref.optional(),
  roles: z.array(ref),
});

export const roleSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  permissions: z.array(z.string()),
});

export const timeEntrySchema = z.object({
  id: z.number().int(),
  project: ref,
  issue: z.object({ id: z.number().int() }).optional(),
  user: ref,
  activity: ref,
  hours: z.number(),
  comments: z.string().nullable(),
  spent_on: z.string(),
});

export const validationErrorSchema = z.object({ errors: z.array(z.string()) });

export type Issue = z.infer<typeof issueSchema>;
export type IssueStatus = z.infer<typeof issueStatusSchema>;
export type Journal = z.infer<typeof journalSchema>;
export type CustomFieldValue = z.infer<typeof customFieldValueSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Tracker = z.infer<typeof trackerSchema>;
export type Version = z.infer<typeof versionSchema>;
export type CustomFieldDefinition = z.infer<typeof customFieldDefinitionSchema>;
export type RedmineUser = z.infer<typeof userSchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type TimeEntry = z.infer<typeof timeEntrySchema>;
