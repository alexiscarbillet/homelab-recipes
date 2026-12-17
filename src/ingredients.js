// The ingredient of the day: one of these, a different one each day. `terms` find the recipes
// that use it (in ingredient names, without accents). Short notes written for this app.

import { MORE_INGREDIENTS } from "./ingredients-more.js";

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
  { name: "Sourdough starter", terms: ["sourdough starter", "active starter", "levain"], about: "Flour and water alive with wild yeasts and bacteria: rise and flavour without commercial yeast.", tip: "Use it at its peak, when it has doubled and smells pleasantly sour." },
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
  { name: "Quince", terms: ["quince"], about: "Hard and astringent raw, but cooked slowly it turns rosy and perfumed.", tip: "Poach it whole in syrup for hours: the longer, the redder." },
  // ---- Added for the Ingredients section (kinds below).
  { name: "Sichuan pepper", terms: ["sichuan pepper", "sichuan peppercorn"], about: "Not a pepper but the husk of a prickly ash berry: citrusy, and it makes the lips tingle and go numb.", tip: "Toast it in a dry pan, then grind it and sift out the gritty black seeds." },
  { name: "Fenugreek", terms: ["fenugreek", "methi"], about: "Hard, bitter seeds and fragrant dried leaves (kasuri methi), with a maple-like smell, in curries and Persian stews.", tip: "Fry the seeds briefly: they turn bitter if they burn. Crumble the leaves in at the end." },
  { name: "Berbere", terms: ["berbere"], about: "Ethiopia's red spice blend: chilli, fenugreek, coriander, cardamom, cloves and more, warm rather than fierce.", tip: "Cook it in the fat with the onions for a few minutes before any liquid goes in." },
  { name: "Ras el hanout", terms: ["ras el hanout"], about: "'Head of the shop' in Arabic: a Moroccan blend of a dozen or more spices, each shop's own.", tip: "Rub it on lamb or chicken with oil and lemon, or stir a spoon into couscous." },
  { name: "Garam masala", terms: ["garam masala"], about: "A North Indian blend of warming spices (cinnamon, cardamom, cloves, pepper), added near the end.", tip: "Add it in the last minutes: long cooking flattens its perfume." },
  { name: "Turmeric", terms: ["turmeric"], about: "A ginger relative, earthy and gently bitter; fresh roots look like small orange ginger.", tip: "It stains everything yellow: wooden spoons and nails included. A pinch of black pepper with it helps the body take it in." },
  { name: "Nutmeg and mace", terms: ["nutmeg"], about: "Two spices from one fruit: the nut, and the red lace around it (mace), more delicate.", tip: "Grate whole nutmeg as you need it: ground nutmeg loses its aroma within weeks." },
  { name: "Cinnamon", terms: ["cinnamon", "cassia"], about: "Ceylon cinnamon is soft and floral; the cassia sold in most shops is stronger and sweeter.", tip: "A stick in a savoury braise or a pot of rice gives warmth without sweetness." },
  { name: "Asafoetida", terms: ["asafoetida"], about: "A dried resin that smells sulphurous in the jar but gives a gentle onion-garlic savour once fried.", tip: "A pinch in hot oil before the lentils is enough; keep the jar tightly closed." },
  { name: "Urfa biber", terms: ["urfa biber", "isot"], about: "A Turkish chilli dried in the sun and wrapped at night, until dark, oily and raisin-like.", tip: "Sprinkle on eggs, yoghurt or grilled meat; it is mild, so be generous." },
  { name: "Nigella seeds", terms: ["nigella", "kalonji", "black onion seed"], about: "Small black seeds with an oregano-and-onion bite, on naan, in pickles and Bengali dishes.", tip: "Toast them for a few seconds or bake them on bread to bring out their flavour." },
  { name: "Caraway", terms: ["caraway"], about: "The seed of rye bread, sauerkraut and Scandinavian aquavit: anise-like and a little bitter.", tip: "Crush the seeds lightly before using them in dough or cabbage dishes." },
  { name: "Achiote", terms: ["achiote", "annatto"], about: "Seeds of a Central American shrub, ground into a brick-red paste with a mild, earthy taste.", tip: "Dissolve the paste in citrus juice for marinades such as cochinita pibil and al pastor." },
  { name: "Shichimi togarashi", terms: ["togarashi", "shichimi"], about: "A Japanese seven-spice mix of chilli, sansho, orange peel, sesame and seaweed.", tip: "A table seasoning: shake it over noodles, rice and grilled skewers." },
  { name: "Dukkah", terms: ["dukkah"], about: "An Egyptian mix of crushed toasted nuts, seeds and spices, eaten with bread and olive oil.", tip: "Make it fresh: toast hazelnuts, sesame, coriander and cumin, and crush them coarsely." },
  { name: "Thai basil", terms: ["thai basil"], about: "Purple-stemmed basil with an anise and clove scent that stands up to heat.", tip: "Add whole leaves at the very end of a curry or stir-fry." },
  { name: "Curry leaves", terms: ["curry leaves", "curry leaf"], about: "Glossy leaves from South India and Sri Lanka, with a toasty, citrus smell; nothing to do with curry powder.", tip: "Fry them in oil with mustard seeds until they crackle, then pour it over the dish." },
  { name: "Makrut lime leaves", terms: ["lime leaves", "kaffir lime", "makrut"], about: "Double leaves with an intense lime perfume, central to Thai curries and soups.", tip: "Tear or shred them very finely; whole leaves are for flavour only, not for eating." },
  { name: "Pandan", terms: ["pandan"], about: "Long green leaves with a vanilla, grassy, nutty scent: the vanilla of Southeast Asia.", tip: "Knot a leaf into rice as it cooks, or blend leaves with water for green cakes and kaya." },
  { name: "Shiso", terms: ["shiso", "perilla"], about: "A Japanese and Korean leaf between mint, basil and cumin, served with sushi and in salads.", tip: "Roll the leaves and slice them finely just before serving; they bruise quickly." },
  { name: "Tarragon", terms: ["tarragon"], about: "A French classic with a sweet anise flavour: béarnaise, chicken, eggs and vinegars.", tip: "French tarragon has far more flavour than the Russian kind; use it fresh, as dried is dull." },
  { name: "Lovage", terms: ["lovage"], about: "A tall garden herb that tastes like intense celery, for soups, potatoes and stocks.", tip: "Use it sparingly: a few leaves flavour a whole pot." },
  { name: "Sorrel", terms: ["sorrel"], about: "A leaf with a bright, lemony sourness that turns olive-green when cooked.", tip: "Wilt it into butter for a sauce with fish or eggs; it melts in seconds." },
  { name: "Dill", terms: ["dill"], about: "Feathery and fresh, from gravlax and Nordic potatoes to Persian rice and Greek pies.", tip: "Chop the fronds and add them at the end; the stems can flavour pickles." },
  { name: "Epazote", terms: ["epazote"], about: "A pungent Mexican herb, said to make beans easier to digest, with a resinous taste.", tip: "One sprig in a pot of black beans is enough." },
  { name: "Rose water", terms: ["rose water", "rosewater", "rose petal"], about: "Distilled rose petals: perfume for Persian, Indian and Middle Eastern sweets.", tip: "Add drops, not spoons: too much tastes like soap." },
  { name: "Orange blossom water", terms: ["orange blossom", "orange flower"], about: "Distilled bitter-orange flowers, in Moroccan pastries, Lebanese syrups and French brioche.", tip: "Brands differ hugely in strength: taste before adding a second teaspoon." },
  { name: "Lavender", terms: ["lavender"], about: "Culinary lavender adds a floral, slightly resinous note to shortbread, honey and lamb.", tip: "Use only culinary lavender, and very little: grind it with sugar for baking." },
  { name: "Elderflower", terms: ["elderflower", "elder flower"], about: "Creamy flower heads of early summer with a muscat-grape scent, for cordials, fritters and fools.", tip: "Pick them on a dry, sunny morning and shake off insects; do not wash away the pollen." },
  { name: "Hibiscus", terms: ["hibiscus", "bissap"], about: "Dried flower calyces that make a ruby, tart drink: agua de jamaica, bissap, Caribbean sorrel.", tip: "Steep, do not boil long, and sweeten after: it extracts fast." },
  { name: "Chamomile", terms: ["chamomile", "camomile"], about: "Small daisy flowers with an apple-and-honey scent, beyond tea: in custards, syrups and ice cream.", tip: "Infuse the flowers in warm cream or milk for 20 minutes, then strain." },
  { name: "Butterfly pea flower", terms: ["butterfly pea"], about: "A Southeast Asian flower that dyes rice and drinks deep blue, turning purple with lemon.", tip: "Add citrus at the table for the colour change." },
  { name: "Nasturtium", terms: ["nasturtium"], about: "Garden flowers and leaves with a peppery bite like watercress; the seeds pickle like capers.", tip: "Scatter the flowers on a salad just before serving: they wilt fast." },
  { name: "Osmanthus", terms: ["osmanthus"], about: "Tiny golden flowers with an apricot-like perfume, used in Chinese teas, jellies and syrups.", tip: "Look for it dried or as a sweet syrup in Asian shops." },
  { name: "Aji amarillo", terms: ["aji amarillo"], about: "Peru's yellow chilli: fruity, sunny and medium-hot, the base of many sauces.", tip: "The paste in jars is the easy way; it keeps for weeks in the fridge once open." },
  { name: "Chipotle", terms: ["chipotle"], about: "Smoked, dried jalapeños, often sold in adobo sauce: smoky and deeply savoury.", tip: "Blend a can with its sauce and keep it in the fridge; a spoonful lifts any stew." },
  { name: "Ancho and guajillo", terms: ["ancho chil", "guajillo", "pasilla"], about: "Mexican dried chillies: ancho sweet and raisiny, guajillo bright and tangy, both mild.", tip: "Toast them a few seconds each side, soak in hot water, then blend: never let them burn." },
  { name: "Gochugaru", terms: ["gochugaru", "korean chil"], about: "Korean chilli flakes, sun-dried and seedless: fruity, smoky, and gentler than chilli flakes.", tip: "There is no real substitute for kimchi colour and taste; keep it in the freezer." },
  { name: "Scotch bonnet", terms: ["scotch bonnet", "habanero"], about: "A very hot, fruity chilli, essential in Caribbean and West African cooking.", tip: "Drop it in whole and pierced for flavour with less heat; wear gloves to cut it." },
  { name: "Espelette pepper", terms: ["espelette"], about: "A gently hot, fruity chilli from the French Basque country, dried and ground.", tip: "Use it like black pepper, at the end, on eggs, fish and chocolate." },
  { name: "Harissa", terms: ["harissa"], about: "A North African chilli paste with garlic, caraway and coriander; rose harissa is softer.", tip: "Thin it with olive oil and lemon as a sauce, or stir it into yoghurt." },
  { name: "Rye flour", terms: ["rye flour", "dark rye", "rye bread"], about: "Low in gluten, high in flavour and moisture: dense Nordic and German breads, and a lively starter.", tip: "Rye dough is sticky, not stretchy: shape it with wet hands and bake it in a tin." },
  { name: "Spelt", terms: ["spelt"], about: "An ancient wheat with a nutty, sweet flavour and a more fragile gluten.", tip: "Knead it less than wheat, and use a little less water." },
  { name: "Chickpea flour", terms: ["chickpea flour", "gram flour", "besan"], about: "Ground chickpeas: pakoras, socca, panisse and farinata, and naturally gluten-free.", tip: "Whisk it with water and rest the batter 30 minutes: it thickens and loses its raw taste." },
  { name: "Teff", terms: ["teff"], about: "The tiny grain of Ethiopia and the flour of injera: nutty, slightly sweet, gluten-free.", tip: "It ferments readily: a few days in a jar gives injera its sourness." },
  { name: "Semolina", terms: ["semolina"], about: "Coarse durum wheat: fresh pasta, couscous, Indian halwa, gnocchi alla romana and cakes.", tip: "Dust trays with it instead of flour: fresh pasta will not stick or turn gluey." },
  { name: "Glutinous rice flour", terms: ["glutinous rice", "mochiko", "shiratamako", "sticky rice"], about: "Flour of sticky rice (with no gluten despite the name): the chew of mochi and tang yuan.", tip: "It is not interchangeable with plain rice flour, which gives no chew." },
  { name: "Masa harina", terms: ["masa harina"], about: "Flour of corn cooked with lime (nixtamalised): the dough of tortillas and tamales.", tip: "Plain cornmeal will not work: the lime treatment is what makes the dough hold." },
  { name: "Chestnut flour", terms: ["chestnut flour"], about: "Sweet, smoky flour from Corsica and Tuscany, for castagnaccio, crêpes and pasta.", tip: "Mix with wheat flour in baking; alone it gives dense, moist results." },
  { name: "Strong bread flour", terms: ["bread flour", "strong flour", "strong white"], about: "Wheat flour with more protein (12 to 14%), so more gluten: for chewy bread and open crumb.", tip: "For tender cakes and pastry use plain flour instead." },
  { name: "Tipo 00 flour", terms: ["00 flour", "tipo 00"], about: "Very finely milled Italian flour: silky fresh pasta and Neapolitan pizza.", tip: "For pasta, the fineness matters more than the protein: plain flour is a fair stand-in." },
  { name: "Tapioca starch", terms: ["tapioca"], about: "Starch from cassava: chewy pão de queijo and glossy fruit pie fillings.", tip: "It thickens at a lower heat than cornstarch and stays clear." },
  { name: "Bulgur", terms: ["bulgur", "bulghur", "burghul"], about: "Cracked wheat, already cooked and dried: tabbouleh, kibbeh and pilafs in minutes.", tip: "Fine bulgur only needs soaking; coarse bulgur is simmered like rice." },
  { name: "Freekeh", terms: ["freekeh"], about: "Young green wheat, roasted in the field: smoky and chewy, a Levantine pilaf grain.", tip: "Rinse it well; cook cracked freekeh about 20 minutes, whole about 45." },
  { name: "Farro", terms: ["farro"], about: "An Italian ancient wheat with a firm chew, for soups, salads and 'farrotto'.", tip: "Pearled farro cooks in 20 minutes; whole farro needs soaking first." },
  { name: "Quinoa", terms: ["quinoa"], about: "An Andean seed cooked like a grain: complete protein, fluffy, slightly nutty.", tip: "Rinse it first: the coating (saponin) is bitter. Toast it dry for more flavour." },
  { name: "Black rice", terms: ["black rice", "forbidden rice"], about: "Whole rice with a deep purple bran, nutty and a little sweet; sticky kinds make Thai desserts.", tip: "It colours everything around it: cook it on its own." },
  { name: "Pearl barley", terms: ["barley"], about: "Polished barley with a soft chew, in Scotch broth, risotto-style 'orzotto' and salads.", tip: "It thickens soups as it cooks: add more liquid than you think." },
  { name: "Doubanjiang", terms: ["doubanjiang", "chilli bean paste", "chili bean paste", "broad bean paste"], about: "Fermented broad bean and chilli paste from Pixian, the soul of mapo tofu and Sichuan cooking.", tip: "Fry it in oil over low heat until the oil turns red before anything else goes in." },
  { name: "Kimchi", terms: ["kimchi"], about: "Korean fermented cabbage with chilli, garlic and fish sauce; it keeps changing as it ages.", tip: "Young kimchi is for eating; old, sour kimchi is for stews, fried rice and pancakes." },
  { name: "Kecap manis", terms: ["kecap manis", "sweet soy"], about: "Indonesian sweet soy sauce, thick with palm sugar: the glaze of nasi goreng and satay.", tip: "Mix soy sauce with brown sugar, simmered until syrupy, if you cannot find it." },
  { name: "Shaoxing wine", terms: ["shaoxing", "rice wine"], about: "Amber Chinese rice wine for cooking: it removes fishiness and adds depth to marinades.", tip: "Dry sherry is the usual stand-in." },
  { name: "Mirin", terms: ["mirin"], about: "Sweet Japanese rice wine for glazes (teriyaki), dashi and simmered dishes.", tip: "True hon-mirin has alcohol and more flavour than 'mirin-style' seasonings." },
  { name: "Black vinegar", terms: ["black vinegar", "chinkiang", "zhenjiang"], about: "Dark, malty Chinese rice vinegar, mellow and smoky: dumpling dips and Sichuan sauces.", tip: "Mix with soy, chilli oil and a little sugar for a dumpling dip." },
  { name: "Sherry vinegar", terms: ["sherry vinegar"], about: "Aged Spanish vinegar with a nutty, rounded sharpness.", tip: "A few drops wake up soups, lentils and roast vegetables at the end." },
  { name: "Nduja", terms: ["nduja"], about: "A soft, spicy Calabrian salami you spread: chilli heat and pork fat.", tip: "Melt it into pasta sauces, onto pizza, or into scrambled eggs." },
  { name: "Shrimp paste", terms: ["shrimp paste", "terasi", "belacan"], about: "Fermented shrimp, pungent in the block and deeply savoury once cooked, in Southeast Asian sambals and curries.", tip: "Toast it wrapped in foil (with the window open) before pounding it in." },
  { name: "Umeboshi", terms: ["umeboshi"], about: "Japanese salted, pickled ume fruit: extremely sour and salty.", tip: "Mash one into a dressing or tuck it into an onigiri." },
  { name: "Panela", terms: ["panela", "piloncillo", "jaggery", "palm sugar"], about: "Unrefined cane or palm sugars, with caramel and molasses notes: Latin America, India and Southeast Asia.", tip: "Grate or shave the cones; they dissolve more slowly than white sugar." },
  { name: "Muscovado", terms: ["muscovado"], about: "Moist, dark unrefined cane sugar with a strong toffee and liquorice taste.", tip: "Sieve it if it clumps; great in brownies, gingerbread and barbecue sauces." },
  { name: "Maple syrup", terms: ["maple"], about: "Sap of the sugar maple boiled down 40 to 1, darker grades with stronger flavour.", tip: "The darker grades are better for baking and glazes." },
  { name: "Date syrup", terms: ["date syrup", "date molasses", "silan"], about: "Dark, sticky syrup of dates, with caramel and fig notes, used across the Middle East.", tip: "Drizzle it on tahini with bread, or use it instead of honey." },
  { name: "Praline paste", terms: ["praline"], about: "Caramelised hazelnuts or almonds ground to a paste: the flavour of Paris-Brest.", tip: "Make your own: caramel poured over toasted nuts, cooled, then blended for several minutes." },
  { name: "Cocoa nibs", terms: ["cocoa nib", "cacao nib"], about: "Roasted, crushed cocoa beans: crunchy and bitter, chocolate before the sugar.", tip: "Scatter them on cookies before baking, or into granola." },
  { name: "Dulce de leche", terms: ["dulce de leche", "cajeta"], about: "Milk and sugar cooked slowly until thick and caramel-brown, from Argentina to Mexico.", tip: "Spread it between alfajores, or swirl it into brownie batter." },
  { name: "Labneh", terms: ["labneh", "labne"], about: "Yoghurt strained until thick and tangy, served with olive oil and za'atar.", tip: "Salt plain yoghurt and hang it in a cloth overnight to make it." },
  { name: "Paneer", terms: ["paneer"], about: "A fresh Indian cheese that does not melt: in palak paneer, curries and grills.", tip: "Soak cubes in hot salted water for 10 minutes before cooking: they turn soft." },
  { name: "Comté", terms: ["comte", "gruyere"], about: "A French mountain cheese aged from 4 to 36 months, nutty and sweet; Gruyère is its Swiss cousin.", tip: "The older ones are for eating; the younger ones melt better in gratins and gougères." },
  { name: "Ricotta", terms: ["ricotta"], about: "A soft cheese made by reheating whey: light, milky, for ravioli, cannoli and cheesecakes.", tip: "Drain it for an hour in a sieve before filling pasta or baking." },
  { name: "Ghee", terms: ["ghee"], about: "Butter cooked until the water is gone and the solids brown, then strained: nutty, and it does not burn.", tip: "Simmer butter until the foam clears and the bottom turns golden, then strain." },
  { name: "Pistachios", terms: ["pistachio"], about: "Green nuts loved in Sicily, Iran and the Middle East: baklava, ice cream, rice.", tip: "Blanch shelled pistachios for a minute and rub off the skins for the brightest green." },
  { name: "Pine nuts", terms: ["pine nut", "pignoli"], about: "Soft, rich seeds of pine cones: pesto, Levantine rice and Italian biscotti.", tip: "Toast them in a dry pan and watch them: they burn within seconds." },
  { name: "Black sesame", terms: ["black sesame"], about: "Seeds with a deeper, bitter-nutty taste: Japanese desserts, Chinese sweet soups, ice cream.", tip: "Toast and grind them to a paste for black sesame cakes and fillings." },
  { name: "Walnuts", terms: ["walnut"], about: "Rich, slightly bitter nuts at the heart of Georgian, Persian and Turkish sauces.", tip: "Toasting removes much of the bitterness of the skin." },
  { name: "Yuzu", terms: ["yuzu"], about: "A Japanese citrus with an intense, floral perfume between lemon, grapefruit and mandarin.", tip: "The bottled juice is a good cupboard stand-in for the rare fresh fruit." },
  { name: "Fennel", terms: ["fennel"], about: "A crisp bulb with a sweet anise taste raw, mellow and buttery when roasted.", tip: "Shave it paper-thin for salads; keep the fronds as a herb." },
  { name: "Celeriac", terms: ["celeriac", "celery root"], about: "A knobbly root with a nutty celery taste: rémoulade, purée, roasts.", tip: "Peel it thickly with a knife, then drop it into water with lemon so it does not brown." },
  { name: "Okra", terms: ["okra"], about: "Pods that thicken gumbo and stews, or turn crisp when roasted or fried.", tip: "Cook it fast and dry (or long in a stew) to avoid the slippery middle ground." },
  { name: "Plantain", terms: ["plantain"], about: "A starchy banana: savoury when green (tostones), sweet and caramelised when black.", tip: "Buy them yellow, and wait until mostly black for sweet fried plantain." },
  { name: "Wild garlic", terms: ["wild garlic", "ramson"], about: "Spring leaves from damp woods with a gentle garlic flavour: pesto, soups, butter.", tip: "If foraging, make sure of the leaf: lily of the valley looks similar and is poisonous." },
  { name: "Nori", terms: ["nori", "seaweed", "laver"], about: "Pressed, toasted seaweed sheets for sushi, onigiri and ramen, and as a seasoning.", tip: "Pass a sheet over a flame for a second to make it crisp again." },
  { name: "Wakame", terms: ["wakame"], about: "A tender seaweed for miso soup and salads, sold dried.", tip: "A few pieces swell many times their size in water: use little." },
  { name: "Hojicha", terms: ["hojicha"], about: "Japanese green tea roasted until brown: toasty, low in caffeine, lovely in desserts.", tip: "Steep it in hot milk for a latte, or in cream for a custard." },
  { name: "Lapsang souchong", terms: ["lapsang"], about: "Black tea smoked over pine: a drink, and a smoky seasoning for brines and broths.", tip: "Grind the leaves into a rub for duck or tofu." },
  { name: "Espresso", terms: ["espresso", "coffee"], about: "Strong coffee is an ingredient too: tiramisù, opera cake, mole and braised beef.", tip: "A spoon of instant espresso deepens chocolate cakes without tasting of coffee." },
  { name: "Fresh yeast", terms: ["fresh yeast", "instant yeast", "dried yeast", "yeast"], about: "The yeast that raises bread: fresh, active dry or instant, all the same organism.", tip: "Use twice the weight of fresh yeast as instant, and keep salt from touching it directly." },
];

// The kinds of the Ingredients section, in the order shown, and each ingredient's kind.
export const INGREDIENT_KINDS = [
  ["spice", "Spices"],
  ["herb", "Herbs and leaves"],
  ["flower", "Flowers"],
  ["chili", "Chillies"],
  ["flour", "Flours and starches"],
  ["grain", "Grains and pulses"],
  ["ferment", "Ferments, sauces and pantry"],
  ["sweet", "Sugars and chocolate"],
  ["dairy", "Dairy"],
  ["nut", "Nuts and seeds"],
  ["vegetable", "Vegetables"],
  ["fruit", "Fruit"],
  ["mushroom", "Mushrooms"],
  ["beef", "Beef cuts"],
  ["pork", "Pork cuts"],
  ["lamb", "Lamb cuts"],
  ["poultry", "Chicken and duck"],
  ["sea", "From the sea"],
  ["tea", "Tea and coffee"],
  ["baking", "Baking"]
];
const KIND_OF = new Map(Object.entries({
  spice: ["Saffron", "Sumac", "Cardamom", "Star anise", "Vanilla", "Smoked paprika", "Za'atar", "Cumin", "Juniper", "Sichuan pepper", "Fenugreek", "Berbere", "Ras el hanout", "Garam masala", "Turmeric", "Nutmeg and mace", "Cinnamon", "Asafoetida", "Nigella seeds", "Caraway", "Achiote", "Shichimi togarashi", "Dukkah"],
  herb: ["Mint", "Lemongrass", "Thai basil", "Curry leaves", "Makrut lime leaves", "Pandan", "Shiso", "Tarragon", "Lovage", "Sorrel", "Dill", "Epazote"],
  flower: ["Rose water", "Orange blossom water", "Lavender", "Elderflower", "Hibiscus", "Chamomile", "Butterfly pea flower", "Nasturtium", "Osmanthus", "Capers"],
  chili: ["Gochujang", "Urfa biber", "Aji amarillo", "Chipotle", "Ancho and guajillo", "Gochugaru", "Scotch bonnet", "Espelette pepper", "Harissa"],
  flour: ["Buckwheat", "Almond flour", "Rye flour", "Spelt", "Chickpea flour", "Teff", "Semolina", "Glutinous rice flour", "Masa harina", "Chestnut flour", "Strong bread flour", "Tipo 00 flour", "Tapioca starch"],
  grain: ["Chickpeas", "Lentils", "Polenta", "Arborio rice", "Bulgur", "Freekeh", "Farro", "Quinoa", "Black rice", "Pearl barley"],
  ferment: ["Miso", "Tahini", "Preserved lemon", "Fish sauce", "Pomegranate molasses", "Tamarind", "Black garlic", "Coconut milk", "Doubanjiang", "Kimchi", "Kecap manis", "Shaoxing wine", "Mirin", "Black vinegar", "Sherry vinegar", "Nduja", "Shrimp paste", "Umeboshi"],
  sweet: ["Dark chocolate", "Panela", "Muscovado", "Maple syrup", "Date syrup", "Praline paste", "Cocoa nibs", "Dulce de leche"],
  dairy: ["Brown butter", "Parmigiano Reggiano", "Halloumi", "Feta", "Mascarpone", "Labneh", "Paneer", "Comté", "Ricotta", "Ghee"],
  nut: ["Hazelnuts", "Pistachios", "Pine nuts", "Black sesame", "Walnuts"],
  vegetable: ["Ginger", "Shallots", "Leeks", "Eggplant", "Fennel", "Celeriac", "Okra", "Wild garlic"],
  fruit: ["Rhubarb", "Quince", "Yuzu", "Plantain"],
  sea: ["Anchovies", "Dashi", "Nori", "Wakame"],
  tea: ["Matcha", "Earl Grey tea", "Hojicha", "Lapsang souchong", "Espresso"],
  baking: ["Sourdough starter", "Puff pastry", "Fresh yeast"]
}).flatMap(([kind, names]) => names.map((name) => [name, kind])));
for (const entry of INGREDIENTS) {
  entry.kind = KIND_OF.get(entry.name) ?? "ferment";
  entry.words = [];
}
INGREDIENTS.push(...MORE_INGREDIENTS);

// Whether a recipe's search text (lower case, without accents) uses an ingredient: its terms
// from the start of a word ("apple" is not in "pineapple"), its words whole, plural or not.
const plain = (text) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function ingredientPattern(entry) {
  const parts = [
    ...entry.terms.map((term) => `\\b${escape(plain(term))}`),
    ...entry.words.map((word) => `\\b${escape(plain(word))}(?:s|es)?\\b`)
  ];
  return new RegExp(parts.join("|"));
}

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
