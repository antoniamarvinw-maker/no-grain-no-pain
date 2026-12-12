export interface TasteCard {
  id: string;
  title: string;
  category: 'Meal Style' | 'Ingredient & Flavor';
  subtitle: string;
  promptLabel: string;
}

export const TASTE_CARDS: TasteCard[] = [
  // Interleaved smart mix of broad meal styles/cuisines and polarizing ingredients/flavors
  {
    id: 'style_thai_curry',
    title: 'Thai Coconut Curry',
    category: 'Meal Style',
    subtitle: 'Fragrant lemongrass, coconut milk, crisp vegetables, and jasmine rice.',
    promptLabel: 'Thai curry',
  },
  {
    id: 'ing_mushrooms',
    title: 'Mushrooms',
    category: 'Ingredient & Flavor',
    subtitle: 'Earthy cremini, shiitake, or portobello sautéed or roasted.',
    promptLabel: 'Mushrooms',
  },
  {
    id: 'style_corn_tacos',
    title: 'Crispy Corn Tacos',
    category: 'Meal Style',
    subtitle: 'Naturally gluten-free corn tortillas loaded with fresh toppings and lime.',
    promptLabel: 'Tacos on gluten-free corn tortillas',
  },
  {
    id: 'ing_coriander',
    title: 'Fresh Coriander / Cilantro',
    category: 'Ingredient & Flavor',
    subtitle: 'Bright herbal garnish in salsas, curries, and bowls.',
    promptLabel: 'Coriander / cilantro',
  },
  {
    id: 'style_smoothie_bowls',
    title: 'Smoothie & Yogurt Bowls',
    category: 'Meal Style',
    subtitle: 'Chilled fruit, Greek yogurt or coconut base, seeds, and certified GF crunch.',
    promptLabel: 'Smoothie bowls and yogurt bowls',
  },
  {
    id: 'ing_spicy_heat',
    title: 'Spicy Chili Heat',
    category: 'Ingredient & Flavor',
    subtitle: 'Jalapeños, chili crisp, red pepper flakes, or fiery sauces.',
    promptLabel: 'Spicy food and chili heat',
  },
  {
    id: 'style_mediterranean_bowls',
    title: 'Mediterranean Mezze Bowls',
    category: 'Meal Style',
    subtitle: 'Lemon herbs, hummus, roasted veggies, cucumber salad, and grilled protein.',
    promptLabel: 'Mediterranean mezze bowls',
  },
  {
    id: 'ing_seafood',
    title: 'Fish & Seafood',
    category: 'Ingredient & Flavor',
    subtitle: 'Salmon fillets, white fish, shrimp, or scallops.',
    promptLabel: 'Fish and seafood',
  },
  {
    id: 'style_rice_noodle_stirfry',
    title: 'Rice Noodle Stir-Fry',
    category: 'Meal Style',
    subtitle: 'Fast wok-tossed rice noodles with ginger, veggies, and GF tamari.',
    promptLabel: 'Rice noodle stir-fry',
  },
  {
    id: 'ing_olives',
    title: 'Olives & Briny Capers',
    category: 'Ingredient & Flavor',
    subtitle: 'Salty kalamata olives, green olives, or tangy capers.',
    promptLabel: 'Olives and capers',
  },
  {
    id: 'style_sheet_pan',
    title: 'One-Pan Sheet Roasts',
    category: 'Meal Style',
    subtitle: 'Caramelized vegetables and seasoned protein roasted together on one tray.',
    promptLabel: 'Sheet-pan roasted dinners',
  },
  {
    id: 'ing_avocado',
    title: 'Avocado & Guacamole',
    category: 'Ingredient & Flavor',
    subtitle: 'Creamy sliced avocado on bowls, eggs, or tacos.',
    promptLabel: 'Avocado',
  },
  {
    id: 'style_lettuce_wraps',
    title: 'Crisp Lettuce Wraps',
    category: 'Meal Style',
    subtitle: 'Savory warm fillings tucked into cool crunchy butter lettuce cups.',
    promptLabel: 'Lettuce wraps',
  },
  {
    id: 'ing_goat_feta_cheese',
    title: 'Tangy Feta & Goat Cheese',
    category: 'Ingredient & Flavor',
    subtitle: 'Crumbly brined feta or creamy chèvre over salads and warm dishes.',
    promptLabel: 'Feta and goat cheese',
  },
  {
    id: 'style_shakshuka_eggs',
    title: 'Savory Egg Skillets & Frittatas',
    category: 'Meal Style',
    subtitle: 'Baked eggs in spiced tomato sauce, veggie frittatas, or savory omelets.',
    promptLabel: 'Shakshuka, frittatas, and savory egg dishes',
  },
  {
    id: 'ing_tofu_tempeh',
    title: 'Crispy Tofu & Legumes',
    category: 'Ingredient & Flavor',
    subtitle: 'Golden pan-seared tofu, roasted chickpeas, or hearty lentils.',
    promptLabel: 'Tofu, chickpeas, and lentils',
  },
  {
    id: 'style_indian_dal',
    title: 'Warm Spiced Indian Curries & Dal',
    category: 'Meal Style',
    subtitle: 'Cumin, turmeric, ginger, tender lentils or chicken with basmati rice.',
    promptLabel: 'Indian curries and dal',
  },
  {
    id: 'ing_eggplant',
    title: 'Eggplant / Aubergine',
    category: 'Ingredient & Flavor',
    subtitle: 'Silky roasted or grilled eggplant in Mediterranean and Asian dishes.',
    promptLabel: 'Eggplant / aubergine',
  },
  {
    id: 'style_poke_sushi_bowls',
    title: 'Deconstructed Sushi & Poke Bowls',
    category: 'Meal Style',
    subtitle: 'Seasoned rice, crisp cucumber, edamame, sesame, and fresh toppings.',
    promptLabel: 'Sushi bowls and poke bowls',
  },
  {
    id: 'ing_coconut',
    title: 'Coconut Flavor',
    category: 'Ingredient & Flavor',
    subtitle: 'Rich coconut milk sauces, toasted flakes, or tropical notes.',
    promptLabel: 'Coconut milk and coconut flavor',
  },
  {
    id: 'style_hearty_soups',
    title: 'Hearty Soups & Chilis',
    category: 'Meal Style',
    subtitle: 'Comforting one-pot bean chili, roasted tomato soup, or chicken stew.',
    promptLabel: 'Hearty soups, stews, and chili',
  },
  {
    id: 'ing_bell_peppers',
    title: 'Bell Peppers',
    category: 'Ingredient & Flavor',
    subtitle: 'Sweet crisp raw peppers or blistered fajita-style strips.',
    promptLabel: 'Bell peppers',
  },
  {
    id: 'style_risotto_polenta',
    title: 'Creamy Risotto & Polenta',
    category: 'Meal Style',
    subtitle: 'Slow-stirred Arborio rice or warm stone-ground cornmeal bowls.',
    promptLabel: 'Risotto and polenta',
  },
  {
    id: 'ing_pickles_ferments',
    title: 'Pickled & Fermented Tang',
    category: 'Ingredient & Flavor',
    subtitle: 'Pickled red onions, kimchi, sauerkraut, or bright vinegary slaws.',
    promptLabel: 'Pickled onions, kimchi, and tangy ferments',
  },
  {
    id: 'style_loaded_potatoes',
    title: 'Stuffed Sweet & Baked Potatoes',
    category: 'Meal Style',
    subtitle: 'Fluffy roasted potatoes topped with savory protein, herbs, and sauces.',
    promptLabel: 'Stuffed sweet potatoes and baked potatoes',
  },
  {
    id: 'ing_nuts_seeds',
    title: 'Toasted Nuts & Peanut Sauces',
    category: 'Ingredient & Flavor',
    subtitle: 'Crunchy cashews, almonds, tahini, or savory satay peanut drizzle.',
    promptLabel: 'Nuts, sesame tahini, and peanut sauces',
  },
  {
    id: 'style_gf_pasta',
    title: 'Gluten-Free Pasta & Pesto',
    category: 'Meal Style',
    subtitle: 'Brown rice or chickpea pasta with fresh basil pesto, roasted tomatoes, or ragù.',
    promptLabel: 'Gluten-free pasta dishes',
  },
  {
    id: 'ing_sweet_savory',
    title: 'Sweet & Savory Pairings',
    category: 'Ingredient & Flavor',
    subtitle: 'Mango salsa on fish, roasted squash with herbs, or apple in salads.',
    promptLabel: 'Sweet and savory fruit-with-savory pairings',
  },
  {
    id: 'style_gf_pancakes_oats',
    title: 'Certified GF Oats & Buckwheat Cakes',
    category: 'Meal Style',
    subtitle: 'Warm protein oats, chia pudding, or fluffy almond-buckwheat pancakes.',
    promptLabel: 'Certified gluten-free oats, chia pudding, and buckwheat pancakes',
  },
  {
    id: 'ing_raw_onions_garlic',
    title: 'Bold Garlic & Raw Red Onion',
    category: 'Ingredient & Flavor',
    subtitle: 'Punchy garlic dressings and crisp raw onion in salsas and salads.',
    promptLabel: 'Bold garlic and raw red onion',
  },
];

export const TASTE_CARD_MAP: Record<string, TasteCard> = Object.fromEntries(
  TASTE_CARDS.map((card) => [card.id, card])
);
