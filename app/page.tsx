"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { shop } from "@/config/shop";
import { Details } from "@/components/screens/Details";
import { Done } from "@/components/screens/Done";
import { ErrorScreen } from "@/components/screens/Error";
import { Service } from "@/components/screens/Service";
import { Time } from "@/components/screens/Time";
import { Welcome } from "@/components/screens/Welcome";
import { Banner } from "@/components/ui/Banner";
import { reloadWhenReachable, timeoutSignal, useOnline } from "@/lib/client";
import { todayDate } from "@/lib/time";
import type {
  BookingResult,
  CustomerField,
  KioskStatus,
  ServiceDTO,
  SlotDTO,
} from "@/components/screens/types";

type State =
  | { screen: "welcome" }
  | { screen: "service" }
  | { screen: "time"; serviceId: string; notice?: "taken" }
  | { screen: "details"; serviceId: string; slot: SlotDTO }
  | { screen: "done"; result: BookingResult }
  | { screen: "error" }
  | { screen: "notKiosk" };

type Action =
  | { type: "reset" }
  | { type: "start" }
  | { type: "back" }
  | { type: "pickService"; serviceId: string }
  | { type: "pickSlot"; slot: SlotDTO }
  | { type: "booked"; result: BookingResult }
  | { type: "taken" }
  | { type: "failed" }
  | { type: "notKiosk" };

function reducer(state: State, action: Action): State {
  // Not the registered iPad: stay on that message until the page is reloaded.
  if (state.screen === "notKiosk") return state;

  switch (action.type) {
    case "reset":
      return { screen: "welcome" };
    case "start":
      return { screen: "service" };
    case "pickService":
      return { screen: "time", serviceId: action.serviceId };
    case "pickSlot":
      return state.screen === "time"
        ? { screen: "details", serviceId: state.serviceId, slot: action.slot }
        : state;
    case "back":
      if (state.screen === "service") return { screen: "welcome" };
      if (state.screen === "time") return { screen: "service" };
      if (state.screen === "details") return { screen: "time", serviceId: state.serviceId };
      return state;
    // A booking can only finish on Details: ignore it if the customer has left.
    case "booked":
      return state.screen === "details" ? { screen: "done", result: action.result } : state;
    case "taken":
      return state.screen === "details"
        ? { screen: "time", serviceId: state.serviceId, notice: "taken" }
        : state;
    case "failed":
      return { screen: "error" };
    case "notKiosk":
      return { screen: "notKiosk" };
  }
}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`Request failed: ${status}`);
  }
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal: timeoutSignal() });
  if (!response.ok) throw new HttpError(response.status);
  return response.json();
}

// A 403 means this device isn't the registered kiosk; anything else is a normal failure.
function failureFor(error: unknown): Action {
  return error instanceof HttpError && error.status === 403
    ? { type: "notKiosk" }
    : { type: "failed" };
}

export default function KioskPage() {
  const [state, dispatch] = useReducer(reducer, { screen: "welcome" });
  const [status, setStatus] = useState<KioskStatus | null>(null);
  const [services, setServices] = useState<ServiceDTO[] | null>(null);
  const [slots, setSlots] = useState<SlotDTO[] | null>(null);
  const latestSlotsRequest = useRef(0);
  const screenBox = useRef<HTMLDivElement>(null);
  const online = useOnline();
  const { screen } = state;

  // A reload picks up the latest deploy. It only ever happens on Welcome, so
  // nobody loses a half-finished booking: after midnight, or after the iPad slept.
  const screenRef = useRef(screen);
  const loadedOn = useRef<string | null>(null); // the shop's date when this page loaded
  const wasHidden = useRef(false);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  // Screen readers: start each new screen at its heading.
  useEffect(() => {
    const heading = screenBox.current?.querySelector("h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  }, [screen]);

  useEffect(() => {
    loadedOn.current = todayDate();

    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        wasHidden.current = true;
      } else if (screenRef.current === "welcome") {
        reloadWhenReachable();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // On Welcome: load status and services, then poll the status every 60 s so
  // the open and closed states switch on their own.
  useEffect(() => {
    if (screen !== "welcome") return;

    const reloadIfDue = () => {
      const newDay = loadedOn.current !== null && todayDate() !== loadedOn.current;
      if (wasHidden.current || newDay) reloadWhenReachable();
    };
    reloadIfDue();

    const fail = (error: unknown) => dispatch(failureFor(error));
    getJson<KioskStatus>("/api/status").then(setStatus).catch(fail);
    getJson<{ services: ServiceDTO[] }>("/api/services")
      .then((data) => setServices(data.services))
      .catch(fail);

    const poll = setInterval(() => {
      reloadIfDue();
      if (!navigator.onLine) return; // the banner already shows; try again next minute
      getJson<KioskStatus>("/api/status")
        .then(setStatus)
        .catch((error: unknown) => {
          // A missed poll keeps the last known status. Only a 403 changes the screen.
          if (failureFor(error).type === "notKiosk") dispatch({ type: "notKiosk" });
        });
    }, 60_000);
    return () => clearInterval(poll);
  }, [screen]);

  // Idle reset: any tap or typing restarts the timer.
  useEffect(() => {
    if (screen === "welcome") return;

    const resetAfterIdle = () =>
      setTimeout(() => dispatch({ type: "reset" }), shop.kiosk.idleResetSec * 1000);

    let timer = resetAfterIdle();
    const restart = () => {
      clearTimeout(timer);
      timer = resetAfterIdle();
    };

    window.addEventListener("pointerdown", restart);
    window.addEventListener("input", restart);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", restart);
      window.removeEventListener("input", restart);
    };
  }, [screen]);

  // Done and Error return to Welcome on their own.
  useEffect(() => {
    if (screen !== "done" && screen !== "error") return;

    const seconds = screen === "done" ? shop.kiosk.doneResetSec : shop.kiosk.errorResetSec;
    const timer = setTimeout(() => dispatch({ type: "reset" }), seconds * 1000);
    return () => clearTimeout(timer);
  }, [screen]);

  async function loadSlots(serviceId: string) {
    const request = ++latestSlotsRequest.current;
    setSlots(null);
    try {
      const data = await getJson<{ slots: SlotDTO[] }>(
        `/api/slots?service=${encodeURIComponent(serviceId)}`,
      );
      if (request === latestSlotsRequest.current) setSlots(data.slots);
    } catch (error) {
      if (request === latestSlotsRequest.current) dispatch(failureFor(error));
    }
  }

  function pickService(serviceId: string) {
    dispatch({ type: "pickService", serviceId });
    loadSlots(serviceId);
  }

  function back() {
    if (state.screen === "details") loadSlots(state.serviceId);
    if (state.screen === "time") latestSlotsRequest.current++; // drop any pending response
    dispatch({ type: "back" });
  }

  async function book(
    serviceId: string,
    slot: SlotDTO,
    firstName: string,
    phone: string,
  ): Promise<CustomerField[] | undefined> {
    try {
      const response = await fetch("/api/book", {
        method: "POST",
        cache: "no-store",
        signal: timeoutSignal(),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service: serviceId, start: slot.start, firstName, phone }),
      });
      const body = await response.json();

      if (response.ok) {
        dispatch({ type: "booked", result: body });
        return;
      }
      if (response.status === 403) {
        dispatch({ type: "notKiosk" });
        return;
      }
      if (response.status === 409) {
        latestSlotsRequest.current++;
        setSlots(body.slots);
        dispatch({ type: "taken" });
        return;
      }
      if (response.status === 423) {
        dispatch({ type: "reset" }); // Welcome reloads and shows the closed state
        return;
      }
      if (response.status === 400) {
        const fields = (body.fields as string[]).filter(
          (field): field is CustomerField => field === "firstName" || field === "phone",
        );
        if (fields.length > 0) return fields;
      }
    } catch {
      // Network failure, a 10 s timeout or an unreadable response: handled below.
    }
    dispatch({ type: "failed" });
  }

  function renderScreen() {
    switch (state.screen) {
      case "welcome":
        return <Welcome status={status} onStart={() => dispatch({ type: "start" })} />;
      case "service":
        return <Service services={services} onPick={pickService} onBack={back} />;
      case "time": {
        const service = services?.find((candidate) => candidate.id === state.serviceId);
        return (
          <Time
            backLabel={service ? `${service.label} · ${service.priceLabel}` : "Back"}
            slots={slots}
            notice={state.notice}
            onPick={(slot) => dispatch({ type: "pickSlot", slot })}
            onBack={back}
          />
        );
      }
      case "details": {
        const { serviceId, slot } = state;
        const service = services?.find((candidate) => candidate.id === serviceId);
        return (
          <Details
            serviceLabel={service?.label ?? ""}
            slot={slot}
            offline={!online}
            onBook={(firstName, phone) => book(serviceId, slot, firstName, phone)}
            onBack={back}
          />
        );
      }
      case "done":
        return <Done result={state.result} onDismiss={() => dispatch({ type: "reset" })} />;
      case "error":
        return <ErrorScreen onRestart={() => dispatch({ type: "reset" })} />;
      case "notKiosk":
        return <ErrorScreen notKiosk />;
    }
  }

  return (
    <>
      {!online && <Banner />}
      <div
        key={screen}
        ref={screenBox}
        className="flex flex-1 flex-col animate-fade motion-reduce:animate-none"
      >
        {renderScreen()}
      </div>
    </>
  );
}
