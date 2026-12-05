"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { fetchJobById, type Job } from "@/lib/jobs"
import ApplyForm from "@/components/apply-form"

/** /careers/apply?id=5 — one opening and its application form, loaded in the browser. */
export default function JobApply() {
    const idParam = (useSearchParams().get("id") || "").trim()
    const [job, setJob] = useState<Job | undefined>()
    const [state, setState] = useState<"loading" | "ready" | "failed">("loading")

    useEffect(() => {
        const id = /^\d+$/.test(idParam) ? Number(idParam) : NaN
        if (Number.isNaN(id)) { setJob(undefined); setState("ready"); return }
        const controller = new AbortController()
        setState("loading")
        fetchJobById(id, controller.signal)
            .then((found) => {
                setJob(found); setState("ready")
                if (found) document.title = `Apply - ${found.title} | Advart Technologies`
            })
            .catch(() => { if (!controller.signal.aborted) setState("failed") })
        return () => controller.abort()
    }, [idParam])

    return (
        <main className="min-h-screen bg-[#F6F7F9] text-black py-12 md:py-20">
            <div className="container mx-auto px-4 md:px-6">
                <div className="max-w-3xl mx-auto">
                    <nav className="mb-6 text-sm">
                        <Link href="/careers" className="text-black hover:underline">
                            ← Back to Positions
                        </Link>
                    </nav>

                    {job ? (
                        <>
                            <header data-track-view="job_detail_view" data-track-content={`job_${job.id}`} data-track-job={job.id} className="mb-8">
                                <h1 className="text-3xl md:text-4xl font-bold">{job.title}</h1>

                                <div className="mt-3 flex flex-wrap gap-2">
                                    {job.employmentType && (
                                        <span className="inline-flex items-center px-3 py-1 rounded-full border border-gray-300 text-sm">
                                            {job.employmentType}
                                        </span>
                                    )}
                                    {job.location && (
                                        <span className="inline-flex items-center px-3 py-1 rounded-full border border-gray-300 text-sm">
                                            {job.location}
                                        </span>
                                    )}
                                    {job.experience != null && (
                                        <span className="inline-flex items-center px-3 py-1 rounded-full border border-gray-300 text-sm">
                                            0-{Math.abs(Number(job.experience))} {Math.abs(Number(job.experience)) === 1 ? "year" : "years"} experience
                                        </span>
                                    )}
                                </div>

                                {/* Job Description */}
                                {job.jobDescription && (
                                    <section data-track-section="app_careers_job_apply_page_1" className="mt-6">
                                        <h2 className="text-lg font-semibold">Job Description</h2>
                                        <div
                                            className="mt-2 prose prose-sm max-w-none text-gray-800"
                                            dangerouslySetInnerHTML={{ __html: job.jobDescription }}
                                        />
                                    </section>
                                )}

                                {/* Requirements */}
                                {job.requirements && (
                                    <section data-track-section="app_careers_job_apply_page_2" className="mt-6">
                                        <h2 className="text-lg font-semibold">Requirements</h2>
                                        <div
                                            className="mt-2 prose prose-sm max-w-none text-gray-800"
                                            dangerouslySetInnerHTML={{ __html: job.requirements }}
                                        />
                                    </section>
                                )}

                                {/* Responsibilities */}
                                {job.responsibilities && (
                                    <section data-track-section="app_careers_job_apply_page_3" className="mt-6">
                                        <h2 className="text-lg font-semibold">Responsibilities</h2>
                                        <div
                                            className="mt-2 prose prose-sm max-w-none text-gray-800"
                                            dangerouslySetInnerHTML={{ __html: job.responsibilities }}
                                        />
                                    </section>
                                )}
                            </header>

                            <ApplyForm
                                defaultRole={job.title}
                                defaultLocation={job.location}
                                lockRole
                            />
                        </>
                    ) : state === "loading" ? (
                        <p className="text-gray-500" role="status">Loading this opening…</p>
                    ) : state === "failed" ? (
                        <>
                            <h1 className="text-3xl md:text-4xl font-bold mb-2">Unable to load this opening</h1>
                            <p>Please try again in a moment.</p>
                        </>
                    ) : (
                        <>
                            <h1 className="text-3xl md:text-4xl font-bold mb-2">Job not found</h1>
                            <p>
                                The opening you&apos;re looking for may have been filled or removed.
                            </p>
                        </>
                    )}
                </div>
            </div>
        </main>
    )
}
