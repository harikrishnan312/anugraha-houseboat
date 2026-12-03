"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import LogoutButton from "@/components/LogoutButton";

type Boat = { _id: string; boatName: string; totalRooms: number; status: string };
type Booking = {
  _id: string; houseboatId: Boat | string; bookingDate: string; bookingType: string;
  roomsBooked: number; clientName: string; mobile: string; totalAmount: number;
  advanceAmount: number; balanceAmount: number; isAgent: boolean; agentName?: string;
  underWhom?: string; status: string; checkInStatus?: boolean; description?: string; count: number; cruiseType: string; createdBy?: string | null;
};
type Availability = { houseboat: Boat; totalRooms: number; bookedRooms: number; availableRooms: number; bookingType: string };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

export default function Dashboard() {
  const [date, setDate] = useState(today());
  const [boats, setBoats] = useState<Boat[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [availabilityData, setAvailabilityData] = useState<{
    "totalFleetRooms": number,
    "totalBookedRooms": number,
    "availableFleetRooms": number,
  } | null>(null);
  const [tab, setTab] = useState("dashboard");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showBooking, setShowBooking] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [showBoat, setShowBoat] = useState(false);
  const [editingBoat, setEditingBoat] = useState<Boat | null>(null);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);

  const [bookingForm, setBookingForm] = useState({
    houseboatId: "", bookingDate: today(), bookingType: "sharing", roomsBooked: "1",
    clientName: "", mobile: "", totalAmount: "0", advanceAmount: "0",
    isAgent: true, agentName: "", underWhom: "", checkInStatus: false, description: "", count: 1, cruiseType: "day_cruise"
  });
  const [boatForm, setBoatForm] = useState({ boatName: "", totalRooms: "1", status: "active" });

  const load = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const [b, a, h] = await Promise.all([
        fetch(`/api/bookings?date=${date}`).then(r => r.json()),
        fetch(`/api/availability?date=${date}`).then(r => r.json()),
        fetch("/api/houseboats").then(r => r.json())
      ]);
      if (!b.success || !a.success || !h.success) throw new Error(b.message || a.message || h.message || "Unable to load data");
      setBookings(b.data);
      setAvailability(a.data.houseboats);
      setAvailabilityData(a.data);
      setBoats(h.data);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to load data");
    } finally { setLoading(false); }
  }, [date]);

  useEffect(() => { void load(); }, [load]);

  const stats = useMemo(() => {
    const totalRooms = availabilityData?.totalFleetRooms || 0;
    const bookedRooms = availabilityData?.totalBookedRooms || 0;
    return {
      boats: availability?.length, totalRooms, bookedRooms,
      availableRooms: availabilityData?.availableFleetRooms || 0,
      individual: bookings.filter(x => x.status === "confirmed" && x.bookingType === "individual").length,
      sharing: bookings.filter(x => x.status === "confirmed" && x.bookingType === "sharing").length
    };
  }, [availability, bookings]);

  async function submitBooking(e: React.FormEvent) {
    try {

      e.preventDefault();
      setMessage("");
      setLoadingSubmit(true);

      const isEditing = !!editingBookingId;

      const payload = {
        ...bookingForm,
        roomsBooked: Number(bookingForm.roomsBooked),
        totalAmount: Number(bookingForm.totalAmount),
        advanceAmount: Number(bookingForm.advanceAmount),
      };

      const res = await fetch(
        isEditing
          ? `/api/bookings/${editingBookingId}`
          : "/api/bookings",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await res.json();

      if (!res.ok) {
        window.alert(result.message || "Booking failed");
        setLoadingSubmit(false);
        setMessage(result.message || "Booking failed");
        return;
      }

      setShowBooking(false);
      setEditingBookingId(null);

      setBookingForm({
        ...bookingForm,
        clientName: "",
        mobile: "",
        totalAmount: "0",
        advanceAmount: "0",
      });

      await load();

      setLoadingSubmit(false);
      setMessage(
        isEditing
          ? "Booking updated successfully"
          : "Booking created successfully"
      );
    } catch (error) {
      console.error("Error submitting booking:", error);
      setMessage(error instanceof Error ? error.message : "Booking failed");
      setLoadingSubmit(false);
    }
  }

  async function submitBoat(e: React.FormEvent) {
    try {
      e.preventDefault();
      setLoadingSubmit(true);
      setMessage("");

      const url = editingBoat ? `/api/houseboats/${editingBoat._id}` : "/api/houseboats";
      const res = await fetch(url, {
        method: editingBoat ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...boatForm, totalRooms: Number(boatForm.totalRooms) })
      });

      const result = await res.json();

      if (!res.ok) { setMessage(result.message || "Unable to save houseboat"); return; }
      setShowBoat(false); setEditingBoat(null);
      setBoatForm({ boatName: "", totalRooms: "1", status: "active" });

      await load(); setMessage("Houseboat saved");
      setLoadingSubmit(false);
    } catch (error) {
      console.error("Error submitting houseboat:", error);
      setMessage(error instanceof Error ? error.message : "Failed to save houseboat");
      setLoadingSubmit(false);
    }

  }

  async function cancelBooking(id: string) {
    if (!window.confirm("Cancel this booking? Its rooms will become available.")) return;
    const res = await fetch(`/api/bookings/${id}/cancel`, { method: "POST" });
    const result = await res.json();
    if (!res.ok) { setMessage(result.message || "Cancellation failed"); return; }
    await load(); setMessage("Booking cancelled");

  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function editBooking(b: any) {
    setEditingBookingId(b._id);
    setBookingForm({
      bookingType: b.bookingType,
      roomsBooked: String(b.roomsBooked),
      clientName: b.clientName,
      mobile: b.mobile,
      totalAmount: String(b.totalAmount),
      advanceAmount: String(b.advanceAmount),
      isAgent: b.isAgent, agentName: b.agentName || "",
      underWhom: b.underWhom || "",
      checkInStatus: b.checkInStatus || false,
      description: b.description || "",
      count: b.count || 1,
      cruiseType: b.cruiseType || "day_cruise",
      bookingDate: b.bookingDate?.slice(0, 10),
      houseboatId: b.houseboatId?._id || b.houseboatId || "",
    });
    setShowBooking(true);
  }

  async function deleteBoat(id: string) {
    if (!window.confirm("Delete this houseboat? Houseboats with booking history cannot be deleted.")) return;
    const res = await fetch(`/api/houseboats/${id}`, { method: "DELETE" });
    const result = await res.json();
    if (!res.ok) { setMessage(result.message || "Delete failed"); return; }
    await load(); setMessage("Houseboat deleted");
  }

  const nav = ["dashboard", "bookings", "houseboats", "reports"];
  return <main className="min-h-screen">
    <header className="bg-slate-950 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-2xl shadow-lg shadow-cyan-500/30">
            🚤
          </div>
          <div>
            <h1 className="bg-gradient-to-r from-white via-cyan-100 to-cyan-300 bg-clip-text text-2xl font-bold text-transparent">
              Anugraha Houseboat Manager
            </h1>
          </div>
        </div>

        {/* Nav tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-800/60 p-1.5 ring-1 ring-white/10 backdrop-blur">
            {nav.map((n) => {
              const icons: Record<string, string> = {
                dashboard: "📊",
                bookings: "📅",
                houseboats: "🚤",
                reports: "📈",
                settings: "⚙️",
              };
              const active = tab === n;

              return (
                <button
                  key={n}
                  onClick={() => setTab(n)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm capitalize transition active:scale-95 ${active
                    ? "bg-gradient-to-r from-cyan-400 to-blue-500 font-semibold text-slate-950 shadow-lg shadow-cyan-500/30"
                    : "text-slate-300 hover:bg-slate-700/70 hover:text-white"
                    }`}
                >
                  <span>{icons[n] ?? "•"}</span>
                  {n}
                </button>
              );
            })}
          </div>
          <LogoutButton />
        </div>
      </div>
    </header>
    <div className="mx-auto max-w-7xl px-5 py-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {/* Title */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-xl text-white shadow-md shadow-cyan-200">
            {{ dashboard: "📊", bookings: "📅", houseboats: "🚤", reports: "📈", settings: "⚙️" }[tab as string] ?? "📋"}
          </div>
          <div>
            <h2 className="bg-gradient-to-r from-slate-900 to-blue-700 bg-clip-text text-xl font-bold capitalize text-transparent">
              {tab}
            </h2>
            <p className="text-sm text-slate-500">Manage daily operations and room availability</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm">📆</span>
            <input
              aria-label="Selected date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm font-medium text-slate-700 shadow-sm transition focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-200"
            />
          </div>

          <button
            onClick={() => {
              setBookingForm({ ...bookingForm, bookingDate: date, houseboatId: boats[0]?._id || "" });
              setShowBooking(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-cyan-200 transition hover:from-cyan-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-300 active:scale-95"
          >
            <span className="text-base leading-none">+</span> New booking
          </button>

          {tab === "houseboats" && (
            <button
              onClick={() => {
                setEditingBoat(null);
                setBoatForm({ boatName: "", totalRooms: "1", status: "active" });
                setShowBoat(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-fuchsia-200 transition hover:from-violet-600 hover:to-fuchsia-700 focus:outline-none focus:ring-2 focus:ring-fuchsia-300 active:scale-95"
            >
              <span className="text-base leading-none">+</span> Houseboat
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3 text-sm text-amber-900 shadow-sm">
          <span className="text-base">⚠️</span>
          <p className="flex-1 font-medium">{message}</p>
        </div>
      )}

      {loading && (
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-cyan-50 px-3 py-1.5 text-sm font-medium text-cyan-700 ring-1 ring-cyan-200">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-cyan-300 border-t-cyan-600" />
          Loading…
        </div>
      )}

      {tab === "dashboard" && <>
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Houseboats", value: stats.boats, icon: "🚤", gradient: "from-cyan-500 to-blue-600", shadow: "shadow-cyan-200" },
            { label: "Total rooms", value: stats.totalRooms, icon: "🏨", gradient: "from-indigo-500 to-violet-600", shadow: "shadow-indigo-200" },
            { label: "Booked rooms", value: stats.bookedRooms, icon: "🛏️", gradient: "from-amber-400 to-orange-500", shadow: "shadow-amber-200" },
            { label: "Available rooms", value: stats.availableRooms, icon: "✅", gradient: "from-emerald-400 to-teal-600", shadow: "shadow-emerald-200" },
            { label: "Individual", value: stats.individual, icon: "🧍", gradient: "from-sky-400 to-blue-500", shadow: "shadow-sky-200" },
            { label: "Sharing", value: stats.sharing, icon: "👥", gradient: "from-fuchsia-500 to-pink-600", shadow: "shadow-fuchsia-200" },
          ].map((card) => (
            <div
              key={card.label}
              className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.gradient} p-4 text-white shadow-lg ${card.shadow} transition hover:-translate-y-0.5 hover:shadow-xl`}
            >
              {/* Decorative circles */}
              <div className="absolute -right-4 -top-4 h-16 w-16 rounded-full bg-white/15" />
              <div className="absolute -bottom-6 -right-2 h-14 w-14 rounded-full bg-white/10" />

              <div className="relative">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-white/90">{card.label}</p>
                  <span className="text-lg">{card.icon}</span>
                </div>
                <p className="mt-2 text-3xl font-bold tracking-tight">{card.value}</p>
              </div>
            </div>
          ))}
        </section>
        <section className="mt-7 grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Header */}
            <div className="flex items-center justify-between bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 px-5 py-4 text-white">
              <h3 className="text-base font-bold">🚤 Houseboat availability</h3>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
                {availability.length} boats
              </span>
            </div>

            <div className="space-y-3 p-4">
              {availability.map((x) => {
                const percent = x.totalRooms ? Math.round((x.bookedRooms / x.totalRooms) * 100) : 0;
                const isFull = x.totalRooms > 0 && x.availableRooms === 0;
                const isFilling = percent >= 60 && !isFull;

                const bar = isFull
                  ? "from-red-400 to-rose-500"
                  : isFilling
                    ? "from-amber-400 to-orange-500"
                    : "from-emerald-400 to-teal-500";

                const roomsBadge = isFull
                  ? "bg-red-100 text-red-700 ring-red-200"
                  : isFilling
                    ? "bg-amber-100 text-amber-700 ring-amber-200"
                    : "bg-emerald-100 text-emerald-700 ring-emerald-200";

                const typeBadge =
                  x.bookingType === "available"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : "bg-indigo-50 text-indigo-700 ring-indigo-200";

                return (
                  <div
                    key={x.houseboat._id}
                    className="rounded-xl border border-slate-100 bg-gradient-to-br from-white to-slate-50 p-4 transition hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-sm font-bold text-white shadow">
                          {(x.houseboat.boatName || "?").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">{x.houseboat.boatName}</p>
                          <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ring-1 ${typeBadge}`}>
                            {x.bookingType === "available" ? "Available" : `${x.bookingType} booking`}
                          </span>
                        </div>
                      </div>

                      <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${roomsBadge}`}>
                        {isFull ? "Full" : `${x.availableRooms}/${x.totalRooms} available`}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3">
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${bar}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-500">
                        <span>🛏️ {x.bookedRooms} booked</span>
                        <span>{percent}% occupied</span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {availability.length === 0 && (
                <div className="py-8 text-center">
                  <p className="text-3xl">⛵</p>
                  <p className="mt-2 text-sm text-slate-500">No active houseboats. Add a houseboat to get started.</p>
                </div>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 font-bold">Bookings for {date}</h3>
            <BookingList bookings={bookings} cancelBooking={cancelBooking} editBooking={editBooking} />
          </div>
        </section>
      </>}

      {tab === "bookings" && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="mb-4 font-bold">Bookings for selected date</h3><BookingList bookings={bookings} cancelBooking={cancelBooking} editBooking={editBooking} /></section>}

      {tab === "houseboats" && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 px-5 py-4 text-white">
            <h3 className="text-base font-bold">🚤 Houseboats</h3>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
              {boats.length} total
            </span>
          </div>

          <div className="overflow-x-auto p-2 sm:p-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="rounded-l-lg p-3">Name</th>
                  <th className="p-3">Rooms</th>
                  <th className="p-3">Status</th>
                  <th className="rounded-r-lg p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {boats.map((b) => {
                  const active = b.status === "active" || b.status === "available";
                  return (
                    <tr key={b._id} className="border-b border-slate-100 transition last:border-0 hover:bg-cyan-50/50">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-sm font-bold text-white shadow">
                            {(b.boatName || "?").charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-800">{b.boatName}</span>
                        </div>
                      </td>

                      <td className="p-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-200">
                          🛏️ {b.totalRooms}
                        </span>
                      </td>

                      <td className="p-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${active
                            ? "bg-emerald-100 text-emerald-700 ring-emerald-200"
                            : "bg-amber-100 text-amber-700 ring-amber-200"
                            }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-amber-500"}`} />
                          {b.status}
                        </span>
                      </td>

                      <td className="p-3">
                        <div className="flex gap-2">
                          <button
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-blue-600 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-blue-300 active:scale-95"
                            onClick={() => {
                              setEditingBoat(b);
                              setBoatForm({ boatName: b.boatName, totalRooms: String(b.totalRooms), status: b.status });
                              setShowBoat(true);
                            }}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            Edit
                          </button>

                          <button
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-300 active:scale-95"
                            onClick={() => {
                              if (window.confirm(`Delete "${b.boatName}"?`)) deleteBoat(b._id);
                            }}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {boats.length === 0 && (
              <div className="py-10 text-center">
                <p className="text-3xl">⛵</p>
                <p className="mt-2 text-sm text-slate-500">No houseboats found.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "reports" && <Reports date={date} />}

      {showBooking && <Modal title={editingBookingId ? "Edit booking" : "Create booking"} close={() => {
        setShowBooking(false)
        setBookingForm({
          houseboatId: "", bookingDate: today(), bookingType: "sharing", roomsBooked: "1",
          clientName: "", mobile: "", totalAmount: "0", advanceAmount: "0",
          isAgent: false, agentName: "", underWhom: "", checkInStatus: false, description: "", count: 1, cruiseType: "day_cruise"
        });
        setMessage(""); setEditingBookingId(null);
      }}><form onSubmit={submitBooking} className="grid gap-3 sm:grid-cols-2">
          <Field label="Houseboat"><select required={bookingForm.bookingType === "individual" || bookingForm.bookingType === ""} value={bookingForm.houseboatId} onChange={e => setBookingForm({ ...bookingForm, houseboatId: e.target.value })} className="field"><option value="">Select houseboat</option>{boats.filter(b => b.status === "active").map(b => <option key={b._id} value={b._id}>{b.boatName} ({b.totalRooms} rooms)</option>)}</select></Field>
          <Field label="Booking date"><input required type="date" value={bookingForm.bookingDate} onChange={e => setBookingForm({ ...bookingForm, bookingDate: e.target.value })} className="field" /></Field>
          <Field label="Booking type"><select value={bookingForm.bookingType} onChange={e => setBookingForm({ ...bookingForm, bookingType: e.target.value, roomsBooked: e.target.value === "individual" ? String(boats.find(b => b._id === bookingForm.houseboatId)?.totalRooms || 1) : "1" })} className="field"><option value="sharing">Sharing</option><option value="individual">Individual (entire boat)</option></select></Field>
          <Field label="Cruise type"><select value={bookingForm.cruiseType} onChange={e => setBookingForm({ ...bookingForm, cruiseType: e.target.value })} className="field">
            <option value="day_cruise">Day Cruise</option>
            <option value="over_night">Over Night</option>
            <option value="deluxe">Deluxe</option>
            <option value="premium">Premium</option>
          </select></Field>
          <Field label="Rooms"><input required min="1" type="number" value={bookingForm.roomsBooked} disabled={bookingForm.bookingType === "individual"} onChange={e => setBookingForm({ ...bookingForm, roomsBooked: e.target.value })} className="field" /></Field>
          <Field label="Customer name"><input value={bookingForm.clientName} onChange={e => setBookingForm({ ...bookingForm, clientName: e.target.value })} className="field" /></Field>
          <Field label="Total amount"><input required min="0" type="number" value={bookingForm.totalAmount} onChange={e => setBookingForm({ ...bookingForm, totalAmount: e.target.value })} className="field" /></Field>
          <Field label="Mobile"><input value={bookingForm.mobile} onChange={e => setBookingForm({ ...bookingForm, mobile: e.target.value })} className="field" /></Field>
          <Field label="Advance amount"><input required min="0" type="number" value={bookingForm.advanceAmount} onChange={e => setBookingForm({ ...bookingForm, advanceAmount: e.target.value })} className="field" /></Field>
          <Field label="Description"><input value={bookingForm.description} onChange={e => setBookingForm({ ...bookingForm, description: e.target.value })} className="field" /></Field>
          <Field label="No.of Persons"><input required type="number" value={bookingForm.count} onChange={e => setBookingForm({ ...bookingForm, count: parseInt(e.target.value) || 0 })} className="field" /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={bookingForm.checkInStatus} onChange={e => setBookingForm({ ...bookingForm, checkInStatus: e.target.checked })} /> Checked in</label>
          {/* <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={bookingForm.isAgent} onChange={e => setBookingForm({ ...bookingForm, isAgent: e.target.checked })} /> Booking through agent</label> */}
          {bookingForm.isAgent && <><Field label="Agent name"><input value={bookingForm.agentName} onChange={e => setBookingForm({ ...bookingForm, agentName: e.target.value })} className="field" /></Field><Field label="Under whom"><input value={bookingForm.underWhom} onChange={e => setBookingForm({ ...bookingForm, underWhom: e.target.value })} className="field" /></Field></>}
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setShowBooking(false)} className="rounded-lg border px-4 py-2">Close</button><button disabled={loadingSubmit} className="rounded-lg bg-cyan-700 px-4 py-2 font-semibold text-white">{loadingSubmit ? "Submitting..." : editingBookingId ? "Update Booking" : "Add Booking"}</button></div>
        </form></Modal>}

      {showBoat && <Modal title={editingBoat ? "Edit houseboat" : "Add houseboat"} close={() => setShowBoat(false)}><form onSubmit={submitBoat} className="grid gap-3">
        <Field label="Houseboat name"><input required value={boatForm.boatName} onChange={e => setBoatForm({ ...boatForm, boatName: e.target.value })} className="field" /></Field>
        <Field label="Total rooms"><input required min="1" max="100" type="number" value={boatForm.totalRooms} onChange={e => setBoatForm({ ...boatForm, totalRooms: e.target.value })} className="field" /></Field>
        <Field label="Status"><select value={boatForm.status} onChange={e => setBoatForm({ ...boatForm, status: e.target.value })} className="field"><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowBoat(false)} className="rounded-lg border px-4 py-2">Close</button><button disabled={loadingSubmit} className="rounded-lg bg-cyan-700 px-4 py-2 font-semibold text-white">{loadingSubmit ? "Submitting..." : "Save"}</button></div>
      </form></Modal>}
    </div>
  </main>;
}

function BookingList({ bookings, cancelBooking, editBooking }: { bookings: Booking[]; cancelBooking: (id: string) => void; editBooking: (booking: Booking) => void }) {
  if (!bookings.length) return <p className="text-sm text-slate-500">No bookings for this date.</p>;
  const cruiseStyles: Record<string, { label: string; badge: string }> = {
    day_cruise: { label: "Day Cruise", badge: "bg-amber-100 text-amber-800 ring-amber-200" },
    over_night: { label: "Over Night", badge: "bg-indigo-100 text-indigo-800 ring-indigo-200" },
    premium: { label: "Premium", badge: "bg-fuchsia-100 text-fuchsia-800 ring-fuchsia-200" },
    deluxe: { label: "Deluxe", badge: "bg-teal-100 text-teal-800 ring-teal-200" },
  };

  return (
    <div className="space-y-4">
      {bookings.map((b) => {
        const boatName = typeof b.houseboatId === "object" ? b.houseboatId?.boatName : "Houseboat";
        const cruise = cruiseStyles[b.cruiseType] ?? cruiseStyles.deluxe;
        const isCancelled = b.status === "cancelled";
        const initial = (b.clientName || "?").charAt(0).toUpperCase();
        const phone = String(b.mobile || "").replace(/[^\d+]/g, "");
        const waNumber = phone.replace(/^\+/, "").replace(/^0+/, "").replace(/^(\d{10})$/, "91$1");

        return (
          <div
            key={b._id}
            className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md ${isCancelled ? "border-red-100 opacity-80" : "border-slate-200"
              }`}
          >
            {/* Colored top strip */}
            <div
              className={`h-1.5 w-full ${isCancelled
                ? "bg-gradient-to-r from-red-400 to-rose-500"
                : "bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500"
                }`}
            />

            <div className="p-4">
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-base font-bold text-white shadow">
                    {initial}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">{b.clientName}</p>
                    <p className="text-xs text-slate-500">
                      🚤 {boatName} · 📞 {b.mobile}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-cyan-100 px-2.5 py-1 text-xs font-semibold capitalize text-cyan-800 ring-1 ring-cyan-200">
                    {b.bookingType} · {b.roomsBooked} room(s)
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${cruise.badge}`}>
                    {cruise.label}
                  </span>
                  {isCancelled ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                      Cancelled
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Confirmed
                    </span>
                  )}
                </div>
              </div>

              {/* Money tiles */}
              <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-indigo-50 p-2.5">
                  <p className="font-medium text-indigo-500">Total</p>
                  <p className="mt-0.5 text-sm font-bold text-indigo-800">{money(b.totalAmount)}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <p className="font-medium text-emerald-500">Advance</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-800">{money(b.advanceAmount)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-2.5">
                  <p className="font-medium text-amber-600">Balance</p>
                  <p className="mt-0.5 text-sm font-bold text-amber-800">{money(b.balanceAmount)}</p>
                </div>
              </div>

              {/* Details */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-sky-50 p-2.5">
                  <p className="font-medium text-sky-500">👥 Persons</p>
                  <p className="mt-0.5 font-bold text-sky-900">{b.count}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="font-medium text-slate-500">✅ Checked In</p>
                  <p className={`mt-0.5 font-bold ${b.checkInStatus ? "text-emerald-700" : "text-slate-600"}`}>
                    {b.checkInStatus ? "Yes" : "No"}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl bg-violet-50 p-2.5 sm:col-span-1">
                  <p className="font-medium text-violet-500">📝 Description</p>
                  <p className="mt-0.5 font-bold text-violet-900">{b.description || "—"}</p>
                </div>
              </div>

              {/* Agent */}
              {b.isAgent && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 ring-1 ring-orange-200">
                  🧑‍💼 Agent: {b.agentName || "—"} {b.underWhom ? `· ${b.underWhom}` : ""}
                </div>
              )}

              {/* Actions */}
              {b.status === "confirmed" && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => editBooking(b)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-blue-600 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-blue-300 active:scale-95"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </button>

                  <button
                    onClick={() => {
                      if (window.confirm("Cancel this booking?")) cancelBooking(b._id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-300 active:scale-95"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Cancel
                  </button>
                </div>
              )}

              {/* Contact buttons */}
              {b.mobile && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={`tel:${phone}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-sky-600 hover:to-cyan-700 focus:outline-none focus:ring-2 focus:ring-sky-300 active:scale-95"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                    Call
                  </a>

                  <a
                    href={`https://wa.me/${waNumber}?text=${encodeURIComponent(`Hello ${b.clientName}, regarding your houseboat booking.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-green-600 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-green-300 active:scale-95"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    WhatsApp
                  </a>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Reports({ date }: { date: string }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { fetch(`/api/reports?from=${date}&to=${date}`).then(r => r.json()).then(r => { if (r.success) setData(r.data); else setError(r.message); }).catch(() => setError("Unable to load report")); }, [date]);
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading report…</p>;
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {[["Bookings", data.bookingCount], ["Revenue", money(data.totalAmount)], ["Advance collected", money(data.advanceAmount)], ["Outstanding", money(data.balanceAmount)]].map(([k, v]) => <div key={String(k)} className="rounded-xl border bg-white p-5"><p className="text-sm text-slate-500">{k}</p><p className="mt-2 text-2xl font-bold">{v}</p></div>)}
  </div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-medium">{label}{children}</label>; }
function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"><div className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"><div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold">{title}</h3><button onClick={close} className="rounded-lg px-3 py-1 text-xl text-slate-500">×</button></div>{children}</div></div>;
}
