import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { PlaceRow } from "@/lib/lead-location";

/** The cities already saved on the leads in `scope`, offered as suggestions while a city is typed. */
export async function knownCities(scope: Prisma.LeadWhereInput): Promise<string[]> {
  const rows = await prisma.lead.findMany({
    where: { AND: [scope, { city: { not: null } }] },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
    take: 500,
  });
  return rows.flatMap((row) => (row.city ? [row.city] : []));
}

/** How many of the leads in `scope` there are for each state and city, for the filters on the leads page. */
export async function leadPlaceRows(scope: Prisma.LeadWhereInput): Promise<PlaceRow[]> {
  const rows = await prisma.lead.groupBy({ by: ["state", "city"], where: scope, _count: { _all: true } });
  return rows.map((row) => ({ state: row.state, city: row.city, count: row._count._all }));
}
