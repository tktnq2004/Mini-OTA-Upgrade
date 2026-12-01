"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface ImageWithFallbackProps {
    src: string;
    alt: string;
    className?: string;
    fallbackClassName?: string;
    fallback: ReactNode;
    loading?: "lazy" | "eager";
    /**
     * Đặt "anonymous" cho ảnh mà CHỖ KHÁC trong cùng trang cũng tải bằng CORS
     * (vd. ảnh panorama nạp vào three.js). Nếu <img> thường tải URL đó TRƯỚC (không
     * crossorigin), trình duyệt giữ bản không có header CORS trong bộ nhớ ảnh và
     * lần nạp CORS sau đó dùng lại nó -> bị chặn "blocked by CORS policy".
     */
    crossOrigin?: "anonymous" | "use-credentials";
}

export default function ImageWithFallback({
    src,
    alt,
    className,
    fallbackClassName,
    fallback,
    loading = "lazy",
    crossOrigin,
}: ImageWithFallbackProps) {
    const imgRef = useRef<HTMLImageElement | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        // Ảnh 404 cục bộ thường phản hồi gần như tức thì, nên trình duyệt có
        // thể đã bắn sự kiện "error" trước khi React hydrate xong và gắn được
        // onError bên dưới — kiểm tra lại ngay khi mount để không bỏ sót.
        const img = imgRef.current;
        setError(Boolean(img && img.complete && img.naturalWidth === 0));
    }, [src]);

    // Không có ảnh (src rỗng, vd. khách sạn lấy từ API tìm kiếm) -> hiện ảnh dự phòng luôn,
    // không render <img src=""> (React cảnh báo, trình duyệt có thể tải lại cả trang).
    if (error || !src) {
        return <div className={fallbackClassName}>{fallback}</div>;
    }

    return (
        // <img> thường có chủ đích: ảnh từ nhiều nguồn (R2, URL ngoài) + cần onError để
        // rơi về fallback. Chuyển sang next/image (cấu hình remotePatterns) là việc riêng.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            ref={imgRef}
            src={src}
            alt={alt}
            className={className}
            loading={loading}
            crossOrigin={crossOrigin}
            onError={() => setError(true)}
        />
    );
}
