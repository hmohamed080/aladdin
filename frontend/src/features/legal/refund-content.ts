import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/features/contact/details";
import type { LegalDocument } from "./content";

/** Refund windows in days after delivery, used by the tape at the top of the page. The sentences below state the same numbers: change both. */
export const RETURN_WINDOWS = { damage: 2, changeOfMind: 14, defect: 30 } as const;

/**
 * Refund policy. It states that buyers pay Aladdin and Aladdin refunds them (owner decision 2026-12-24). Checkout does not do that yet; the
 * owner chose on 2026-12-26 to publish the text as it is. `**text**` marks the parts to stress.
 */
export const refundAr: LegalDocument = {
  title: "سياسة الاستبدال والاسترجاع",
  updatedLabel: "آخر تحديث",
  contentsLabel: "في هذه الصفحة",
  sections: [
    { id: "role", heading: "١. دور علاء الدين", blocks: [
      { kind: "p", text: "منصة علاء الدين (aladdindecore.com) تديرها شركة مودرن ارت لصناعة لوازم الديكور، سجل تجاري ١٠٠٩٢٨. تربط المنصة المشترين بالبائعين من معارض وموردين ومصنّعين ومستوردين." },
      { kind: "p", text: "تدفع ثمن مشترياتك لعلاء الدين، وعلاء الدين تسوّي مستحقات البائع بعد ذلك. البائع مسؤول عن المنتج، وعلاء الدين هي التي ترد لك المبلغ." },
      { kind: "key", text: "لا تنتقص هذه السياسة من أي حق يكفله لك قانون حماية المستهلك المصري رقم ١٨١ لسنة ٢٠١٨." },
    ] },
    { id: "windows", heading: "٢. مدة الإرجاع وشروطه", blocks: [
      { kind: "list", items: ["**١٤ يومًا** من استلام المنتج، دون إبداء سبب.", "**٣٠ يومًا** من الاستلام إذا كان المنتج معيبًا أو غير مطابق.", "للبائع أن يمنح مدة أطول، وليس أقل."] },
      { kind: "h3", text: "حالة المنتج" },
      { kind: "p", text: "غير مستعمل، بحالته الأصلية وعبوته وكل أجزائه. لا يُشترط ذلك إذا كان سبب الإرجاع عيبًا في المنتج." },
      { kind: "h3", text: "منتجات لا تُرجَع إلا لعيب" },
      { kind: "list", items: ["المصنوعة حسب الطلب أو المقصوصة بالمقاس، مثل الستائر والأبواب المفصّلة.", "ما يحدده البائع بوضوح على صفحة المنتج وقبل الدفع بأنه غير قابل للإرجاع."] },
      { kind: "h3", text: "التلف أثناء الشحن" },
      { kind: "p", text: "صوّر التلف الظاهر وأبلغ خلال **٤٨ ساعة** من الاستلام." },
    ] },
    { id: "how", heading: "٣. طريقة طلب الإرجاع", blocks: [
      { kind: "path", items: [["افتح الطلب", "من «طلباتي»، اختر «طلب إرجاع أو استبدال»."], ["اختر السبب", "وأرفق صورًا عند الحاجة."], ["انتظر رد البائع", "خلال ٧٢ ساعة. إذا لم يرد، ينتقل طلبك إلى فريق علاء الدين."], ["سلّم المنتج", "تُعيده بنفسك أو يستلمه البائع، بعد الموافقة."]] },
      { kind: "h3", text: "من يدفع شحن الإرجاع؟" },
      { kind: "table", head: ["السبب", "التكلفة على"], rows: [["عيب، أو منتج خاطئ، أو تلف في الشحن", "البائع"], ["تغيير الرأي", "المشتري"]] },
    ] },
    { id: "money", heading: "٤. رد المبلغ", blocks: [
      { kind: "p", text: "تختار الاسترداد أو الاستبدال. تحوّل علاء الدين المبلغ خلال **٧ أيام** من استلام البائع للمرتجع، وقد يستغرق ظهوره مدة إضافية حسب البنك." },
      { kind: "table", head: ["طريقة دفعك", "طريقة رد المبلغ"], rows: [["إلكترونيًا", "بنفس وسيلة الدفع"], ["نقدًا عند الاستلام", "تحويل إلى إنستاباي أو محفظة إلكترونية أو حساب بنكي تحدده أنت. لا يوجد رد نقدي."]] },
    ] },
    { id: "cancel", heading: "٥. إلغاء الطلب", blocks: [
      { kind: "p", text: "الإلغاء مجاني قبل أن يصبح الطلب جاهزًا للشحن، ويُرد ما دفعته بالكامل." },
      { kind: "stages", items: [["تم الطلب", "إلغاء مجاني"], ["جاهز للشحن", "لا يمكن الإلغاء"], ["خرج للشحن", "لا يمكن الإلغاء"], ["تم الاستلام", "يبدأ حقك في الإرجاع"]] },
      { kind: "p", text: "إذا لم تستلم الطلب بعد خروجه للشحن، تتحمل تكلفة الشحن. لا يؤثر ذلك على حقك في رفض منتج معيب أو غير مطابق، ولا على حقك في الإرجاع بعد الاستلام." },
    ] },
    { id: "subscriptions", heading: "٦. اشتراكات المنصة", blocks: [
      { kind: "list", items: ["تسترد المبلغ بالكامل إذا طلبت خلال **٣ أيام** من أول دفعة فقط.", "بعد ذلك لا يوجد استرداد، ويشمل ذلك دفعات التجديد.", "يمكنك إلغاء التجديد في أي وقت، ويظل اشتراكك ساريًا حتى نهاية المدة المدفوعة.", "يُرد أي مبلغ خُصم بالخطأ أو مرتين.", "يصلك المبلغ بنفس وسيلة الدفع خلال ٧ أيام من الموافقة."] },
    ] },
    { id: "complaints", heading: "٧. الشكاوى", blocks: [
      { kind: "p", text: `راسلنا على ${SUPPORT_EMAIL} أو اتصل على ${SUPPORT_PHONE}. ولك حق اللجوء إلى جهاز حماية المستهلك.` },
    ] },
  ],
};

export const refundEn: LegalDocument = {
  title: "Returns and Refund Policy",
  updatedLabel: "Last updated",
  contentsLabel: "On this page",
  sections: [
    { id: "role", heading: "1. Aladdin's role", blocks: [
      { kind: "p", text: "Aladdin (aladdindecore.com) is operated by Modern Art for Decor Supplies Manufacturing (مودرن ارت لصناعة لوازم الديكور), commercial register 100928. The platform connects buyers with sellers: showrooms, suppliers, manufacturers and importers." },
      { kind: "p", text: "You pay Aladdin for your purchases, and Aladdin settles with the seller afterwards. The seller is responsible for the product, and Aladdin is the one that refunds you." },
      { kind: "key", text: "Nothing in this policy reduces any right you have under Egyptian Consumer Protection Law No. 181 of 2018." },
    ] },
    { id: "windows", heading: "2. Return windows and conditions", blocks: [
      { kind: "list", items: ["**14 days** from delivery, for any reason.", "**30 days** from delivery if the product is defective or not as described.", "A seller may offer a longer period, never a shorter one."] },
      { kind: "h3", text: "Condition of the product" },
      { kind: "p", text: "Unused, in its original condition and packaging, with all its parts. This does not apply when you return it because of a defect." },
      { kind: "h3", text: "Products you can return only for a defect" },
      { kind: "list", items: ["Made to order or cut to size, such as tailored curtains and doors.", "Products the seller clearly marks as non-returnable on the product page, before payment."] },
      { kind: "h3", text: "Damage during delivery" },
      { kind: "p", text: "Photograph visible damage and report it within **48 hours** of delivery." },
    ] },
    { id: "how", heading: "3. How to request a return", blocks: [
      { kind: "path", items: [["Open the order", "In My orders, choose to request a return or an exchange."], ["Choose the reason", "Attach photos when they help."], ["Wait for the seller", "Up to 72 hours. If there is no answer, your request goes to the Aladdin team."], ["Hand over the product", "You send it back or the seller collects it, once approved."]] },
      { kind: "h3", text: "Who pays for return shipping?" },
      { kind: "table", head: ["Reason", "Paid by"], rows: [["Defect, wrong product or delivery damage", "The seller"], ["Change of mind", "The buyer"]] },
    ] },
    { id: "money", heading: "4. Getting your money back", blocks: [
      { kind: "p", text: "You choose a refund or an exchange. Aladdin transfers the money within **7 days** of the seller receiving the return. Your bank may take longer to show it." },
      { kind: "table", head: ["How you paid", "How you are refunded"], rows: [["Online", "To the same payment method"], ["Cash on delivery", "Transfer to the InstaPay account, e-wallet or bank account you choose. There are no cash refunds."]] },
    ] },
    { id: "cancel", heading: "5. Cancelling an order", blocks: [
      { kind: "p", text: "Cancelling is free until the order is ready to ship, and you get back everything you paid." },
      { kind: "stages", items: [["Ordered", "Free to cancel"], ["Ready to ship", "Cannot be cancelled"], ["Out for delivery", "Cannot be cancelled"], ["Delivered", "Your return window starts"]] },
      { kind: "p", text: "If you do not accept the order once it is out for delivery, you pay the shipping cost. This does not affect your right to refuse a defective product or one that is not as described, or your right to return it after delivery." },
    ] },
    { id: "subscriptions", heading: "6. Platform subscriptions", blocks: [
      { kind: "list", items: ["You get a full refund if you ask within **3 days** of your first payment only.", "After that there are no refunds, including for renewals.", "You can cancel renewal at any time. Your subscription stays active until the end of the paid period.", "Any amount charged by mistake or twice is refunded.", "Refunds go to the same payment method within 7 days of approval."] },
    ] },
    { id: "complaints", heading: "7. Complaints", blocks: [
      { kind: "p", text: `Email ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE}. You may also go to the Egyptian Consumer Protection Agency.` },
    ] },
  ],
};
