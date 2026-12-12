import type { Locale } from "./marketplace-types";

type CartCopy = {
  title: string;
  subtitle: string;
  itemsTitle: (n: number) => string;
  colUnitPrice: string;
  seller: string;
  sku: string;
  color: string;
  size: string;
  remove: (name: string) => string;
  decrease: string;
  increase: string;
  qty: string;
  perks: [string, string][];
  alsoLike: string;
  bestSellers: string;
  offers: string;
  offerBadge: string;
  prev: string;
  next: string;
  summary: string;
  subtotal: string;
  countItems: (n: number) => string;
  deliveryFee: string;
  deliveryFeeHint: string;
  orderTotal: string;
  method: string;
  delivery: string;
  deliveryDesc: string;
  pickup: string;
  pickupDesc: string;
  deliveryDetails: string;
  governorate: string;
  area: string;
  chooseGovernorate: string;
  chooseArea: string;
  notAvailable: string;
  checkout: string;
  checkoutNext: string;
  continueShopping: string;
  emptyTitle: string;
  startShopping: string;
  recentlyViewed: string;
  currency: string;
  previewNote: string;
  added: string;
  viewCart: string;
  outOfStock: string;
  addToCart: string;
  removeFromCart: string;
  cm: string;
  free: string;
};

export const cartCopy = {
  ar: {
    title: "السلة",
    subtitle: "راجع منتجاتك قبل إتمام الطلب",
    itemsTitle: (n) => `المنتجات في السلة (${n})`,
    colUnitPrice: "السعر (للوحدة)",
    seller: "البائع",
    sku: "SKU",
    color: "اللون",
    size: "المقاس",
    remove: (name) => `حذف ${name} من السلة`,
    decrease: "تقليل الكمية",
    increase: "زيادة الكمية",
    qty: "الكمية",
    perks: [
      ["توصيل سريع", "لجميع المحافظات"],
      ["مئات المنتجات", "من أفضل المعارض والموردين"],
      ["ضمان الجودة", "منتجات أصلية ومعتمدة"],
      ["دعم فني متخصص", "مساعدة في اختيار المنتجات"],
    ],
    alsoLike: "مقترحة لك",
    bestSellers: "الأكثر مبيعًا",
    offers: "عروض وخصومات",
    offerBadge: "عرض",
    prev: "السابق",
    next: "التالي",
    summary: "ملخص الطلب",
    subtotal: "إجمالي المنتجات",
    countItems: (n) => `عدد المنتجات: ${n}`,
    deliveryFee: "رسوم التوصيل",
    deliveryFeeHint: "تُحسب حسب المنطقة التي تختارها",
    orderTotal: "إجمالي الطلب",
    method: "طريقة الاستلام",
    delivery: "التوصيل",
    deliveryDesc: "توصيل إلى عنوانك في جميع المحافظات",
    pickup: "الاستلام من المعرض",
    pickupDesc: "الاستلام من معرض BestTrade",
    deliveryDetails: "تفاصيل التوصيل",
    governorate: "المحافظة",
    area: "المنطقة / الحي",
    chooseGovernorate: "اختر المحافظة",
    chooseArea: "اختر المنطقة",
    notAvailable: "التوصيل غير متاح لهذه المنطقة حاليًا",
    checkout: "إتمام الطلب",
    checkoutNext: "خطوة إتمام الطلب قيد الإعداد — لم يتم إرسال أي طلب.",
    continueShopping: "متابعة التسوق",
    emptyTitle: "سلة التسوق فارغة حاليًا.",
    startShopping: "ابدأ التسوق",
    recentlyViewed: "شوهدت مؤخرًا",
    currency: "ج.م",
    previewNote: "معاينة — المنتجات والأسعار ورسوم التوصيل بيانات تجريبية، ولا يتم إرسال أي طلب.",
    added: "تمت الإضافة إلى السلة",
    viewCart: "عرض السلة",
    outOfStock: "هذا المنتج غير متوفر حاليًا",
    addToCart: "أضف للسلة",
    removeFromCart: "حذف من السلة",
    cm: "سم",
    free: "مجانًا",
  },
  en: {
    title: "Cart",
    subtitle: "Review your products before placing the order",
    itemsTitle: (n) => `Items in cart (${n})`,
    colUnitPrice: "Unit price",
    seller: "Seller",
    sku: "SKU",
    color: "Color",
    size: "Size",
    remove: (name) => `Remove ${name} from cart`,
    decrease: "Decrease quantity",
    increase: "Increase quantity",
    qty: "Quantity",
    perks: [
      ["Fast delivery", "To all governorates"],
      ["Hundreds of products", "From the best showrooms and suppliers"],
      ["Quality assurance", "Original, certified products"],
      ["Specialist support", "Help choosing products"],
    ],
    alsoLike: "Recommended for you",
    bestSellers: "Best sellers",
    offers: "Deals and offers",
    offerBadge: "Offer",
    prev: "Previous",
    next: "Next",
    summary: "Order summary",
    subtotal: "Subtotal",
    countItems: (n) => (n === 1 ? "1 item" : `${n} items`),
    deliveryFee: "Delivery fee",
    deliveryFeeHint: "Calculated by the area you choose",
    orderTotal: "Order total",
    method: "Receiving method",
    delivery: "Delivery",
    deliveryDesc: "Delivered to your address in all governorates",
    pickup: "Pick up from showroom",
    pickupDesc: "Pick up from the BestTrade showroom",
    deliveryDetails: "Delivery details",
    governorate: "Governorate",
    area: "Area / district",
    chooseGovernorate: "Choose governorate",
    chooseArea: "Choose area",
    notAvailable: "Delivery is not available to this area right now",
    checkout: "Place order",
    checkoutNext: "The checkout step is being prepared — no order was sent.",
    continueShopping: "Continue shopping",
    emptyTitle: "Your shopping cart is empty, for now.",
    startShopping: "Start shopping",
    recentlyViewed: "Recently Viewed",
    currency: "EGP",
    previewNote: "Preview — products, prices and delivery fees are sample data, and no order is sent.",
    added: "Added to cart",
    viewCart: "View cart",
    outOfStock: "This product is out of stock",
    addToCart: "Add to cart",
    removeFromCart: "Remove from cart",
    cm: "cm",
    free: "Free",
  },
} satisfies Record<Locale, CartCopy>;

const number = new Intl.NumberFormat("en-US");
export function cartPrice(egp: number, locale: Locale): string {
  const c = cartCopy[locale].currency;
  return locale === "ar" ? `${number.format(egp)} ${c}` : `${c} ${number.format(egp)}`;
}
