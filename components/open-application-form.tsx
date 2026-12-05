"use client"

import { newAttemptId, trackEvent } from "@/lib/analytics"
import { apiErrorMessage, WEBSITE_API_URL } from "@/lib/api"
import type React from "react"
import { useRef, useState } from "react"
import ReCAPTCHA from "react-google-recaptcha"

function getSource() {
  if (typeof window === "undefined") return "Advart Careers Page"

  const params = new URLSearchParams(window.location.search)
  return params.get("utm_source") || params.get("source") || "Advart Careers Page"
}

type FormData = {
  firstName: string
  email: string
  role: string
  noticePeriod: string
  location: string
  experience: string
  currentCTC: string
  expectedCTC: string
  portfolio: string
  resumeUrl: string
  resumeFile?: File | null
}

const availableRoles = [
  "Video Editor",
  "Graphic Designer",
  "Social Media Manager",
  "Content Creator",
  "Influencer Marketing",
  "Brand Strategist",
  "Generalist",
  "UI/UX Designer",
  "UI/UX Developer",
  "Data Analyst",
  "SEO Specialist",
  "Copywriter",
  "Digital Marketer",
  "Human Resources",
  "Receptionist",
  "Shoot Stylist",
  "Photographer/Videographer",
  "Business Development Executive",
  "Client Handling",
  "Business Operations",
  "Motion Graphics Designer",
]

// unified control height
const CONTROL =
  "h-11 w-full px-3 text-sm border rounded-md border-gray-300 bg-white text-black focus:outline-none"
const BTN =
  "cursor-pointer rounded-md bg-black px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-black border border-black"

export default function OpenApplication() {
  const [form, setForm] = useState<FormData>({
    firstName: "",
    email: "",
    role: "",
    noticePeriod: "",
    location: "",
    experience: "",
    currentCTC: "",
    expectedCTC: "",
    portfolio: "",
    resumeUrl: "",
    resumeFile: null,
  })
  const inFlight = useRef(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState("")
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null)

  // supports both <input> and <select>
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (file) {
      // Validate file type
      if (file.type !== "application/pdf") {
        setError("Please upload a PDF file only")
        e.target.value = ""
        return
      }
      // Validate file size (5MB = 5 * 1024 * 1024 bytes)
      const maxSize = 5 * 1024 * 1024
      if (file.size > maxSize) {
        setError("File size must be less than 5MB")
        e.target.value = ""
        return
      }
    }
    setForm((prev) => ({ ...prev, resumeFile: file }))
  }

  const validateForm = (): boolean => {
    const required: (keyof FormData)[] = [
      "firstName",
      "email",
      "role",
      "noticePeriod",
      "location",
      "experience",
      "currentCTC",
      "expectedCTC",
    ]
    for (const f of required) {
      if (!String(form[f]).trim()) {
        setError(
          `Please fill in the ${String(f)
            .replace(/([A-Z])/g, " $1")
            .toLowerCase()} field`,
        )
        return false
      }
    }
    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(form.email)) {
      setError("Please enter a valid email address")
      return false
    }
    // numeric checks
    const numericFields: Array<keyof FormData> = ["experience", "currentCTC", "expectedCTC"]
    for (const nf of numericFields) {
      const v = form[nf]
      if (v && isNaN(Number(v))) {
        setError(`${String(nf).replace(/([A-Z])/g, " $1")} must be a number`)
        return false
      }
    }
    return true
  }

  const resetForm = () => {
    setForm({
      firstName: "",
      email: "",
      role: "",
      noticePeriod: "",
      location: "",
      experience: "",
      currentCTC: "",
      expectedCTC: "",
      portfolio: "",
      resumeUrl: "",
      resumeFile: null,
    })
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    if (inFlight.current || submitted) return
    inFlight.current = true
    const attempt = newAttemptId()
    trackEvent("job_application_submit", { form_name: "open_application" })
    setSubmitting(true)
    setError("")

    if (!validateForm()) {
      trackEvent("job_application_error", { form_name: "open_application", error_code: "validation_failed" })
      inFlight.current = false
      setSubmitting(false)
      return
    }

    if (!recaptchaToken && process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY) {
      setError("Please complete the reCAPTCHA")
      trackEvent("job_application_error", { form_name: "open_application", error_code: "validation_failed" })
      inFlight.current = false
      setSubmitting(false)
      return
    }

    // Validate file is uploaded
    if (!form.resumeFile) {
      setError("Please upload a resume PDF file")
      trackEvent("job_application_error", { form_name: "open_application", error_code: "validation_failed" })
      inFlight.current = false
      setSubmitting(false)
      return
    }

    // Build FormData with file
    const formData = new FormData()
    formData.append("name", form.firstName.trim())
    formData.append("email", form.email.trim())
    formData.append("role", form.role.trim())
    formData.append("location", form.location.trim())
    formData.append("experience", String(form.experience))
    formData.append("notice_period", form.noticePeriod)
    formData.append("current_ctc", String(form.currentCTC))
    formData.append("expected_ctc", String(form.expectedCTC))
    formData.append("portfolio_url", form.portfolio.trim() || "None")
    formData.append("source", getSource())
    formData.append("file", form.resumeFile)
    if (recaptchaToken) {
      formData.append("recaptchaToken", recaptchaToken)
    }

    try {
      // Straight to the careers API (the site is static); it checks the reCAPTCHA token itself.
      const res = await fetch(`${WEBSITE_API_URL}/public/apply`, {
        method: "POST",
        body: formData,
      })
      const json = await res.json().catch(() => null)
      if (res.ok) {
        trackEvent("job_application_success", { form_name: "open_application" }, { conversionId: attempt })
        if (form.resumeFile) trackEvent("resume_upload_success", { form_name: "open_application" }, { conversionId: attempt + ":resume" })
        setSubmitted(true)
        resetForm()
      } else {
        throw new Error(apiErrorMessage(json, "Submission failed"))
      }
    } catch (err) {
      trackEvent("job_application_error", { form_name: "open_application", error_code: "request_failed" })
      const msg = err instanceof Error ? err.message : "Unknown error"
      setError("Failed to submit application: " + msg)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const noticeOptions = [
    "Immediate",
    "7 days",
    "15 days",
    "30 days",
    "45 days",
    "60 days",
    "90 days",
    "Serving notice",
  ]

  return (
    <div>
      {submitted ? (
        <div className="text-center">
          <p className="text-black text-lg">✅ Your application has been submitted successfully!</p>
          <p className="text-gray-600 mt-2">We&apos;ll review your application and get back to you soon.</p>
        </div>
      ) : (
        <form data-clarity-mask="true" data-track-form="open_application" className="space-y-4" aria-label="Open job application form">
          {/* Name and Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="open-firstName" className="block text-sm font-medium text-gray-700 mb-1">
                Name <span className="text-black">*</span>
              </label>
              <input
                id="open-firstName"
                type="text"
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                required
                placeholder="Enter your full name"
                className={CONTROL}
              />
            </div>

            <div>
              <label htmlFor="open-email" className="block text-sm font-medium text-gray-700 mb-1">
                Email <span className="text-black">*</span>
              </label>
              <input
                id="open-email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
                placeholder="Enter your email"
                className={CONTROL}
              />
            </div>
          </div>

          {/* Role on left, Location on right */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="open-role" className="block text-sm font-medium text-gray-700 mb-1">
                Role <span className="text-black">*</span>
              </label>
              <select
                id="open-role"
                name="role"
                value={form.role}
                onChange={handleChange}
                required
                className={CONTROL}
              >
                <option value="" disabled>Select a role</option>
                {availableRoles.map((role) => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="open-location" className="block text-sm font-medium text-gray-700 mb-1">
                Location (City) <span className="text-black">*</span>
              </label>
              <input
                id="open-location"
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                required
                placeholder="Enter your location (city)"
                className={CONTROL}
              />
            </div>
          </div>

          {/* Experience on left, Notice Period on right */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="open-experience" className="block text-sm font-medium text-gray-700 mb-1">
                Experience (years) <span className="text-black">*</span>
              </label>
              <input
                id="open-experience"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                name="experience"
                value={form.experience}
                onChange={handleChange}
                required
                placeholder="Enter experience (years)"
                className={CONTROL}
              />
            </div>

            <div>
              <label htmlFor="open-noticePeriod" className="block text-sm font-medium text-gray-700 mb-1">
                Notice Period <span className="text-black">*</span>
              </label>
              <select
                id="open-noticePeriod"
                name="noticePeriod"
                value={form.noticePeriod}
                onChange={handleChange}
                required
                className={CONTROL}
              >
                <option value="" disabled>Select notice period</option>
                {noticeOptions.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="open-currentCTC" className="block text-sm font-medium text-gray-700 mb-1">
                Current CTC <span className="text-black">*</span>
              </label>
              <input
                id="open-currentCTC"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                name="currentCTC"
                value={form.currentCTC}
                onChange={handleChange}
                required
                placeholder="Enter current CTC"
                className={CONTROL}
              />
            </div>

            <div>
              <label htmlFor="open-expectedCTC" className="block text-sm font-medium text-gray-700 mb-1">
                Expected CTC <span className="text-black">*</span>
              </label>
              <input
                id="open-expectedCTC"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                name="expectedCTC"
                value={form.expectedCTC}
                onChange={handleChange}
                required
                placeholder="Enter expected CTC"
                className={CONTROL}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="open-portfolio" className="block text-sm font-medium text-gray-700 mb-1">
                Portfolio URL (optional)
              </label>
              <input
                id="open-portfolio"
                type="text"
                name="portfolio"
                value={form.portfolio}
                onChange={handleChange}
                placeholder="Enter your portfolio URL"
                className={CONTROL}
              />
            </div>

            <div>
              <label htmlFor="open-resumeFile" className="block text-sm font-medium text-gray-700 mb-1">
                Resume <span className="text-black">*</span>
              </label>
              <div>
                <input
                  ref={fileInputRef}
                  id="open-resumeFile"
                  type="file"
                  name="resumeFile"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={BTN}
                >
                  Choose file
                </button>
                {form.resumeFile && (
                  <p className="mt-2 text-sm text-gray-600">Selected: {form.resumeFile.name}</p>
                )}
              </div>
            </div>
          </div>

          {process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY && (
            <div className="flex justify-center my-4">
              <ReCAPTCHA
                sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY}
                onChange={(token) => setRecaptchaToken(token)}
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-black border border-black disabled:opacity-50 focus:outline-none"
          >
            {submitting ? "Submitting..." : "Submit Application"}
          </button>

          {error && (
            <div role="alert" className="mt-3 p-4 bg-white border border-gray-300 rounded-md">
              <p className="text-black text-sm">{"❌ "}{error}</p>
            </div>
          )}
        </form>
      )}
    </div>
  )
}
