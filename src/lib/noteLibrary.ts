export type NoteTierLabel =
  | 'Top Note'
  | 'Heart Note'
  | 'Base Note'
  | 'Top / Heart'
  | 'Heart / Base';

export interface NoteProfile {
  name: string;
  imagePath: string;
  family: string;
  typicalTier: NoteTierLabel;
  volatility: string;
  summary: string;
  pairings: string[];
}

interface NoteDefinition {
  slug: string;
  family: string;
  typicalTier: NoteTierLabel;
  volatility: string;
  summary: string;
  pairings: string[];
}

const SLUG_TO_PATH = (slug: string) => `/assets/notes/${slug}.webp`;

const CURATED_NOTES: Record<string, NoteDefinition> = {
  bergamot: {
    slug: 'bergamot',
    family: 'Citrus · Hespiridic',
    typicalTier: 'Top Note',
    volatility: 'High · 15–45 min',
    summary:
      'Cold-pressed from the rind of a bitter Calabrian citrus fruit. Delivers sparkling peel brightness tempered by subtle floral-earthy bitterness, making it the classic opener for colognes, chypres, and Earl Grey tea accords.',
    pairings: ['Neroli', 'Lavender', 'Vetiver', 'Oakmoss'],
  },
  lemon: {
    slug: 'lemon',
    family: 'Citrus · Hespiridic',
    typicalTier: 'Top Note',
    volatility: 'Very high · 10–30 min',
    summary:
      'Expressed directly from fresh yellow citrus zest for immediate zesty lift. Cuts cleanly through dense resins or sweets, bringing sunlit clarity and crisp acidity in the opening minutes.',
    pairings: ['Bergamot', 'Mint', 'Cedar', 'White Musk'],
  },
  'mandarin orange': {
    slug: 'mandarin',
    family: 'Citrus · Sweet Peel',
    typicalTier: 'Top Note',
    volatility: 'High · 15–40 min',
    summary:
      'Softer and sweeter than lemon or lime, mandarin oil balances juicy pulp warmth with gentle herbal rind sparkle. Bridges bright citrus openings seamlessly into white florals and ambers.',
    pairings: ['Orange Blossom', 'Jasmine', 'Tonka Bean', 'Vanilla'],
  },
  orange: {
    slug: 'mandarin',
    family: 'Citrus · Sweet Peel',
    typicalTier: 'Top Note',
    volatility: 'High · 15–40 min',
    summary:
      'Warm, sunlit sweet orange peel oil rich in limonene. Adds round, approachable radiance and joyful juiciness without sharp sourness.',
    pairings: ['Cinnamon', 'Cloves', 'Neroli', 'Patchouli'],
  },
  grapefruit: {
    slug: 'grapefruit',
    family: 'Citrus · Bitter Zest',
    typicalTier: 'Top Note',
    volatility: 'High · 20–45 min',
    summary:
      'Effervescent ruby peel with a crisp, slightly sulfurous bitter tang that feels energetic and modern. Frequently anchors contemporary masculine fresh-woody and aromatic openings.',
    pairings: ['Pink Pepper', 'Vetiver', 'Ginger', 'Cedar'],
  },
  lime: {
    slug: 'lime',
    family: 'Citrus · Green Zest',
    typicalTier: 'Top Note',
    volatility: 'Very high · 10–30 min',
    summary:
      'Electric, sharp, and green-tinted citrus essence distilled or cold-pressed from unripe fruit. Creates dry tonic-like snap in summer and aromatic fougère compositions.',
    pairings: ['Mint', 'Coconut', 'Vetiver', 'Sea Salt'],
  },
  apple: {
    slug: 'apple',
    family: 'Fruity · Crisp Orchard',
    typicalTier: 'Top Note',
    volatility: 'High · 20–45 min',
    summary:
      'Recreated in perfumery through crisp fruity esters, delivering chilled green-skin snap and dewy sweetness. Lifts aromatic woods and clean musks with youthful freshness.',
    pairings: ['Cinnamon', 'Lavender', 'Cedar', 'Vanilla'],
  },
  pear: {
    slug: 'pear',
    family: 'Fruity · Dewy Nectar',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 30–60 min',
    summary:
      'Translucent, watery orchard sweetness with a gentle grainy skin texture. Softens crisp florals like freesia and jasmine without turning syrupy.',
    pairings: ['Freesia', 'Jasmine', 'Musk', 'Patchouli'],
  },
  'black currant': {
    slug: 'black-currant',
    family: 'Fruity · Berry & Bud',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 30–75 min',
    summary:
      'Extracted from dark cassis buds or sculpted synthetically, pairing tart jammy berry depth with an intriguing green, crushed-leaf edge.',
    pairings: ['Rose', 'Patchouli', 'Vanilla', 'Bergamot'],
  },
  pineapple: {
    slug: 'pineapple',
    family: 'Fruity · Tropical',
    typicalTier: 'Top Note',
    volatility: 'High · 20–50 min',
    summary:
      'Bright golden sweetness balanced by sharp tart acidity. When paired with smoky birch, patchouli, and oakmoss, it creates striking sweet-versus-smoke tension.',
    pairings: ['Birch', 'Black Currant', 'Oakmoss', 'Ambergris'],
  },
  peach: {
    slug: 'peach',
    family: 'Fruity · Velvety Lactone',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'Built around velvety lactones that evoke warm, fuzzy sun-ripened skin. Adds lush, creamy sensuality to chypres, osmanthus blends, and classic white florals.',
    pairings: ['Jasmine', 'Rose', 'Sandalwood', 'Patchouli'],
  },
  plum: {
    slug: 'plum',
    family: 'Fruity · Dark Stonefruit',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Rich, wine-dark stonefruit accord with subtle spiced skin and honeyed nectar depth. Excels in nocturnal florals, leather chypres, and resinous ambers.',
    pairings: ['Rose', 'Leather', 'Cinnamon', 'Amber'],
  },
  fig: {
    slug: 'fig',
    family: 'Fruity · Green Milky',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–4 hours',
    summary:
      'Captures the full Mediterranean tree: crisp green leaf sap, creamy white lactonic flesh, and sweet sun-warmed skin in one balanced accord.',
    pairings: ['Coconut', 'Cedar', 'Tea', 'Vetiver'],
  },
  coconut: {
    slug: 'coconut',
    family: 'Gourmand · Creamy Lactone',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate-low · 2–6 hours',
    summary:
      'Creamy, solar, and subtly nutty lactonic note ranging from fresh coconut water to toasted husk. Brings beachside warmth to white florals, figs, and sandalwood.',
    pairings: ['Fig', 'Sandalwood', 'Vanilla', 'Ylang-Ylang'],
  },
  rose: {
    slug: 'rose',
    family: 'Floral · Queen of Flowers',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Steam-distilled otto or solvent-extracted absolute from Damask and Centifolia petals. Spans dewy lemony freshness, spiced honey, and velvety crimson depth.',
    pairings: ['Oud', 'Patchouli', 'Saffron', 'Bergamot'],
  },
  jasmine: {
    slug: 'jasmine',
    family: 'White Floral · Indolic',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Picked at dawn before heat fades its narcotic aroma. Richly floral, warm, and slightly animalic, jasmine brings luminous volume and opulent heart structure.',
    pairings: ['Bergamot', 'Sandalwood', 'Vanilla', 'Orange Blossom'],
  },
  lavender: {
    slug: 'lavender',
    family: 'Aromatic · Herbaceous Floral',
    typicalTier: 'Top / Heart',
    volatility: 'High · 20–60 min',
    summary:
      'Steam-distilled alpine blossoms combining clean camphoraceous freshness with coumarin-sweet herbal calm. Forms the backbone of the classic barbershop fougère.',
    pairings: ['Tonka Bean', 'Oakmoss', 'Bergamot', 'Vanilla'],
  },
  'orange blossom': {
    slug: 'orange-blossom',
    family: 'White Floral · Honeyed',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 2–4 hours',
    summary:
      'Solvent-extracted from bitter orange petals, offering warmer, sweeter, and more narcotic richness than crisp steam-distilled neroli.',
    pairings: ['Jasmine', 'Vanilla', 'Honey', 'Cedar'],
  },
  neroli: {
    slug: 'orange-blossom',
    family: 'Floral · Crisp Citrus Blossom',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 30–90 min',
    summary:
      'Steam-distilled bitter orange blossom yielding a sparkling, green-petalled floral that feels sunlit, airy, and immaculately clean.',
    pairings: ['Bergamot', 'Lemon', 'Lavender', 'White Musk'],
  },
  violet: {
    slug: 'violet',
    family: 'Floral · Powdery Ionone',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 2–4 hours',
    summary:
      'Constructed with ionones for its shy, cool powdery bloom and complemented by green violet leaf for crisp, papery forest character.',
    pairings: ['Iris', 'Leather', 'Rose', 'Cedar'],
  },
  iris: {
    slug: 'iris',
    family: 'Floral · Orris Butter',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate-low · 3–6 hours',
    summary:
      'Aged for years in dried iris rhizomes before distillation into precious orris butter. Smells cool, buttery, suede-like, and aristocratically powdery.',
    pairings: ['Violet', 'Vetiver', 'Suede', 'Amber'],
  },
  'ylang-ylang': {
    slug: 'ylang-ylang',
    family: 'Yellow Floral · Solar',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Tropical star-shaped blossoms rich in creamy, banana-custard, jasmine, and spiced clove facets. Adds golden warmth to classic floral aldehydes and solar ambers.',
    pairings: ['Jasmine', 'Sandalwood', 'Vanilla', 'Coconut'],
  },
  tuberose: {
    slug: 'tuberose',
    family: 'White Floral · Opulent',
    typicalTier: 'Heart Note',
    volatility: 'Moderate-low · 3–6 hours',
    summary:
      'Creamy, intoxicating night-blooming flower with buttery green stems and honeyed petal projection. Commands attention in bold floral statement fragrances.',
    pairings: ['Jasmine', 'Coconut', 'Sandalwood', 'Pink Pepper'],
  },
  peony: {
    slug: 'peony',
    family: 'Floral · Dewy Petal',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'Reconstructed accord evoking airy pink petals, crisp wateriness, and delicate citrus-rose brightness without heavy retro powder.',
    pairings: ['Pear', 'Rose', 'Musk', 'Freesia'],
  },
  freesia: {
    slug: 'freesia',
    family: 'Floral · Peppery Airy',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 1–2 hours',
    summary:
      'Fresh, bell-shaped bloom bringing light watery sweetness streaked with clean green-peppery crispness.',
    pairings: ['Pear', 'Peony', 'White Musk', 'Bergamot'],
  },
  geranium: {
    slug: 'geranium',
    family: 'Aromatic · Rosy Leaf',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'Leaf-distilled oil bridging rosy floralcy with minty, herbaceous green bite. Essential for giving men’s and unisex fougères brisk botanical lift.',
    pairings: ['Lavender', 'Rose', 'Oakmoss', 'Cedar'],
  },
  'lily-of-the-valley': {
    slug: 'jasmine',
    family: 'Floral · Green Dewy',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'A classic muguet accord capturing translucent spring bells, crisp green stem sap, and spotless soapy purity.',
    pairings: ['Rose', 'Jasmine', 'Bergamot', 'White Musk'],
  },
  magnolia: {
    slug: 'tuberose',
    family: 'Floral · Lemon-Creamy',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'Thick, waxy white petals balancing sparkling champagne-citrus top facets with soft, creamy floral nectar.',
    pairings: ['Pear', 'Bergamot', 'Cedar', 'Musk'],
  },
  gardenia: {
    slug: 'jasmine',
    family: 'White Floral · Mushroom-Cream',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 2–4 hours',
    summary:
      'Lush ivory petals blending rich lactonic creaminess with a subtle earthy green-mushroom nuance reminiscent of damp tropical shade.',
    pairings: ['Tuberose', 'Jasmine', 'Sandalwood', 'Musk'],
  },
  heliotrope: {
    slug: 'violet',
    family: 'Floral · Almond Powder',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate-low · 2–5 hours',
    summary:
      'Soft violet-tinted flower smelling distinctly of warm almond marzipan, vanilla powder, and soft cherry blossom.',
    pairings: ['Vanilla', 'Tonka Bean', 'Iris', 'Almond'],
  },
  sandalwood: {
    slug: 'sandalwood',
    family: 'Woody · Creamy Heartwood',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Distilled from dense aromatic heartwood, prized for milky, velvety warmth and smooth fixative longevity that softens sharp florals and spices.',
    pairings: ['Rose', 'Jasmine', 'Vanilla', 'Cardamom'],
  },
  cedar: {
    slug: 'cedar',
    family: 'Woody · Dry Pencil Shaving',
    typicalTier: 'Base Note',
    volatility: 'Low · 4–10 hours',
    summary:
      'Virginia and Atlas cedarwoods deliver dry, architectural pencil-shaving crispness and clean resinous structure without heaviness.',
    pairings: ['Bergamot', 'Vetiver', 'Iris', 'Musk'],
  },
  vetiver: {
    slug: 'vetiver',
    family: 'Woody · Earthy Root',
    typicalTier: 'Base Note',
    volatility: 'Low · 5–10 hours',
    summary:
      'Steam-distilled from tangled tropical grass roots. Delivers smoky, nutty, damp-earth, and zesty grapefruit facets that ground fresh and woody fragrances alike.',
    pairings: ['Grapefruit', 'Bergamot', 'Iris', 'Cedar'],
  },
  patchouli: {
    slug: 'patchouli',
    family: 'Earthy · Dark Leaf',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Fermented and distilled from aromatic leaves, ranging from mossy cellar earth and dark cacao to crisp fractionated amber-wood clarity.',
    pairings: ['Rose', 'Vanilla', 'Amber', 'Bergamot'],
  },
  'agarwood (oud)': {
    slug: 'oud',
    family: 'Woody · Resinous Heartwood',
    typicalTier: 'Base Note',
    volatility: 'Very low · 8–12h+',
    summary:
      'Formed when Aquilaria trees produce dark aromatic resin in response to mold. Deeply complex, smoky, leathery, balsamic, and subtly medicinal.',
    pairings: ['Rose', 'Saffron', 'Amber', 'Incense'],
  },
  oud: {
    slug: 'oud',
    family: 'Woody · Resinous Heartwood',
    typicalTier: 'Base Note',
    volatility: 'Very low · 8–12h+',
    summary:
      'Resinous dark heartwood note prized in Middle Eastern and niche perfumery for smoky richness, leathery depth, and marathon skin tenacity.',
    pairings: ['Rose', 'Saffron', 'Sandalwood', 'Frankincense'],
  },
  oakmoss: {
    slug: 'oakmoss',
    family: 'Chypre · Forest Lichen',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Lichen harvested from oak bark, anchoring classic chypres and fougères with damp forest floor inkiness, green saltiness, and austere elegance.',
    pairings: ['Bergamot', 'Lavender', 'Patchouli', 'Labdanum'],
  },
  moss: {
    slug: 'oakmoss',
    family: 'Earthy · Damp Lichen',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Cool woodland moss accord offering shadowy mineral texture and timeless chypre balance under bright citrus and white florals.',
    pairings: ['Bergamot', 'Pine', 'Vetiver', 'Cedar'],
  },
  pine: {
    slug: 'pine',
    family: 'Conifer · Crisp Needle',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 30–120 min',
    summary:
      'Distilled from resinous evergreen needles and cones for bracing mountain air, sap-like green snap, and invigorating forest clarity.',
    pairings: ['Cedar', 'Oakmoss', 'Lavender', 'Incense'],
  },
  'guaiac wood': {
    slug: 'guaiac-wood',
    family: 'Woody · Smoky Palo Santo',
    typicalTier: 'Base Note',
    volatility: 'Low · 5–10 hours',
    summary:
      'Dense South American wood with smoky, tea-like, slightly rose-tinged warmth and dry campfire elegance.',
    pairings: ['Vanilla', 'Leather', 'Cedar', 'Oud'],
  },
  birch: {
    slug: 'birch',
    family: 'Woody · Smoky Tar & Bark',
    typicalTier: 'Base Note',
    volatility: 'Low · 4–10 hours',
    summary:
      'Dry-distilled birch bark yields intensely smoky, tarry leather nuance that adds rugged contrast beneath crisp fruit or citrus.',
    pairings: ['Pineapple', 'Leather', 'Oakmoss', 'Black Currant'],
  },
  'woody notes': {
    slug: 'cedar',
    family: 'Woody · Structural Timber',
    typicalTier: 'Base Note',
    volatility: 'Low · 4–10 hours',
    summary:
      'Balanced blend of dry cedar, smooth sandalwood, and modern transparent amber-woods built to support projection and drydown.',
    pairings: ['Bergamot', 'Musk', 'Vetiver', 'Amber'],
  },
  cardamom: {
    slug: 'cardamom',
    family: 'Warm Spice · Cool-Spicy Pod',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 30–90 min',
    summary:
      'Distilled from aromatic green pods, uniquely blending cool eucalyptus-mint snap with warm, resinous tea-like spice.',
    pairings: ['Bergamot', 'Coffee', 'Vanilla', 'Cedar'],
  },
  cinnamon: {
    slug: 'cinnamon',
    family: 'Warm Spice · Sweet Bark',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Warm, dry, and subtly fiery bark spice rich in cinnamaldehyde. Electrifies amber, apple, plum, and tobacco compositions.',
    pairings: ['Vanilla', 'Apple', 'Tobacco', 'Amber'],
  },
  'pink pepper': {
    slug: 'pepper',
    family: 'Fresh Spice · Rosy Berry',
    typicalTier: 'Top Note',
    volatility: 'High · 20–50 min',
    summary:
      'CO2-extracted from Peruvian berries rather than true peppercorn. Sparkling, bright, rosy-fruity, and lightly peppery without harsh heat.',
    pairings: ['Bergamot', 'Rose', 'Grapefruit', 'Iris'],
  },
  'black pepper': {
    slug: 'pepper',
    family: 'Fresh Spice · Dry Zest',
    typicalTier: 'Top Note',
    volatility: 'High · 20–50 min',
    summary:
      'Crisp, dry, woody-spicy kick distilled from dried peppercorns. Sharpens citruses, leathers, and aromatic herbs instantaneously.',
    pairings: ['Cedar', 'Vetiver', 'Bergamot', 'Incense'],
  },
  pepper: {
    slug: 'pepper',
    family: 'Fresh Spice · Aromatic Bite',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 20–60 min',
    summary:
      'Piquant spice accent adding crisp vibration, lift, and dry woody warmth across the opening and heart.',
    pairings: ['Bergamot', 'Geranium', 'Vetiver', 'Cedar'],
  },
  saffron: {
    slug: 'saffron',
    family: 'Spice · Leathery Crocus',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Revered crimson crocus stigmas offering bittersweet honeyed hay, metallic sheen, and supple suede-leather warmth.',
    pairings: ['Rose', 'Oud', 'Amber', 'Jasmine'],
  },
  ginger: {
    slug: 'ginger',
    family: 'Fresh Spice · Zesty Root',
    typicalTier: 'Top Note',
    volatility: 'High · 20–45 min',
    summary:
      'Fresh CO2 ginger extract sparkles with lemony fizz and warm, juicy root spice, invigorating aquatic and amber accords alike.',
    pairings: ['Bergamot', 'Mint', 'Cardamom', 'Vetiver'],
  },
  mint: {
    slug: 'mint',
    family: 'Aromatic · Cooling Leaf',
    typicalTier: 'Top Note',
    volatility: 'Very high · 10–30 min',
    summary:
      'Peppermint and spearmint leaves rich in cooling menthol. Cuts heat instantly with crisp garden snap and brisk green clarity.',
    pairings: ['Lemon', 'Lavender', 'Ginger', 'Geranium'],
  },
  nutmeg: {
    slug: 'nutmeg',
    family: 'Warm Spice · Nutty Aromatic',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'Warm, dry, woody spice with a softly sweet nutmeg-mace glow that weaves effortlessly into lavender, leather, and woods.',
    pairings: ['Lavender', 'Vetiver', 'Sandalwood', 'Orange'],
  },
  coriander: {
    slug: 'cardamom',
    family: 'Spice · Lemon-Herbal Seed',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 25–60 min',
    summary:
      'Bright, linalool-rich seed spice balancing gentle citrus-peel freshness with nutty, slightly peppery aromatic warmth.',
    pairings: ['Lavender', 'Bergamot', 'Patchouli', 'Cardamom'],
  },
  tea: {
    slug: 'tea',
    family: 'Aromatic · Leaf & Tannin',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate · 1–3 hours',
    summary:
      'Steamed green, smoky black, or airy white tea accords prized for dry leafy calm, subtle bitterness, and meditative elegance.',
    pairings: ['Bergamot', 'Fig', 'Jasmine', 'White Musk'],
  },
  vanilla: {
    slug: 'vanilla',
    family: 'Gourmand · Balsamic Pod',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Cured orchid pods rich in vanillin—capable of smoky, boozy, woody dark depth as well as creamy, comforting sweetness.',
    pairings: ['Tonka Bean', 'Amber', 'Sandalwood', 'Jasmine'],
  },
  'tonka bean': {
    slug: 'tonka-bean',
    family: 'Balsamic · Coumarin Bean',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Wrinkled Amazonian seeds dense with coumarin. Smells of warm sweet hay, roasted almond, tobacco leaf, and toasted vanilla.',
    pairings: ['Lavender', 'Vanilla', 'Sandalwood', 'Cinnamon'],
  },
  amber: {
    slug: 'amber',
    family: 'Resinous · Golden Accord',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'A classic perfumery accord blending labdanum, benzoin, and vanilla to wrap a fragrance in glowing, resinous golden warmth.',
    pairings: ['Vanilla', 'Patchouli', 'Labdanum', 'Rose'],
  },
  ambergris: {
    slug: 'amber',
    family: 'Marine Amber · Mineral Skin',
    typicalTier: 'Base Note',
    volatility: 'Very low · 8–12h+',
    summary:
      'Radiant mineral, salty-sweet oceanic warmth (traditionally marine-aged, now almost universally recreated with ambroxan/cetalox) that boosts sillage and skin glow.',
    pairings: ['Bergamot', 'Cedar', 'Musk', 'Oakmoss'],
  },
  benzoin: {
    slug: 'amber',
    family: 'Resinous · Vanilla Balsam',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Balsamic tree resin from Southeast Asia smelling of warm cinnamon-dusted vanilla, sweet almond, and smooth amber.',
    pairings: ['Vanilla', 'Labdanum', 'Incense', 'Iris'],
  },
  labdanum: {
    slug: 'amber',
    family: 'Resinous · Rockrose Balsam',
    typicalTier: 'Base Note',
    volatility: 'Very low · 8–12h+',
    summary:
      'Sticky resin harvested from Mediterranean rockrose shrubs. Rich, leathery, honeyed, and deeply balsamic—essential to amber and chypre bases.',
    pairings: ['Oakmoss', 'Vanilla', 'Patchouli', 'Incense'],
  },
  incense: {
    slug: 'incense',
    family: 'Resinous · Sacred Smoke',
    typicalTier: 'Heart / Base',
    volatility: 'Low · 4–10 hours',
    summary:
      'Distilled from Boswellia frankincense resin tears. Combines bright, lemony mineral pine top facets with cool cathedral smoke.',
    pairings: ['Oud', 'Cedar', 'Rose', 'Myrrh'],
  },
  coffee: {
    slug: 'coffee',
    family: 'Gourmand · Roasted Bean',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate-low · 3–7 hours',
    summary:
      'Dark-roasted espresso depth adding bittersweet toasted complexity and roasted-nut contrast against vanilla and white florals.',
    pairings: ['Vanilla', 'Cardamom', 'Jasmine', 'Tonka Bean'],
  },
  salt: {
    slug: 'salt',
    family: 'Mineral · Coastal Sea Salt',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate · 1–4 hours',
    summary:
      'Crisp crystalline mineral accord capturing sea spray drying on warm skin, balancing sweet fruits, coconut, and driftwood.',
    pairings: ['Fig', 'Coconut', 'Grapefruit', 'Ambergris'],
  },
  musk: {
    slug: 'musk',
    family: 'Musk · Clean Skin Fixative',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Modern synthetic macrocyclic and polycyclic musks anchor every tier, adding soft second-skin warmth, laundry crispness, or sensual diffusion.',
    pairings: ['Bergamot', 'Jasmine', 'Sandalwood', 'Iris'],
  },
  'white musk': {
    slug: 'musk',
    family: 'Musk · Sheer Cotton',
    typicalTier: 'Base Note',
    volatility: 'Very low · 6–12h+',
    summary:
      'Airy, clean, softly powdery musk variant designed to lift delicate florals and bright citruses without weight.',
    pairings: ['Neroli', 'Peony', 'Tea', 'Cedar'],
  },
  leather: {
    slug: 'leather',
    family: 'Animalic · Tanned Hide',
    typicalTier: 'Base Note',
    volatility: 'Low · 6–12h+',
    summary:
      'Sculpted with birch tar, saffron, and suede molecules to evoke supple glove leather, smoked saddle hide, or velvety iris-suede.',
    pairings: ['Saffron', 'Birch', 'Violet', 'Vetiver'],
  },
  tobacco: {
    slug: 'tobacco',
    family: 'Aromatic · Cured Leaf',
    typicalTier: 'Heart / Base',
    volatility: 'Low · 5–10 hours',
    summary:
      'Warm, honeyed, dried-leaf richness reminiscent of unlit pipe tobacco, dry hay, and spiced cacao—rarely ashy, deeply cozy.',
    pairings: ['Vanilla', 'Tonka Bean', 'Cinnamon', 'Honey'],
  },
  'green notes': {
    slug: 'green-notes',
    family: 'Green · Crushed Stem',
    typicalTier: 'Top Note',
    volatility: 'High · 15–45 min',
    summary:
      'Crisp galbanum, cis-3-hexenol, and crushed stem accords delivering freshly snapped foliage, morning dew, and sharp botanical vitality.',
    pairings: ['Fig', 'Violet', 'Bergamot', 'Oakmoss'],
  },
  'watery notes': {
    slug: 'watery-notes',
    family: 'Aquatic · Ozonic & Dew',
    typicalTier: 'Top / Heart',
    volatility: 'Moderate-high · 30–120 min',
    summary:
      'Translucent calone and lotus-water accords evoking cool mist, wet stone, cucumber-melon breeze, and weightless transparency.',
    pairings: ['Mint', 'Sea Salt', 'Bergamot', 'White Musk'],
  },
  praline: {
    slug: 'almond-praline',
    family: 'Gourmand · Caramelized Nut',
    typicalTier: 'Base Note',
    volatility: 'Low · 5–10 hours',
    summary:
      'Golden spun sugar fused with toasted hazelnut and almond crunch—adding indulgent patisserie warmth to patchouli and florals.',
    pairings: ['Patchouli', 'Vanilla', 'Jasmine', 'Orange Blossom'],
  },
  almond: {
    slug: 'almond-praline',
    family: 'Gourmand · Nutty Amaretto',
    typicalTier: 'Heart / Base',
    volatility: 'Moderate · 2–5 hours',
    summary:
      'Creamy nutty sweetness bridging bitter cherry-pit facets with soft heliotrope powder and warm vanilla.',
    pairings: ['Vanilla', 'Heliotrope', 'Tonka Bean', 'Coffee'],
  },
};

const ALIAS_RULES: Array<[RegExp, string]> = [
  [/bergamot/, 'bergamot'],
  [/\blemon\b|citron|yuzu|verbena|citruses/, 'lemon'],
  [/mandarin|tangerine|clementine|blood orange|bitter orange|\borange\b/, 'mandarin orange'],
  [/grapefruit|pomelo/, 'grapefruit'],
  [/\blime\b/, 'lime'],
  [/\bapple\b/, 'apple'],
  [/\bpear\b/, 'pear'],
  [/currant|cassis|berry|berries|raspberry|blackberry|strawberry|cherry|blueberry|pomegranate/, 'black currant'],
  [/pineapple|mango|passionfruit|guava|papaya|tropical/, 'pineapple'],
  [/peach|apricot|nectarine/, 'peach'],
  [/\bplum\b|mirabelle|damson/, 'plum'],
  [/\bfig\b/, 'fig'],
  [/coconut/, 'coconut'],
  [/rose\b|rosy/, 'rose'],
  [/jasmine|sambac/, 'jasmine'],
  [/lavender|lavandin/, 'lavender'],
  [/neroli|orange blossom|petitgrain/, 'orange blossom'],
  [/violet(?!\s*leaf)/, 'violet'],
  [/iris|orris/, 'iris'],
  [/ylang/, 'ylang-ylang'],
  [/tuberose|tiare|frangipani/, 'tuberose'],
  [/peony|camellia/, 'peony'],
  [/freesia|honeysuckle|osmanthus|cyclamen/, 'freesia'],
  [/geranium/, 'geranium'],
  [/lily|muguet|magnolia|gardenia|lotus|water lily/, 'lily-of-the-valley'],
  [/heliotrope|mimosa/, 'heliotrope'],
  [/sandalwood/, 'sandalwood'],
  [/cedar|hinoki|cypress|juniper|woody|woods|amberwood|cashmere wood|driftwood|rosewood|mahogany/, 'cedar'],
  [/vetiver/, 'vetiver'],
  [/patchouli/, 'patchouli'],
  [/agarwood|\boud\b/, 'agarwood (oud)'],
  [/oakmoss|\bmoss\b|lichen/, 'oakmoss'],
  [/\bpine\b|fir|spruce/, 'pine'],
  [/guaiac|palo santo/, 'guaiac wood'],
  [/birch/, 'birch'],
  [/cardamom|coriander/, 'cardamom'],
  [/cinnamon|clove/, 'cinnamon'],
  [/pepper/, 'pink pepper'],
  [/saffron/, 'saffron'],
  [/ginger/, 'ginger'],
  [/mint|spearmint|peppermint|basil|rosemary|sage|thyme|tarragon|artemisia|eucalyptus/, 'mint'],
  [/nutmeg|mace|cumin|caraway/, 'nutmeg'],
  [/anise|licorice/, 'star-anise'],
  [/\btea\b|matcha|mate|oolong/, 'tea'],
  [/vanilla|caramel|honey|sugar|marshmallow|cotton candy|maple/, 'vanilla'],
  [/tonka|coumarin/, 'tonka bean'],
  [/ambergris|ambroxan|amber|benzoin|labdanum|opoponax|peru balsam|tolu/, 'amber'],
  [/incense|olibanum|frankincense|myrrh|elemi|smoke/, 'incense'],
  [/coffee|cacao|cocoa|chocolate|espresso/, 'coffee'],
  [/\bsalt\b|sea salt/, 'salt'],
  [/white musk|musk|ambrette|cashmeran|aldehydes|powdery/, 'musk'],
  [/leather|suede/, 'leather'],
  [/tobacco|hay/, 'tobacco'],
  [/green|grass|galbanum|leaf|leaves|bamboo|fern|herbal/, 'green notes'],
  [/water|aquatic|sea|marine|ozonic|rain|calone/, 'watery notes'],
  [/praline|almond|hazelnut|pistachio|walnut|chestnut|marzipan/, 'praline'],
];

const SLUG_EXACT_OVERRIDES: Record<string, string> = {
  'star-anise': 'star-anise',
};

export function resolveNoteSlug(noteName: string): string {
  const lower = noteName.trim().toLowerCase();
  const curated = CURATED_NOTES[lower];
  if (curated) return curated.slug;

  for (const [pattern, key] of ALIAS_RULES) {
    if (pattern.test(lower)) {
      if (SLUG_EXACT_OVERRIDES[key]) return SLUG_EXACT_OVERRIDES[key];
      const match = CURATED_NOTES[key];
      if (match) return match.slug;
    }
  }
  return 'green-notes';
}

export function getNoteImageUrl(noteName: string): string {
  return SLUG_TO_PATH(resolveNoteSlug(noteName));
}

export function getNoteProfile(noteName: string): NoteProfile {
  const cleanName = noteName.trim();
  const lower = cleanName.toLowerCase();
  const exact = CURATED_NOTES[lower];
  if (exact) {
    return {
      name: cleanName,
      imagePath: SLUG_TO_PATH(exact.slug),
      family: exact.family,
      typicalTier: exact.typicalTier,
      volatility: exact.volatility,
      summary: exact.summary,
      pairings: exact.pairings,
    };
  }

  for (const [pattern, key] of ALIAS_RULES) {
    if (pattern.test(lower)) {
      if (key === 'star-anise') {
        return {
          name: cleanName,
          imagePath: SLUG_TO_PATH('star-anise'),
          family: 'Aromatic Spice · Anisic Seed',
          typicalTier: 'Top / Heart',
          volatility: 'Moderate · 1–3 hours',
          summary: `${cleanName} brings cool licorice-sweet aromatic snap and subtle spicy depth, lending crisp lift to lavender, vanilla, and dark resinous chords.`,
          pairings: ['Lavender', 'Vanilla', 'Cardamom', 'Leather'],
        };
      }
      const mapped = CURATED_NOTES[key];
      if (mapped) {
        return {
          name: cleanName,
          imagePath: SLUG_TO_PATH(mapped.slug),
          family: mapped.family,
          typicalTier: mapped.typicalTier,
          volatility: mapped.volatility,
          summary: `${cleanName} belongs to the ${mapped.family.toLowerCase()} register. ${mapped.summary}`,
          pairings: mapped.pairings,
        };
      }
    }
  }

  return {
    name: cleanName,
    imagePath: SLUG_TO_PATH('green-notes'),
    family: 'Botanical & Aromatic Accord',
    typicalTier: 'Heart Note',
    volatility: 'Moderate · 1–4 hours',
    summary: `${cleanName} contributes distinctive botanical nuance and structural contrast within the composition, bridging opening brightness with deeper woods and musks.`,
    pairings: ['Bergamot', 'Jasmine', 'Cedar', 'Musk'],
  };
}
