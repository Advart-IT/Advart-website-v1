"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { fetchJobs, jobApplyHref, type Job } from "@/lib/jobs"

/** The open roles, loaded in the browser when the page opens (the site is static, so always the live list). */
export default function CareersList() {
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [jobsUnavailable, setJobsUnavailable] = useState(false)

  
  useEffect(() => {
    const controller = new AbortController()
    fetchJobs(controller.signal)
      .then(setJobs)
      .catch(() => { if (!controller.signal.aborted) setJobsUnavailable(true) })
    return () => controller.abort()
  }, [])

  if (jobsUnavailable) {
    return (
      <p className="text-center" role="status">
        We couldn&apos;t load the current openings. Please try again later.
      </p>
    )
  }
  if (jobs === null) {
    return <p className="text-center text-gray-500" role="status">Loading openings…</p>
  }
  if (jobs.length === 0) return <p className="text-center">No jobs found.</p>

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
      {jobs.map((job) => (
        <article
          key={job.id} data-track-view="job_listing_view" data-track-content={`job_${job.id}`} data-track-job={job.id}
          className="p-6 rounded-lg border border-black bg-[#F6F7F9] flex flex-col justify-between gap-4"
        >
          <header>
            <h3 className="text-xl font-semibold mb-1">{job.title}</h3>
            <div className="text-sm space-x-2">
              {job.location && <span>{job.location}</span>}
              {job.employmentType && <span>{"• "}{job.employmentType}</span>}
              {job.experience && (
                <span>{"• "}{job.experience} years</span>
              )}
            </div>
          </header>

          {job.jobDescription && (
            <div
              className="mt-2 line-clamp-4 overflow-hidden text-sm text-gray-700"
              dangerouslySetInnerHTML={{ __html: job.jobDescription }}
            />
          )}

          <Link
            href={jobApplyHref(job)} data-track-event="job_apply_click" data-track-job={job.id}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-black text-white hover:bg-white hover:text-black border border-black shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
            aria-label={`Apply now for ${job.title}`}
          >
            Apply
          </Link>
        </article>
      ))}
    </div>
  )
}
