// Colors for each line / bar. The 3D bars need three shades per color:
// the front face, a lighter top face and a darker side face.
export interface Shade {
  main: string;
  top: string;
  side: string;
}

export const youShade: Shade = { main: "#FF5A1F", top: "#FF8F63", side: "#C23E0E" };

const shades = {
  safe: { main: "#8C99B8", top: "#B6C0D6", side: "#687592" },
  house: { main: "#14B8A6", top: "#5EEAD4", side: "#0E8B7D" },
  stocks: { main: "#3156F5", top: "#7590FF", side: "#1F3BC0" },
  foreign: { main: "#7C4DFF", top: "#A98BFF", side: "#5A2FD6" },
  gold: { main: "#D4A017", top: "#F0C75E", side: "#A67C0D" },
} satisfies Record<string, Shade>;

const kindById: Record<string, keyof typeof shades> = {
  "us-tbill": "safe",
  "ca-gic-1y": "safe",
  "us-house": "house",
  "ca-house": "house",
  "us-sp500": "stocks",
  "ca-tsx": "stocks",
  "ca-sp500": "foreign",
  "us-gold": "gold",
  "ca-gold": "gold",
};

export function shadeFor(id: string): Shade {
  if (id === "user") return youShade;
  // A city's average home ("us-metro-42644") is a house like the national one.
  return shades[kindById[id] ?? (id.startsWith("us-metro-") ? "house" : "safe")];
}

export const inflationColor = "#C81E36";
