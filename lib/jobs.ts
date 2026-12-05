// jobs.ts
// Open roles from the website backend's public endpoint, read in the visitor's browser.

import { WEBSITE_API_URL } from "./api"
import { slugify } from "./slug"

// ======= Types =======

export type Job = {
  id: number
  slug: string
  title: string
  role: string
  experience: string
  location: string
  employmentType: string
  jobDescription: string
  requirements: string   // HTML string
  responsibilities: string // HTML string
  status: string
}

/** Shape returned by the API */
type ApiJob = {
  id: number
  title: string
  Role: string
  experience: string
  location: string
  employment_type: string
  job_description: string
  requirements: string
  responsibilities: string
  status: string
}

// ======= Helpers =======

function normalizeApiJob(raw: ApiJob): Job {
  return {
    id: raw.id,
    slug: `${raw.id}-${slugify(raw.title)}`,
    title: raw.title,
    role: raw.Role,
    experience: raw.experience,
    location: raw.location,
    employmentType: raw.employment_type,
    jobDescription: raw.job_description,
    requirements: raw.requirements,
    responsibilities: raw.responsibilities,
    status: raw.status,
  }
}

/** The apply page for one role. Old /careers/<id>-<title>/apply links are sent here by nginx (301). */
export function jobApplyHref(job: Pick<Job, "id">): string {
  return `/careers/apply?id=${job.id}`
}

// ======= READ =======

export async function fetchJobs(signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(`${WEBSITE_API_URL}/public/roles/open`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  })
  if (!res.ok) throw new Error(`API error: ${res.status} ${res.statusText}`)
  const data = (await res.json()) as ApiJob[]
  return data.map(normalizeApiJob)
}

export async function fetchJobById(id: number, signal?: AbortSignal): Promise<Job | undefined> {
  const all = await fetchJobs(signal)
  return all.find((j) => j.id === id)
}
