import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import { attributeText, withUnits } from "./live/live-format";
import type { PublicProduct } from "./live/public-contract";
import { AttributeInput } from "./seller/attribute-input";
import { fromStoredValue, toSavePayload, unitFor, unitsPayload, type AttributeField, type ProductDraft, type ProductTypeSchema } from "./seller/form-model";
import { MEASUREMENT_UNITS, defaultUnit, fromCanonical, toCanonical } from "./units";

const lengthField: AttributeField = {
  key: "thickness",
  nameAr: "السُمك",
  nameEn: "Thickness",
  dataType: "measurement",
  unitKind: "length",
  unitAr: null,
  unitEn: null,
  level: "variant",
  required: true,
  options: [],
};

const weightField: AttributeField = {
  key: "weight",
  nameAr: "الوزن",
  nameEn: "Weight",
  dataType: "measurement",
  unitKind: "weight",
  unitAr: null,
  unitEn: null,
  level: "variant",
  required: false,
  options: [],
};

const schema: ProductTypeSchema = {
  key: "paint",
  nameAr: "دهان",
  nameEn: "Paint",
  categoryKey: "walls",
  categoryNameAr: "حوائط",
  categoryNameEn: "Walls",
  fields: [lengthField, weightField],
};

describe("MEASUREMENT_UNITS", () => {
  it("excludes mm, km, g, t and includes litre in weight", () => {
    expect(MEASUREMENT_UNITS.length?.map((u) => u.code)).toEqual(["cm", "m", "in", "ft"]);
    expect(MEASUREMENT_UNITS.weight?.map((u) => u.code)).toEqual(["kg", "lb", "l"]);
    expect(MEASUREMENT_UNITS.volume?.map((u) => u.code)).toEqual(["ml", "l", "gal"]);
    expect(MEASUREMENT_UNITS.weight?.find((u) => u.code === "l")).toEqual({ code: "l", factor: 1000, ar: "لتر", en: "L" });
  });

  it("defaults to cm, kg, and l", () => {
    expect(defaultUnit("length")).toBe("cm");
    expect(defaultUnit("weight")).toBe("kg");
    expect(defaultUnit("volume")).toBe("l");
  });

  it("converts weight in litres to canonical grams and back", () => {
    expect(toCanonical(4, "weight", "l")).toBe(4000);
    expect(fromCanonical(4000, "weight", "l")).toBe(4);
  });

  it("falls back to the kind default if a stored unit code is no longer supported", () => {
    expect(unitFor(lengthField, { thickness: "mm" })).toBe("cm");
    expect(unitFor(weightField, { weight: "g" })).toBe("kg");
    expect(unitFor(weightField, { weight: "l" })).toBe("l");
  });
});

describe("measurement form round-trip and buyer display", () => {
  it("saves thickness in cm and weight in litres, and displays them on the product page", () => {
    const draft: ProductDraft = {
      organizationId: "org-1",
      typeKey: "paint",
      nameAr: "دهان",
      nameEn: "Paint",
      descriptionAr: "",
      descriptionEn: "",
      brand: "",
      externalRef: "",
      slug: "paint-1",
      lowStockThreshold: "",
      units: { weight: "l" },
      attributes: {},
      variants: [
        {
          uid: "v1",
          sku: "P-1",
          sellingUnit: "piece",
          price: "250",
          status: "active",
          attributes: { thickness: "0.8", weight: "4" },
          initialQty: "5",
        },
      ],
    };

    const payload = toSavePayload(draft, schema);
    expect((payload.variants as Record<string, unknown>[])[0]?.attributes).toEqual({ thickness: 8, weight: 4000 });
    expect(unitsPayload(draft, schema)).toEqual({ thickness: "cm", weight: "l" });
    expect(fromStoredValue(weightField, 4000, { weight: "l" })).toBe("4");
    expect(fromStoredValue(lengthField, 8, undefined)).toBe("0.8");

    const publicProduct: PublicProduct = {
      slug: "paint-1",
      name_ar: "دهان",
      name_en: "Paint",
      description_ar: null,
      description_en: null,
      brand: null,
      product_type_key: "paint",
      product_type_name_ar: "دهان",
      product_type_name_en: "Paint",
      category_key: "walls",
      category_name_ar: "حوائط",
      category_name_en: "Walls",
      seller_name: "Showroom",
      seller_slug: "showroom",
      cover_image_id: null,
      attributes: [],
      variants: [
        {
          sku: "P-1",
          selling_unit: "piece",
          price_egp: 250,
          purchasable: true,
          attributes: [
            { key: "weight", name_ar: "الوزن", name_en: "Weight", data_type: "measurement", unit_kind: "weight", unit_ar: null, unit_en: null, value: 4000 },
          ],
        },
      ],
      images: [],
    };
    const marked = withUnits(publicProduct, { weight: "l" });
    const attr = marked.variants[0]!.attributes[0]!;
    expect(attributeText(attr, "en")).toBe("4 L");
    expect(attributeText(attr, "ar")).toContain("لتر");
  });

  it("renders only allowed unit options in AttributeInput", () => {
    const { container } = render(
      <I18nProvider locale="ar" dir="rtl">
        <AttributeInput field={lengthField} value="" onChange={() => {}} idPrefix="t" unit="cm" onUnitChange={() => {}} />
        <AttributeInput field={weightField} value="" onChange={() => {}} idPrefix="t" unit="l" onUnitChange={() => {}} />
      </I18nProvider>,
    );
    const selects = container.querySelectorAll("[data-ui-select-native]");
    expect(selects).toHaveLength(2);
    const lengthOptions = [...selects[0]!.querySelectorAll("option")].map((o) => o.textContent);
    const weightOptions = [...selects[1]!.querySelectorAll("option")].map((o) => o.textContent);
    expect(lengthOptions).toEqual(["سم", "م", "بوصة", "قدم"]);
    expect(weightOptions).toEqual(["كجم", "رطل", "لتر"]);
  });
});
