import { createCspReportRoute } from "@/lib/api/cspReport";
import { cspReportDependencies } from "@/lib/api/deps";

export const POST = createCspReportRoute(cspReportDependencies);
export { DELETE, GET, OPTIONS, PATCH, PUT } from "@/lib/api/postOnly";
