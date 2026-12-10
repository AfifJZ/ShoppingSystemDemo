// Starting catalogue copied into every new demo workspace. Prices are in sen.

export const SEED_PRODUCTS = [
  {
    id: "claw-hammer-16oz", sku: "TH-101", name: "Claw hammer, 16 oz", category: "hand", priceSen: 3290, stock: 24,
    image: "img/hammer.jpg", imageAlt: "Steel claw hammer with a worn head and rubber grip",
    description: "Forged steel head with a curved claw for pulling nails. A general size for framing, furniture repair and hanging fixtures.",
    specs: { "Head weight": "16 oz (about 450 g)", "Overall length": "330 mm", "Handle": "Steel shaft, rubber grip" },
  },
  {
    id: "adjustable-wrench-10in", sku: "TH-102", name: "Adjustable wrench, 10 in", category: "hand", priceSen: 2750, stock: 18,
    image: "img/wrenchadjustable.jpg", imageAlt: "Chrome adjustable wrench lying on a grey surface",
    description: "Chrome vanadium wrench with a thumb-wheel jaw. Fits nuts and bolts up to about 30 mm across flats.",
    specs: { "Length": "250 mm", "Max jaw opening": "30 mm", "Material": "Chrome vanadium steel" },
  },
  {
    id: "ratchet-ring-spanner", sku: "TH-103", name: "Ratcheting ring spanner, 13 x 17 mm", category: "hand", priceSen: 1990, stock: 30,
    image: "img/wrench.jpg", imageAlt: "Double-ended ratcheting ring spanner on a white background",
    description: "Offset double ring spanner with a ratchet in each end, so you can turn a nut without lifting the tool off it.",
    specs: { "Sizes": "13 mm and 17 mm", "Ratchet": "72 teeth, 5 degree swing", "Finish": "Polished chrome" },
  },
  {
    id: "pipe-wrench-14in", sku: "TH-104", name: "Pipe wrench, 14 in", category: "hand", priceSen: 4500, stock: 6,
    image: "img/vaultpipe.jpg", imageAlt: "Red cast iron pipe wrench with serrated jaws",
    description: "Cast iron body with serrated jaws that bite harder as you turn. For gripping round pipe and fittings in plumbing work.",
    specs: { "Length": "350 mm", "Pipe capacity": "Up to 50 mm diameter", "Body": "Cast iron, painted" },
  },
  {
    id: "flat-screwdriver-6mm", sku: "TH-105", name: "Flat screwdriver, 6 x 150 mm", category: "hand", priceSen: 890, stock: 35,
    image: "img/screwdriver.jpg", imageAlt: "Flat-head screwdriver with a clear red and blue handle",
    description: "Slotted screwdriver with a hardened tip and a cellulose acetate handle that resists oil and solvents.",
    specs: { "Tip": "6 mm flat", "Blade length": "150 mm", "Handle": "Cellulose acetate" },
  },
  {
    id: "tape-measure-5m", sku: "TH-106", name: "Tape measure, 5 m", category: "measure", priceSen: 1590, stock: 40,
    image: "img/measuretape.jpg", imageAlt: "Blue and red tape measure with the yellow blade pulled out",
    description: "Locking 19 mm blade marked in millimetres and inches, with a belt clip and a rubber-covered case.",
    specs: { "Length": "5 m", "Blade width": "19 mm", "Markings": "Metric and imperial" },
  },
  {
    id: "utility-knife-18mm", sku: "TH-107", name: "Snap-off utility knife, 18 mm", category: "measure", priceSen: 650, stock: 55,
    image: "img/boxcutter.jpg", imageAlt: "Orange snap-off utility knife with the blade extended",
    description: "Slide-lock cutter with snap-off segments, so a fresh edge is one break away. For cartons, drywall and vinyl.",
    specs: { "Blade width": "18 mm", "Lock": "Slide lock", "Spare blades": "Not included" },
  },
  {
    id: "wood-screws-assorted", sku: "TH-108", name: "Countersunk wood screws, 200 pack", category: "fasteners", priceSen: 1290, stock: 3,
    image: "img/screws.jpg", imageAlt: "Five zinc-plated countersunk wood screws of different lengths",
    description: "Zinc-plated Pozidriv screws in four lengths for general woodwork. Partial thread for pulling boards together.",
    specs: { "Gauge": "4.0 mm", "Lengths": "30, 40, 50 and 60 mm", "Drive": "PZ2" },
  },
  {
    id: "desk-stapler", sku: "TH-109", name: "Desk stapler, 20 sheet", category: "office", priceSen: 1450, stock: 20,
    image: "img/stapler.jpg", imageAlt: "Black full-strip desk stapler",
    description: "Full-strip metal stapler for the workshop office. Takes standard 24/6 and 26/6 staples.",
    specs: { "Capacity": "20 sheets of 80 gsm paper", "Staples": "24/6, 26/6", "Base": "Non-slip rubber" },
  },
  {
    id: "two-hole-punch", sku: "TH-110", name: "Two-hole paper punch", category: "office", priceSen: 1190, stock: 15,
    image: "img/perforator.jpg", imageAlt: "Black two-hole paper punch with a paper guide",
    description: "Punches two 6 mm holes at 80 mm spacing for standard ring binders. Sliding paper guide for A4 and A5.",
    specs: { "Capacity": "16 sheets of 80 gsm paper", "Hole spacing": "80 mm", "Hole size": "6 mm" },
  },
];
