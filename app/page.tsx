"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError, getCatalog, getDays, postBooking } from "@/components/booking/client";
import { DetailsStep, type DetailsProblem } from "@/components/booking/DetailsStep";
import { DoneStep } from "@/components/booking/DoneStep";
import { ErrorStep } from "@/components/booking/ErrorStep";
import { ServiceStep } from "@/components/booking/ServiceStep";
import { StaffStep } from "@/components/booking/StaffStep";
import { TimeStep } from "@/components/booking/TimeStep";
import type {
  BookingSummary,
  Catalog,
  DayDTO,
  Shell,
  SlotDTO,
  StaffChoice,
} from "@/components/booking/types";
import { contactLine } from "@/lib/format";

// The public booking flow (spec sections 3.1 and 11). One page; the steps are a stack.
// Each forward move pushes a browser history entry, so the phone's back button and the
// on-screen back arrow both go back one step. Done and Error replace the top instead.
type Step =
  | { step: "service" }
  | { step: "staff"; serviceId: string }
  | { step: "time"; serviceId: string; staffId: StaffChoice; notice?: "taken" }
  | { step: "details"; serviceId: string; staffId: StaffChoice; slot: SlotDTO; when: string }
  | { step: "done"; result: BookingSummary }
  | { step: "error"; kind: "server" | "rate" };

const START: Step[] = [{ step: "service" }];

export default function BookingPage() {
  const [stack, setStack] = useState<Step[]>(START);
  const stackRef = useRef(stack);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [days, setDays] = useState<DayDTO[] | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const daysRequest = useRef(0);
  const pendingTop = useRef<Step | null>(null); // replaces the step we go back to
  const stepBox = useRef<HTMLDivElement>(null);
  const current = stack[stack.length - 1];

  function commit(next: Step[]) {
    stackRef.current = next;
    setStack(next);
  }

  function forward(next: Step) {
    window.history.pushState({ i: stackRef.current.length }, "");
    commit([...stackRef.current, next]);
  }

  function replaceTop(next: Step) {
    commit([...stackRef.current.slice(0, -1), next]);
  }

  const back = () => window.history.back();

  function fail(error: unknown) {
    if (error instanceof ApiError && error.code === "BOOKING_CLOSED") return startOver();
    const rate = error instanceof ApiError && error.status === 429;
    replaceTop({ step: "error", kind: rate ? "rate" : "server" });
  }

  function loadCatalog() {
    setCatalog(null);
    getCatalog().then(setCatalog, (error: unknown) => replaceTop({
      step: "error",
      kind: error instanceof ApiError && error.status === 429 ? "rate" : "server",
    }));
  }

  // Back to the first step with a fresh catalog (Start over, or booking was turned off).
  function startOver() {
    const depth = stackRef.current.length - 1;
    if (depth > 0) window.history.go(-depth); // popstate trims the stack to the first step
    else commit(START);
    loadCatalog();
  }

  function loadDays(serviceId: string, staffId: StaffChoice) {
    const request = ++daysRequest.current;
    setDays(null);
    getDays(serviceId, staffId).then(
      (fresh) => request === daysRequest.current && setDays(fresh),
      (error: unknown) => request === daysRequest.current && fail(error),
    );
  }

  // First load: mark the first history entry and fetch the catalog.
  useEffect(() => {
    window.history.replaceState({ i: 0 }, "");
    getCatalog().then(setCatalog, (error: unknown) =>
      commit([{ step: "error", kind: error instanceof ApiError && error.status === 429 ? "rate" : "server" }]),
    );
  }, []);

  // Browser back (also used by the on-screen back arrow).
  useEffect(() => {
    function onPopState(event: PopStateEvent) {
      const i = typeof event.state?.i === "number" ? event.state.i : 0;
      const replacement = pendingTop.current;
      pendingTop.current = null;
      if (i >= stackRef.current.length) return; // browser forward: not supported, stay put

      const next = stackRef.current.slice(0, i + 1);
      if (replacement) next[i] = replacement;
      commit(next);
      const top = next[i];
      if (top.step === "time" && !top.notice) {
        daysRequest.current++; // drop any pending answer
        loadDays(top.serviceId, top.staffId);
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // loadDays only uses refs and state setters, so registering once is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each new step starts at the top, with screen readers on its heading.
  useEffect(() => {
    window.scrollTo(0, 0);
    const heading = stepBox.current?.querySelector("h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  }, [current]);

  function pickService(serviceId: string) {
    const service = catalog?.services.find((candidate) => candidate.id === serviceId);
    if (!service) return;
    if (service.staffIds.length === 1) return goToTime(serviceId, service.staffIds[0]);
    forward({ step: "staff", serviceId });
  }

  function goToTime(serviceId: string, staffId: StaffChoice) {
    setSelectedDate(null);
    loadDays(serviceId, staffId);
    forward({ step: "time", serviceId, staffId });
  }

  async function book(
    step: Extract<Step, { step: "details" }>,
    name: string,
    phone: string,
  ): Promise<DetailsProblem | void> {
    try {
      const result = await postBooking({
        service: step.serviceId,
        staff: step.staffId,
        start: step.slot.start,
        name,
        phone,
      });
      replaceTop({ step: "done", result });
    } catch (error) {
      if (error instanceof ApiError && error.code === "SLOT_TAKEN" && Array.isArray(error.body?.days)) {
        daysRequest.current++;
        setDays(error.body.days as DayDTO[]);
        pendingTop.current = { step: "time", serviceId: step.serviceId, staffId: step.staffId, notice: "taken" };
        back();
        return;
      }
      if (error instanceof ApiError && error.code === "PHONE_LIMIT") return { phoneLimit: true };
      if (error instanceof ApiError && error.code === "INVALID_INPUT") {
        const fields = (Array.isArray(error.body?.fields) ? error.body.fields : []).filter(
          (field): field is "name" | "phone" => field === "name" || field === "phone",
        );
        if (fields.length > 0) return { fields };
      }
      fail(error);
    }
  }

  const shell: Shell = catalog
    ? { businessName: catalog.business.name, contactLine: contactLine(catalog.business.contactPhoneLabel) }
    : {};
  const serviceName = (id: string) => catalog?.services.find((s) => s.id === id)?.name ?? "";
  const staffName = (id: StaffChoice) =>
    id === "any" ? "anyone available" : (catalog?.staff.find((s) => s.id === id)?.name ?? "");

  function renderStep() {
    switch (current.step) {
      case "service":
        return <ServiceStep shell={shell} catalog={catalog} onPick={pickService} />;
      case "staff": {
        const { serviceId } = current;
        const ids = catalog?.services.find((s) => s.id === serviceId)?.staffIds ?? [];
        const staff = (catalog?.staff ?? []).filter((person) => ids.includes(person.id));
        return (
          <StaffStep shell={shell} staff={staff} onPick={(staffId) => goToTime(serviceId, staffId)} onBack={back} />
        );
      }
      case "time": {
        const { serviceId, staffId } = current;
        return (
          <TimeStep
            shell={shell}
            days={days}
            selectedDate={selectedDate}
            maxDaysAhead={catalog?.business.maxDaysAhead ?? 30}
            notice={current.notice}
            onSelectDate={setSelectedDate}
            onPick={(slot: SlotDTO, day: DayDTO) => {
              setSelectedDate(day.date);
              forward({ step: "details", serviceId, staffId, slot, when: `${day.label}, ${day.dateLabel} · ${slot.label}` });
            }}
            onBack={back}
          />
        );
      }
      case "details": {
        const step = current;
        return (
          <DetailsStep
            shell={shell}
            title={`${serviceName(step.serviceId)} with ${staffName(step.staffId)}`}
            when={step.when}
            timeLabel={step.slot.label}
            onBook={(name, phone) => book(step, name, phone)}
            onBack={back}
          />
        );
      }
      case "done":
        return <DoneStep shell={shell} result={current.result} />;
      case "error":
        return <ErrorStep shell={shell} kind={current.kind} onRestart={startOver} />;
    }
  }

  return (
    <div
      key={stack.length + current.step}
      ref={stepBox}
      className="flex flex-1 flex-col animate-fade motion-reduce:animate-none"
    >
      {renderStep()}
    </div>
  );
}
