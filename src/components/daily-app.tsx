"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Clock3, MapPin, Settings2 } from "lucide-react";
import { Providers, useApp, type ThemeMode } from "@/components/providers";
import { Splash } from "@/components/splash";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  businesses,
  categories,
  formatPrice,
  getBusiness,
  getService,
  t as tx,
  type Business,
  type Category,
  type Locale,
} from "@/lib/catalog";
import { hoursForDay, lisbonDateKey } from "@/lib/slots";

type View = "home" | "business" | "bookings" | "studio" | "offer" | "settings";

type Slot = { startsAt: string; endsAt: string; label: string; available: boolean };

type Appointment = {
  id: string;
  businessId: string;
  serviceId: string;
  customerName: string;
  customerEmail: string;
  startsAt: string;
  status: string;
  reminderSent: boolean;
};

type Mail = { id: string; kind: string; recipient: string; subject: string; body: string; createdAt: string };

const dayKeys = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

function upcomingDays(count: number): string[] {
  const days: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    days.push(lisbonDateKey(new Date(now.getTime() + i * 86_400_000)));
  }
  return days;
}

function formatWhen(iso: string, locale: Locale) {
  return new Date(iso).toLocaleString(locale === "pt" ? "pt-PT" : "en-GB", {
    timeZone: "Europe/Lisbon",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DailyApp() {
  return (
    <Providers>
      <Shell />
    </Providers>
  );
}

function Shell() {
  const [booted, setBooted] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    void fetch("/api/cron/reminders", { method: "POST" }).catch(() => undefined);
  }, []);

  return (
    <>
      {showSplash && <Splash onDone={() => { setShowSplash(false); setBooted(true); }} />}
      {booted && <Workspace />}
    </>
  );
}

function Workspace() {
  const { t } = useApp();
  const [view, setView] = useState<View>("home");
  const [businessId, setBusinessId] = useState<string | null>(null);
  const business = businessId ? getBusiness(businessId) : undefined;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button type="button" onClick={() => setView("home")} className="flex items-center gap-2 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-xs font-semibold text-primary-foreground">DW</span>
            <span>
              <span className="block font-heading text-lg leading-none">{t("appName")}</span>
              <span className="hidden text-xs text-muted-foreground sm:block">{t("tagline")}</span>
            </span>
          </button>
          <nav className="hidden items-center gap-1 md:flex">
            <NavButton active={view === "home" || view === "business"} onClick={() => setView("home")}>{t("navHome")}</NavButton>
            <NavButton active={view === "bookings"} onClick={() => setView("bookings")}>{t("navBookings")}</NavButton>
            <NavButton active={view === "studio"} onClick={() => setView("studio")}>{t("navStudio")}</NavButton>
            <NavButton active={view === "offer"} onClick={() => setView("offer")}>{t("navOffer")}</NavButton>
          </nav>
          <Button variant={view === "settings" ? "default" : "outline"} onClick={() => setView("settings")} aria-label={t("navSettings")}>
            <Settings2 />
            <span className="hidden sm:inline">{t("navSettings")}</span>
          </Button>
        </div>
        <div className="flex gap-1 overflow-x-auto px-4 pb-3 md:hidden">
          <NavButton active={view === "home" || view === "business"} onClick={() => setView("home")}>{t("navHome")}</NavButton>
          <NavButton active={view === "bookings"} onClick={() => setView("bookings")}>{t("navBookings")}</NavButton>
          <NavButton active={view === "studio"} onClick={() => setView("studio")}>{t("navStudio")}</NavButton>
          <NavButton active={view === "offer"} onClick={() => setView("offer")}>{t("navOffer")}</NavButton>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={view + (businessId ?? "")}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
          >
            {view === "home" && (
              <HomeView
                onOpen={(id) => {
                  setBusinessId(id);
                  setView("business");
                }}
              />
            )}
            {view === "business" && business && <BusinessView business={business} />}
            {view === "bookings" && <BookingsView />}
            {view === "studio" && <StudioView />}
            {view === "offer" && <OfferView />}
            {view === "settings" && <SettingsView />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
        <p>{t("developedBy")}</p>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-3">
          <a className="hover:text-foreground" href="https://ividi.dev/" target="_blank" rel="noopener noreferrer">https://ividi.dev/</a>
          <a className="hover:text-foreground" href="https://github.com/VidiPT89/" target="_blank" rel="noopener noreferrer">https://github.com/VidiPT89/</a>
        </p>
      </footer>
    </div>
  );
}

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm transition ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

function HomeView({ onOpen }: { onOpen: (id: string) => void }) {
  const { t, locale } = useApp();
  const [category, setCategory] = useState<Category | "all">("all");
  const list = businesses.filter((business) => category === "all" || business.category === category);

  return (
    <div className="space-y-8">
      <section className="grain overflow-hidden rounded-[2rem] border border-border bg-card px-6 py-10 sm:px-10">
        <p className="text-xs uppercase tracking-[0.22em] text-primary">{t("heroKicker")}</p>
        <h1 className="mt-4 max-w-2xl font-heading text-4xl leading-tight sm:text-6xl">{t("heroTitle")}</h1>
        <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">{t("heroLead")}</p>
        <p className="mt-6 text-xs text-muted-foreground">{t("sampleNote")}</p>
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.id)}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${category === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50"}`}
          >
            {tx(locale, item.label)}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((business, index) => (
          <motion.button
            key={business.id}
            type="button"
            onClick={() => onOpen(business.id)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            whileHover={{ y: -4 }}
            className="overflow-hidden rounded-3xl border border-border bg-card text-left shadow-sm"
          >
            <div
              className="grain flex h-36 items-end p-4"
              style={{ background: `linear-gradient(145deg, ${business.palette.from}, ${business.palette.to})`, color: business.palette.ink }}
            >
              <div>
                <p className="text-xs uppercase tracking-[0.18em] opacity-80">{tx(locale, business.neighborhood)}</p>
                <h2 className="font-heading text-2xl">{business.name}</h2>
              </div>
            </div>
            <div className="space-y-2 p-4">
              <p className="text-sm text-muted-foreground">{tx(locale, business.tagline)}</p>
              <p className="text-sm">
                {t("from")} {formatPrice(Math.min(...business.services.map((service) => service.priceCents)), locale)}
              </p>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function BusinessView({ business }: { business: Business }) {
  const { t, locale } = useApp();
  const days = useMemo(() => upcomingDays(8), []);
  const [serviceId, setServiceId] = useState(business.services[0]?.id ?? "");
  const [day, setDay] = useState(days[0] ?? "");
  const [slotResult, setSlotResult] = useState<{ key: string; slots: Slot[]; error: boolean } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const slotKey = `${business.id}:${serviceId}:${day}`;
  const slots = slotResult?.key === slotKey ? slotResult.slots : [];
  const slotState = !slotResult || slotResult.key !== slotKey ? "loading" : slotResult.error ? "error" : "ready";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState<Appointment | null>(null);
  const service = getService(business.id, serviceId);
  const hours = day ? hoursForDay(business, day) : null;

  useEffect(() => {
    if (!serviceId || !day) return;
    let cancelled = false;
    fetch(`/api/slots?businessId=${business.id}&serviceId=${serviceId}&day=${day}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("slots");
        return response.json() as Promise<{ slots: Slot[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        setSlotResult({ key: slotKey, slots: data.slots, error: false });
        setSelected(null);
      })
      .catch(() => {
        if (!cancelled) setSlotResult({ key: slotKey, slots: [], error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [business.id, serviceId, day, slotKey]);

  async function confirm() {
    if (!selected || !service) return;
    if (name.trim().length < 2 || !email.includes("@")) {
      setMessage(t("required"));
      return;
    }
    setMessage("");
    const response = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessId: business.id,
        serviceId,
        startsAt: selected,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        locale,
      }),
    });
    if (response.status === 409) {
      setMessage(t("slotTaken"));
      return;
    }
    if (response.status === 429) {
      setMessage(t("tooMany"));
      return;
    }
    if (!response.ok) {
      setMessage(t("error"));
      return;
    }
    const data = (await response.json()) as { appointment: Appointment };
    setDone(data.appointment);
  }

  if (done && service) {
    return (
      <section className="mx-auto max-w-lg rounded-[2rem] border border-border bg-card p-8 text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-primary">{t("confirmedTitle")}</p>
        <h1 className="mt-3 font-heading text-4xl">{business.name}</h1>
        <p className="mt-3 text-muted-foreground">{t("confirmedLead")}</p>
        <p className="mt-6 text-lg">{tx(locale, service.name)}</p>
        <p className="text-muted-foreground">{formatWhen(done.startsAt, locale)}</p>
        <p className="mt-2 text-sm text-muted-foreground">{done.customerName}</p>
        <p className="mt-4 text-sm">{t("code")}: {done.id.slice(0, 8)}</p>
        <Button className="mt-6" variant="outline" onClick={() => setDone(null)}>{t("bookAgain")}</Button>
      </section>
    );
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="min-w-0 space-y-5">
        <div
          className="grain rounded-[2rem] p-6 sm:p-8"
          style={{ background: `linear-gradient(145deg, ${business.palette.from}, ${business.palette.to})`, color: business.palette.ink }}
        >
          <p className="text-xs uppercase tracking-[0.18em] opacity-80">{tx(locale, business.neighborhood)}</p>
          <h1 className="mt-2 font-heading text-4xl sm:text-5xl">{business.name}</h1>
          <p className="mt-3 max-w-lg text-sm opacity-90 sm:text-base">{tx(locale, business.story)}</p>
          <p className="mt-4 flex items-center gap-2 text-sm opacity-90"><MapPin className="size-4" />{business.address}</p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5">
          <h2 className="font-heading text-2xl">{t("hours")}</h2>
          <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
            {business.hours.map((entry, index) => (
              <li key={dayKeys[index]} className="flex justify-between gap-3 border-b border-border/60 py-1">
                <span>{t(dayKeys[index])}</span>
                <span className="text-muted-foreground">{entry ? `${entry.open}–${entry.close}` : t("closedDay")}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="min-w-0 space-y-4 rounded-[2rem] border border-border bg-card p-5">
        <h2 className="font-heading text-2xl">{t("services")}</h2>
        <div className="grid gap-2">
          {business.services.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setServiceId(item.id)}
              className={`rounded-2xl border p-3 text-left transition ${serviceId === item.id ? "border-primary bg-accent" : "border-border hover:border-primary/40"}`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-medium">{tx(locale, item.name)}</span>
                <span>{formatPrice(item.priceCents, locale)}</span>
              </span>
              <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <Clock3 className="size-3.5" />
                {item.durationMinutes} {t("minutes")} · {tx(locale, item.description)}
              </span>
            </button>
          ))}
        </div>

        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium"><CalendarDays className="size-4" />{t("pickDay")}</p>
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible">
            {days.map((item) => {
              const label = new Date(`${item}T12:00:00`).toLocaleDateString(locale === "pt" ? "pt-PT" : "en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
              });
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setDay(item)}
                  className={`min-w-[4.6rem] shrink-0 rounded-2xl border px-3 py-2 text-sm ${day === item ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">{t("pickSlot")}</p>
          {!hours && <p className="text-sm text-muted-foreground">{t("closed")}</p>}
          {hours && slotState === "loading" && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
          {hours && slotState === "error" && <p className="text-sm text-destructive">{t("error")}</p>}
          {hours && slotState === "ready" && slots.filter((slot) => slot.available).length === 0 && (
            <p className="text-sm text-muted-foreground">{t("noSlots")}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {slots.map((slot) => (
              <button
                key={slot.startsAt}
                type="button"
                disabled={!slot.available}
                onClick={() => setSelected(slot.startsAt)}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  selected === slot.startsAt
                    ? "border-primary bg-primary text-primary-foreground"
                    : slot.available
                      ? "border-border hover:border-primary"
                      : "border-border text-muted-foreground line-through opacity-60"
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="name">{t("name")}</Label>
            <Input id="name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="email">{t("email")}</Label>
            <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="phone">{t("phone")}</Label>
            <Input id="phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          {message && <p className="text-sm text-destructive">{message}</p>}
          <Button size="lg" disabled={!selected} onClick={() => void confirm()}>{t("confirm")}</Button>
        </div>
      </section>
    </div>
  );
}

function BookingsView() {
  const { t, locale } = useApp();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  async function lookup() {
    setState("loading");
    const response = await fetch(`/api/appointments?email=${encodeURIComponent(email.trim())}`);
    if (!response.ok) {
      setState("error");
      return;
    }
    const data = (await response.json()) as { appointments: Appointment[] };
    setAppointments(data.appointments);
    setState("ready");
  }

  async function cancel(id: string) {
    const response = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (response.ok) await lookup();
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-heading text-4xl">{t("myBookings")}</h1>
      <p className="text-muted-foreground">{t("myBookingsLead")}</p>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void lookup();
        }}
      >
        <Input value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("email")} aria-label={t("email")} />
        <Button type="submit">{t("lookup")}</Button>
      </form>
      {state === "loading" && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
      {state === "error" && <p className="text-sm text-destructive">{t("error")}</p>}
      {state === "ready" && appointments.length === 0 && <p className="text-sm text-muted-foreground">{t("emptyBookings")}</p>}
      <div className="grid gap-3">
        {appointments.map((appointment) => {
          const business = getBusiness(appointment.businessId);
          const service = getService(appointment.businessId, appointment.serviceId);
          return (
            <article key={appointment.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-xl">{business?.name}</h2>
                  <p className="text-sm text-muted-foreground">{service ? tx(locale, service.name) : ""}</p>
                  <p className="mt-1 text-sm">{formatWhen(appointment.startsAt, locale)}</p>
                </div>
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  {appointment.status === "cancelled" ? t("cancelled") : t("confirmed")}
                </span>
              </div>
              {appointment.status === "confirmed" && (
                <Button className="mt-3" variant="outline" onClick={() => void cancel(appointment.id)}>{t("cancel")}</Button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function StudioView() {
  const { t, locale } = useApp();
  const [businessId, setBusinessId] = useState("");
  const [desk, setDesk] = useState<{ key: string; appointments: Appointment[]; outbox: Mail[]; error: boolean } | null>(null);
  const state = !desk || desk.key !== businessId ? "loading" : desk.error ? "error" : "ready";
  const appointments = desk?.key === businessId ? desk.appointments : [];
  const outbox = desk?.key === businessId ? desk.outbox : [];

  useEffect(() => {
    let cancelled = false;
    const query = businessId ? `?businessId=${businessId}` : "";
    fetch(`/api/studio${query}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("studio");
        return response.json() as Promise<{ appointments: Appointment[]; outbox: Mail[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        setDesk({ key: businessId, appointments: data.appointments, outbox: data.outbox, error: false });
      })
      .catch(() => {
        if (!cancelled) setDesk({ key: businessId, appointments: [], outbox: [], error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  return (
    <section className="space-y-5">
      <div>
        <h1 className="font-heading text-4xl">{t("studioTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t("studioLead")}</p>
      </div>
      <div className="flex gap-2 overflow-x-auto">
        <button type="button" onClick={() => setBusinessId("")} className={`rounded-full border px-3 py-1.5 text-sm ${businessId === "" ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
          {t("allBusinesses")}
        </button>
        {businesses.map((business) => (
          <button
            key={business.id}
            type="button"
            onClick={() => setBusinessId(business.id)}
            className={`rounded-full border px-3 py-1.5 text-sm ${businessId === business.id ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
          >
            {business.name}
          </button>
        ))}
      </div>
      {state === "loading" && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
      {state === "error" && <p className="text-sm text-destructive">{t("error")}</p>}
      {state === "ready" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h2 className="font-heading text-2xl">{t("appointments")}</h2>
            {appointments.length === 0 && <p className="mt-3 text-sm text-muted-foreground">{t("emptyAppointments")}</p>}
            <div className="mt-3 grid gap-2">
              {appointments.map((appointment) => {
                const business = getBusiness(appointment.businessId);
                const service = getService(appointment.businessId, appointment.serviceId);
                return (
                  <article key={appointment.id} className="rounded-2xl border border-border bg-card p-3 text-sm">
                    <p className="font-medium">{business?.name} · {service ? tx(locale, service.name) : ""}</p>
                    <p className="text-muted-foreground">{formatWhen(appointment.startsAt, locale)}</p>
                    <p>{appointment.customerName} · {appointment.customerEmail}</p>
                    <p className="text-xs text-muted-foreground">
                      {appointment.status === "cancelled" ? t("cancelled") : t("confirmed")}
                      {appointment.reminderSent ? ` · ${t("reminder")}` : ""}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
          <div>
            <h2 className="font-heading text-2xl">{t("outbox")}</h2>
            {outbox.length === 0 && <p className="mt-3 text-sm text-muted-foreground">{t("emptyOutbox")}</p>}
            <div className="mt-3 grid gap-2">
              {outbox.map((mail) => (
                <article key={mail.id} className="rounded-2xl border border-border bg-card p-3 text-sm">
                  <p className="text-xs uppercase tracking-wide text-primary">
                    {mail.kind === "reminder" ? t("reminder") : mail.kind === "cancellation" ? t("cancelled") : t("confirmation")}
                  </p>
                  <p className="font-medium">{mail.subject}</p>
                  <p className="text-muted-foreground">{mail.recipient}</p>
                  <p className="mt-2 whitespace-pre-line text-muted-foreground">{mail.body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function OfferView() {
  const { t } = useApp();
  return (
    <section className="space-y-6">
      <div className="max-w-2xl">
        <h1 className="font-heading text-4xl sm:text-5xl">{t("offerTitle")}</h1>
        <p className="mt-4 text-muted-foreground">{t("offerLead")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded-[1.6rem] border border-border bg-card p-6">
          <p className="font-heading text-4xl">{t("priceSetup")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t("priceSetupNote")}</p>
        </article>
        <article className="rounded-[1.6rem] border border-border bg-card p-6">
          <p className="font-heading text-4xl">{t("priceMonth")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t("priceMonthNote")}</p>
        </article>
      </div>
      <p className="text-sm">{t("fiveClients")}</p>
      <article className="rounded-[1.6rem] bg-primary p-6 text-primary-foreground">
        <h2 className="font-heading text-2xl">{t("advantageTitle")}</h2>
        <p className="mt-2 max-w-2xl text-sm opacity-90">{t("advantage")}</p>
        <a className="mt-4 inline-flex rounded-full bg-background px-4 py-2 text-sm text-foreground" href="https://ividi.dev/" target="_blank" rel="noopener noreferrer">
          {t("offerCta")}
        </a>
      </article>
    </section>
  );
}

function SettingsView() {
  const { t, locale, setLocale, theme, setTheme } = useApp();
  const themes: { id: ThemeMode; label: string }[] = [
    { id: "light", label: t("themeLight") },
    { id: "dark", label: t("themeDark") },
    { id: "system", label: t("themeSystem") },
  ];

  return (
    <section className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-heading text-4xl">{t("settingsTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t("settingsLead")}</p>
      </div>
      <div className="rounded-[1.6rem] border border-border bg-card p-5">
        <h2 className="font-heading text-2xl">{t("language")}</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Choice active={locale === "pt"} onClick={() => setLocale("pt")}>{t("languagePt")}</Choice>
          <Choice active={locale === "en"} onClick={() => setLocale("en")}>{t("languageEn")}</Choice>
        </div>
      </div>
      <div className="rounded-[1.6rem] border border-border bg-card p-5">
        <h2 className="font-heading text-2xl">{t("appearance")}</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {themes.map((item) => (
            <Choice key={item.id} active={theme === item.id} onClick={() => setTheme(item.id)}>{item.label}</Choice>
          ))}
        </div>
      </div>
    </section>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50"}`}
    >
      {children}
    </button>
  );
}
