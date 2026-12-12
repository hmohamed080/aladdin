import MarketplaceLayout from "./market/layout";
import MarketplaceNotFound from "./market/not-found";

/**
 * An address that matches no page, anywhere on the site, answers like the Marketplace's own "not found" page. The
 * market layout comes with it, so the header knows the visitor and their cart as it does under `/market`.
 */
export default function NotFound() {
  return (
    <MarketplaceLayout>
      <MarketplaceNotFound />
    </MarketplaceLayout>
  );
}
