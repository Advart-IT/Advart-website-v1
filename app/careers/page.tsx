import CareersList from "@/components/careers-list"
import OpenApplicationForm from "@/components/open-application-form"

// Static page; the open roles load in the browser (components/careers-list.tsx)
export default function CareersPage() {
  return (
    <main className="min-h-screen bg-[#F6F7F9] text-black mt-24 py-12 md:py-20">
      <div className="container mx-auto px-4 md:px-6">
        <section data-track-section="app_careers_page_1" className="text-center mb-16 md:mb-24">
          <h1 className="heading1 font-bold mb-0">
            Whom are we <span className="text-[#ffdc38]">looking</span> for?
          </h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto">
            Creatively Hungry and Unapologetically Adamant Hoomans!
          </p>
        </section>

        <CareersList />

        <section data-track-section="app_careers_page_2"
          aria-labelledby="open-application-title"
          className="max-w-3xl mx-auto mt-12"
        >
          <div className="mb-6 text-center">
            <h2 id="open-application-title" className="text-2xl md:text-3xl font-bold">
              Didn&apos;t find the right role?
            </h2>
            <p className="mt-2">
              Send us an open application and we&apos;ll reach out when there&apos;s a fit.
            </p>
          </div>

          <div className="rounded-lg border border-gray-200 p-6 bg-[#F6F7F9]">
            <OpenApplicationForm />
          </div>
        </section>
      </div>
    </main>
  )
}
