// The Wine section: bottles to try, chosen among wines the SAQ (Québec) usually carries, across
// styles, grapes and countries, from everyday to special. Stock and prices change, so a wine
// links to a search at the SAQ rather than to a product code. `price` is a rough band in CAD
// (1: under $20, 2: $20 to $35, 3: over $35), `body` goes from 1 (light) to 5 (full).
// Recommendations (recommendWines) come from each person's stars.

export const WINE_STYLES = [
  ["sparkling", "Sparkling", "Bubbles, from fruity Prosecco to Champagne."],
  ["crisp-white", "Crisp whites", "Light, dry and refreshing, with lively acidity."],
  ["aromatic-white", "Aromatic whites", "Perfumed grapes: flowers, lychee, citrus, sometimes a touch sweet."],
  ["rich-white", "Rich whites", "Rounder whites, often with oak: creamy, buttery, ripe fruit."],
  ["rose", "Rosé", "Pale and dry from Provence, or fruitier and sweeter."],
  ["light-red", "Light reds", "Fresh, low tannin, red fruit: good slightly chilled."],
  ["medium-red", "Medium reds", "The everyday table reds: fruit, some grip, food-friendly."],
  ["full-red", "Full reds", "Big, dark and tannic: for red meat and long dinners."],
  ["sweet", "Sweet wines", "For dessert, blue cheese and foie gras, in small glasses."],
  ["fortified", "Fortified", "Port and sherry: stronger, for after dinner or with tapas."]
];
export const STYLE_IDS = WINE_STYLES.map(([id]) => id);
export const PRICE_LABELS = { 1: "under $20", 2: "$20 to $35", 3: "over $35" };

const wine = (id, producer, name, country, region, grapes, style, price, body, about, pairs, dish) =>
  ({ id, producer, name, country, region, grapes, style, price, body, about, pairs, dish });

export const WINES = [
  wine("freixenet-cordon-negro", "Freixenet", "Cordon Negro Brut", "Spain", "Cava", ["Macabeo", "Xarel·lo", "Parellada"], "sparkling", 1, 2,
    "A dry cava made the same way as Champagne, with a second fermentation in the bottle: crisp, apple and citrus.", "Tapas, fried food, salty snacks.", "croquet"),
  wine("mionetto-prosecco", "Mionetto", "Prosecco Brut", "Italy", "Veneto", ["Glera"], "sparkling", 1, 1,
    "Light and fruity bubbles (pear, green apple, white flowers), softer than Champagne.", "Aperitivo, light starters, the spritz.", "antipasti"),
  wine("veuve-clicquot-brut", "Veuve Clicquot", "Brut Yellow Label", "France", "Champagne", ["Pinot Noir", "Chardonnay", "Pinot Meunier"], "sparkling", 3, 3,
    "A classic Champagne led by Pinot Noir: toasty brioche, apple and a firm, fine mousse.", "Oysters, fried chicken, gougères, celebrations.", "chicken"),
  wine("saracco-moscato-asti", "Saracco", "Moscato d'Asti", "Italy", "Piedmont", ["Moscato"], "sweet", 1, 1,
    "Only 5% alcohol, lightly fizzy and sweet, tasting of fresh grapes, peach and orange blossom.", "Fruit tarts, panettone, brunch.", "tart"),

  wine("orpailleur-blanc", "Vignoble de l'Orpailleur", "L'Orpailleur Blanc", "Canada", "Québec (Dunham)", ["Seyval Blanc"], "crisp-white", 1, 1,
    "A wine from Québec, from one of its pioneer estates: light, citrus and green apple.", "Mussels, trout, goat cheese, a summer terrace.", "mussel"),
  wine("kim-crawford-sauvignon-blanc", "Kim Crawford", "Sauvignon Blanc", "New Zealand", "Marlborough", ["Sauvignon Blanc"], "crisp-white", 2, 2,
    "The New Zealand style: loud passion fruit, grapefruit and cut grass, very fresh.", "Goat cheese, asparagus, fish tacos, Thai salads.", "goat cheese"),
  wine("pascal-jolivet-sancerre", "Pascal Jolivet", "Sancerre", "France", "Loire", ["Sauvignon Blanc"], "crisp-white", 2, 2,
    "The same grape as Kim Crawford, from the Loire: more mineral and restrained. Taste them side by side.", "Crottin de Chavignol (goat cheese), white fish, salads.", "fish"),
  wine("fevre-chablis", "William Fèvre", "Chablis Champs Royaux", "France", "Burgundy", ["Chardonnay"], "crisp-white", 2, 2,
    "Chardonnay without oak, from cool Chablis: lemon, green apple and a flinty, salty finish.", "Oysters, sushi, white fish in butter sauce.", "oyster"),
  wine("santa-margherita-pinot-grigio", "Santa Margherita", "Pinot Grigio", "Italy", "Alto Adige", ["Pinot Grigio"], "crisp-white", 2, 2,
    "Clean and easy Italian Pinot Grigio: pear, almond and lemon.", "Seafood pasta, risotto, antipasti.", "risotto"),
  wine("martin-codax-albarino", "Martín Códax", "Albariño", "Spain", "Rías Baixas", ["Albariño"], "crisp-white", 1, 2,
    "From Galicia's Atlantic coast: peach, citrus and a salty sea breeze.", "Seafood, grilled octopus, ceviche.", "prawn"),
  wine("santo-assyrtiko", "Santo Wines", "Assyrtiko Santorini", "Greece", "Santorini", ["Assyrtiko"], "crisp-white", 2, 2,
    "Volcanic island white: bone dry, lemon and smoky minerality, with great acidity.", "Grilled fish, Greek salad, fried calamari.", "greek"),
  wine("riscal-rueda-verdejo", "Marqués de Riscal", "Rueda Verdejo", "Spain", "Rueda", ["Verdejo"], "crisp-white", 1, 2,
    "Herbal and zesty Spanish white, with a slightly bitter almond finish.", "Tapas, tortilla, grilled vegetables.", "tortilla"),
  wine("pieropan-soave", "Pieropan", "Soave Classico", "Italy", "Veneto", ["Garganega"], "crisp-white", 2, 2,
    "Soave at its best: almond, white flowers and pear, gentle and long.", "Risotto, pasta primavera, light fish.", "pasta"),
  wine("laurenz-gruner-veltliner", "Laurenz V.", "Singing Grüner Veltliner", "Austria", "Niederösterreich", ["Grüner Veltliner"], "crisp-white", 1, 2,
    "Austria's grape: green apple, lime and a typical twist of white pepper.", "Schnitzel, asparagus, Asian dishes, salads.", "schnitzel"),

  wine("dr-loosen-riesling", "Dr. Loosen", "Dr. L Riesling", "Germany", "Mosel", ["Riesling"], "aromatic-white", 1, 1,
    "Off-dry Mosel Riesling, low in alcohol: green apple, lime and a touch of sweetness balanced by acidity.", "Spicy Thai, Indian and Sichuan food, pork.", "curry"),
  wine("trimbach-riesling", "Trimbach", "Riesling", "France", "Alsace", ["Riesling"], "aromatic-white", 2, 2,
    "Dry Alsace Riesling: lime, white flowers and a steely, mineral line.", "Choucroute, fish, pork, sushi.", "sauerkraut"),
  wine("trimbach-gewurztraminer", "Trimbach", "Gewurztraminer", "France", "Alsace", ["Gewurztraminer"], "aromatic-white", 2, 3,
    "The most perfumed grape: lychee, rose and ginger, rich and nearly dry.", "Munster cheese, curries, Moroccan tagines.", "tagine"),
  wine("hugel-gentil", "Hugel", "Gentil", "France", "Alsace", ["Gewurztraminer", "Riesling", "Pinot Gris", "Muscat", "Sylvaner"], "aromatic-white", 2, 2,
    "A traditional Alsace blend of five grapes: fruity, floral, a good way to meet the region.", "Quiche, tarte flambée, charcuterie.", "quiche"),
  wine("crios-torrontes", "Susana Balbo", "Crios Torrontés", "Argentina", "Salta", ["Torrontés"], "aromatic-white", 1, 2,
    "Argentina's white: smells sweet (peach, jasmine) but tastes dry.", "Empanadas, ceviche, spicy dishes.", "empanada"),
  wine("bredif-vouvray", "Marc Brédif", "Vouvray", "France", "Loire", ["Chenin Blanc"], "aromatic-white", 2, 3,
    "Chenin Blanc with a hint of sweetness: quince, honey and apple, with fresh acidity.", "Pork with apples, chicken in cream, Asian dishes.", "pork"),

  wine("jadot-macon-villages", "Louis Jadot", "Mâcon-Villages", "France", "Burgundy", ["Chardonnay"], "rich-white", 1, 3,
    "Southern Burgundy Chardonnay: ripe apple and white peach, round without heavy oak.", "Roast chicken, creamy pasta, soft cheeses.", "chicken"),
  wine("kendall-jackson-chardonnay", "Kendall-Jackson", "Vintner's Reserve Chardonnay", "United States", "California", ["Chardonnay"], "rich-white", 2, 4,
    "The Californian style: tropical fruit, vanilla and butter from oak. Compare with a Chablis.", "Lobster, crab, chicken in cream sauce.", "crab"),
  wine("guigal-cotes-du-rhone-blanc", "E. Guigal", "Côtes du Rhône Blanc", "France", "Rhône", ["Viognier", "Roussanne", "Marsanne", "Clairette"], "rich-white", 1, 3,
    "A southern blend led by Viognier: apricot, white flowers, round and soft.", "Roast pork, Provençal fish, mild curries.", "provencal"),
  wine("feudi-falanghina", "Feudi di San Gregorio", "Falanghina", "Italy", "Campania", ["Falanghina"], "rich-white", 2, 3,
    "An ancient grape from around Naples: citrus, pear and a pleasant bitter finish.", "Pizza, seafood pasta, mozzarella.", "pizza"),

  wine("whispering-angel", "Château d'Esclans", "Whispering Angel", "France", "Côtes de Provence", ["Grenache", "Cinsault", "Rolle"], "rose", 2, 2,
    "Pale Provence rosé, the style everyone copies: strawberry, peach, dry and crisp.", "Salade niçoise, grilled fish, summer.", "nicoise"),
  wine("gerard-bertrand-gris-blanc", "Gérard Bertrand", "Gris Blanc", "France", "Pays d'Oc", ["Grenache"], "rose", 1, 1,
    "A very pale, light rosé from the Languedoc: grapefruit and red berries.", "Aperitif, salads, sushi.", "salad"),
  wine("mateus-rose", "Mateus", "Rosé", "Portugal", "Portugal", ["Baga", "Rufete", "Touriga Franca"], "rose", 1, 1,
    "The famous flask-shaped bottle: off-dry, fruity and lightly sparkling.", "Barbecue, spicy food, picnics.", "barbecue"),

  wine("jadot-beaujolais-villages", "Louis Jadot", "Beaujolais-Villages", "France", "Beaujolais", ["Gamay"], "light-red", 1, 2,
    "Juicy Gamay: cherry, raspberry and almost no tannin. Serve it a little cool.", "Charcuterie, quiche, roast chicken, bistro food.", "terrine"),
  wine("jadot-bourgogne-pinot-noir", "Louis Jadot", "Bourgogne Pinot Noir Couvent des Jacobins", "France", "Burgundy", ["Pinot Noir"], "light-red", 2, 2,
    "Red Burgundy: cherry, raspberry and a little earth, silky and fresh.", "Duck, mushrooms, salmon, coq au vin.", "mushroom"),
  wine("meiomi-pinot-noir", "Meiomi", "Pinot Noir", "United States", "California", ["Pinot Noir"], "light-red", 2, 3,
    "Californian Pinot Noir: riper and rounder than Burgundy, with jammy fruit and vanilla.", "Salmon, pork tenderloin, mushroom pasta.", "salmon"),
  wine("couly-dutheil-chinon", "Couly-Dutheil", "Chinon", "France", "Loire", ["Cabernet Franc"], "light-red", 2, 2,
    "Loire Cabernet Franc: red berries, violet and a fresh hint of green pepper.", "Pork, roast chicken, goat cheese, charcuterie.", "pork"),

  wine("guigal-cotes-du-rhone-rouge", "E. Guigal", "Côtes du Rhône", "France", "Rhône", ["Syrah", "Grenache", "Mourvèdre"], "medium-red", 1, 3,
    "A benchmark Côtes du Rhône with a lot of Syrah: black fruit, pepper and spice.", "Stews, sausages, lamb, pizza.", "sausage"),
  wine("vieille-ferme-rouge", "Famille Perrin", "La Vieille Ferme Rouge", "France", "Ventoux", ["Grenache", "Syrah", "Carignan", "Cinsault"], "medium-red", 1, 2,
    "The everyday southern French red: easy, fruity and fair-priced.", "Weeknight pasta, burgers, pizza.", "burger"),
  wine("masi-campofiorin", "Masi", "Campofiorin", "Italy", "Veneto", ["Corvina", "Rondinella", "Molinara"], "medium-red", 2, 3,
    "Refermented on dried grape skins (ripasso style): cherry, plum and a little chocolate.", "Risotto with mushrooms, braised meats, aged cheese.", "braised"),
  wine("ruffino-riserva-ducale", "Ruffino", "Riserva Ducale Chianti Classico", "Italy", "Tuscany", ["Sangiovese"], "medium-red", 2, 3,
    "Classic Chianti: sour cherry, dried herbs and leather, with lively acidity for tomato dishes.", "Pasta with tomato sauce, bistecca, lasagne.", "lasagne"),
  wine("santa-cristina-toscana", "Antinori", "Santa Cristina Toscana", "Italy", "Tuscany", ["Sangiovese", "Merlot"], "medium-red", 1, 2,
    "A soft, fruity Tuscan red for every day.", "Pizza, pasta, grilled vegetables.", "pizza"),
  wine("caceres-rioja-crianza", "Marqués de Cáceres", "Rioja Crianza", "Spain", "Rioja", ["Tempranillo", "Garnacha", "Graciano"], "medium-red", 1, 3,
    "Tempranillo aged in oak: red fruit, vanilla and a touch of leather.", "Lamb, chorizo, paella, manchego.", "chorizo"),
  wine("borsao-garnacha", "Bodegas Borsao", "Garnacha", "Spain", "Campo de Borja", ["Garnacha"], "medium-red", 1, 3,
    "Ripe Spanish Grenache: strawberry jam, spice, generous and smooth.", "Barbecue, tapas, roast vegetables.", "tapas"),
  wine("mouton-cadet-rouge", "Baron Philippe de Rothschild", "Mouton Cadet Rouge", "France", "Bordeaux", ["Merlot", "Cabernet Sauvignon", "Cabernet Franc"], "medium-red", 1, 3,
    "An easy Bordeaux, mostly Merlot: plum, blackcurrant and soft tannins.", "Steak frites, roast beef, hard cheeses.", "steak"),
  wine("masciarelli-montepulciano", "Masciarelli", "Montepulciano d'Abruzzo", "Italy", "Abruzzo", ["Montepulciano"], "medium-red", 1, 3,
    "Dark and fruity central Italian red: plum, black cherry, soft tannins.", "Pasta with meat sauce, pizza, sausages.", "bolognese"),
  wine("cusumano-nero-davola", "Cusumano", "Nero d'Avola", "Italy", "Sicily", ["Nero d'Avola"], "medium-red", 1, 3,
    "Sicily's red: ripe black cherry and spice, warm and generous.", "Caponata, grilled meat, pasta alla Norma.", "eggplant"),
  wine("periquita", "José Maria da Fonseca", "Periquita", "Portugal", "Península de Setúbal", ["Castelão", "Touriga Nacional", "Touriga Franca"], "medium-red", 1, 3,
    "A Portuguese classic since 1850: red fruit, spice, smooth and easy.", "Grilled sausages, bacalhau, stews.", "cod"),
  wine("boutari-naoussa", "Boutari", "Naoussa", "Greece", "Naoussa", ["Xinomavro"], "medium-red", 1, 3,
    "Greek Xinomavro, a cousin in style to Nebbiolo: tomato leaf, cherry, firm tannin.", "Moussaka, lamb, tomato dishes.", "moussaka"),

  wine("catena-malbec", "Catena", "Malbec", "Argentina", "Mendoza", ["Malbec"], "full-red", 2, 4,
    "High-altitude Mendoza Malbec: blackberry, violet and a velvety texture.", "Grilled steak, chimichurri, empanadas.", "steak"),
  wine("j-lohr-seven-oaks", "J. Lohr", "Seven Oaks Cabernet Sauvignon", "United States", "Paso Robles", ["Cabernet Sauvignon"], "full-red", 2, 4,
    "Ripe Californian Cabernet: blackcurrant, mocha and soft oak.", "Burgers, ribs, ribeye.", "ribs"),
  wine("montes-alpha-cabernet", "Montes", "Alpha Cabernet Sauvignon", "Chile", "Colchagua", ["Cabernet Sauvignon"], "full-red", 2, 4,
    "Chilean Cabernet: cassis, mint and cedar, structured.", "Lamb chops, beef, hard cheeses.", "lamb"),
  wine("penfolds-koonunga-hill", "Penfolds", "Koonunga Hill Shiraz Cabernet", "Australia", "South Australia", ["Shiraz", "Cabernet Sauvignon"], "full-red", 1, 4,
    "Australian Shiraz blend: blackberry, plum and pepper, generous and smooth.", "Barbecue, burgers, pulled pork.", "barbecue"),
  wine("quinta-do-crasto-douro", "Quinta do Crasto", "Douro Red", "Portugal", "Douro", ["Touriga Nacional", "Touriga Franca", "Tinta Roriz"], "full-red", 2, 4,
    "Dry red from the Port valley: dark fruit, violets and spice.", "Roast lamb, grilled meat, game.", "lamb"),
  wine("seghesio-zinfandel", "Seghesio", "Sonoma Zinfandel", "United States", "Sonoma", ["Zinfandel"], "full-red", 2, 4,
    "Zinfandel (Primitivo in Italy): jammy bramble fruit, black pepper, ripe and warm.", "Barbecue ribs, pizza, chili.", "chili"),
  wine("fontanafredda-barolo", "Fontanafredda", "Barolo", "Italy", "Piedmont", ["Nebbiolo"], "full-red", 3, 4,
    "Nebbiolo: pale in the glass but strongly tannic, roses, tar and cherry. Better with years.", "Truffle pasta, braised beef, mushroom risotto.", "truffle"),
  wine("banfi-brunello", "Castello Banfi", "Brunello di Montalcino", "Italy", "Tuscany", ["Sangiovese"], "full-red", 3, 4,
    "Sangiovese at its most serious: cherry, leather and herbs, long-aged.", "Bistecca alla fiorentina, wild boar, pecorino.", "beef"),
  wine("masi-costasera-amarone", "Masi", "Costasera Amarone della Valpolicella", "Italy", "Veneto", ["Corvina", "Rondinella", "Molinara"], "full-red", 3, 5,
    "Made from grapes dried for months: raisin, chocolate, cherry liqueur, very rich.", "Braised meat, aged Parmigiano, a cold evening.", "parmesan"),
  wine("guigal-chateauneuf", "E. Guigal", "Châteauneuf-du-Pape", "France", "Rhône", ["Grenache", "Syrah", "Mourvèdre"], "full-red", 3, 4,
    "The southern Rhône's famous name: ripe red fruit, garrigue herbs and spice.", "Lamb, daube, game, truffles.", "daube"),

  wine("neige-premiere", "La Face Cachée de la Pomme", "Neige Première (ice cider)", "Canada", "Québec (Hemmingford)", ["Apples"], "sweet", 2, 3,
    "Not a wine but Québec's own: cider from apples frozen in winter, sweet and bright.", "Foie gras, blue cheese, apple tart.", "apple"),
  wine("inniskillin-vidal-icewine", "Inniskillin", "Vidal Icewine", "Canada", "Niagara Peninsula", ["Vidal"], "sweet", 3, 4,
    "Grapes picked frozen in the Canadian winter: apricot, honey and mango, very sweet.", "Fruit desserts, cheesecake, blue cheese.", "cheesecake"),
  wine("durban-muscat-beaumes", "Domaine de Durban", "Muscat de Beaumes-de-Venise", "France", "Rhône", ["Muscat"], "sweet", 2, 3,
    "Sweet Muscat from the Rhône: orange blossom, apricot and grape.", "Fruit tarts, melon, almond desserts.", "almond"),

  wine("taylor-lbv", "Taylor Fladgate", "Late Bottled Vintage Port", "Portugal", "Douro", ["Touriga Nacional", "Touriga Franca"], "fortified", 2, 5,
    "Ruby Port aged four to six years: blackberry, plum and chocolate, sweet and strong.", "Chocolate cake, Stilton, walnuts.", "chocolate"),
  wine("grahams-10-tawny", "Graham's", "10 Year Old Tawny Port", "Portugal", "Douro", ["Touriga Nacional", "Touriga Franca"], "fortified", 3, 4,
    "Aged in wood until amber: caramel, dried figs, nuts. Serve a little cool.", "Crème brûlée, pecan pie, aged cheese.", "caramel"),
  wine("tio-pepe-fino", "González Byass", "Tío Pepe Fino", "Spain", "Jerez", ["Palomino"], "fortified", 1, 2,
    "Bone-dry sherry aged under a layer of yeast: almonds, salt, bread. Serve well chilled.", "Olives, jamón, almonds, fried fish.", "almond")
];

const FEATURE_WEIGHT = { style: 1, grape: 0.7, region: 0.6, country: 0.4 };

function featuresOf(item) {
  return [
    ["style", item.style],
    ...item.grapes.map((grape) => ["grape", grape]),
    ["region", item.region],
    ["country", item.country]
  ];
}

// Wines to try next for one person, or for both (`people` lists who): unrated by them, scored by
// what they rated. Stars above 3 pull towards the same style, grapes, region and country, stars
// under 3 push away. Without stars yet, a first tour: one wine per style, the cheapest first.
// `rated` maps a wine id to { user1: stars | null, user2: stars | null }, `wished` to the people
// who want to try it. Each pick comes with its reasons.
export function recommendWines(wines, rated, wished, people, limit = 8) {
  const byId = new Map(wines.map((item) => [item.id, item]));
  const score = new Map();
  const why = new Map();
  let ratedCount = 0;
  const bodies = [];
  for (const [id, stars] of Object.entries(rated)) {
    const item = byId.get(id);
    if (!item) continue;
    for (const person of people) {
      const value = stars[person];
      if (value === null || value === undefined) continue;
      ratedCount += 1;
      const weight = value - 3;
      if (weight > 0) bodies.push(item.body);
      for (const [kind, value2] of featuresOf(item)) {
        const key = `${kind}:${value2}`;
        score.set(key, (score.get(key) ?? 0) + weight * FEATURE_WEIGHT[kind]);
        if (weight > 0) {
          const best = why.get(key);
          if (!best || value > best.stars) why.set(key, { stars: value, name: `${item.producer} ${item.name}` });
        }
      }
    }
  }
  const unrated = wines.filter((item) => people.every((person) => {
    const value = rated[item.id]?.[person];
    return value === null || value === undefined;
  }));
  const styleLabel = new Map(WINE_STYLES.map(([id, label]) => [id, label]));
  const wishReason = (item) => people.some((person) => wished[item.id]?.includes(person)) ? ["On the want-to-try list."] : [];

  if (ratedCount === 0) {
    const tour = [];
    for (const [style, label] of WINE_STYLES) {
      const pick = unrated.filter((item) => item.style === style).sort((a, b) => a.price - b.price || a.name.localeCompare(b.name))[0];
      if (pick) tour.push({ id: pick.id, reasons: [`A first ${label.toLowerCase().replace(/s$/, "")} to try: rate it to get closer picks.`, ...wishReason(pick)] });
    }
    return tour.slice(0, Math.max(limit, tour.length));
  }

  const liked = bodies.length ? bodies.reduce((a, b) => a + b, 0) / bodies.length : null;
  const triedStyles = new Set(Object.keys(rated).filter((id) => people.some((person) => rated[id][person] != null)).map((id) => byId.get(id)?.style));
  const scored = unrated.map((item) => {
    let total = 0;
    const reasons = [];
    for (const [kind, value] of featuresOf(item)) {
      const key = `${kind}:${value}`;
      const part = score.get(key) ?? 0;
      total += part;
      const source = why.get(key);
      if (part > 0 && source && reasons.length < 2) {
        if (kind === "style") reasons.push(`${styleLabel.get(value)}, like ${source.name} (${source.stars}★).`);
        else if (kind === "grape") reasons.push(`${value}, the grape of ${source.name} (${source.stars}★).`);
        else if (kind === "region") reasons.push(`From ${value}, like ${source.name}.`);
      }
    }
    if (liked !== null) total -= 0.25 * Math.abs(item.body - liked);
    if (wishReason(item).length) {
      total += 0.5;
      reasons.push(...wishReason(item));
    }
    return { id: item.id, total, reasons, style: item.style };
  });
  // Close scores count as equal: then the cheaper bottle first.
  const picks = scored.filter((entry) => entry.total > 0)
    .sort((a, b) => Math.round((b.total - a.total) * 10) || byId.get(a.id).price - byId.get(b.id).price || a.id.localeCompare(b.id))
    .slice(0, limit - 2);
  // And something new: the best wine of a style not tried yet.
  const fresh = scored.filter((entry) => !triedStyles.has(entry.style) && !picks.some((pick) => pick.id === entry.id))
    .sort((a, b) => b.total - a.total || byId.get(a.id).price - byId.get(b.id).price || a.id.localeCompare(b.id));
  const seenStyles = new Set();
  for (const entry of fresh) {
    if (picks.length >= limit || seenStyles.has(entry.style)) continue;
    seenStyles.add(entry.style);
    picks.push({ ...entry, reasons: [`Something new: no ${styleLabel.get(entry.style).toLowerCase()} tried yet.`] });
  }
  return picks.map(({ id, reasons }) => ({ id, reasons: reasons.length ? reasons : ["Close to what you liked."] }));
}

// A search for the wine at the SAQ (stock changes, so no product code).
export function saqSearch(item) {
  return `https://www.saq.com/en/catalogsearch/result/?q=${encodeURIComponent(`${item.producer} ${item.name}`)}`;
}
