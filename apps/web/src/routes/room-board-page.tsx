import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api } from "../lib/api-client";

interface RoomBoardRoom {
  id: string;
  roomNumber: string;
  roomTypeId: string;
  housekeepingStatus: "vacant_clean" | "vacant_dirty" | "occupied" | "out_of_order";
  roomType: { name: string };
  floor: { id: string; name: string; sortOrder: number } | null;
  activeStay: { reservationId: string; guestName: string; checkOut: string; folioId: string | null } | null;
}

const STATUS_COLOR: Record<RoomBoardRoom["housekeepingStatus"], string> = {
  vacant_clean: "bg-room-vacant-clean",
  vacant_dirty: "bg-room-vacant-dirty",
  occupied: "bg-room-occupied",
  out_of_order: "bg-room-out-of-order",
};

export function RoomBoardPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery<RoomBoardRoom[]>({
    queryKey: ["resource", "/rooms/board"],
    queryFn: () => api.get("/rooms/board"),
    refetchInterval: 15_000,
  });

  function handleRoomClick(room: RoomBoardRoom) {
    if (room.activeStay?.folioId) {
      navigate(`/folios/${room.activeStay.folioId}`);
    } else {
      navigate(`/check-in?roomId=${room.id}&roomTypeId=${room.roomTypeId}`);
    }
  }

  const byFloor = new Map<string, { name: string; sortOrder: number; rooms: RoomBoardRoom[] }>();
  for (const room of data ?? []) {
    const key = room.floor?.id ?? "unassigned";
    const name = room.floor?.name ?? "No floor";
    const sortOrder = room.floor?.sortOrder ?? 999;
    if (!byFloor.has(key)) byFloor.set(key, { name, sortOrder, rooms: [] });
    byFloor.get(key)!.rooms.push(room);
  }
  const floors = Array.from(byFloor.values()).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Today</h1>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-room-vacant-clean" /> Vacant, clean
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-room-vacant-dirty" /> Vacant, dirty
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-room-occupied" /> Occupied
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-room-out-of-order" /> Out of order
          </span>
        </div>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {floors.map((floor) => (
        <div key={floor.name} className="mb-6">
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">{floor.name}</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {floor.rooms.map((room) => (
              <button
                key={room.id}
                onClick={() => handleRoomClick(room)}
                className={`${STATUS_COLOR[room.housekeepingStatus]} rounded-md p-3 text-left text-sm text-black/80 transition-transform hover:scale-[1.02]`}
              >
                <div className="font-semibold">{room.roomNumber}</div>
                <div className="text-xs">{room.roomType.name}</div>
                {room.activeStay && (
                  <div className="mt-1 text-xs">
                    {room.activeStay.guestName}
                    <br />
                    out {room.activeStay.checkOut.slice(0, 10)}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
