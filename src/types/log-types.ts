import { z } from "zod"
import { LOG_POST_FIELDS, TLogPost } from "./log-sections"

const TechStackSchema = z.object({
  label: z.string(),
  url: z.string(),
})

const featuredInSchema = z.object({
  label: z.string(),
  url: z.string(),
})

const LogBlockSchema = z.object({
  _key: z.string(),
  markDefs: z.array(z.any()),
  children: z.array(
    z.object({
      marks: z.array(z.any()),
      text: z.string(),
      _key: z.string(),
      _type: z.string(),
    })
  ),
  _type: z.string(),
  style: z.string(),
})

const LogImageSchema = z.object({
  asset: z.object({
    _id: z.string().nullable(),
    url: z.string().nullable(),
    dims: z.object({ width: z.number(), height: z.number(), aspectRatio: z.number() }).nullable().optional(),
  }),
})

const LogCategorySchema = z.object({
  title: z.string(),
  emoji: z.string().nullable().optional(),
  slug: z.string().nullable().optional(),
  order: z.number().nullable().optional(),
})

export type TLogCategory = z.infer<typeof LogCategorySchema>

export const LogSchema = z.object({
  _id: z.string(),
  date: z.string(),
  title: z.string(),
  image: LogImageSchema,
  projectUrl: z.string(),
  githubUrl: z.string().nullable(),
  overview: z.array(LogBlockSchema),
  techStacks: z.array(TechStackSchema),
  featuredIns: z.array(featuredInSchema),
  description: z.array(LogBlockSchema),
  notes: z.array(LogBlockSchema),
  slug: z.string(),
  categories: z.array(LogCategorySchema).nullable().optional(),
  builtWithAI: z.boolean().nullable().optional(),
  aiInWork: z.boolean().nullable().optional(),
})

export type TLogImage = z.infer<typeof LogImageSchema>
export type TLogBlock = z.infer<typeof LogBlockSchema>

export type TLog = z.infer<typeof LogSchema> & TLogPost

export const LogsSchema = z.array(LogSchema)

export type TLogs = z.infer<typeof LogsSchema>

export const LogsCountSchema = z.number()

export type TLogsCount = z.infer<typeof LogsCountSchema>

export const sanityQueryConfig = (
  type: "count" | "fetchAll" | "fetchBy",
  fetchBy?: string | null,
  fetchByEqualsTo?: string | null
) => {
  let query: string

  const fields = `{
    _id,
    date,
    title,
    image {
      asset->{
        _id,
        url,
        "dims": metadata.dimensions
      }
    },    
    projectUrl,
    githubUrl,
    overview,
    techStacks[]{
      label,
      url
    },
    featuredIns[]{
      label,
      url
    },
    description,
    notes,
    slug,
    "categories": categories[]->{ title, emoji, "slug": slug.current, order },
    // true when a "Working with AI" diagram has a step done by AI; drives the ✦ Built with AI filter
    "builtWithAI": count(sections[].blocks[_type == "flowBlock"].steps[actor == "ai"]) > 0,
    // true when an AI section has an "In the work" row: a model runs inside the piece itself
    "aiInWork": count(sections[].blocks[_type == "factsBlock"].items[label == "In the work"]) > 0
}`

  switch (type) {
    case "count":
      query = `count(*[_type == "article"])`
      break
    case "fetchAll":
      query = `*[_type == "article"]` + fields
      break
    case "fetchBy":
      // single post: list fields + the section-based post fields
      query = `*[_type == "article" && ${fetchBy} == "${fetchByEqualsTo}"]` + fields.replace(/\}$/, `,${LOG_POST_FIELDS}\n}`) + "[0]"
      break
  }

  return query
}

export const COUNT_QUERY = `count(*[_type == "Log"])`
