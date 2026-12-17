// The ingredient of the day: one of these, a different one each day. `terms` find the recipes
// that use it (in ingredient names, without accents). Short notes written for this app.

export const INGREDIENTS = [
  { name: "Saffron", terms: ["saffron"], about: "The dried stigmas of a crocus, picked by hand: the dearest spice by weight, and a little goes far.", tip: "Steep a pinch in a spoon of warm water for 15 minutes before adding it, colour and all." },
  { name: "Miso", terms: ["miso"], about: "Fermented soybean paste from Japan, from sweet white to deep red: salt and savour in one spoon.", tip: "Stir it in off the boil: long boiling dulls its aroma." },
  { name: "Sumac", terms: ["sumac"], about: "Dried, ground red berries with a lemony sourness, used across the Middle East.", tip: "Scatter it on at the end, on salads, eggs or grilled meat, rather than cooking it." },
  { name: "Gochujang", terms: ["gochujang"], about: "Korean fermented chili paste: sweet, hot and deeply savoury.", tip: "Loosen it with a little honey, vinegar and sesame oil for a quick glaze." },
  { name: "Tahini", terms: ["tahini", "tahina"], about: "Ground sesame paste, the base of hummus and of many sauces from the Levant.", tip: "It seizes when water is added, then turns smooth and pale: keep whisking." },
  { name: "Preserved lemon", terms: ["preserved lemon"], about: "Lemons cured in salt for weeks, as in Morocco: the rind turns soft and floral.", tip: "Rinse it, scrape off the pulp, and chop the rind into tagines and dressings." },
  { name: "Fish sauce", terms: ["fish sauce", "nuoc mam", "nam pla"], about: "Fermented anchovies and salt, the backbone of Southeast Asian cooking.", tip: "It smells strong from the bottle but turns into pure savour in a dish: balance it with lime and sugar." },
  { name: "Brown butter", terms: ["butter"], about: "Butter cooked until its milk solids toast: nutty, and a different ingredient altogether.", tip: "Use a light-coloured pan so you can see it turn hazelnut-brown, then pour it out at once." },
  { name: "Buckwheat", terms: ["buckwheat", "sarrasin", "soba"], about: "Not a wheat at all but a seed: earthy flour for Breton galettes, blini and soba.", tip: "Mix it with some wheat flour for lighter baking: it has no gluten." },
  { name: "Cardamom", terms: ["cardamom"], about: "Green pods with a resinous, citrusy perfume, used in Indian sweets and Nordic buns alike.", tip: "Crush the pods and grind only the black seeds inside, just before using them." },
  { name: "Star anise", terms: ["star anise"], about: "A star-shaped pod with a liquorice warmth, key to Chinese five-spice and pho.", tip: "One star flavours a whole pot of braise: take it out before serving." },
  { name: "Sourdough starter", terms: ["starter", "levain"], about: "Flour and water alive with wild yeasts and bacteria: rise and flavour without commercial yeast.", tip: "Use it at its peak, when it has doubled and smells pleasantly sour." },
  { name: "Puff pastry", terms: ["puff pastry"], about: "Hundreds of layers of dough and butter that puff apart in the oven's steam.", tip: "Keep it cold and cut it with a sharp knife straight down, so the layers stay open." },
  { name: "Vanilla", terms: ["vanilla"], about: "The cured pod of an orchid; most of its flavour is in the tiny seeds.", tip: "After scraping a pod, bury it in sugar: vanilla sugar for weeks." },
  { name: "Chickpeas", terms: ["chickpea", "garbanzo"], about: "A staple from India to the Mediterranean: hummus, chana masala, socca, falafel.", tip: "Keep the liquid of a can (aquafaba): whipped, it replaces egg whites." },
  { name: "Lentils", terms: ["lentil", "dal", "dhal"], about: "Quick-cooking pulses: green and brown keep their shape, red ones melt into a dal.", tip: "Salt them at the end: early salt can keep the skins firm." },
  { name: "Coconut milk", terms: ["coconut milk", "coconut cream"], about: "Pressed from grated coconut flesh; the cream rises to the top of the can.", tip: "In Thai curries, fry the curry paste in the thick cream until its oil separates." },
  { name: "Lemongrass", terms: ["lemongrass"], about: "A fragrant grass with a lemon perfume and no sourness, from Southeast Asia.", tip: "Bruise the stalk with the back of a knife, and use only the tender lower part chopped fine." },
  { name: "Ginger", terms: ["ginger"], about: "A rhizome that is hot and fresh, and turns gentler and sweeter with cooking.", tip: "Peel it with the edge of a teaspoon; freeze it and grate it frozen." },
  { name: "Smoked paprika", terms: ["smoked paprika", "pimenton"], about: "Spanish peppers dried over oak smoke: sweet, bittersweet or hot.", tip: "It burns fast: add it to the oil for a few seconds only, or off the heat." },
  { name: "Za'atar", terms: ["za'atar", "zaatar", "zatar"], about: "A Levantine blend of wild thyme, sumac and sesame.", tip: "Mix it with olive oil and spread it on flatbread before baking: manakish." },
  { name: "Parmigiano Reggiano", terms: ["parmesan", "parmigiano"], about: "A hard cheese aged at least a year, full of savoury crystals.", tip: "Drop the rinds into soups and risotto stock: they give flavour, then come out." },
  { name: "Anchovies", terms: ["anchov"], about: "Salt-cured little fish that melt into a sauce and leave a deep savour, not fishiness.", tip: "Warm them in the oil with garlic and they disappear in a minute." },
  { name: "Capers", terms: ["caper"], about: "The flower buds of a Mediterranean shrub, pickled or salted.", tip: "Fry drained capers in hot oil until they open: crisp, salty garnish." },
  { name: "Shallots", terms: ["shallot"], about: "Milder and sweeter than onions, the base of French sauces and vinaigrettes.", tip: "Soak sliced shallots in vinegar for 10 minutes to soften their bite." },
  { name: "Leeks", terms: ["leek"], about: "A gentle onion: soups, gratins, and braised whole in vinaigrette.", tip: "Slice first, then rinse: soil hides between the layers." },
  { name: "Eggplant", terms: ["eggplant", "aubergine"], about: "Spongy when raw, silky when cooked: baba ghanoush, moussaka, mapo eggplant.", tip: "Char it whole over a flame until it collapses, for a smoky flesh." },
  { name: "Pomegranate molasses", terms: ["pomegranate molasses"], about: "Pomegranate juice boiled down to a sweet-sour syrup.", tip: "A spoonful in a dressing or with roasted vegetables gives depth and tang." },
  { name: "Dark chocolate", terms: ["chocolate"], about: "The higher the cocoa percentage, the less sugar and the more bitterness.", tip: "Melt it gently, never over 50 °C, and keep every drop of water away." },
  { name: "Hazelnuts", terms: ["hazelnut"], about: "Sweet nuts with a buttery taste, at their best toasted: praline, gianduja, dukkah.", tip: "Toast them, then rub them in a towel: most of the bitter skins come off." },
  { name: "Almond flour", terms: ["almond flour", "ground almond", "almond meal"], about: "Finely ground almonds: macarons, frangipane, financiers.", tip: "Sieve it with the sugar for smooth macarons; grind any coarse bits again." },
  { name: "Rhubarb", terms: ["rhubarb"], about: "A vegetable treated as a fruit: very sour stalks that turn pink and soft with sugar.", tip: "Roast it with sugar instead of stewing it, so the pieces keep their shape." },
  { name: "Matcha", terms: ["matcha"], about: "Shade-grown green tea ground to a powder: grassy, sweet and slightly bitter.", tip: "Sift it, and whisk it with water at about 80 °C, never boiling." },
  { name: "Tamarind", terms: ["tamarind"], about: "A sour, fruity pulp from a pod, used in pad thai, chutneys and sambar.", tip: "Soak the block in hot water, then press the pulp through a sieve." },
  { name: "Black garlic", terms: ["black garlic"], about: "Garlic kept warm for weeks until black, soft and sweet, like balsamic and liquorice.", tip: "Mash it into butter or a vinaigrette: no cooking needed." },
  { name: "Halloumi", terms: ["halloumi"], about: "A Cypriot cheese that does not melt, so it can be grilled or fried.", tip: "Cook it in a dry pan until golden on both sides, and eat it hot: it toughens as it cools." },
  { name: "Feta", terms: ["feta"], about: "A brined sheep's (and goat's) milk cheese from Greece, salty and crumbly.", tip: "Bake a whole block with tomatoes and olive oil until soft: an instant sauce." },
  { name: "Polenta", terms: ["polenta", "cornmeal"], about: "Cornmeal cooked into a soft porridge, or set and grilled.", tip: "Whisk it into simmering water in a thin stream to avoid lumps." },
  { name: "Arborio rice", terms: ["arborio", "carnaroli", "risotto"], about: "Short-grain rice whose starch gives risotto its creaminess.", tip: "Never rinse it, and stir often: that releases the starch." },
  { name: "Dashi", terms: ["dashi", "kombu", "bonito"], about: "The Japanese stock of kombu seaweed and bonito flakes, ready in 20 minutes.", tip: "Take the kombu out just before the water boils, or it turns slimy and bitter." },
  { name: "Mint", terms: ["mint"], about: "Fresh and cooling, from tabbouleh to mint tea to a mojito.", tip: "Tear or slice it just before serving: cut mint darkens quickly." },
  { name: "Cumin", terms: ["cumin"], about: "Warm, earthy seeds central to Indian, Mexican and North African cooking.", tip: "Toast the whole seeds in a dry pan until fragrant before grinding." },
  { name: "Juniper", terms: ["juniper"], about: "Berries with a pine-and-citrus taste: gin, sauerkraut and game.", tip: "Crush them lightly so they release their oils into a braise." },
  { name: "Earl Grey tea", terms: ["earl grey"], about: "Black tea scented with bergamot, a bitter citrus.", tip: "Infuse it in cream for a ganache or a panna cotta." },
  { name: "Mascarpone", terms: ["mascarpone"], about: "A rich Italian cream cheese, the heart of tiramisu.", tip: "Beat it only briefly: overworked, it turns grainy." },
  { name: "Quince", terms: ["quince"], about: "Hard and astringent raw, but cooked slowly it turns rosy and perfumed.", tip: "Poach it whole in syrup for hours: the longer, the redder." }
];

// The same pick for everyone all day: the day's number in a fixed shuffle (TZ: server time zone).
export function dayNumber(day) {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

// A deterministic shuffle of n indexes for a given cycle, so nothing repeats within a cycle.
export function cycleOrder(n, cycle) {
  let a = (cycle * 2654435761) >>> 0;
  const random = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// The entry of the day among n: a new shuffle every n days, so each comes once per cycle.
export function pickOfDay(n, day, salt = 0) {
  if (n === 0) return null;
  const number = dayNumber(day) + salt;
  return cycleOrder(n, Math.floor(number / n))[((number % n) + n) % n];
}
