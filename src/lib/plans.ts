import { createClient } from "@supabase/supabase-js";

/** A row of the plans table (schema.sql of the calculator). Limits: null = unlimited. */
export type Plan = {
  id: string;
  name: string;
  price_usd: number;
  /** Price before the promotion, shown crossed out (null = no promotion; missing on older schemas). */
  compare_usd?: number | null;
  tagline: string;
  sort: number;
  max_products: number | null;
  max_printers: number | null;
  tool_runs_month: number | null;
  storage_mb: number | null;
  color_export: boolean;
  /** Collaborators the owner can invite to their shop (null = unlimited; missing on older schemas). */
  max_members?: number | null;
  /** 3D scans included each month (missing on older schemas). */
  scans_month?: number;
  features: string[];
  highlighted: boolean;
};

/** Shown when the database cannot be reached (or before the schema is loaded); same as the seed in schema.sql. */
export const FALLBACK_PLANS: Plan[] = [
  {
    id: "free",
    max_members: 0,
    name: "Gratis",
    price_usd: 0,
    tagline: "Para probar y para tu primer impresora",
    sort: 0,
    max_products: 15,
    max_printers: 2,
    tool_runs_month: 10,
    storage_mb: 100,
    color_export: false,
    features: ["Calculadora en la web y en la app", "Costos, precios por canal y ganancias", "Todas las herramientas 3D", "Soporte por correo"],
    highlighted: false,
  },
  {
    id: "maker",
    max_members: 1,
    scans_month: 0,
    name: "Maker",
    price_usd: 4.99,
    compare_usd: 25,
    tagline: "Para quien ya vende sus piezas",
    sort: 1,
    max_products: 150,
    max_printers: 5,
    tool_runs_month: 150,
    storage_mb: 1024,
    color_export: true,
    features: ["Todo lo de Gratis", "Inventario de filamento y productos", "Ventas, gastos y mantenimiento", "Descargas con colores para tu laminador"],
    highlighted: false,
  },
  {
    id: "taller",
    max_members: 3,
    scans_month: 2,
    name: "Taller",
    price_usd: 19.99,
    compare_usd: 49,
    tagline: "Para un taller con varias impresoras",
    sort: 2,
    max_products: null,
    max_printers: 15,
    tool_runs_month: 600,
    storage_mb: 5120,
    color_export: true,
    features: ["Todo lo de Maker", "Soporte prioritario"],
    highlighted: true,
  },
  {
    id: "fabrica",
    max_members: 10,
    scans_month: 5,
    name: "Fábrica",
    price_usd: 24.99,
    compare_usd: 99,
    tagline: "Para una granja de impresoras",
    sort: 3,
    max_products: null,
    max_printers: null,
    tool_runs_month: null,
    storage_mb: 20480,
    color_export: true,
    features: ["Todo lo de Taller", "Soporte por WhatsApp", "Una sesión de configuración de tu cuenta"],
    highlighted: false,
  },
];

/** The active plans, in order. Read on the server with the public key (the table is readable by anyone). */
export async function loadPlans(): Promise<Plan[]> {
  const url = process.env.PB_SUPABASE_URL;
  const key = process.env.PB_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return FALLBACK_PLANS;
  try {
    const { data, error } = await createClient(url, key, { auth: { persistSession: false } })
      .from("plans")
      .select("*")
      .eq("active", true)
      .order("sort");
    return error || !data?.length ? FALLBACK_PLANS : (data as Plan[]);
  } catch {
    return FALLBACK_PLANS;
  }
}

const count = (value: number | null, one: string, many: string, unlimited: string) =>
  value === null ? unlimited : `${value.toLocaleString("es-MX")} ${value === 1 ? one : many}`;

const storage = (mb: number | null) =>
  mb === null ? "Almacenamiento ilimitado" : mb >= 1024 ? `${Math.round(mb / 1024)} GB para archivos y fotos` : `${mb} MB para archivos y fotos`;

/** The limits of a plan as lines for its card. */
export function planLimits(plan: Plan): string[] {
  return [
    count(plan.max_products, "producto", "productos", "Productos ilimitados"),
    count(plan.max_printers, "impresora", "impresoras", "Impresoras ilimitadas"),
    plan.tool_runs_month === null
      ? "Descargas de herramientas 3D sin límite"
      : `${plan.tool_runs_month.toLocaleString("es-MX")} descargas de herramientas 3D al mes (probar es libre)`,
    storage(plan.storage_mb),
    ...(plan.scans_month ? [`${plan.scans_month} escaneos 3D al mes (y paquetes extra)`] : plan.price_usd > 0 && plan.scans_month === 0 ? ["Escáner 3D con paquetes de escaneos"] : []),
    ...(plan.max_members === undefined
      ? []
      : [plan.max_members === null ? "Colaboradores ilimitados" : plan.max_members === 0 ? "Solo tú (sin colaboradores)" : count(plan.max_members, "colaborador con su propia cuenta", "colaboradores con su propia cuenta", "")]),
  ];
}
