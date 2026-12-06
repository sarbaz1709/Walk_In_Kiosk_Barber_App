import { BookingFlow } from "@/components/booking/BookingFlow";

// The public booking page (spec 3.1). The flow itself is a client component; this server
// page exists so the page gets the business name as its title (from the root layout).
export default function BookingPage() {
  return <BookingFlow />;
}
