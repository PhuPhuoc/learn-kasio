import { z } from 'zod';
import { parse as parseYaml } from 'yaml';

export const slugSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'Slug chỉ gồm chữ thường, số và gạch ngang.');

export const topicRegionSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string().default('c1'),
  range: z.string().optional(),
  blurb: z.string().optional(),
  sections: z.array(z.string()).default([]),
});

export const topicSchema = z.object({
  schema: z.literal(1).default(1),
  id: slugSchema,
  title: z.string().min(1),
  description: z.string().default(''),
  order: z.number().default(0),
  sectionLabel: z.string().default('Chương'),
  sectionLabelPlural: z.string().default('Chương'),
  lessonLabel: z.string().default('Bài'),
  theme: z.string().default('default'),
  visibility: z.enum(['public', 'private']).default('public'),
  allowedUsers: z.array(
    z.string()
      .trim()
      .min(3, 'Tên đăng nhập cần ít nhất 3 ký tự.')
      .max(32, 'Tên đăng nhập tối đa 32 ký tự.')
      .regex(/^[a-zA-Z0-9._-]+$/, 'Tên đăng nhập chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.')
  ).default([]),
  regions: z.array(topicRegionSchema).optional(),
});

export const sectionSchema = z.object({
  id: slugSchema,
  legacyId: z.string().optional(),
  title: z.string().min(1),
  short: z.string().optional(),
  description: z.string().default(''),
  prereq: z.string().default(''),
  startCommand: z.string().optional(),
  order: z.number().default(0),
  numLabel: z.string().optional(),
});

export const lessonFrontmatterSchema = z.object({
  schema: z.literal(1).optional().default(1),
  id: slugSchema,
  legacyId: z.string().optional(),
  title: z.string().min(1),
  order: z.number().default(0),
  numLabel: z.string().optional(),
  durationMin: z.number().int().positive().optional().default(45),
  type: z.string().optional().default(''),
  language: z.string().optional().default(''),
  prereq: z.string().optional().default(''),
  summary: z.string().optional().default(''),
  originalUrl: z.string().optional().default(''),
});

export const extraFrontmatterSchema = z.object({
  id: slugSchema.optional(),
  title: z.string().min(1),
  order: z.number().default(0),
});

export const quizQuestionSchema = z.object({
  stage: z.string().optional().default(''),
  question: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  correct: z.number().int().min(0),
  explanation: z.string().optional().default(''),
});

export const quizSchema = z.object({
  questions: z.array(quizQuestionSchema).min(1),
}).superRefine((value, ctx) => {
  value.questions.forEach((q, i) => {
    if (q.correct >= q.options.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Câu ${i + 1}: correct = ${q.correct} vượt quá số option (${q.options.length}).`,
        path: ['questions', i, 'correct'],
      });
    }
  });
});

export type TopicConfig = z.infer<typeof topicSchema>;
export type SectionConfig = z.infer<typeof sectionSchema>;
export type LessonFrontmatter = z.infer<typeof lessonFrontmatterSchema>;
export type ExtraFrontmatter = z.infer<typeof extraFrontmatterSchema>;
export type Quiz = z.infer<typeof quizSchema>;

export function parseFrontmatterFile(text: string): { data: Record<string, any>; body: string } {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return { data: {}, body: normalized };
  const end = normalized.indexOf('\n---', 4);
  if (end === -1) return { data: {}, body: normalized };
  const header = normalized.slice(4, end);
  let rest = normalized.slice(end + 4);
  if (rest.startsWith('\n')) rest = rest.slice(1);
  return { data: parseYaml(header) || {}, body: rest };
}

export { parseYaml };
