import { Suspense } from "react"
import { pageMetadata } from "@/lib/seo"
import JobApply from "@/components/job-apply"

// One static page for every opening: /careers/apply?id=5. The opening loads in the browser (components/job-apply.tsx).
export const metadata = pageMetadata("/careers/apply", "Apply for a Role", "Apply for an open role at Advart Technologies in Coimbatore.")

export default function ApplyJobPage() {
    // The id comes from the query string, which Next reads inside a Suspense boundary on a static page.
    return (
        <Suspense>
            <JobApply />
        </Suspense>
    )
}
