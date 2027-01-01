// The reader's visible room, never the artist's simulated read state.
let visibleRoom: string | null = null;
export function setVisibleLysnRoom(id: string | null) { visibleRoom = id; }
export function isVisibleLysnRoom(id: string) {
  return visibleRoom === id && typeof document !== "undefined" && !document.hidden;
}
