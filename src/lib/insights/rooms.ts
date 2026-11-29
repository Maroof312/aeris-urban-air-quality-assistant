/*
 * Room-by-room indoor air playbook. Static, reviewed guidance: no pollution
 * numbers are claimed. Each hack says what it does, what it costs, and why it
 * works, so families can start with the free ones.
 */
export type RoomId = "entrance" | "kitchen" | "bedroom" | "living";
export type Cost = "free" | "low" | "buy";

export type Hack = {
  id: string;
  room: RoomId;
  title: string;
  cost: Cost;
  /** What to do. */
  action: string;
  /** Why it helps. */
  why: string;
  /** Safety note, shown only when present. */
  caution?: string;
};

export const ROOMS: ReadonlyArray<{ id: RoomId; label: string; tagline: string }> = [
  { id: "entrance", label: "Entrance", tagline: "Stop smog at the door." },
  { id: "kitchen", label: "Kitchen", tagline: "Cooking is the biggest indoor source." },
  { id: "bedroom", label: "Bedroom", tagline: "Eight hours here: make it your clean room." },
  { id: "living", label: "Living room", tagline: "Where the whole family breathes together." },
];

export const COST_LABEL: Record<Cost, string> = {
  free: "Free",
  low: "Low cost",
  buy: "Needs a purchase",
};

export const HACKS: readonly Hack[] = [
  {
    id: "towel",
    room: "entrance",
    title: "Seal door gaps with a rolled towel",
    cost: "free",
    action: "Lay a rolled or damp towel along the bottom of outer doors during smoggy hours.",
    why: "Smoky air slips in through gaps under doors; blocking them slows it down.",
  },
  {
    id: "shoes",
    room: "entrance",
    title: "Leave shoes and outer jackets at the door",
    cost: "free",
    action: "Keep a shoe rack outside the living area and hang coats near the entrance.",
    why: "Street dust rides in on shoes and clothes and settles on floors.",
  },
  {
    id: "timing",
    room: "entrance",
    title: "Open windows only in the cleanest hour",
    cost: "free",
    action: "Check the Air Clock, air the home for a few minutes at the cleanest hour, then close up.",
    why: "Fresh air is worth letting in only when outdoor air is better than indoor air.",
  },
  {
    id: "exhaust",
    room: "kitchen",
    title: "Run the exhaust while you cook",
    cost: "free",
    action: "Switch on the vented hood or open a vent facing away from the street while frying, and for a few minutes after.",
    why: "Frying and gas flames release fine particles that otherwise spread through the home.",
  },
  {
    id: "clean-fuel",
    room: "kitchen",
    title: "Cook on LPG or induction, not wood, coal or dung",
    cost: "buy",
    action: "Switch to a cleaner stove when you can, and never burn waste or leaves outdoors.",
    why: "Solid-fuel smoke is one of the largest sources of fine particles, indoors and in the neighbourhood.",
  },
  {
    id: "lids",
    room: "kitchen",
    title: "Cover pots and use medium heat",
    cost: "free",
    action: "Put lids on pots and avoid smoking-hot oil.",
    why: "Less splatter and smoke means fewer particles to clear afterwards.",
  },
  {
    id: "clean-room",
    room: "bedroom",
    title: "Make one sleeping clean room",
    cost: "low",
    action: "Keep one bedroom closed, run a purifier or a box-fan filter in it, and sleep there on smog nights.",
    why: "Sleep is the longest stretch indoors, so a cleaner room lowers the time you spend breathing smog.",
    caution: "Never leave a DIY fan filter running unattended, and follow the fan and filter maker's instructions.",
  },
  {
    id: "damp-dust",
    room: "bedroom",
    title: "Damp-wipe surfaces and wash bedding weekly",
    cost: "free",
    action: "Use a damp cloth instead of dry dusting, and wash sheets on a regular schedule.",
    why: "Wet cleaning traps dust; dry dusting throws it back into the air.",
  },
  {
    id: "purifier",
    room: "living",
    title: "Run a purifier in the room you use most",
    cost: "buy",
    action: "Pick a HEPA purifier rated for your room size, keep doors closed, and replace filters on time.",
    why: "It lowers the share of outdoor smog that stays in the air you breathe indoors.",
  },
  {
    id: "mop",
    room: "living",
    title: "Damp-mop instead of dry sweeping",
    cost: "free",
    action: "Use a wet mop or a damp cloth on floors.",
    why: "Dry brooms lift settled dust up to breathing height.",
  },
  {
    id: "smoke",
    room: "living",
    title: "Skip incense, candles and mosquito coils on smog days",
    cost: "free",
    action: "Avoid burning anything indoors; no tobacco smoke inside, ever.",
    why: "Indoor smoke adds fine particles on top of what is already coming in.",
  },
];

export function hacksFor(room: RoomId): Hack[] {
  return HACKS.filter((h) => h.room === room);
}

/** Free hacks first, then low cost, then purchases. */
const COST_ORDER: Record<Cost, number> = { free: 0, low: 1, buy: 2 };
export function byCost(hacks: readonly Hack[]): Hack[] {
  return [...hacks].sort((a, b) => COST_ORDER[a.cost] - COST_ORDER[b.cost]);
}

export function progress(done: ReadonlySet<string>): { done: number; total: number } {
  return {
    done: HACKS.filter((h) => done.has(h.id)).length,
    total: HACKS.length,
  };
}
