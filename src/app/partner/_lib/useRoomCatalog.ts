"use client";

import { useEffect, useState } from "react";
import type { Amenity } from "@/lib/admin/types";
import { listRoomAmenities } from "@/lib/partner/resources";

// Danh mục tiện nghi trong phòng (scope ROOM, admin quản lý) — để chọn cho loại phòng.
// Hướng nhìn giờ gán cho từng phòng, không còn ở loại phòng.
export function useRoomCatalog() {
    const [amenities, setAmenities] = useState<Amenity[]>([]);

    useEffect(() => {
        listRoomAmenities()
            .then(setAmenities)
            .catch(() => undefined);
    }, []);

    return { amenities };
}
