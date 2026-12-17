// A drink to go with a dish that has no pairing of its own: the first rule whose words appear in
// the recipe (title, ingredients, cuisines, techniques) gives a wine style, an alcohol-free choice
// and the reason, so the hint teaches something. The guide page (public/index.html) explains the
// same principles at more length.

const RULES = [
  {
    when: (r) => isSweet(r) && has(r, ["chocolate", "cocoa", "praline", "hazelnut", "coffee", "caramel"]),
    wine: "Banyuls, Maury or a tawny port",
    alt: "A strong black coffee, or a cold-brew",
    why: "Chocolate and caramel need a wine at least as sweet, with dried-fruit notes of its own."
  },
  {
    when: (r) => isSweet(r) && has(r, ["lemon", "orange", "raspberry", "strawberry", "apple", "pear", "peach", "apricot", "berries", "cherry", "mango", "passion fruit", "rhubarb"]),
    wine: "Moscato d'Asti or a late-harvest Riesling",
    alt: "Sparkling elderflower, or an iced white tea",
    why: "Fruit desserts like a light, fresh sweet wine; it must be sweeter than the dessert, or it tastes sour."
  },
  {
    when: (r) => isSweet(r),
    wine: "Sauternes, a Jurançon moelleux or a demi-sec sparkling wine",
    alt: "A rooibos or a vanilla black tea",
    why: "A dessert wine sweeter than the dish keeps both from tasting flat."
  },
  {
    when: (r) => has(r, ["chili", "chilli", "chile", "jalapeno", "habanero", "gochujang", "gochugaru", "sriracha", "harissa", "cayenne", "curry paste", "sichuan pepper", "chipotle", "nduja"])
      || hasCuisine(r, ["thai", "sichuan", "korean", "indian", "mexican"]),
    wine: "An off-dry Riesling or a Gewürztraminer; a cold lager also works",
    alt: "A mango lassi, a ginger beer or an iced jasmine tea",
    why: "Heat makes alcohol and tannin burn; a little sweetness and low alcohol calm it."
  },
  {
    when: (r) => has(r, ["oyster", "mussel", "clam", "scallop", "shrimp", "prawn", "crab", "lobster", "squid", "octopus"]),
    wine: "Muscadet, Albariño or a Chablis",
    alt: "Sparkling water with lemon, or a cold sencha",
    why: "Shellfish want a crisp, saline white: acidity plays the part of the squeeze of lemon."
  },
  {
    when: (r) => has(r, ["salmon", "tuna", "trout", "mackerel", "sardine"]),
    wine: "A dry rosé or a light Pinot Noir",
    alt: "A hibiscus iced tea",
    why: "Oily fish can take a light red with few tannins; heavy tannins taste metallic with fish."
  },
  {
    when: (r) => has(r, ["fish", "cod", "sea bass", "sole", "halibut", "haddock", "hake", "monkfish", "anchov"]),
    wine: "Sauvignon Blanc, Picpoul or a Vermentino",
    alt: "A dry cider-style sparkling apple juice, or a cold green tea",
    why: "Delicate white fish needs a light, fresh white that does not cover it."
  },
  {
    when: (r) => has(r, ["beef", "steak", "lamb", "venison", "short rib", "brisket", "oxtail"]),
    wine: "Syrah, Cabernet Sauvignon or a Malbec",
    alt: "A smoky lapsang souchong, or a tart cherry juice with sparkling water",
    why: "Tannin binds with the protein and fat of red meat, so a structured red feels softer with it."
  },
  {
    when: (r) => has(r, ["duck", "mushroom", "porcini", "truffle", "pork", "sausage", "bacon", "lentil"]),
    wine: "Pinot Noir or a Beaujolais cru",
    alt: "A roasted oolong or a hojicha",
    why: "Earthy flavours meet the earthy, red-fruited side of Pinot Noir and Gamay."
  },
  {
    when: (r) => has(r, ["tomato", "passata", "marinara"]) && (hasCuisine(r, ["italian"]) || has(r, ["pasta", "pizza", "spaghetti", "lasagna", "lasagne"])),
    wine: "Chianti, Barbera or a Montepulciano d'Abruzzo",
    alt: "A tomato-friendly sparkling water with basil, or a blood-orange soda",
    why: "Tomato is acidic: a red with bright acidity of its own matches it instead of tasting dull."
  },
  {
    when: (r) => has(r, ["cream", "butter", "gruyere", "comte", "parmesan", "brie", "camembert", "fondue", "risotto", "bechamel"]),
    wine: "An oaked Chardonnay, such as a Meursault or a Californian",
    alt: "A Darjeeling, or a sparkling apple juice",
    why: "Rich, creamy dishes match the weight of a round white; its acidity still cuts the fat."
  },
  {
    when: (r) => has(r, ["chicken", "turkey", "quail", "rabbit"]),
    wine: "A Chardonnay or a light red such as Gamay",
    alt: "A lemon and thyme iced tea",
    why: "Poultry goes with the sauce more than the meat: white for creamy or lemony, light red for roasted."
  },
  {
    when: (r) => has(r, ["goat cheese", "asparagus", "peas", "zucchini", "courgette", "herb", "salad", "artichoke"]) || r.course === "salad",
    wine: "Sauvignon Blanc, a Sancerre or a Grüner Veltliner",
    alt: "A cold green tea, or cucumber and mint water",
    why: "Green, herbal flavours and goat cheese meet the green, herbal side of these whites."
  },
  {
    when: (r) => has(r, ["fried", "tempura", "fries", "croquette", "pakora", "fritter"]) || r.techniques.includes("deep-frying") || r.course === "starter",
    wine: "Champagne, a crémant or a cava",
    alt: "A kombucha or a sparkling lemonade",
    why: "Bubbles and acidity scrub the palate between bites of anything fried or salty."
  },
  {
    when: (r) => ["main", "soup", "side"].includes(r.course),
    wine: "A dry rosé or a Côtes du Rhône",
    alt: "Sparkling water with citrus, or a light black tea",
    why: "When nothing stands out, a versatile wine with fruit and acidity rarely goes wrong."
  }
];

const plain = (text) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

function words(recipe) {
  // "fish sauce" seasons many dishes that are not fish.
  return plain([recipe.title, ...recipe.ingredients.flatMap((group) => group.items.map((item) => item.item)), ...recipe.techniques].join(" | "))
    .replace(/fish sauce/g, "");
}

function has(recipe, list) {
  const text = recipe.words;
  return list.some((word) => text.includes(word));
}

const hasCuisine = (recipe, list) => recipe.cuisines.some((cuisine) => list.includes(cuisine));
const isSweet = (recipe) => recipe.course === "dessert" || (recipe.course === "pastry" && !has(recipe, ["cheese", "ham", "onion", "spinach"]));

// { wine, alt, why } or null (drinks, basics, breakfast and bread have none).
export function pairingHint(recipe) {
  if (["drink", "basics", "breakfast", "bread"].includes(recipe.course)) return null;
  const subject = { ...recipe, words: words(recipe) };
  const rule = RULES.find((entry) => entry.when(subject));
  return rule ? { wine: rule.wine, alt: rule.alt, why: rule.why } : null;
}
