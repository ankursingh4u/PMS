import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router";
import { Button } from "@hotel-suite/ui";
import { api } from "../lib/api-client";

interface RoomTypeOption {
  id: string;
  name: string;
}
interface RoomOption {
  id: string;
  roomNumber: string;
  roomTypeId: string;
  housekeepingStatus: string;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number) {
  const d = new Date(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function CheckInPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const { data: roomTypes } = useQuery<RoomTypeOption[]>({
    queryKey: ["resource", "/room-types"],
    queryFn: () => api.get("/room-types"),
  });
  const { data: rooms } = useQuery<RoomOption[]>({
    queryKey: ["resource", "/rooms"],
    queryFn: () => api.get("/rooms"),
  });

  const [guestName, setGuestName] = useState("");
  const [phone, setPhone] = useState("");
  const [idType, setIdType] = useState("aadhaar");
  const [idNumber, setIdNumber] = useState("");
  const [roomTypeId, setRoomTypeId] = useState(params.get("roomTypeId") ?? "");
  const [roomId, setRoomId] = useState(params.get("roomId") ?? "");
  const [nights, setNights] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const availableRooms = (rooms ?? []).filter(
    (r) => (!roomTypeId || r.roomTypeId === roomTypeId) && r.housekeepingStatus !== "out_of_order"
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const guest = await api.post("/guests", {
        name: guestName,
        phone: phone || undefined,
        idType: idType || undefined,
        idNumber: idNumber || undefined,
      });

      const checkIn = todayIso();
      const checkOut = addDaysIso(checkIn, nights);
      const reservation = await api.post("/reservations", {
        guestId: guest.id,
        roomTypeId,
        checkIn,
        checkOut,
        adults: 1,
      });

      await api.patch(`/reservations/${reservation.id}/check-in`, { roomId });

      navigate(`/folios/${reservation.folio.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg p-4 sm:p-8">
      <h1 className="mb-4 text-xl font-semibold">Walk-in check-in</h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Guest name</span>
          <input
            className="rounded-md border border-input bg-background p-2"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            required
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Phone</span>
          <input
            className="rounded-md border border-input bg-background p-2"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">ID type</span>
            <select
              className="rounded-md border border-input bg-background p-2"
              value={idType}
              onChange={(e) => setIdType(e.target.value)}
            >
              <option value="aadhaar">Aadhaar</option>
              <option value="passport">Passport</option>
              <option value="voter_id">Voter ID</option>
              <option value="driving_license">Driving licence</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">ID number</span>
            <input
              className="rounded-md border border-input bg-background p-2"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Room type</span>
          <select
            className="rounded-md border border-input bg-background p-2"
            value={roomTypeId}
            onChange={(e) => {
              setRoomTypeId(e.target.value);
              setRoomId("");
            }}
            required
          >
            <option value="">Select...</option>
            {(roomTypes ?? []).map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Room</span>
          <select
            className="rounded-md border border-input bg-background p-2"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            required
          >
            <option value="">Select...</option>
            {availableRooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.roomNumber} ({r.housekeepingStatus})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Nights</span>
          <input
            type="number"
            min={1}
            className="rounded-md border border-input bg-background p-2"
            value={nights}
            onChange={(e) => setNights(Math.max(1, Number(e.target.value)))}
          />
        </label>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" disabled={submitting}>
          Check in
        </Button>
      </form>
    </main>
  );
}
