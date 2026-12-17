// Butcher's drawings for the Ingredients section: each animal seen from the side, head to the
// left, as polygons. `parts` are the cuts (an id, its label, one or more polygons); `body`
// is the rest (head, legs, tail), drawn but not a cut. Built with DOM calls: no inline styles.

const SVG = "http://www.w3.org/2000/svg";

export const ANIMALS = {
  beef: {
    label: "Beef",
    body: [
      "8,40 14,30 26,26 40,28 46,34 46,58 36,62 24,60 12,54",
      "26,27 20,16 30,25", "40,29 50,23 46,33",
      "62,106 72,106 72,112 62,112", "156,106 166,106 166,112 156,112"
    ],
    parts: [
      ["cheek", "Cheek", ["20,44 34,42 38,56 26,58"]],
      ["chuck", "Chuck", ["46,33 80,28 80,58 46,60"]],
      ["rib", "Rib", ["80,28 104,28 104,56 80,58"]],
      ["sirloin", "Sirloin", ["104,28 132,29 132,48 104,49"]],
      ["fillet", "Fillet", ["104,49 132,48 132,55 104,56"]],
      ["rump", "Rump", ["132,29 152,31 152,54 132,55"]],
      ["round", "Topside and silverside", ["152,31 168,34 174,50 170,72 156,74 152,54"], "Round"],
      ["brisket", "Brisket", ["46,60 80,58 82,82 60,84 50,76"]],
      ["plate", "Short ribs", ["80,58 104,56 106,82 82,82"], "Short rib"],
      ["flank", "Flank and skirt", ["104,56 152,54 156,74 134,80 106,82"], "Flank"],
      ["shank", "Shin", ["60,84 74,83 72,106 62,106", "156,74 170,72 166,106 156,106"]],
      ["tail", "Oxtail", ["168,34 178,36 184,72 179,73 174,42"]]
    ]
  },
  pork: {
    label: "Pork",
    body: [
      "6,52 10,42 22,36 40,32 46,38 46,68 30,70 14,64 6,60",
      "1,49 7,47 7,61 1,59", "34,33 42,20 46,36",
      "172,50 180,44 184,50 178,54 176,48"
    ],
    parts: [
      ["cheek", "Cheek and jowl", ["22,52 40,48 44,66 28,67"], "Cheek"],
      ["shoulder", "Shoulder", ["46,37 82,32 82,74 46,70"]],
      ["loin", "Loin", ["82,32 140,33 140,52 82,52"]],
      ["tenderloin", "Tenderloin", ["106,52 140,52 140,57 106,57"]],
      ["ribs", "Spare ribs", ["82,52 106,52 106,80 82,80"], "Ribs"],
      ["belly", "Belly", ["106,57 140,57 140,78 106,80"]],
      ["leg", "Leg (ham)", ["140,33 160,36 172,48 172,70 160,82 140,78"], "Ham"],
      ["hock", "Hock", ["52,72 70,74 68,94 56,94", "146,80 162,81 160,94 148,94"]],
      ["trotter", "Trotters", ["56,94 68,94 68,106 56,106", "148,94 160,94 160,106 148,106"]]
    ]
  },
  lamb: {
    label: "Lamb",
    body: [
      "6,44 14,32 30,28 44,32 46,56 34,60 18,56",
      "36,30 48,22 44,34",
      "68,104 78,104 78,110 68,110", "150,104 160,104 160,110 150,110",
      "156,33 166,34 168,44 160,44"
    ],
    parts: [
      ["neck", "Neck", ["44,32 62,30 62,70 46,58"]],
      ["shoulder", "Shoulder", ["62,30 86,29 86,68 62,70"]],
      ["rack", "Rack", ["86,29 110,29 110,52 86,52"]],
      ["loin", "Loin", ["110,29 134,30 134,52 110,52"]],
      ["breast", "Breast", ["86,52 134,52 134,72 110,78 86,76"]],
      ["leg", "Leg", ["134,30 156,33 168,48 166,72 150,78 134,72"]],
      ["shank", "Shank", ["66,70 80,69 78,104 68,104", "150,78 164,72 160,104 150,104"]]
    ]
  },
  poultry: {
    label: "Chicken or duck",
    body: [
      "20,30 30,22 42,26 46,40 36,44 24,40", "10,32 20,30 22,36",
      "26,23 29,13 34,20 38,14 41,25",
      "34,40 46,36 56,50 44,56",
      "70,50 82,40 120,40 150,46 150,60 116,58 100,46",
      "150,46 172,28 178,44 162,62 150,60",
      "108,104 116,103 118,114 104,116"
    ],
    parts: [
      ["breast", "Breast", ["44,56 56,48 70,50 80,52 84,82 62,86 48,74"]],
      ["wing", "Wing", ["66,52 100,46 118,58 98,68 72,66"]],
      ["thigh", "Thigh", ["84,68 118,58 134,62 130,84 100,88 84,82"]],
      ["drumstick", "Drumstick", ["100,88 122,84 120,98 116,104 108,104"], "Drum"]
    ]
  }
};

// The centre of the largest polygon of a cut (by its bounding box), for its label.
function labelPoint(shapes) {
  let best = null;
  for (const points of shapes) {
    const pairs = points.split(" ").map((pair) => pair.split(",").map(Number));
    const xs = pairs.map(([x]) => x);
    const ys = pairs.map(([, y]) => y);
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (!best || area > best.area) best = { area, x: xs.reduce((a, b) => a + b) / xs.length, y: ys.reduce((a, b) => a + b) / ys.length };
  }
  return [best.x, best.y];
}

function polygon(points, className) {
  const shape = document.createElementNS(SVG, "polygon");
  shape.setAttribute("points", points);
  shape.setAttribute("class", className);
  return shape;
}

// The drawing of an animal. `lit` is the cut to light up (on a cut's card); `onPick(cut)`
// makes every cut a button (above a group, to jump to its card).
export function cutDrawing(animal, { lit = null, onPick = null, label = "" } = {}) {
  const spec = ANIMALS[animal];
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 190 118");
  svg.setAttribute("class", `cut-drawing${onPick ? " large" : ""}`);
  svg.setAttribute("role", onPick ? "group" : "img");
  const part = spec.parts.find(([id]) => id === lit);
  svg.setAttribute("aria-label", label || (part ? `${spec.label}: the ${part[1].toLowerCase()}` : `${spec.label} cuts`));
  for (const points of spec.body) svg.append(polygon(points, "cut-body"));
  for (const [id, name, shapes, short] of spec.parts) {
    const group = document.createElementNS(SVG, "g");
    group.setAttribute("class", `cut${id === lit ? " lit" : ""}`);
    const title = document.createElementNS(SVG, "title");
    title.textContent = name;
    group.append(title, ...shapes.map((points) => polygon(points, "cut-shape")));
    if (onPick) {
      // A name on the largest polygon of the cut, where it fits.
      const [x, y] = labelPoint(shapes);
      const text = document.createElementNS(SVG, "text");
      text.setAttribute("x", x.toFixed(1));
      text.setAttribute("y", y.toFixed(1));
      text.setAttribute("class", "cut-label");
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("dominant-baseline", "middle");
      text.textContent = short ?? name;
      group.append(text);
      group.setAttribute("tabindex", "0");
      group.setAttribute("role", "button");
      group.setAttribute("aria-label", name);
      group.addEventListener("click", () => onPick(id));
      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPick(id);
        }
      });
    }
    svg.append(group);
  }
  return svg;
}
