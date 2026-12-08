import { Suspense } from "react";
import type { Metadata } from "next";
import PanoramaReviewView from "@/components/media/review/PanoramaReviewView";

export const metadata: Metadata = {
    title: "Panorama 360° preview — Admin",
};

export default function PanoramaReviewPage() {
    return (
        <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#000" }} />}>
            <PanoramaReviewView />
        </Suspense>
    );
}
