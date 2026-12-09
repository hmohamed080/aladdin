# ADR-0040: Product measurement units

**Status:** Accepted (owner decision, 2026-12-08)

## Purpose

Let a showroom type length, width, thickness, weight and volume in the unit it uses, and show the buyer the same unit.

## Current decision

1. Values are still stored in the canonical unit of their kind (mm, g, ml). Search, filters and imports are unchanged.
2. The chosen unit is stored per product and per field (`marketplace_product_units`, migration `20261209140001`), so all variants of a product read a field in the same unit.
3. Units: cm, m, inch, foot; kg, pound, litre (1 L = 1000 g); ml, litre, gallon (US, 3.785 L).
4. A field with no stored choice starts in the form as cm, kg and litres.

## Rationale

Converting at the edges keeps one comparable number in the database while the buyer reads what the showroom wrote.

## Scope

The showroom's product form and the product page.

## What is deferred

The cart, order documents and catalogue filters keep the standard units (cm, g/kg, ml/L). The bulk import still takes canonical numbers.

## Consequences

Until a showroom saves a product again, its page keeps showing the standard units.

## Related files

- `frontend/src/features/marketplace/units.ts`
- `supabase/migrations/20261209140001_marketplace_product_units.sql`
- `frontend/src/features/marketplace/seller/attribute-input.tsx`
