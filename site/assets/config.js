// Values shared by the browser code and the server (server/ imports this file).

export const BUSINESS = {
  name: "Tukang Hardware",
  status: "A portfolio project by AfifJZ. Not a registered business: orders are not fulfilled or charged.",
  country: "Malaysia",
  currency: "MYR",
  contactUrl: "https://github.com/AfifJZ/ShoppingSystemDemo/issues",
  sourceUrl: "https://github.com/AfifJZ/ShoppingSystemDemo",
  deliveryFee: 8,
  freeDeliveryFrom: 150,
  workspaceHours: 24,
};

export const CATEGORIES = {
  hand: "Hand tools",
  measure: "Measuring and cutting",
  fasteners: "Fasteners",
  office: "Office and workshop",
};

/** Photos the admin view may assign to a product. Uploads are not accepted. */
export const PHOTOS = [
  "img/hammer.jpg",
  "img/wrenchadjustable.jpg",
  "img/wrench.jpg",
  "img/vaultpipe.jpg",
  "img/screwdriver.jpg",
  "img/measuretape.jpg",
  "img/boxcutter.jpg",
  "img/screws.jpg",
  "img/stapler.jpg",
  "img/perforator.jpg",
];

export const ORDER_STATUSES = ["Awaiting payment", "Received", "Packed", "Out for delivery", "Ready for collection", "Completed", "Cancelled"];

export const LIMITS = {
  productsPerWorkspace: 50,
  ordersPerWorkspace: 200,
  usersPerWorkspace: 20,
  maxQtyPerLine: 99,
};
