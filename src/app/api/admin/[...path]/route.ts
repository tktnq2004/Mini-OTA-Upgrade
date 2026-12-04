import { getAdminApiBaseUrl } from "@/lib/admin/session";
import { createBackendProxy } from "@/lib/api/backendSessionProxy";

// /api/admin/* -> backend /api/v1/*, kèm token từ cookie httpOnly.
const handle = createBackendProxy(getAdminApiBaseUrl);

export { handle as GET, handle as POST, handle as PUT, handle as DELETE, handle as PATCH };
