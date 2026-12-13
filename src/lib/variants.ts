export interface NusaVariantDef {
  id: string;        // kelontong | fnb | ...
  productId: string; // nusa-kelontong | nusa-fnb | ...
  name: string;
  shortName: string;
  subtitle: string;
  primary: string;
  dark: string;
  soft: string;
  repo: string;
}

export const NUSA_VARIANTS: NusaVariantDef[] = [
  {
    id: "kelontong",
    productId: "nusa-kelontong",
    name: "NUSA Kelontong",
    shortName: "Kelontong",
    subtitle: "Toko Kelontong, Minimarket & Sembako",
    primary: "#F97316",
    dark: "#EA580C",
    soft: "#FFF7ED",
    repo: "halugoods/nusa-kelontong",
  },
  {
    id: "fnb",
    productId: "nusa-fnb",
    name: "NUSA F&B",
    shortName: "F&B",
    subtitle: "Rumah Makan, Kafe & Kedai Kopi",
    primary: "#DC2626",
    dark: "#991B1B",
    soft: "#FEF2F2",
    repo: "halugoods/nusa-fnb",
  },
  {
    id: "laundry",
    productId: "nusa-laundry",
    name: "NUSA Laundry",
    shortName: "Laundry",
    subtitle: "Laundry Kiloan, Satuan & Express",
    primary: "#0EA5E9",
    dark: "#0284C7",
    soft: "#F0F9FF",
    repo: "halugoods/nusa-laundry",
  },
  {
    id: "bengkel",
    productId: "nusa-bengkel",
    name: "NUSA Bengkel",
    shortName: "Bengkel",
    subtitle: "Bengkel Motor, Mobil & Sparepart",
    primary: "#EAB308",
    dark: "#CA8A04",
    soft: "#FEFCE8",
    repo: "halugoods/nusa-bengkel",
  },
  {
    id: "salon",
    productId: "nusa-salon",
    name: "NUSA Salon",
    shortName: "Salon",
    subtitle: "Barbershop, Salon & Klinik Kecantikan",
    primary: "#EC4899",
    dark: "#DB2777",
    soft: "#FDF2F8",
    repo: "halugoods/nusa-salon",
  },
  {
    id: "apotek",
    productId: "nusa-apotek",
    name: "NUSA Apotek",
    shortName: "Apotek",
    subtitle: "Apotek, Toko Obat & Resep",
    primary: "#10B981",
    dark: "#059669",
    soft: "#ECFDF5",
    repo: "halugoods/nusa-apotek",
  },
  {
    id: "fotocopy",
    productId: "nusa-fotocopy",
    name: "NUSA Fotocopy",
    shortName: "Fotocopy",
    subtitle: "Fotocopy, Percetakan & ATK",
    primary: "#6366F1",
    dark: "#4F46E5",
    soft: "#EEF2FF",
    repo: "halugoods/nusa-fotocopy",
  },
  {
    id: "servis",
    productId: "nusa-servis",
    name: "NUSA Servis",
    shortName: "Servis",
    subtitle: "Servis HP, Laptop & Elektronik",
    primary: "#14B8A6",
    dark: "#0D9488",
    soft: "#F0FDFA",
    repo: "halugoods/nusa-servis",
  },
];

export function findVariant(idOrProduct: string): NusaVariantDef {
  const norm = idOrProduct.toLowerCase().replace(/^nusa-/, "");
  return NUSA_VARIANTS.find((v) => v.id === norm) ?? NUSA_VARIANTS[0];
}
