"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminApiError } from "@/lib/admin/apiClient";
import type { ManagerRoomType } from "@/lib/admin/types";
import { listMyRoomTypes } from "@/lib/partner/resources";

// Loại phòng của hotel đang quản lý (GET /api/manager/room-types — hotel lấy từ token).
// null khi đang tải lần đầu.
export function useRoomTypes() {
    const [roomTypes, setRoomTypes] = useState<ManagerRoomType[] | null>(null);
    const [error, setError] = useState("");

    const reload = useCallback(async () => {
        try {
            setRoomTypes(await listMyRoomTypes());
            setError("");
        } catch (e) {
            setError(e instanceof AdminApiError ? e.message : "Không tải được loại phòng");
        }
    }, []);

    useEffect(() => {
        void reload(); // eslint-disable-line react-hooks/set-state-in-effect -- tải dữ liệu ban đầu từ API, một external system
    }, [reload]);

    return { roomTypes, error, reload };
}
