// config/shop.ts
export const shop = {
  name: "Jaribu Barbershop",
  timezone: "America/Edmonton",
  walkInsEnabled: true,          // false = kiosk shows "closed for today"

  // 24h "HH:mm". null = closed all day. lastStart = latest walk-in START time.
  hours: {
    mon: { open: "10:00", close: "21:00", lastStart: "20:30" },
    tue: { open: "10:00", close: "21:00", lastStart: "20:30" },
    wed: { open: "10:00", close: "21:00", lastStart: "20:30" },
    thu: { open: "10:00", close: "21:00", lastStart: "20:30" },
    fri: { open: "10:00", close: "21:00", lastStart: "20:30" },
    sat: { open: "10:00", close: "21:00", lastStart: "20:30" },
    sun: { open: "10:00", close: "21:00", lastStart: "20:30" },
  },

  // Fallback only if Setmore's API doesn't return blocked time.
  // e.g. { days: ["mon", "tue"], start: "13:00", end: "13:30" }
  breaks: [] as { days: string[]; start: string; end: string }[],

  slots: { stepMin: 15, bufferMin: 5, leadMin: 10, maxOptions: 6 },
  kiosk: { idleResetSec: 60, doneResetSec: 10, errorResetSec: 15, backByMin: 5 },

  bookingUrl: "https://jaribubarbershopltd.setmore.com/",  // QR code target

  // All of her Setmore services, with the names, prices and lengths from her booking
  // page. Order = order on screen: the six main walk-in services first, then the rest
  // in her Setmore order. setmoreKey is filled in during Part 3 (from the probe).
  // mock = used only when SETMORE_MODE=mock; in live mode price and length come from Setmore.
  services: [
    // Main walk-in services
    { id: "haircut",   label: "Barber basic",                                 setmoreKey: "", mock: { priceCents: 3500, durationMin: 30 } },
    { id: "skin-fade", label: "Skin fade",                                    setmoreKey: "", mock: { priceCents: 4500, durationMin: 45 } },
    { id: "buzz-cut",  label: "Buzz cut",                                     setmoreKey: "", mock: { priceCents: 2500, durationMin: 15 } },
    { id: "beard",     label: "Beard Trim & Line-up",                         setmoreKey: "", mock: { priceCents: 3000, durationMin: 23 } },
    { id: "kids",      label: "Kids haircut ( 5yrs to 10).",                  setmoreKey: "", mock: { priceCents: 3000, durationMin: 20 } },
    { id: "seniors",   label: "Seniors 65+ and clients with very fine hair",  setmoreKey: "", mock: { priceCents: 3000, durationMin: 20 } },
    // Everything else
    { id: "barber-basic-plus", label: "Barber basic plus",                    setmoreKey: "", mock: { priceCents: 3800, durationMin: 35 } },
    { id: "long-haircut",      label: "Men Long Haircut.",                    setmoreKey: "", mock: { priceCents: 4500, durationMin: 40 } },
    { id: "light-beard-trim",  label: "Light Beard Trim (without line-up)",   setmoreKey: "", mock: { priceCents: 2000, durationMin: 15 } },
    { id: "line-ups",          label: "Line-ups",                             setmoreKey: "", mock: { priceCents: 1500, durationMin: 5 } },
    { id: "turkish-wax",       label: "Turkish wax (Nose & Ears)",            setmoreKey: "", mock: { priceCents: 1000, durationMin: 5 } },
    { id: "ears-wax",          label: "Ears wax",                             setmoreKey: "", mock: { priceCents: 500,  durationMin: 5 } },
    { id: "nose-wax",          label: "Nose wax",                             setmoreKey: "", mock: { priceCents: 600,  durationMin: 5 } },
    { id: "shampoo",           label: "Shampoo",                              setmoreKey: "", mock: { priceCents: 500,  durationMin: 2 } },
    { id: "scalp-treatment",   label: "Scalp Treatment.",                     setmoreKey: "", mock: { priceCents: 1500, durationMin: 5 } },
    { id: "hair-treatment",    label: "Hair treatment",                       setmoreKey: "", mock: { priceCents: 3000, durationMin: 25 } },
    { id: "royal-king",        label: "Royal King treatment (facial)",        setmoreKey: "", mock: { priceCents: 4500, durationMin: 30 } },
    { id: "straight-razor",    label: "Straight Razor ( full face shaves)",   setmoreKey: "", mock: { priceCents: 4500, durationMin: 30 } },
    { id: "head-shave",        label: "Full Head shaves",                     setmoreKey: "", mock: { priceCents: 4500, durationMin: 30 } },
    { id: "hair-colour",       label: "Men Hair Colour",                      setmoreKey: "", mock: { priceCents: 5000, durationMin: 40 } },
    { id: "basic-plus-beard",  label: "barber basic plus & beard-trim lineup with hot-towel", setmoreKey: "", mock: { priceCents: 6800, durationMin: 60 } },
    { id: "perm",              label: "Men Perm",                             setmoreKey: "", mock: { priceCents: 16500, durationMin: 120 } },
  ],
} as const;
