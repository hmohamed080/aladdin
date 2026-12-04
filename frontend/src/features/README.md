# Feature folders

Each folder owns one area of the product. Related areas are grouped under one domain folder:

| Domain | Holds |
|---|---|
| `admin/` | Platform admin: reviews and verification, plus `ops`, `marketplace`, `rbac`, `staff-invitations`, `preview`. |
| `auth/` | Sign in and sign up: shared panels, plus `password-preview` (the live password screens) and `entry`. |
| `installer/` | Installer screens: `account`, `settings`, `points`, `reviews`, `network`, `phone-auth`, and their `*-preview` views. |
| `landing/` | Public landing page: `brand` (live), `marketplace`, `preview`. |
| `marketplace/` | The Marketplace: shared and `live` code, plus `home`, `checkout`, `orders`, `returns`, `addresses`, `seller`, `admin-complaints`. |

Every other folder is a single area.

Rules:

- A new area that belongs to a domain above goes inside it (`marketplace/<name>`), not beside it (`marketplace-<name>`).
- Import across folders with the `@/features/...` alias.
- Several `*-preview` folders are used by live pages despite the name. Check the imports before removing one.
