import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";
import { AppointmentRequestForm } from "@/components/storefront/appointment-request-form";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";

const DESCRIPTION =
  "Share preferred dates and the purpose of your visit. Our client care team will confirm availability — submitting this form does not finalize or confirm a booking.";

export const metadata: Metadata = buildPageMetadata({
  title: "Book Appointment",
  description: DESCRIPTION,
  pathname: "/book-appointment",
});

export default function BookAppointmentPage() {
  return (
    <ContentPage
      eyebrow="Book appointment"
      title="Reserve atelier time."
      description={DESCRIPTION}
    >
      <AppointmentRequestForm />
    </ContentPage>
  );
}
